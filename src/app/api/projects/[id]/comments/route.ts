import { NextRequest, NextResponse } from "next/server";
import { addComment, listCommentsByGuia, listCommentsForGuia } from "@/lib/comments";
import { requireUser, userGuard } from "@/lib/currentUser";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const { id } = await params;
  const guia = req.nextUrl.searchParams.get("guia");

  if (guia) {
    const comments = await listCommentsForGuia(id, guia);
    return NextResponse.json({ comments });
  }
  const byGuia = await listCommentsByGuia(id);
  const counts: Record<string, number> = {};
  for (const [g, list] of Object.entries(byGuia)) counts[g] = list.length;
  return NextResponse.json({ counts, byGuia });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const user = await requireUser();
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const guia = typeof body.guia === "string" ? body.guia : "";
  const text = typeof body.text === "string" ? body.text : "";

  if (!guia || !text.trim()) {
    return NextResponse.json({ error: "Falta la guía o el texto del comentario" }, { status: 400 });
  }

  const comment = await addComment(id, {
    guia,
    userId: user.userId,
    userName: user.email,
    text,
  });
  return NextResponse.json({ comment });
}
