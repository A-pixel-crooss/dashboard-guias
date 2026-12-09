import ExcelJS from "exceljs";
import type { Readable } from "stream";
import { PROJECT_PROFILES, UNIFIED_SHEET, type ColumnMap, type ProjectProfile } from "./profiles";
import type { GuiaRecord } from "./types";
import { normalizeLower, normalizeUpper } from "./text";

export interface IngestResult {
  key: string;
  displayName: string;
  records: GuiaRecord[];
}

export interface IngestSummary {
  results: IngestResult[];
  sheetsSeen: string[];
  sheetsIgnored: string[];
}

interface CellLike {
  value: unknown;
}

function cellText(value: unknown): string {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    const v = value as Record<string, unknown>;
    if (Array.isArray(v.richText)) {
      return (v.richText as { text?: string }[]).map((r) => r.text ?? "").join("");
    }
    if (typeof v.text === "string") return v.text;
    if (v.result !== undefined && v.result !== null) return String(v.result);
  }
  return String(value).trim();
}

/** Fechas en texto vienen en convención local D/M/AAAA (ej. "3/12/2026" = 3 de diciembre).
 *  new Date(texto) asumiría M/D/AAAA (inglés) y las leería al revés (12 de marzo), así que
 *  esta forma se parsea a mano antes de caer al parser genérico. */
const DMY_TEXT_RE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/;

function cellDateIso(value: unknown): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const text = cellText(value).trim();
  if (!text) return null;

  const dmy = text.match(DMY_TEXT_RE);
  if (dmy) {
    const [, d, m, y, h, min, s] = dmy;
    // Guarda contra typos de digitación (ej. "04/11/22026" por "04/11/2026") — un año fuera de
    // rango rompería el insert completo del proyecto en vez de solo esta fila.
    if (Number(y) < 1990 || Number(y) > 2100) return null;
    const date = new Date(
      Date.UTC(Number(y), Number(m) - 1, Number(d), h ? Number(h) : 0, min ? Number(min) : 0, s ? Number(s) : 0)
    );
    return isNaN(date.getTime()) ? null : date.toISOString();
  }

  const iso = text.includes("T") ? text : text.replace(" ", "T");
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  if (d.getUTCFullYear() < 1990 || d.getUTCFullYear() > 2100) return null;
  return d.toISOString();
}

interface RowLike {
  getCell(idx: number): CellLike;
}

/** Construye un GuiaRecord a partir de una fila ya indexada por encabezado; null si falta guía/estado. */
function buildRecord(
  row: RowLike,
  headerIndex: Record<string, number>,
  columns: ColumnMap,
  completedValues: string[]
): GuiaRecord | null {
  const get = (col?: string): string => {
    if (!col) return "";
    const idx = headerIndex[col];
    if (!idx) return "";
    return cellText(row.getCell(idx).value).trim();
  };
  const getDate = (col?: string): string | null => {
    if (!col) return null;
    const idx = headerIndex[col];
    if (!idx) return null;
    return cellDateIso(row.getCell(idx).value);
  };

  const guia = get(columns.guia);
  const estado = get(columns.estado);
  if (!guia || !estado) return null;

  const estadosHistorial = [columns.estado1, columns.estado2, columns.estado3, columns.estado4]
    .map((col) => get(col))
    .filter((v): v is string => !!v);

  const cantidadEstadosRaw = columns.cantidadEstados ? get(columns.cantidadEstados) : "";
  const cantidadEstadosParsed = cantidadEstadosRaw ? Number(cantidadEstadosRaw) : NaN;
  const cantidadEstados = columns.cantidadEstados
    ? Number.isFinite(cantidadEstadosParsed)
      ? cantidadEstadosParsed
      : estadosHistorial.length
    : undefined;

  return {
    guia,
    estado,
    completado: completedValues.includes(normalizeLower(estado)),
    novedad: get(columns.novedad) || "Sin novedad",
    cliente: get(columns.cliente),
    ciudad: get(columns.ciudad),
    placa: columns.placa ? get(columns.placa) : undefined,
    fecha: getDate(columns.fecha),
    fechaCreacion: getDate(columns.fechaCreacion),
    fechaAsignacion: getDate(columns.fechaAsignacion),
    legalizado: columns.legalizado ? normalizeLower(get(columns.legalizado)) === "si" : undefined,
    fechaLegalizacion: columns.fechaLegalizacion ? getDate(columns.fechaLegalizacion) : undefined,
    estadosHistorial: estadosHistorial.length > 0 ? estadosHistorial : undefined,
    cantidadEstados,
  };
}

