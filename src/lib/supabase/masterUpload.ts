import { supabase } from "./client";
import { recomputeAndSaveProjectGuias, type SnapshotGuiaRow } from "./snapshots";
import { ingestWorkbookBrowser } from "@/lib/excelIngest";
import type { GuiaRecord } from "@/lib/types";

const MAX_BYTES = 20 * 1024 * 1024;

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
 * Sube el Excel maestro (todas las hojas/proyectos mezclados) directo desde el navegador:
 * separa las filas por perfil de proyecto (ver profiles.ts), guarda un snapshot del día para
 * cada proyecto que coincida con un `profile_key` existente en la tabla `projects`, y recalcula
 * el padrón actual de cada uno. Los proyectos sin `profile_key` configurado, o perfiles sin
 * ningún proyecto correspondiente, se omiten en silencio (igual que la ruta de servidor vieja).
 */
export async function uploadMasterFile(
  file: File,
  date: string
): Promise<{
  error?: string;
  perProject?: { name: string; rowCount: number }[];
  failed?: { name: string; reason: string }[];
  sheetsIgnored?: string[];
}> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: "El archivo debe ser .xlsx" };
  }
  if (file.size > MAX_BYTES) {
    return { error: `El archivo es muy grande (máx. ${MAX_BYTES / (1024 * 1024)}MB).` };
  }

  let summary: Awaited<ReturnType<typeof ingestWorkbookBrowser>>;
  try {
    summary = await ingestWorkbookBrowser(file);
  } catch {
    return { error: "No se pudo leer el archivo. Verifica que sea un .xlsx válido." };
  }

  const algunaHojaReconocida = summary.sheetsSeen.some((s) => !summary.sheetsIgnored.includes(s));
  if (summary.sheetsSeen.length > 0 && !algunaHojaReconocida) {
    return {
      error: `Ninguna hoja del archivo coincide con un proyecto conocido (hojas encontradas: ${summary.sheetsSeen.join(", ")}). No se guardó nada para no borrar los datos actuales.`,
    };
  }

  const { data: projectRows } = await supabase.from("projects").select("id, name, profile_key");
  const projectByKey = new Map((projectRows ?? []).filter((p) => p.profile_key).map((p) => [p.profile_key as string, p]));

  const snapshotDate = normalizeDate(date);
  const perProject: { name: string; rowCount: number }[] = [];
  const failed: { name: string; reason: string }[] = [];

  for (const r of summary.results) {
    const project = projectByKey.get(r.key);
    if (!project) continue;

    try {
      const rows = r.records.map(toRow);
      const { error: snapErr } = await supabase
        .from("snapshots")
        .upsert(
          { project_id: project.id, snapshot_date: snapshotDate, file_name: file.name, row_count: rows.length, rows },
          { onConflict: "project_id,snapshot_date" }
        );
      if (snapErr) throw new Error(snapErr.message);

      const finalCount = await recomputeAndSaveProjectGuias(project.id);
      await supabase
        .from("projects")
        .update({ last_upload_at: new Date().toISOString(), last_file_name: file.name, row_count: finalCount })
        .eq("id", project.id);

      perProject.push({ name: project.name, rowCount: r.records.length });
    } catch (e) {
      failed.push({ name: project.name, reason: e instanceof Error ? e.message : "Error desconocido" });
    }
  }

  return { perProject, failed, sheetsIgnored: summary.sheetsIgnored };
}
