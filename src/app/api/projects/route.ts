import { NextRequest, NextResponse } from "next/server";
import { createProject, listProjects } from "@/lib/projects";
import { adminGuard, userGuard } from "@/lib/currentUser";
import { getCurrentScope } from "@/lib/scope";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";

export async function GET() {
  const denied = await userGuard();
  if (denied) return denied;
  const projects = await listProjects();

  const scope = await getCurrentScope();
  if (!scope) return NextResponse.json({ projects });

  // Si tiene proyectos fijos asignados, SOLO esos (la ciudad filtra adentro, no expande a
  // otros proyectos). Sin proyectos fijos, un proyecto se asoma si tiene guías en su ciudad.
  const visible = await Promise.all(
    projects.map(async (p) => {
      if (scope.projectIds.has(p.id)) return true;
      if (scope.projectIds.size > 0) return false;
      if (scope.cities.size === 0) return false;
      const records = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
      return records.some((r) => scope.cities.has(r.ciudad?.trim() ?? ""));
    })
  );
  const filtered = projects.filter((_, i) => visible[i]);
  return NextResponse.json({ projects: filtered });
}

export async function POST(req: NextRequest) {
  const denied = await adminGuard();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";
  const project = await createProject(name);
  return NextResponse.json({ project });
}
