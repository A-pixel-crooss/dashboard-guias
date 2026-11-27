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

async function fetchCsv(spreadsheetId: string, gid: string): Promise<string> {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.text();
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

interface ParsedTab {
  headerRowIndex: number;
  guiaCol: number;
  proyectoCol: number | null;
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
    return { headerRowIndex: i, guiaCol, proyectoCol: proyectoCol === -1 ? null : proyectoCol, rows };
  }
  return null;
}

function extractGuias(tab: ParsedTab): string[] {
  const out: string[] = [];
  for (let i = tab.headerRowIndex + 1; i < tab.rows.length; i++) {
    const v = tab.rows[i]?.[tab.guiaCol]?.trim();
    if (v) out.push(v);
  }
  return out;
}

function extractGuiaProyectoPairs(tab: ParsedTab): { guia: string; proyecto: string }[] {
  if (tab.proyectoCol == null) return [];
  const out: { guia: string; proyecto: string }[] = [];
  for (let i = tab.headerRowIndex + 1; i < tab.rows.length; i++) {
    const guia = tab.rows[i]?.[tab.guiaCol]?.trim();
    const proyecto = tab.rows[i]?.[tab.proyectoCol as number]?.trim();
    if (guia && proyecto) out.push({ guia, proyecto });
  }
  return out;
}

export interface LegalizacionData {
  /** projectKey -> conjunto de guías que aparecen en alguna de las dos hojas. */
  guiasLegalizadasPorProyecto: Map<string, Set<string>>;
  errores: string[];
}

export async function fetchLegalizacionData(
  projects: { key: string; displayName: string }[]
): Promise<LegalizacionData> {
  const guiasLegalizadasPorProyecto = new Map<string, Set<string>>();
  const errores: string[] = [];

  function addGuia(projectKey: string, guia: string) {
    if (!guiasLegalizadasPorProyecto.has(projectKey)) guiasLegalizadasPorProyecto.set(projectKey, new Set());
    guiasLegalizadasPorProyecto.get(projectKey)!.add(guia);
  }

  await Promise.all([
    ...SHEET1_TABS.map(async ({ projectKey, gid }) => {
      try {
        const csv = await fetchCsv(SHEET1_ID, gid);
        const tab = parseTab(csv);
        if (!tab) return;
        for (const guia of extractGuias(tab)) addGuia(projectKey, guia);
      } catch (e) {
        errores.push(`Hoja de legalización (${projectKey}): ${e instanceof Error ? e.message : "error"}`);
      }
    }),
    ...SHEET2_CITY_GIDS.map(async (gid) => {
      try {
        const csv = await fetchCsv(SHEET2_ID, gid);
        const tab = parseTab(csv);
        if (!tab) return;
        for (const { guia, proyecto } of extractGuiaProyectoPairs(tab)) {
          const normalizedProyecto = normalizeKey(proyecto);
          const project = projects.find(
            (p) => normalizeKey(p.displayName) === normalizedProyecto || normalizeKey(p.key) === normalizedProyecto
          );
          if (project) addGuia(project.key, guia);
        }
      } catch (e) {
        errores.push(`Hoja de legalización por ciudad (gid ${gid}): ${e instanceof Error ? e.message : "error"}`);
      }
    }),
  ]);

  return { guiasLegalizadasPorProyecto, errores };
}
