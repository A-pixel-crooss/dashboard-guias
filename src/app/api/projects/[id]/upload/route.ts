import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { ingestSingleProjectWorkbook } from "@/lib/excelIngest";
import { UNIFIED_COLUMNS, UNIFIED_COMPLETED_VALUES } from "@/lib/profiles";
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
  if (!lowerName.endsWith(".xlsx")) {
    return NextResponse.json(
      {
        error:
          "Formato no soportado. Sube un .xlsx con las mismas columnas del Excel maestro (Guia, Fecha, estado final, PLACA, OBSERBACIÓN, Se legalizó?, Fecha de legalización, CIUDAD, Cliente, Fecha asignado), ya filtrado a este proyecto.",
      },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      {
        error:
          "El archivo es demasiado grande (máximo 4 MB). Si el proyecto tiene muchas filas, súbelo desde el Excel maestro.",
      },
      { status: 400 }
    );
  }

  const nodeStream = Readable.fromWeb(
    file.stream() as unknown as import("stream/web").ReadableStream<Uint8Array>
  );
  const { records, totalRows } = await ingestSingleProjectWorkbook(
    nodeStream,
    UNIFIED_COLUMNS,
    UNIFIED_COMPLETED_VALUES
  );

  if (records.length === 0) {
    return NextResponse.json(
      {
        error:
          "No se encontraron filas válidas. Verifica que la primera hoja tenga encabezados en la primera fila, con al menos las columnas Guia y estado final.",
      },
      { status: 400 }
    );
  }

  const date = normalizeDate(formData?.get("date"));
  const { latest, currentRowCount } = await saveSnapshot(id, date, file.name, records);
  const updated = await updateProjectMeta(id, {
    lastUploadAt: latest.uploadedAt,
    lastFileName: latest.fileName,
    rowCount: currentRowCount,
  });

  return NextResponse.json({
    project: updated,
    totalRows,
    importedRows: records.length,
    skippedRows: totalRows - records.length,
    date,
  });
}
