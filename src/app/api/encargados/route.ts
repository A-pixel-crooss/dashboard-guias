import { NextResponse } from "next/server";
import { adminGuard } from "@/lib/currentUser";
import { listProjects } from "@/lib/projects";
import { listUsers } from "@/lib/users";
import { readJson, PATHS } from "@/lib/storage";
import type { GuiaRecord } from "@/lib/types";
import { computeEncargados } from "@/lib/encargados";
import { listJustificadasKeys } from "@/lib/comments";

/** Seguimiento por encargado: efectividad, novedades y alerta de SLA por usuario, según
 *  los proyectos/ciudades que tenga asignados (ver Configuración > Gestionar usuarios). */
export async function GET() {
  const denied = await adminGuard();
  if (denied) return denied;

  const [users, projects] = await Promise.all([listUsers(), listProjects()]);
  const projectsWithRecords = await Promise.all(
    projects.map(async (p) => ({
      id: p.id,
      name: p.name,
      records: (await readJson<GuiaRecord[]>(PATHS.projectData(p.id))) ?? [],
    }))
  );

  const justificadas = await listJustificadasKeys(projects.map((p) => p.id));
  const encargados = computeEncargados(users, projectsWithRecords, justificadas);
  return NextResponse.json({ encargados });
}
