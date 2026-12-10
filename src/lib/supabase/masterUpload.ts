import { supabase } from "./client";
import { upsertGuiasForProject } from "./upload";
import { ingestWorkbookBrowser } from "@/lib/excelIngest";

const MAX_BYTES = 20 * 1024 * 1024;

/**
 * Sube el Excel maestro (todas las hojas/proyectos mezclados) directo desde el navegador:
 * separa las filas por perfil de proyecto (ver profiles.ts) y las sube a cada proyecto que
 * coincida con un `profile_key` existente en la tabla `projects`, ancladas por número de guía
 * (ver upsertGuiasForProject). Los proyectos sin `profile_key` configurado, o perfiles sin ningún
 * proyecto correspondiente, se omiten en silencio (igual que la ruta de servidor vieja).
 */
export async function uploadMasterFile(file: File): Promise<{
  error?: string;
  perProject?: { name: string; rowCount: number }[];
  failed?: { name: string; reason: string }[];
  sheetsIgnored?: string[];
}> {
  if (!file.name.toLowerCase().endsWith(".xlsx")) {
    return { error: "El archivo debe ser .xlsx" };
  }
  if (file.size > MAX_BYTES) {
    return { error: `El archivo es muy grande (máx. ${MAX_BYTES / (1024 * 1024)}MB).` };
  }

  let summary: Awaited<ReturnType<typeof ingestWorkbookBrowser>>;
  try {
    summary = await ingestWorkbookBrowser(file);
  } catch {
    return { error: "No se pudo leer el archivo. Verifica que sea un .xlsx válido." };
  }

  const algunaHojaReconocida = summary.sheetsSeen.some((s) => !summary.sheetsIgnored.includes(s));
  if (summary.sheetsSeen.length > 0 && !algunaHojaReconocida) {
    return {
      error: `Ninguna hoja del archivo coincide con un proyecto conocido (hojas encontradas: ${summary.sheetsSeen.join(", ")}). No se guardó nada para no borrar los datos actuales.`,
    };
  }

  const { data: projectRows } = await supabase.from("projects").select("id, name, profile_key");
  const projectByKey = new Map((projectRows ?? []).filter((p) => p.profile_key).map((p) => [p.profile_key as string, p]));

  const perProject: { name: string; rowCount: number }[] = [];
  const failed: { name: string; reason: string }[] = [];

  for (const r of summary.results) {
    const project = projectByKey.get(r.key);
    if (!project) continue;

    try {
      await upsertGuiasForProject(project.id, r.records, file.name);
      perProject.push({ name: project.name, rowCount: r.records.length });
    } catch (e) {
      failed.push({ name: project.name, reason: e instanceof Error ? e.message : "Error desconocido" });
    }
  }

  return { perProject, failed, sheetsIgnored: summary.sheetsIgnored };
}
