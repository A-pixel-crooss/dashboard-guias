import { NextRequest, NextResponse } from "next/server";
import { setCommentResolved } from "@/lib/comments";
import { requireUser, userGuard } from "@/lib/currentUser";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const user = await requireUser();
  const { id, commentId } = await params;
  const body = await req.json().catch(() => ({}));

  if (typeof body.resolved !== "boolean") {
    return NextResponse.json({ error: "Falta el campo 'resolved'" }, { status: 400 });
  }

  try {
    const comment = await setCommentResolved(id, commentId, body.resolved, user.email);
    return NextResponse.json({ comment });
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo actualizar el comentario";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
