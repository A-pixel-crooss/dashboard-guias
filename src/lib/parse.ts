import Papa from "papaparse";
import type { GuiaRecord } from "./types";

// Normaliza encabezados: minusculas, sin tildes, sin espacios extra
function normalizeHeader(h: string): string {
  return h
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const HEADER_ALIASES: Record<string, string[]> = {
  guia: ["guia", "guía", "id guia", "numero de guia"],
  estado: ["estado"],
  novedad: ["novedad"],
  cliente: ["cliente"],
  ciudad: ["ciudad"],
  zona: ["zona"],
  conductor: ["conductor"],
  recurso: ["recurso"],
  fechaCreacion: ["fecha de creacion", "fecha de creación", "fecha creacion"],
  fecha: ["fecha"],
  fechaAsignacion: ["asignado"],
};

function buildHeaderMap(headers: string[]): Record<string, string> {
  const normalized = headers.map((h) => ({ raw: h, norm: normalizeHeader(h) }));
  const map: Record<string, string> = {};
  for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
    const normalizedAliases = aliases.map(normalizeHeader);
    const found = normalized.find((h) => normalizedAliases.includes(h.norm));
    if (found) map[field] = found.raw;
  }
  return map;
}

/** Detecta y decodifica el texto del archivo (UTF-8 o Windows-1252/Latin1). */
export function decodeFileBuffer(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const utf8 = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  if (utf8.includes("�")) {
    return new TextDecoder("windows-1252").decode(bytes);
  }
  return utf8;
}

function parseDateValue(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const iso = trimmed.includes("T") ? trimmed : trimmed.replace(" ", "T");
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return d.toISOString();
}

export interface ParseResult {
  records: GuiaRecord[];
  totalRows: number;
  skippedRows: number;
  missingColumns: string[];
}

/** Convierte el texto de un CSV (separado por ; o ,) en registros normalizados de guías. */
export function parseCsvText(text: string): ParseResult {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    delimitersToGuess: [";", ",", "\t"],
    transformHeader: (h) => h.trim(),
  });

  const fields = parsed.meta.fields ?? [];
  const headerMap = buildHeaderMap(fields);

  const requiredFields = ["guia", "estado"];
  const missingColumns = requiredFields.filter((f) => !headerMap[f]);

  const records: GuiaRecord[] = [];
  let skippedRows = 0;

  for (const row of parsed.data) {
    const guia = headerMap.guia ? row[headerMap.guia]?.trim() : "";
    const estado = headerMap.estado ? row[headerMap.estado]?.trim() : "";
    if (!guia || !estado) {
      skippedRows++;
      continue;
    }
    records.push({
      guia,
      estado,
      completado: estado.trim().toLowerCase() === "finalizado",
      novedad: headerMap.novedad ? row[headerMap.novedad]?.trim() || "Sin novedad" : "Sin novedad",
      cliente: headerMap.cliente ? row[headerMap.cliente]?.trim() || "" : "",
      ciudad: headerMap.ciudad ? row[headerMap.ciudad]?.trim() || "" : "",
      zona: headerMap.zona ? row[headerMap.zona]?.trim() || "" : "",
      conductor: headerMap.conductor ? row[headerMap.conductor]?.trim() || "" : "",
      recurso: headerMap.recurso ? row[headerMap.recurso]?.trim() || "" : "",
      fechaCreacion: headerMap.fechaCreacion ? parseDateValue(row[headerMap.fechaCreacion]) : null,
      fecha: headerMap.fecha ? parseDateValue(row[headerMap.fecha]) : null,
      fechaAsignacion: headerMap.fechaAsignacion ? parseDateValue(row[headerMap.fechaAsignacion]) : null,
    });
  }

  return {
    records,
    totalRows: parsed.data.length,
    skippedRows,
    missingColumns,
  };
}
