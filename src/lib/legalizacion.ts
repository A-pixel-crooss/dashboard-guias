import Papa from "papaparse";

const SHEET1_ID = "1YrMkC6wzeElUiK02ENxTxq09QALsBUZT_OeyQZRP8qY";
const SHEET2_ID = "1Y_BlCTNuwcBNym5PEUk8Fh1DYjYxZTlQvEYqhL7IDkU";

/** Hoja 1: una pestaña por proyecto (coordinador de legalización). gid fijo por inspección directa. */
const SHEET1_TABS: { projectKey: string; gid: string }[] = [
  { projectKey: "colsubsidio", gid: "465594070" },
  { projectKey: "cafam", gid: "1981743361" },
  { projectKey: "medicarte", gid: "1476640017" },
  { projectKey: "medic", gid: "1392981971" },
  { projectKey: "plintron", gid: "599987090" },
  { projectKey: "servienvios", gid: "99150323" },
];

/**
 * Hoja 2: una pestaña por ciudad; cada fila trae su propia columna PROYECTO.
 * Se excluyen pestañas con un formato distinto (tablas consolidadas sin
 * columna PROYECTO clara, ej. Pereira/Valledupar) para no atribuir mal los datos.
 */
const SHEET2_CITY_GIDS = [
  "854155057", // BUCARAMANGA
  "1432429914", // CALI
  "309636266", // IBAGUÉ
  "917613783", // BQUILLA
  "2085272174", // MANIZALES
  "885898231", // ARMENIA
];

/** Cuánto se reutiliza una lectura de las hojas antes de volver a consultarlas en vivo. */
const CACHE_TTL_MS = 10 * 60 * 1000;

