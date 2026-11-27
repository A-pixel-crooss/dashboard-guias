import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { userGuard } from "@/lib/currentUser";
import { fetchLegalizacionData } from "@/lib/legalizacion";

/**
 * Mapa liviano guía -> fecha de legalización (o null) para un proyecto, sin volver a
 * mover los datos de las guías. Pensado para que cualquier tabla del dashboard pueda
 * marcar "legalizado"/"fecha de legalización" sin esperar el padrón completo.
 * Reutiliza el caché en memoria de fetchLegalizacionData (hasta 3 minutos).
 */
export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;

  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "Falta projectId" }, { status: 400 });
  }

  const projects = await listProjects();
  const { guiasLegalizadasPorProyecto } = await fetchLegalizacionData(
    projects.map((p) => ({ key: p.id, displayName: p.name }))
  );

  const legalizadas = guiasLegalizadasPorProyecto.get(projectId);
  const tags: Record<string, string | null> = {};
  if (legalizadas) {
    for (const [guia, fecha] of legalizadas.entries()) tags[guia] = fecha;
  }

  return NextResponse.json({ cubierto: !!legalizadas && legalizadas.size > 0, tags });
}
