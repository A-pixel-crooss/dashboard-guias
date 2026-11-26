import { NextRequest, NextResponse } from "next/server";
import { userGuard } from "@/lib/currentUser";
import { readJson, PATHS } from "@/lib/storage";
import { canonicalEstado } from "@/lib/estadoNormalize";
import type { GuiaRecord } from "@/lib/types";

/** Devuelve guías del proyecto filtradas por estado y/o mes (YYYY-MM), para drill-downs. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await userGuard();
  if (denied) return denied;
  const { id } = await params;

  const estado = req.nextUrl.searchParams.get("estado");
  const month = req.nextUrl.searchParams.get("month");

  const records = (await readJson<GuiaRecord[]>(PATHS.projectData(id))) ?? [];
  let filtered = records;
  if (estado) {
    filtered = filtered.filter((r) => canonicalEstado(r.estado) === estado);
  }
  if (month) {
    filtered = filtered.filter((r) => {
      const d = r.fecha ?? r.fechaCreacion;
      return !!d && d.slice(0, 7) === month;
    });
  }

  return NextResponse.json({ records: filtered });
}
