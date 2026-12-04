import { NextRequest, NextResponse } from "next/server";
import { addCommentBulk } from "@/lib/comments";
import { requireUser, userGuard } from "@/lib/currentUser";

/** Agrega la misma justificación a varias guías del proyecto de una sola vez. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const user = await requireUser();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const guias = Array.isArray(body.guias)
    ? body.guias.filter((g: unknown): g is string => typeof g === "string" && g.length > 0)
    : [];
  const text = typeof body.text === "string" ? body.text : "";

  if (guias.length === 0 || !text.trim()) {
    return NextResponse.json({ error: "Falta al menos una guía o el texto del comentario" }, { status: 400 });
  }

  const comments = await addCommentBulk(id, guias, {
    userId: user.userId,
    userName: user.email,
    text,
  });
  return NextResponse.json({ comments });
}
