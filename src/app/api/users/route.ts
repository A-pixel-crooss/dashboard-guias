import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, AuthError } from "@/lib/currentUser";
import { countUsers, createUser, listUsers } from "@/lib/users";

export async function GET() {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
    throw e;
  }
  const users = await listUsers();
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const existing = await countUsers();

  // El primer usuario del sistema se crea sin sesión (bootstrap del admin inicial).
  if (existing > 0) {
    try {
      await requireAdmin();
    } catch (e) {
      if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: e.status });
      throw e;
    }
  }

  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email : "";
  const name = typeof body.name === "string" ? body.name : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role === "viewer" ? "viewer" : "admin";
  const assignedProjectIds = Array.isArray(body.assignedProjectIds)
    ? body.assignedProjectIds.filter((x: unknown) => typeof x === "string")
    : [];
  const assignedCities = Array.isArray(body.assignedCities)
    ? body.assignedCities.filter((x: unknown) => typeof x === "string")
    : [];

  if (!email.trim() || password.length < 8) {
    return NextResponse.json(
      { error: "Correo obligatorio y contraseña de al menos 8 caracteres" },
      { status: 400 }
    );
  }

  try {
    const user = await createUser({
      email,
      name,
      password,
      role: existing === 0 ? "admin" : role,
      assignedProjectIds,
      assignedCities,
    });
    return NextResponse.json({ user });
  } catch (e) {
    const message = e instanceof Error ? e.message : "No se pudo crear el usuario";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
