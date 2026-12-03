import { readJson, PATHS } from "./storage";
import type { GuiaRecord } from "./types";

export interface LegalizacionData {
  /** projectId -> (guía legalizada -> fecha de legalización ISO, o null si el archivo no trae fecha). */
  guiasLegalizadasPorProyecto: Map<string, Map<string, string | null>>;
  /** Proyectos cuyo snapshot vigente trae el dato de legalización embebido (columna "Se legalizó?"). */
  coveredProjectIds: Set<string>;
  errores: string[];
}

/**
 * Desde noviembre 2026 el archivo subido trae por cada guía si está legalizada y su fecha
 * (columnas "Se legalizó?" / "Fecha de legalización"), así que ya no hace falta cruzar en
 * vivo contra las hojas de Google Sheets de los coordinadores: se lee directo del snapshot
 * vigente de cada proyecto.
 */
export async function fetchLegalizacionData(
  projects: { key: string }[]
): Promise<LegalizacionData> {
  const guiasLegalizadasPorProyecto = new Map<string, Map<string, string | null>>();
  const coveredProjectIds = new Set<string>();

  await Promise.all(
    projects.map(async (p) => {
      const records = (await readJson<GuiaRecord[]>(PATHS.projectData(p.key))) ?? [];
      if (!records.some((r) => typeof r.legalizado === "boolean")) return;
      coveredProjectIds.add(p.key);
      const map = new Map<string, string | null>();
      for (const r of records) {
        if (r.legalizado) map.set(r.guia, r.fechaLegalizacion ?? null);
      }
      guiasLegalizadasPorProyecto.set(p.key, map);
    })
  );

  return { guiasLegalizadasPorProyecto, coveredProjectIds, errores: [] };
}
