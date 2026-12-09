import { supabase } from "./client";
import type { GuiaRow } from "./mappers";

/** Fila cruda guardada en `snapshots.rows` (mismas columnas que la tabla `guias`, sin project_id/id). */
export type SnapshotGuiaRow = Omit<GuiaRow, "project_id">;

function mergeByGuia(base: SnapshotGuiaRow[], overrides: SnapshotGuiaRow[]): SnapshotGuiaRow[] {
  const byGuia = new Map(base.map((r) => [r.guia, r]));
  for (const r of overrides) byGuia.set(r.guia, r);
  return Array.from(byGuia.values());
}

/**
 * Recalcula el padrón "actual" de un proyecto combinando TODOS sus snapshots por guía (el más
 * reciente gana por guía, sin perder las que no vinieron en la última carga) y lo reemplaza en
 * la tabla `guias`. Espejo de `computeMergedCurrent`/`saveSnapshot` de src/lib/snapshots.ts.
 */
export async function recomputeAndSaveProjectGuias(projectId: string): Promise<number> {
  const { data: snapshots, error } = await supabase
    .from("snapshots")
    .select("snapshot_date, rows")
    .eq("project_id", projectId)
    .order("snapshot_date", { ascending: true });
  if (error) throw error;

  let merged: SnapshotGuiaRow[] = [];
  for (const s of snapshots ?? []) {
    merged = mergeByGuia(merged, (s.rows as SnapshotGuiaRow[]) ?? []);
  }

  const { error: delErr } = await supabase.from("guias").delete().eq("project_id", projectId);
  if (delErr) throw delErr;

  // Insertar en bloques: un solo .insert() con varios miles de filas puede fallar (timeout o
  // límite del request) sin que el error se note si no se revisa con cuidado — pasó de verdad
  // con Colsubsidio (17364 filas) en la primera carga maestra real.
  const CHUNK_SIZE = 2000;
  const rows = merged.map((r) => ({ ...r, project_id: projectId }));
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const { error: insErr } = await supabase.from("guias").insert(chunk);
    if (insErr) throw insErr;
  }

  await supabase
    .from("projects")
    .update({ row_count: merged.length })
    .eq("id", projectId);

  return merged.length;
}
