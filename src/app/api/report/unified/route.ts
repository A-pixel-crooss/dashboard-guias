import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeAvailableMonths, computeUnifiedReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { filterRecordsByDate, parseDateFilterFromSearchParams } from "@/lib/dateFilter";
import { filterRecordsByScope, getCurrentScope } from "@/lib/scope";
import { listJustificadasKeys } from "@/lib/comments";

export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;
  const filter = parseDateFilterFromSearchParams(req.nextUrl.searchParams);
  const scope = await getCurrentScope();

  const projects = await listProjects();
  const scopedProjectsRecords = await Promise.all(
    projects.map(async (p) => {
      const stored = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      return { id: p.id, name: p.name, records: filterRecordsByScope(scope, p.id, stored) };
    })
  );
  // Un proyecto que no está asignado directamente y no tiene ninguna guía en las ciudades
  // asignadas no debería ni aparecer en la comparativa — no es que esté "vacío", es que no
  // aplica para este usuario.
  const allProjectsRecords = scope
    ? scopedProjectsRecords.filter((p) => scope.projectIds.has(p.id) || p.records.length > 0)
    : scopedProjectsRecords;

  // Se calcula sobre el histórico completo (antes de filtrar), para que el filtro de mes
  // nunca ofrezca un mes que de verdad no tiene ninguna guía.
  const mesesDisponibles = computeAvailableMonths(allProjectsRecords.flatMap((p) => p.records));

  const projectsRecords = allProjectsRecords.map((p) => ({
    ...p,
    records: filterRecordsByDate(p.records, filter),
  }));
  const justificadas = await listJustificadasKeys(allProjectsRecords.map((p) => p.id));
  const report = computeUnifiedReport(projectsRecords, new Date(), justificadas);
  return NextResponse.json({ report, mesesDisponibles });
}
