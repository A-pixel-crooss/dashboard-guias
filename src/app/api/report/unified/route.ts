import { NextRequest, NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeUnifiedReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { filterRecordsByDate, parseDateFilterFromSearchParams } from "@/lib/dateFilter";

export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;
  const filter = parseDateFilterFromSearchParams(req.nextUrl.searchParams);

  const projects = await listProjects();
  const projectsRecords = await Promise.all(
    projects.map(async (p) => {
      const records = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      return { id: p.id, name: p.name, records: filterRecordsByDate(records, filter) };
    })
  );

  const report = computeUnifiedReport(projectsRecords);
  return NextResponse.json({ report });
}
