import { NextRequest, NextResponse } from "next/server";
import { getProject } from "@/lib/projects";
import { computeReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const { id } = await params;
  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
  }

  const records = (await readJson<GuiaRecord[]>(PATHS.projectData(id))) ?? [];
  const report = computeReport(records);

  return NextResponse.json({ project, report });
}
