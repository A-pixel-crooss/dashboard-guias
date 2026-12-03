import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeAvailableMonths, computeUnifiedReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { filterRecordsByDate, parseDateFilterFromSearchParams } from "@/lib/dateFilter";

export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;
  const filter = parseDateFilterFromSearchParams(req.nextUrl.searchParams);

  const projects = await listProjects();
  const allProjectsRecords = await Promise.all(
    projects.map(async (p) => ({
      id: p.id,
      name: p.name,
      records: (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [],
    }))
  );

  // Se calcula sobre el histórico completo (antes de filtrar), para que el filtro de mes
  // nunca ofrezca un mes que de verdad no tiene ninguna guía.
  const mesesDisponibles = computeAvailableMonths(allProjectsRecords.flatMap((p) => p.records));

  const projectsRecords = allProjectsRecords.map((p) => ({
    ...p,
    records: filterRecordsByDate(p.records, filter),
  }));
  const report = computeUnifiedReport(projectsRecords);
  return NextResponse.json({ report, mesesDisponibles });
}
