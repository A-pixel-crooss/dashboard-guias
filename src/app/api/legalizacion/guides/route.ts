import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { fetchLegalizacionData } from "@/lib/legalizacion";

const MAX_RECORDS = 3000;
const VALID_FILTERS = ["finalizadasSinLegalizar", "sinLegalizar", "todas"] as const;
type Filter = (typeof VALID_FILTERS)[number];

/** Lista de guías para un drill-down puntual, cada una marcada con "legalizado". */
export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;

  const filter = req.nextUrl.searchParams.get("filter") as Filter | null;
  const projectId = req.nextUrl.searchParams.get("projectId");
  if (!filter || !VALID_FILTERS.includes(filter)) {
    return NextResponse.json({ error: "filter inválido" }, { status: 400 });
  }

  const allProjects = await listProjects();
  const projects = projectId ? allProjects.filter((p) => p.id === projectId) : allProjects;
  const { guiasLegalizadasPorProyecto, coveredProjectIds } = await fetchLegalizacionData(
    allProjects.map((p) => ({ key: p.id }))
  );

  const records: (GuiaRecord & {
    proyecto: string;
    proyectoId: string;
    legalizado: boolean;
    fechaLegalizacion: string | null;
  })[] = [];
  let total = 0;
  for (const p of projects) {
    // Sin dato de legalización embebido no hay nada que validar para este proyecto.
    if (!coveredProjectIds.has(p.id)) continue;
    const legalizadas = guiasLegalizadasPorProyecto.get(p.id) ?? new Map<string, string | null>();
    const projectRecords = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
    for (const r of projectRecords) {
      const legalizado = legalizadas.has(r.guia);
      if (filter === "sinLegalizar" && legalizado) continue;
      if (filter === "finalizadasSinLegalizar" && (legalizado || !r.completado)) continue;
      total++;
      if (records.length < MAX_RECORDS) {
        records.push({
          ...r,
          proyecto: p.name,
          proyectoId: p.id,
          legalizado,
          fechaLegalizacion: legalizadas.get(r.guia) ?? null,
        });
      }
    }
  }

  return NextResponse.json({ records, total, truncated: total > records.length });
}
