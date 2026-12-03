import { NextRequest, NextResponse } from "next/server";
import { adminGuard, userGuard } from "@/lib/currentUser";
import { deleteSnapshot, listSnapshots } from "@/lib/snapshots";
import { updateProjectMeta } from "@/lib/projects";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const { id } = await params;
  const snapshots = (await listSnapshots(id)).sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ snapshots });
}

/** Borra el snapshot de un día puntual (ej. una carga vieja/de otra época) y recalcula el padrón "actual". */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await adminGuard();
  if (denied) return denied;
  const { id } = await params;
  const date = req.nextUrl.searchParams.get("date");
  if (!date) {
    return NextResponse.json({ error: "Falta el parámetro date" }, { status: 400 });
  }
  const { currentRowCount } = await deleteSnapshot(id, date);
  await updateProjectMeta(id, { rowCount: currentRowCount });
  const snapshots = (await listSnapshots(id)).sort((a, b) => b.date.localeCompare(a.date));
  return NextResponse.json({ snapshots, currentRowCount });
}
