import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { fetchLegalizacionData } from "@/lib/legalizacion";

const MAX_RECORDS = 3000;

/** Lista de guías para un drill-down puntual (finalizadas sin legalizar / todas sin legalizar). */
export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;

  const filter = req.nextUrl.searchParams.get("filter");
  const projectId = req.nextUrl.searchParams.get("projectId");
  if (filter !== "finalizadasSinLegalizar" && filter !== "sinLegalizar") {
    return NextResponse.json({ error: "filter inválido" }, { status: 400 });
  }

  const allProjects = await listProjects();
  const projects = projectId ? allProjects.filter((p) => p.id === projectId) : allProjects;
  const { guiasLegalizadasPorProyecto } = await fetchLegalizacionData(
    allProjects.map((p) => ({ key: p.id, displayName: p.name }))
  );

  const records: (GuiaRecord & { proyecto: string; proyectoId: string })[] = [];
  let total = 0;
  for (const p of projects) {
    const legalizadas = guiasLegalizadasPorProyecto.get(p.id) ?? new Set<string>();
    // Sin hoja de legalización asociada no hay nada que validar para este proyecto.
    if (legalizadas.size === 0) continue;
    const projectRecords = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
    for (const r of projectRecords) {
      if (legalizadas.has(r.guia)) continue;
      if (filter === "finalizadasSinLegalizar" && !r.completado) continue;
      total++;
      if (records.length < MAX_RECORDS) records.push({ ...r, proyecto: p.name, proyectoId: p.id });
    }
  }

  return NextResponse.json({ records, total, truncated: total > records.length });
}
