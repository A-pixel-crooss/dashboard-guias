import { NextRequest, NextResponse } from "next/server";
import { Readable } from "stream";
import { handleUploadPresigned, type HandleUploadPresignedBody } from "@vercel/blob/client";
import { issueSignedToken, get } from "@vercel/blob";
import { adminGuard } from "@/lib/currentUser";
import { ingestWorkbook } from "@/lib/excelIngest";
import { getProjectByProfileKey, updateProjectMeta } from "@/lib/projects";
import { writeJson, PATHS } from "@/lib/storage";
import { normalizeDate, saveSnapshot } from "@/lib/snapshots";

const MAX_MASTER_SIZE = 200 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const body = (await request.json()) as HandleUploadPresignedBody;

  if (body.type === "blob.generate-presigned-url") {
    const denied = await adminGuard();
    if (denied) return denied;
  }
  // Las notificaciones "blob.upload-completed" las firma Vercel Blob (BLOB_WEBHOOK_PUBLIC_KEY),
  // handleUploadPresigned verifica esa firma internamente antes de llamar onUploadCompleted.

  try {
    const result = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        if (!pathname.startsWith("uploads/master/")) {
          throw new Error("Ruta de subida no permitida");
        }
        const token = await issueSignedToken({
          pathname,
          operations: ["put"],
          maximumSizeInBytes: MAX_MASTER_SIZE,
          validUntil: Date.now() + 30 * 60 * 1000,
        });
        return { token, urlOptions: { tokenPayload: clientPayload } };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        await processMasterUpload(blob.pathname, normalizeDate(tokenPayload));
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error al procesar la subida";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

async function processMasterUpload(pathname: string, date: string): Promise<void> {
  const file = await get(pathname, { access: "private", useCache: false });
  if (!file || file.statusCode !== 200) {
    throw new Error(`No se pudo leer el archivo subido: ${pathname}`);
  }

  const nodeStream = Readable.fromWeb(
    file.stream as unknown as import("stream/web").ReadableStream<Uint8Array>
  );
  const summary = await ingestWorkbook(nodeStream);
  const fileName = pathname.split("/").pop() ?? pathname;

  // Si el archivo trae hojas pero ninguna coincidió con un perfil conocido (ej. la pestaña
  // se renombró o tiene un typo), no sigas: guardar 0 filas "actuales" borraría de la vista
  // todo lo que ya había para cada proyecto, sin que nadie se dé cuenta.
  const algunaHojaReconocida = summary.sheetsSeen.some((s) => !summary.sheetsIgnored.includes(s));
  if (summary.sheetsSeen.length > 0 && !algunaHojaReconocida) {
    throw new Error(
      `Ninguna hoja del archivo coincide con un proyecto conocido (hojas encontradas: ${summary.sheetsSeen.join(", ")}). No se guardó nada para no borrar los datos actuales.`
    );
  }

  for (const r of summary.results) {
    const project = await getProjectByProfileKey(r.key);
    if (!project) continue;
    const { latest, currentRowCount } = await saveSnapshot(project.id, date, fileName, r.records);
    await updateProjectMeta(project.id, {
      lastUploadAt: latest.uploadedAt,
      lastFileName: latest.fileName,
      rowCount: currentRowCount,
    });
  }

  await writeJson(PATHS.lastIngest, {
    at: new Date().toISOString(),
    date,
    pathname,
    sheetsSeen: summary.sheetsSeen,
    sheetsIgnored: summary.sheetsIgnored,
    perProject: summary.results.map((r) => ({ key: r.key, rowCount: r.records.length })),
  });
}
