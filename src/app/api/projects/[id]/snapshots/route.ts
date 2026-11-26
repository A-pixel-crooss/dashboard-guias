import { NextResponse } from "next/server";
import { userGuard } from "@/lib/currentUser";
import { listSnapshots } from "@/lib/snapshots";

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
