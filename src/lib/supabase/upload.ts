import { supabase } from "./client";
import { withRetry } from "./retry";
import { ingestSingleProjectWorkbookBrowser } from "@/lib/excelIngest";
import { UNIFIED_COLUMNS, UNIFIED_COMPLETED_VALUES } from "@/lib/profiles";
import type { GuiaRecord } from "@/lib/types";
import type { GuiaRow } from "./mappers";

const MAX_BYTES = 8 * 1024 * 1024;
const CHUNK_SIZE = 2000;

function toRow(r: GuiaRecord): Omit<GuiaRow, "project_id"> {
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

/** Sube las filas de guías a un proyecto, ancladas por número de guía (no por fecha de carga):
 * cada guía se inserta o actualiza en su lugar — volver a subir el mismo archivo no duplica ni
 * cambia nada, y subir un archivo con cambios solo toca las guías que de verdad cambiaron. El
 * historial de cargas queda como un registro aparte (`upload_log`), solo para saber cuándo se
 * subió qué — borrarlo no afecta las guías ya guardadas. */
export async function upsertGuiasForProject(
  projectId: string,
  records: GuiaRecord[],
  fileName: string
): Promise<number> {
  const rows = records.map((r) => ({ ...toRow(r), project_id: projectId }));
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error } = await withRetry(() =>
      supabase.from("guias").upsert(chunk, { onConflict: "project_id,guia" })
    );
    if (error) throw error;
  }

  await withRetry(() =>
    supabase.from("upload_log").insert({ project_id: projectId, file_name: fileName, row_count: records.length })
  );

  const { count } = await supabase
    .from("guias")
    .select("*", { count: "exact", head: true })
    .eq("project_id", projectId);
  const total = count ?? records.length;

  await supabase
    .from("projects")
    .update({ last_upload_at: new Date().toISOString(), last_file_name: fileName, row_count: total })
    .eq("id", projectId);

  return total;
}

/** Borra de verdad todas las guías de un proyecto (a diferencia de borrar una entrada del
 * historial, que solo quita el registro de auditoría). Es la única forma de dejar un proyecto
 * en cero: subir un archivo nunca borra lo que ya no está en él, solo agrega/actualiza. */
export async function clearProjectGuias(projectId: string): Promise<void> {
  const { error } = await supabase.from("guias").delete().eq("project_id", projectId);
  if (error) throw error;
  await supabase
    .from("projects")
    .update({ row_count: 0, last_upload_at: null, last_file_name: null })
    .eq("id", projectId);
}

export async function uploadProjectFile(
  projectId: string,
  file: File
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

  try {
    await upsertGuiasForProject(projectId, records, file.name);
  } catch {
    return { error: "No se pudieron guardar las guías de esta carga." };
  }

  return { importedRows: records.length, skippedRows: totalRows - records.length };
}
