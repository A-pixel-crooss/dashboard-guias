import { supabase } from "./client";
import { recomputeAndSaveProjectGuias, type SnapshotGuiaRow } from "./snapshots";
import { ingestSingleProjectWorkbookBrowser } from "@/lib/excelIngest";
import { UNIFIED_COLUMNS, UNIFIED_COMPLETED_VALUES } from "@/lib/profiles";
import type { GuiaRecord } from "@/lib/types";

const MAX_BYTES = 8 * 1024 * 1024;

/** Valida y normaliza una fecha YYYY-MM-DD; si no es válida, devuelve la fecha de hoy. */
function normalizeDate(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00`);
    if (!isNaN(d.getTime())) return value;
  }
  return new Date().toISOString().slice(0, 10);
}

function toRow(r: GuiaRecord): SnapshotGuiaRow {
  return {
    guia: r.guia,
    estado: r.estado,
    completado: r.completado,
    novedad: r.novedad,
    cliente: r.cliente,
    ciudad: r.ciudad,
    placa: r.placa ?? null,
    fecha_creacion: r.fechaCreacion,
    fecha: r.fecha,
    fecha_asignacion: r.fechaAsignacion,
    legalizado: r.legalizado ?? null,
    fecha_legalizacion: r.fechaLegalizacion ?? null,
    estados_historial: r.estadosHistorial ?? null,
    cantidad_estados: r.cantidadEstados ?? null,
  };
}

/**
 * Sube y procesa un archivo .xlsx de un solo proyecto (mismo formato de columnas que el
 * archivo maestro) directo desde el navegador: lo parsea con exceljs, guarda el snapshot del
 * día, y recalcula el padrón "actual" combinando todos los snapshots por guía.
 */
export async function uploadProjectFile(
  projectId: string,
  file: File,
  date: string
): Promise<{ error?: string; importedRows?: number; skippedRows?: number }> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: "El archivo debe ser .xlsx" };
  }
  if (file.size > MAX_BYTES) {
    return { error: `El archivo es muy grande (máx. ${MAX_BYTES / (1024 * 1024)}MB).` };
  }

  let records: GuiaRecord[];
  let totalRows: number;
  try {
    const result = await ingestSingleProjectWorkbookBrowser(file, UNIFIED_COLUMNS, UNIFIED_COMPLETED_VALUES);
    records = result.records;
    totalRows = result.totalRows;
  } catch {
    return { error: "No se pudo leer el archivo. Verifica que sea un .xlsx válido." };
  }
  if (records.length === 0) {
    return { error: "No se encontraron filas válidas (revisa los encabezados 'Guia' y 'estado final')." };
  }

  const snapshotDate = normalizeDate(date);
  const rows = records.map(toRow);

  const { error: snapErr } = await supabase
    .from("snapshots")
    .upsert(
      { project_id: projectId, snapshot_date: snapshotDate, file_name: file.name, row_count: rows.length, rows },
      { onConflict: "project_id,snapshot_date" }
    );
  if (snapErr) return { error: "No se pudo guardar el snapshot de esta carga." };

  let finalCount: number;
  try {
    finalCount = await recomputeAndSaveProjectGuias(projectId);
  } catch {
    return { error: "El snapshot se guardó, pero no se pudo recalcular el padrón actual." };
  }

  await supabase
    .from("projects")
    .update({ last_upload_at: new Date().toISOString(), last_file_name: file.name, row_count: finalCount })
    .eq("id", projectId);

  return { importedRows: records.length, skippedRows: totalRows - records.length };
}
