import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { userGuard } from "@/lib/currentUser";
import { fetchLegalizacionData } from "@/lib/legalizacion";

interface MatchItem {
  projectId: string;
  guia: string;
}

/**
 * Resuelve legalizado/fecha para un lote puntual de (proyecto, guía) — pensado para que
 * cualquier tabla pida solo lo que tiene en pantalla, en una sola consulta por carga de
 * página, sin mover el padrón histórico completo de cada proyecto.
 */
export async function POST(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;

  const body = await req.json().catch(() => null);
  const items = Array.isArray(body?.items) ? (body.items as MatchItem[]) : null;
  if (!items) {
    return NextResponse.json({ error: "Falta items" }, { status: 400 });
  }

  const projects = await listProjects();
  const { guiasLegalizadasPorProyecto, errores } = await fetchLegalizacionData(
    projects.map((p) => ({ key: p.id, displayName: p.name }))
  );

  const coveredProjectIds = Array.from(guiasLegalizadasPorProyecto.entries())
    .filter(([, m]) => m.size > 0)
    .map(([id]) => id);

  const tags: Record<string, string | null> = {};
  for (const { projectId, guia } of items) {
    if (!projectId || !guia) continue;
    const map = guiasLegalizadasPorProyecto.get(projectId);
    if (map?.has(guia)) tags[`${projectId}:${guia}`] = map.get(guia) ?? null;
  }

  return NextResponse.json({ tags, coveredProjectIds, errores });
}