/** Lee el workbook en modo streaming y separa las filas en los proyectos reales según los perfiles. */
export async function ingestWorkbook(input: Readable): Promise<IngestSummary> {
  // Clave normalizada (sin tildes, minúsculas, recortada) para que variaciones como
  // "Gestión", "GESTION " o "gestion" sigan emparejando con el perfil "gestión".
  const profilesBySheet = new Map<string, ProjectProfile[]>();
  for (const p of PROJECT_PROFILES) {
    const key = normalizeLower(p.sourceSheet);
    const list = profilesBySheet.get(key) ?? [];
    list.push(p);
    profilesBySheet.set(key, list);
  }

  const resultsByKey = new Map<string, GuiaRecord[]>();
  for (const p of PROJECT_PROFILES) resultsByKey.set(p.key, []);

  const sheetsSeen: string[] = [];
  const sheetsIgnored: string[] = [];

  const workbookReader = new ExcelJS.stream.xlsx.WorkbookReader(input, {
    sharedStrings: "cache",
    hyperlinks: "ignore",
    styles: "cache", // necesario para que las celdas con formato de fecha se conviertan a Date
    worksheets: "emit",
  });

  for await (const worksheetReader of workbookReader) {
    // Los tipos de exceljs no declaran `.name`, aunque existe en tiempo de ejecución.
    const sheetName = (worksheetReader as unknown as { name: string }).name;
    sheetsSeen.push(sheetName);

    let headerIndex: Record<string, number> | null = null;
    let profiles: ProjectProfile[] | undefined;

    for await (const row of worksheetReader) {
      if (row.number === 1) {
        headerIndex = {};
        row.eachCell({ includeEmpty: false }, (cell: CellLike, colNumber: number) => {
          const text = cellText(cell.value).trim();
          if (text) headerIndex![text] = colNumber;
        });
        profiles =
          profilesBySheet.get(normalizeLower(sheetName)) ??
          // La pestaña puede venir mal nombrada ("Hoja1", "Sheet1", etc. al exportar);
          // si de todos modos trae las columnas clave del formato unificado, se procesa
          // igual como la hoja principal — el nombre de la pestaña no es lo importante.
          (headerIndex["Guia"] && headerIndex["estado final"]
            ? profilesBySheet.get(normalizeLower(UNIFIED_SHEET))
            : undefined);
        if (!profiles) sheetsIgnored.push(sheetName);
        continue;
      }
      if (!headerIndex || !profiles) continue;

      for (const profile of profiles) {
        if (profile.subProjectFilter) {
          const colIdx = headerIndex[profile.subProjectFilter.column];
          if (!colIdx) continue;
          const rawValue = cellText(row.getCell(colIdx).value);
          const normalized = normalizeUpper(rawValue);
          const matches = profile.subProjectFilter.values.some(
            (v) => normalizeUpper(v) === normalized
          );
          if (!matches) continue;
        }

        const record = buildRecord(row, headerIndex, profile.columns, profile.completedValues);
        if (record) resultsByKey.get(profile.key)!.push(record);
      }
    }
  }

  const results: IngestResult[] = PROJECT_PROFILES.map((p) => ({
    key: p.key,
    displayName: p.displayName,
    records: resultsByKey.get(p.key)!,
  }));

  return { results, sheetsSeen, sheetsIgnored };
}

export interface SingleProjectIngestResult {
  records: GuiaRecord[];
  sheetName: string | null;
  totalRows: number;
}

/**
 * Lee un .xlsx de un solo proyecto con el mismo esquema de columnas del archivo maestro
 * (ver UNIFIED_COLUMNS en profiles.ts), sin filtrar por columna "PROYECTO" porque el
 * archivo ya viene acotado a un proyecto. Solo procesa la primera hoja con datos.
 */
export async function ingestSingleProjectWorkbook(
  input: Readable,
  columns: ColumnMap,
  completedValues: string[]
): Promise<SingleProjectIngestResult> {
  const workbookReader = new ExcelJS.stream.xlsx.WorkbookReader(input, {
    sharedStrings: "cache",
    hyperlinks: "ignore",
    styles: "cache",
    worksheets: "emit",
  });

  for await (const worksheetReader of workbookReader) {
    const sheetName = (worksheetReader as unknown as { name: string }).name;
    let headerIndex: Record<string, number> | null = null;
    const records: GuiaRecord[] = [];
    let totalRows = 0;

    for await (const row of worksheetReader) {
      if (row.number === 1) {
        headerIndex = {};
        row.eachCell({ includeEmpty: false }, (cell: CellLike, colNumber: number) => {
          const text = cellText(cell.value).trim();
          if (text) headerIndex![text] = colNumber;
        });
        continue;
      }
      if (!headerIndex) continue;
      totalRows++;
      const record = buildRecord(row, headerIndex, columns, completedValues);
      if (record) records.push(record);
    }

    return { records, sheetName, totalRows };
  }

  return { records: [], sheetName: null, totalRows: 0 };
}

