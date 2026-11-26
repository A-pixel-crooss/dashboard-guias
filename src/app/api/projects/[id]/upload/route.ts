import { NextRequest, NextResponse } from "next/server";
import { decodeFileBuffer, parseCsvText } from "@/lib/parse";
import { getProject, updateProjectMeta } from "@/lib/projects";
import { adminGuard } from "@/lib/currentUser";
import { normalizeDate, saveSnapshot } from "@/lib/snapshots";

const MAX_FILE_SIZE = 4 * 1024 * 1024; // margen bajo el límite de 4.5MB de Vercel Functions

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = await adminGuard();
  if (denied) return denied;
  const { id } = await params;
  const project = await getProject(id);
  if (!project) {
    return NextResponse.json({ error: "Proyecto no encontrado" }, { status: 404 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ error: "No se envió ningún archivo" }, { status: 400 });
  }

  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith(".csv") && !lowerName.endsWith(".txt")) {
    return NextResponse.json(
      { error: "Formato no soportado. Sube un archivo .csv exportado del sistema." },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "El archivo es demasiado grande (máximo 4 MB)." },
      { status: 400 }
    );
  }

  const buffer = new Uint8Array(await file.arrayBuffer());
  const text = decodeFileBuffer(buffer);
  const { records, totalRows, skippedRows, missingColumns } = parseCsvText(text);

  if (missingColumns.length > 0) {
    return NextResponse.json(
      {
        error: `El archivo no tiene las columnas requeridas: ${missingColumns.join(", ")}. Verifica que sea una exportación válida.`,
      },
      { status: 400 }
    );
  }

  if (records.length === 0) {
    return NextResponse.json(
      { error: "No se encontraron filas válidas en el archivo." },
      { status: 400 }
    );
  }

  const date = normalizeDate(formData?.get("date"));
  const { latest } = await saveSnapshot(id, date, file.name, records);
  const updated = await updateProjectMeta(id, {
    lastUploadAt: latest.uploadedAt,
    lastFileName: latest.fileName,
    rowCount: latest.rowCount,
  });

  return NextResponse.json({
    project: updated,
    totalRows,
    importedRows: records.length,
    skippedRows,
    date,
  });
}
