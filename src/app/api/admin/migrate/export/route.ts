import { NextRequest, NextResponse } from "next/server";
import { adminGuard } from "@/lib/currentUser";
import { readJson, PATHS } from "@/lib/storage";
import type { ProjectMeta, GuiaRecord } from "@/lib/types";
import type { UserRecord } from "@/lib/users";
import type { CommentRecord } from "@/lib/comments";

/**
 * Herramienta temporal de migración entre cuentas de Vercel (ver conversación de diciembre
 * 2026): expone lo mismo que ya lee el dashboard, pero sin pasar por el storage bloqueado del
 * cliente — se llama una sola vez por pieza (meta, o un proyecto a la vez) para no superar el
 * límite de tamaño de respuesta. Borrar esta carpeta (admin/migrate) una vez termine la migración.
 */
function checkSecret(req: NextRequest): NextResponse | null {
  const secret = req.nextUrl.searchParams.get("secret");
  if (!process.env.MIGRATION_SECRET || secret !== process.env.MIGRATION_SECRET) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  return null;
}

export async function GET(req: NextRequest) {
  const secretDenied = checkSecret(req);
  if (secretDenied) return secretDenied;
  const denied = await adminGuard();
  if (denied) return denied;

  const what = req.nextUrl.searchParams.get("what");

  if (what === "meta") {
    const config = (await readJson<ProjectMeta[]>(PATHS.config)) ?? [];
    const users = (await readJson<UserRecord[]>(PATHS.users)) ?? [];
    const lastIngest = await readJson<unknown>(PATHS.lastIngest);
    return NextResponse.json({ config, users, lastIngest });
  }

  if (what === "project") {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });
    const data = (await readJson<GuiaRecord[]>(PATHS.projectData(id))) ?? [];
    const comments = (await readJson<CommentRecord[]>(PATHS.comments(id))) ?? [];
    return NextResponse.json({ data, comments });
  }

  return NextResponse.json({ error: "Falta 'what' = meta | project" }, { status: 400 });
}
