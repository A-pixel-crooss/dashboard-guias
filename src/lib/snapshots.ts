import { readJson, writeJson, PATHS } from "./storage";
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
 * Guarda una carga como snapshot de un día específico (sin borrar los demás días).
 * Si ese día ya se había subido, lo reemplaza (corrección). Los datos "actuales" del
 * proyecto siempre reflejan el snapshot cronológicamente más reciente, sin importar
 * el orden en que se suban o corrijan los días.
 */
export async function saveSnapshot(
  projectId: string,
  date: string,
  fileName: string,
  records: GuiaRecord[]
): Promise<{ meta: SnapshotMeta; latest: SnapshotMeta }> {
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
  if (latest.date === date) {
    await writeJson(PATHS.projectData(projectId), records);
  } else {
    const latestRecords = (await readJson<GuiaRecord[]>(PATHS.snapshotData(projectId, latest.date))) ?? [];
    await writeJson(PATHS.projectData(projectId), latestRecords);
  }

  return { meta, latest };
}
