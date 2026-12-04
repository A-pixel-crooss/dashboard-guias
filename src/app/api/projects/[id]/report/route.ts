import { NextRequest, NextResponse } from "next/server";
import { getProject } from "@/lib/projects";
import { computeReport } from "@/lib/report";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { userGuard } from "@/lib/currentUser";
import { canAccessProject, filterRecordsByScope, getCurrentScope } from "@/lib/scope";
import { listJustificadasKeys } from "@/lib/comments";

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

  const scope = await getCurrentScope();
  if (scope && !canAccessProject(scope, id)) {
    return NextResponse.json({ error: "No tienes acceso a este proyecto" }, { status: 403 });
  }

  const all = (await readJson<GuiaRecord[]>(PATHS.projectData(id))) ?? [];
  const records = filterRecordsByScope(scope, id, all);
  const justificadas = await listJustificadasKeys([id]);
  const report = computeReport(
    records.map((r) => ({ ...r, proyectoId: id })),
    new Date(),
    justificadas
  );

  return NextResponse.json({ project, report });
}
