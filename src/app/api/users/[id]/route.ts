import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/currentUser";
import { deleteUser, updateUserPassword, updateUserRole } from "@/lib/users";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  try {
    if (typeof body.password === "string" && body.password) {
      if (body.password.length < 8) {
        return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres" }, { status: 400 });
      }
      await updateUserPassword(id, body.password);
    }
    if (body.role === "admin" || body.role === "viewer") {
      await updateUserRole(id, body.role);
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo actualizar el usuario";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdmin().catch((e) => {
    if (e instanceof AuthError) return null;
    throw e;
  });
  if (!admin) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  const { id } = await params;
  if (id === admin.userId) {
    return NextResponse.json({ error: "No puedes eliminar tu propia cuenta" }, { status: 400 });
  }
  await deleteUser(id);
  return NextResponse.json({ ok: true });
}
