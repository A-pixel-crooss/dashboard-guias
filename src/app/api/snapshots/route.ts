import { NextResponse } from "next/server";
import { adminGuard } from "@/lib/currentUser";
import { listProjects } from "@/lib/projects";
import { listSnapshots } from "@/lib/snapshots";

/** Historial de cargas de TODOS los proyectos en una sola lista, para no tener que
 *  entrar proyecto por proyecto a buscar una fecha vieja/de otra época. */
export async function GET() {
  const denied = await adminGuard();
  if (denied) return denied;

  const projects = await listProjects();
  const porProyecto = await Promise.all(
    projects.map(async (p) => ({
      id: p.id,
      name: p.name,
      snapshots: await listSnapshots(p.id),
    }))
  );

  return NextResponse.json({ porProyecto });
}
