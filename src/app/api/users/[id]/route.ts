import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/currentUser";
import { deleteUser, updateUserPassword, updateUserProfile } from "@/lib/users";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let admin;
  try {
    admin = await requireAdmin();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const { id } = await params;
  const body = await req.json().catch(() => ({}));

  if (id === admin.userId && (body.active === false || body.role === "viewer")) {
    return NextResponse.json({ error: "No puedes inactivarte ni quitarte el rol de administrador" }, { status: 400 });
  }

  try {
    if (typeof body.password === "string" && body.password) {
      if (body.password.length < 8) {
        return NextResponse.json({ error: "La contraseña debe tener al menos 8 caracteres" }, { status: 400 });
      }
      await updateUserPassword(id, body.password);
    }
    const profilePatch: {
      name?: string;
      email?: string;
      role?: "admin" | "viewer";
      active?: boolean;
      assignedProjectIds?: string[];
      assignedCities?: string[];
    } = {};
    if (typeof body.name === "string") profilePatch.name = body.name;
    if (typeof body.email === "string" && body.email) profilePatch.email = body.email;
    if (body.role === "admin" || body.role === "viewer") profilePatch.role = body.role;
    if (typeof body.active === "boolean") profilePatch.active = body.active;
    if (Array.isArray(body.assignedProjectIds)) {
      profilePatch.assignedProjectIds = body.assignedProjectIds.filter((x: unknown) => typeof x === "string");
    }
    if (Array.isArray(body.assignedCities)) {
      profilePatch.assignedCities = body.assignedCities.filter((x: unknown) => typeof x === "string");
    }
    if (Object.keys(profilePatch).length > 0) {
      await updateUserProfile(id, profilePatch);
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
