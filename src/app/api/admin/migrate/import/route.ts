import { NextRequest, NextResponse } from "next/server";
import { writeJson, PATHS } from "@/lib/storage";
import { countUsers } from "@/lib/users";

/** Contraparte de admin/migrate/export — ver ese archivo. Sin adminGuard a propósito: en el
 *  sitio nuevo todavía no existe ningún usuario para autenticar, así que la única protección
 *  es el secreto compartido (MIGRATION_SECRET) + el candado de "solo si está vacío". */
export async function POST(req: NextRequest) {
  const secret = req.nextUrl.searchParams.get("secret");
  if (!process.env.MIGRATION_SECRET || secret !== process.env.MIGRATION_SECRET) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const what = req.nextUrl.searchParams.get("what");
  const force = req.nextUrl.searchParams.get("force") === "true";

  if (what === "meta") {
    const existing = await countUsers();
    if (existing > 0 && !force) {
      return NextResponse.json(
        { error: "Este sitio ya tiene usuarios — agrega &force=true si de verdad quieres sobrescribirlos" },
        { status: 409 }
      );
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
    }
    const { config, users, lastIngest } = body as { config?: unknown; users?: unknown; lastIngest?: unknown };
    if (Array.isArray(config)) await writeJson(PATHS.config, config);
    if (Array.isArray(users)) await writeJson(PATHS.users, users);
    if (lastIngest !== undefined && lastIngest !== null) await writeJson(PATHS.lastIngest, lastIngest);
    return NextResponse.json({ ok: true });
  }

  if (what === "project") {
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Falta id" }, { status: 400 });
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
    }
    const { data, comments } = body as { data?: unknown; comments?: unknown };
    if (Array.isArray(data)) await writeJson(PATHS.projectData(id), data);
    if (Array.isArray(comments)) await writeJson(PATHS.comments(id), comments);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Falta 'what' = meta | project" }, { status: 400 });
}
