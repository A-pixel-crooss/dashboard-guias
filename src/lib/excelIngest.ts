import ExcelJS from "exceljs";
import type { Readable } from "stream";
import { PROJECT_PROFILES, type ProjectProfile } from "./profiles";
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

function cellDateIso(value: unknown): string | null {
  if (value == null) return "";
  if (value instanceof Date) return value.toISOString();
  const text = cellText(value).trim();
  if (!text) return null;
  const iso = text.includes("T") ? text : text.replace(" ", "T");
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

/** Lee el workbook en modo streaming y separa las filas en los proyectos reales según los perfiles. */
export async function ingestWorkbook(input: Readable): Promise<IngestSummary> {
  const profilesBySheet = new Map<string, ProjectProfile[]>();
  for (const p of PROJECT_PROFILES) {
    const list = profilesBySheet.get(p.sourceSheet) ?? [];
    list.push(p);
    profilesBySheet.set(p.sourceSheet, list);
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
    const profiles = profilesBySheet.get(sheetName);
    if (!profiles) {
      sheetsIgnored.push(sheetName);
      continue;
    }

    let headerIndex: Record<string, number> | null = null;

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

      const get = (col?: string): string => {
        if (!col) return "";
        const idx = headerIndex![col];
        if (!idx) return "";
        return cellText(row.getCell(idx).value).trim();
      };
      const getDate = (col?: string): string | null => {
        if (!col) return null;
        const idx = headerIndex![col];
        if (!idx) return null;
        return cellDateIso(row.getCell(idx).value);
      };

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

        const guia = get(profile.columns.guia);
        const estado = get(profile.columns.estado);
        if (!guia || !estado) continue;

        const record: GuiaRecord = {
          guia,
          estado,
          completado: profile.completedValues.includes(normalizeLower(estado)),
          novedad: get(profile.columns.novedad) || "Sin novedad",
          cliente: get(profile.columns.cliente),
          ciudad: get(profile.columns.ciudad),
          zona: get(profile.columns.zona),
          conductor: get(profile.columns.conductor),
          recurso: get(profile.columns.recurso),
          fecha: getDate(profile.columns.fecha),
          fechaCreacion: getDate(profile.columns.fechaCreacion),
          fechaAsignacion: getDate(profile.columns.fechaAsignacion),
        };
        resultsByKey.get(profile.key)!.push(record);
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