async function fetchCsv(spreadsheetId: string, gid: string): Promise<string> {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`;
  const attempts = [0, 500, 1500]; // reintentos cortos solo para 429 (límite de tasa de Google)
  let lastStatus = 0;
  for (const delay of attempts) {
    if (delay) await new Promise((r) => setTimeout(r, delay));
    const res = await fetch(url, { cache: "no-store" });
    if (res.ok) return res.text();
    lastStatus = res.status;
    if (res.status !== 429) break;
  }
  throw new Error(`HTTP ${lastStatus}`);
}

function normalizeCell(v: unknown): string {
  return String(v ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

function normalizeKey(v: unknown): string {
  return normalizeCell(v).replace(/[^a-z0-9]/g, "");
}

/** Las fechas en estas hojas vienen como D/M/AAAA (convención local). */
function parseDMYDate(value: string): string | null {
  const m = value.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10) - 1;
  const year = parseInt(m[3], 10);
  const date = new Date(Date.UTC(year, month, day));
  if (isNaN(date.getTime())) return null;
  return date.toISOString();
}

interface ParsedTab {
  headerRowIndex: number;
  guiaCol: number;
  proyectoCol: number | null;
  memoCol: number | null;
  rows: string[][];
}

/** Encuentra la fila de encabezado real (las hojas suelen traer 1-2 filas decorativas arriba). */
function parseTab(csvText: string): ParsedTab | null {
  const parsed = Papa.parse<string[]>(csvText, { skipEmptyLines: false });
  const rows = (parsed.data as string[][]) ?? [];
  for (let i = 0; i < Math.min(rows.length, 6); i++) {
    const row = rows[i] ?? [];
    const guiaCol = row.findIndex((c) => normalizeCell(c).includes("guia"));
    if (guiaCol === -1) continue;
    const proyectoCol = row.findIndex((c) => normalizeCell(c) === "proyecto");
    // La fecha de legalización es la columna cuyo título contiene "memo" (ej. "Fecha memo", "Fecha de memo").
    const memoCol = row.findIndex((c) => normalizeCell(c).includes("memo"));
    return {
      headerRowIndex: i,
      guiaCol,
      proyectoCol: proyectoCol === -1 ? null : proyectoCol,
      memoCol: memoCol === -1 ? null : memoCol,
      rows,
    };
  }
  return null;
}

interface RawEntry {
  projectKey: string;
  guia: string;
  fecha: string | null;
}

function extractEntries(tab: ParsedTab, projectKeyFor: (row: string[]) => string | null): RawEntry[] {
  const out: RawEntry[] = [];
  for (let i = tab.headerRowIndex + 1; i < tab.rows.length; i++) {
    const row = tab.rows[i];
    if (!row) continue;
    const guia = row[tab.guiaCol]?.trim();
    if (!guia) continue;
    const projectKey = projectKeyFor(row);
    if (!projectKey) continue;
    const fechaRaw = tab.memoCol != null ? row[tab.memoCol]?.trim() : "";
    out.push({ projectKey, guia, fecha: fechaRaw ? parseDMYDate(fechaRaw) : null });
  }
  return out;
}

interface RawCache {
  entriesBySourceProjectKey: RawEntry[]; // hoja 1: projectKey ya resuelto
  entriesByProyectoValue: { guia: string; proyecto: string; fecha: string | null }[]; // hoja 2: falta resolver proyecto -> projectKey
  errores: string[];
  expiresAt: number;
}

let rawCache: RawCache | null = null;
let inFlight: Promise<RawCache> | null = null;

async function getRawLegalizacionData(): Promise<RawCache> {
  if (rawCache && rawCache.expiresAt > Date.now()) return rawCache;
  // Single-flight: si ya hay una lectura en curso (misma instancia tibia), que todos
  // los que llegan mientras tanto esperen esa misma promesa en vez de disparar otra.
  if (inFlight) return inFlight;

  inFlight = loadRawLegalizacionData();
  try {
    rawCache = await inFlight;
    return rawCache;
  } finally {
    inFlight = null;
  }
}

async function loadRawLegalizacionData(): Promise<RawCache> {
  const entriesBySourceProjectKey: RawEntry[] = [];
  const entriesByProyectoValue: { guia: string; proyecto: string; fecha: string | null }[] = [];
  const errores: string[] = [];

  await Promise.all([
    ...SHEET1_TABS.map(async ({ projectKey, gid }) => {
      try {
        const csv = await fetchCsv(SHEET1_ID, gid);
        const tab = parseTab(csv);
        if (!tab) return;
        entriesBySourceProjectKey.push(...extractEntries(tab, () => projectKey));
      } catch (e) {
        errores.push(`Hoja de legalización (${projectKey}): ${e instanceof Error ? e.message : "error"}`);
      }
    }),
    ...SHEET2_CITY_GIDS.map(async (gid) => {
      try {
        const csv = await fetchCsv(SHEET2_ID, gid);
        const tab = parseTab(csv);
        if (!tab || tab.proyectoCol == null) return;
        for (let i = tab.headerRowIndex + 1; i < tab.rows.length; i++) {
          const row = tab.rows[i];
          if (!row) continue;
          const guia = row[tab.guiaCol]?.trim();
          const proyecto = row[tab.proyectoCol].trim();
          if (!guia || !proyecto) continue;
          const fechaRaw = tab.memoCol != null ? row[tab.memoCol]?.trim() : "";
          entriesByProyectoValue.push({ guia, proyecto, fecha: fechaRaw ? parseDMYDate(fechaRaw) : null });
        }
      } catch (e) {
        errores.push(`Hoja de legalización por ciudad (gid ${gid}): ${e instanceof Error ? e.message : "error"}`);
      }
    }),
  ]);

  return { entriesBySourceProjectKey, entriesByProyectoValue, errores, expiresAt: Date.now() + CACHE_TTL_MS };
}

export interface LegalizacionData {
  /** projectKey -> (guía -> fecha de legalización ISO, o null si no se encontró columna "memo"). */
  guiasLegalizadasPorProyecto: Map<string, Map<string, string | null>>;
  errores: string[];
}

export async function fetchLegalizacionData(
  projects: { key: string; displayName: string }[]
): Promise<LegalizacionData> {
  const { entriesBySourceProjectKey, entriesByProyectoValue, errores } = await getRawLegalizacionData();
  const guiasLegalizadasPorProyecto = new Map<string, Map<string, string | null>>();

  function add(projectKey: string, guia: string, fecha: string | null) {
    if (!guiasLegalizadasPorProyecto.has(projectKey)) guiasLegalizadasPorProyecto.set(projectKey, new Map());
    const inner = guiasLegalizadasPorProyecto.get(projectKey)!;
    const existing = inner.get(guia);
    // Si ya hay una fecha conocida, no la reemplaces por un null de otra fuente.
    if (existing === undefined || (existing === null && fecha !== null)) {
      inner.set(guia, fecha);
    }
  }

  for (const e of entriesBySourceProjectKey) add(e.projectKey, e.guia, e.fecha);
  for (const e of entriesByProyectoValue) {
    const normalizedProyecto = normalizeKey(e.proyecto);
    const project = projects.find(
      (p) => normalizeKey(p.displayName) === normalizedProyecto || normalizeKey(p.key) === normalizedProyecto
    );
    if (project) add(project.key, e.guia, e.fecha);
  }

  return { guiasLegalizadasPorProyecto, errores };
}
