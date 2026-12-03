import { NextRequest, NextResponse } from "next/server";
import { userGuard } from "@/lib/currentUser";
import { listProjects } from "@/lib/projects";
import { readJson, PATHS } from "@/lib/storage";
import { canonicalEstado } from "@/lib/estadoNormalize";
import type { GuiaRecord } from "@/lib/types";
import { filterRecordsByScope, getCurrentScope } from "@/lib/scope";

/** Igual que /api/projects/[id]/guides, pero cruzando TODOS los proyectos — para el
 *  drill-down al hacer clic en una barra desde la pestaña General (no hay un solo proyecto). */
export async function GET(req: NextRequest) {
  const denied = await userGuard();
  if (denied) return denied;

  const estado = req.nextUrl.searchParams.get("estado");
  const month = req.nextUrl.searchParams.get("month");
  const scope = await getCurrentScope();

  const projects = await listProjects();
  const records: (GuiaRecord & { proyecto: string; proyectoId: string })[] = [];
  for (const p of projects) {
    const stored = (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [];
    const projectRecords = filterRecordsByScope(scope, p.id, stored);
    for (const r of projectRecords) {
      if (estado && canonicalEstado(r.estado) !== estado) continue;
      if (month) {
        const d = r.fecha ?? r.fechaCreacion;
        if (!d || d.slice(0, 7) !== month) continue;
      }
      records.push({ ...r, proyecto: p.name, proyectoId: p.id });
    }
  }

  return NextResponse.json({ records });
}
