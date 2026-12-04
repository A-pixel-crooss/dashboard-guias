import { NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { listAllComments, listValidadasKeys } from "@/lib/comments";
import { justificadaKeyFor } from "@/lib/report";
import { filterRecordsByScope, getCurrentScope } from "@/lib/scope";

export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;

  const scope = await getCurrentScope();
  const allProjects = await listProjects();
  const projects = scope
    ? allProjects.filter(
        (p) => scope.projectIds.has(p.id) || (scope.projectIds.size === 0 && scope.cities.size > 0)
      )
    : allProjects;

  const perProject = await Promise.all(
    projects.map(async (p) => {
      const stored = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      const records = filterRecordsByScope(scope, p.id, stored);
      const report = computeReport(records);
      const validadas = await listValidadasKeys([p.id]);
      const sinJustificar = records
        .filter((r) => !r.completado && !validadas.has(justificadaKeyFor({ guia: r.guia, proyectoId: p.id })))
        .map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id }));
      const abiertasMas2Dias = report.abiertasMas2Dias.map((r) => ({
        ...r,
        proyecto: p.name,
        proyectoId: p.id,
      }));
      // Los comentarios se guardan por proyecto, no vienen de `records` — hay que filtrarlos
      // aparte contra las guías que sí quedaron visibles para este alcance.
      const visibleGuias = new Set(records.map((r) => r.guia));
      const comments = (await listAllComments(p.id))
        .filter((c) => !scope || visibleGuias.has(c.guia))
        .map((c) => ({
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
