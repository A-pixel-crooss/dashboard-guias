import { readJson, writeJson, deleteJson, PATHS } from "./storage";
import type { GuiaRecord } from "./types";

export interface SnapshotMeta {
  date: string; // YYYY-MM-DD
  uploadedAt: string;
  fileName: string;
  rowCount: number;
}

/** Valida y normaliza una fecha YYYY-MM-DD; si no es válida, devuelve la fecha de hoy. */
export function normalizeDate(value: unknown): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const d = new Date(`${value}T00:00:00`);
    if (!isNaN(d.getTime())) return value;
  }
  return new Date().toISOString().slice(0, 10);
}

export async function listSnapshots(projectId: string): Promise<SnapshotMeta[]> {
  return (await readJson<SnapshotMeta[]>(PATHS.snapshotIndex(projectId))) ?? [];
}

/**
 * Combina todos los snapshots de un proyecto en un solo padrón por guía: cada guía toma
 * el registro de su snapshot con fecha más reciente (si cambió de estado, se refleja),
 * y una guía que no aparezca en el snapshot más nuevo simplemente se conserva tal como
 * quedó en el snapshot anterior — no desaparece por no estar en la última carga.
 */
async function computeMergedCurrent(projectId: string): Promise<GuiaRecord[]> {
  const snapshots = await listSnapshots(projectId); // ya viene ordenado por fecha ascendente
  let merged: GuiaRecord[] = [];
  for (const s of snapshots) {
    const records = (await readJson<GuiaRecord[]>(PATHS.snapshotData(projectId, s.date))) ?? [];
    merged = mergeByGuia(merged, records);
  }
  return merged;
}

/**
 * Guarda una carga como snapshot de un día específico (sin borrar los demás días).
 * Si ese día ya se había subido, lo reemplaza (corrección) — ese reemplazo es completo,
 * sobre ese día puntual. Los datos "actuales" del proyecto son el resultado de combinar
 * TODOS los snapshots por guía (ver computeMergedCurrent): una carga nueva agrega las
 * guías que no existían y actualiza las que cambiaron, sin borrar las demás.
 */
export async function saveSnapshot(
  projectId: string,
  date: string,
  fileName: string,
  records: GuiaRecord[]
): Promise<{ meta: SnapshotMeta; latest: SnapshotMeta; currentRowCount: number }> {
  await writeJson(PATHS.snapshotData(projectId, date), records);

  const snapshots = await listSnapshots(projectId);
  const meta: SnapshotMeta = {
    date,
    uploadedAt: new Date().toISOString(),
    fileName,
    rowCount: records.length,
  };
  const idx = snapshots.findIndex((s) => s.date === date);
  if (idx >= 0) snapshots[idx] = meta;
  else snapshots.push(meta);
  snapshots.sort((a, b) => a.date.localeCompare(b.date));
  await writeJson(PATHS.snapshotIndex(projectId), snapshots);

  const latest = snapshots[snapshots.length - 1];

  // Caso normal: esta carga es la fecha más reciente (o la única). Alcanza con sumar sus
  // guías sobre lo que ya había "actual" — evita releer todo el historial en cada carga.
  // Caso corrección: se corrige un día que no es el más reciente; para no pisar con datos
  // viejos una guía que ya avanzó en un snapshot posterior, se recalcula todo por fecha.
  const esCargaMasReciente = latest.date === date;
  const merged = esCargaMasReciente
    ? mergeByGuia(
        (await readJson<GuiaRecord[]>(PATHS.projectData(projectId))) ?? [],
        records
      )
    : await computeMergedCurrent(projectId);
  await writeJson(PATHS.projectData(projectId), merged);

  return { meta, latest, currentRowCount: merged.length };
}

function mergeByGuia(base: GuiaRecord[], overrides: GuiaRecord[]): GuiaRecord[] {
  const byGuia = new Map(base.map((r) => [r.guia, r]));
  for (const r of overrides) byGuia.set(r.guia, r);
  return Array.from(byGuia.values());
}

/**
 * Borra el snapshot de un día puntual (ej. una carga vieja/de prueba que quedó mezclada
 * en el historial) y recalcula el padrón "actual" combinando lo que queda. Útil para
 * sacar datos de otra época que no deberían seguir apareciendo en el padrón combinado.
 */
export async function deleteSnapshot(projectId: string, date: string): Promise<{ currentRowCount: number }> {
  const snapshots = await listSnapshots(projectId);
  const remaining = snapshots.filter((s) => s.date !== date);
  await writeJson(PATHS.snapshotIndex(projectId), remaining);
  await deleteJson(PATHS.snapshotData(projectId, date));

  const merged = remaining.length > 0 ? await computeMergedCurrent(projectId) : [];
  await writeJson(PATHS.projectData(projectId), merged);

  return { currentRowCount: merged.length };
}
