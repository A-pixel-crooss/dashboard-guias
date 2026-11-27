import { NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { countCommentsByGuia, listAllComments } from "@/lib/comments";

export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;

  const projects = await listProjects();

  const perProject = await Promise.all(
    projects.map(async (p) => {
      const records = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      const report = computeReport(records);
      const counts = await countCommentsByGuia(p.id);
      const sinJustificar = records
        .filter((r) => !r.completado && !counts[r.guia])
        .map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id }));
      const abiertasMas2Dias = report.abiertasMas2Dias.map((r) => ({
        ...r,
        proyecto: p.name,
        proyectoId: p.id,
      }));
      const comments = (await listAllComments(p.id)).map((c) => ({
        ...c,
        resolved: c.resolved ?? false,
        proyecto: p.name,
        proyectoId: p.id,
      }));
      return {
        id: p.id,
        name: p.name,
        totalAbiertasMas2Dias: report.totalAbiertasMas2Dias,
        totalSinJustificar: sinJustificar.length,
        abiertasMas2Dias,
        sinJustificar,
        comments,
      };
    })
  );

  const porProyecto = perProject.map((p) => ({
    id: p.id,
    name: p.name,
    totalAbiertasMas2Dias: p.totalAbiertasMas2Dias,
    totalSinJustificar: p.totalSinJustificar,
  }));
  const abiertasMas2Dias = perProject.flatMap((p) => p.abiertasMas2Dias);
  const sinJustificar = perProject.flatMap((p) => p.sinJustificar);
  const comments = perProject
    .flatMap((p) => p.comments)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({ porProyecto, abiertasMas2Dias, sinJustificar, comments });
}
