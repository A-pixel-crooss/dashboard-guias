import { NextResponse } from "next/server";
import { listProjects } from "@/lib/projects";
import { computeUnifiedReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";

export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;
  const projects = await listProjects();
  const projectsRecords = await Promise.all(
    projects.map(async (p) => ({
      id: p.id,
      name: p.name,
      records: (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [],
    }))
  );

  const report = computeUnifiedReport(projectsRecords);
  return NextResponse.json({ report });
}