/**
 * Misma lógica que `ingestWorkbook` (separar el archivo maestro en los proyectos reales según
 * los perfiles), pero leyendo el archivo completo en memoria (`workbook.xlsx.load`) en vez del
 * streaming reader de Node — corre en el navegador.
 */
export async function ingestWorkbookBrowser(file: File): Promise<IngestSummary> {
  const profilesBySheet = new Map<string, ProjectProfile[]>();
  for (const p of PROJECT_PROFILES) {
    const key = normalizeLower(p.sourceSheet);
    const list = profilesBySheet.get(key) ?? [];
    list.push(p);
    profilesBySheet.set(key, list);
  }

  const resultsByKey = new Map<string, GuiaRecord[]>();
  for (const p of PROJECT_PROFILES) resultsByKey.set(p.key, []);

  const sheetsSeen: string[] = [];
  const sheetsIgnored: string[] = [];

  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any);

  for (const worksheet of workbook.worksheets) {
    const sheetName = worksheet.name;
    sheetsSeen.push(sheetName);

    let headerIndex: Record<string, number> | null = null;
    let profiles: ProjectProfile[] | undefined;

    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) {
        headerIndex = {};
        row.eachCell({ includeEmpty: false }, (cell: CellLike, colNumber: number) => {
          const text = cellText(cell.value).trim();
          if (text) headerIndex![text] = colNumber;
        });
        profiles =
          profilesBySheet.get(normalizeLower(sheetName)) ??
          (headerIndex["Guia"] && headerIndex["estado final"]
            ? profilesBySheet.get(normalizeLower(UNIFIED_SHEET))
            : undefined);
        if (!profiles) sheetsIgnored.push(sheetName);
        return;
      }
      if (!headerIndex || !profiles) return;

      for (const profile of profiles) {
        if (profile.subProjectFilter) {
          const colIdx = headerIndex[profile.subProjectFilter.column];
          if (!colIdx) continue;
          const rawValue = cellText((row as unknown as RowLike).getCell(colIdx).value);
          const normalized = normalizeUpper(rawValue);
          const matches = profile.subProjectFilter.values.some((v) => normalizeUpper(v) === normalized);
          if (!matches) continue;
        }

        const record = buildRecord(row as unknown as RowLike, headerIndex, profile.columns, profile.completedValues);
        if (record) resultsByKey.get(profile.key)!.push(record);
      }
    });
  }

  const results: IngestResult[] = PROJECT_PROFILES.map((p) => ({
    key: p.key,
    displayName: p.displayName,
    records: resultsByKey.get(p.key)!,
  }));

  return { results, sheetsSeen, sheetsIgnored };
}

/**
 * Misma lógica que `ingestSingleProjectWorkbook`, pero leyendo el archivo completo en memoria
 * (`workbook.xlsx.load`) en vez del streaming reader de Node — corre en el navegador, ya que
 * el flujo de subida ahora vive del lado del cliente (sin backend propio).
 */
export async function ingestSingleProjectWorkbookBrowser(
  file: File,
  columns: ColumnMap,
  completedValues: string[]
): Promise<SingleProjectIngestResult> {
  const buffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  // exceljs acepta ArrayBuffer en el navegador; el tipo de @types/node para Buffer no calza
  // exacto con el runtime del cliente, así que se pasa sin ajustar el tipo.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return { records: [], sheetName: null, totalRows: 0 };

  let headerIndex: Record<string, number> | null = null;
  const records: GuiaRecord[] = [];
  let totalRows = 0;

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) {
      headerIndex = {};
      row.eachCell({ includeEmpty: false }, (cell: CellLike, colNumber: number) => {
        const text = cellText(cell.value).trim();
        if (text) headerIndex![text] = colNumber;
      });
      return;
    }
    if (!headerIndex) return;
    totalRows++;
    const record = buildRecord(row as unknown as RowLike, headerIndex, columns, completedValues);
    if (record) records.push(record);
  });

  return { records, sheetName: worksheet.name, totalRows };
}
