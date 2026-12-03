import { NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { fetchLegalizacionData } from "@/lib/legalizacion";

/** Solo conteos — las listas completas de guías se piden aparte (ver /api/legalizacion/guides) para no mover payloads enormes. */
export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;

  const projects = await listProjects();
  const { guiasLegalizadasPorProyecto, coveredProjectIds, errores } = await fetchLegalizacionData(
    projects.map((p) => ({ key: p.id }))
  );

  const porProyecto = await Promise.all(
    projects.map(async (p) => {
      const records = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      const legalizadas = guiasLegalizadasPorProyecto.get(p.id) ?? new Map<string, string | null>();
      const cubierto = coveredProjectIds.has(p.id);
      let totalLegalizadas = 0;
      let totalFinalizadasSinLegalizar = 0;
      let totalSinLegalizar = 0;

      // Sin hoja de legalización asociada no hay forma de validar nada: no se cuenta
      // como "sin legalizar" (sería engañoso tratar "nunca lo revisamos" como "falta").
      if (cubierto) {
        for (const r of records) {
          if (legalizadas.has(r.guia)) {
            totalLegalizadas++;
            continue;
          }
          totalSinLegalizar++;
          if (r.completado) totalFinalizadasSinLegalizar++;
        }
      }

      return {
        id: p.id,
        name: p.name,
        totalGuias: records.length,
        totalLegalizadas,
        totalFinalizadasSinLegalizar,
        totalSinLegalizar,
        cubierto,
      };
    })
  );

  return NextResponse.json({ porProyecto, errores });
}
