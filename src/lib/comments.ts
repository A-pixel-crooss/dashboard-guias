import { randomUUID } from "crypto";
import { readJson, writeJson, PATHS } from "./storage";

export interface CommentRecord {
  id: string;
  guia: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: string;
  resolved?: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
}

async function listAll(projectId: string): Promise<CommentRecord[]> {
  return (await readJson<CommentRecord[]>(PATHS.comments(projectId))) ?? [];
}

/** Todos los comentarios del proyecto, agrupados por guía (para exportes e indicadores masivos). */
export async function listCommentsByGuia(projectId: string): Promise<Record<string, CommentRecord[]>> {
  const all = await listAll(projectId);
  const byGuia: Record<string, CommentRecord[]> = {};
  for (const c of all) {
    (byGuia[c.guia] ??= []).push(c);
  }
  for (const list of Object.values(byGuia)) {
    list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  return byGuia;
}

export async function listCommentsForGuia(projectId: string, guia: string): Promise<CommentRecord[]> {
  const all = await listAll(projectId);
  return all.filter((c) => c.guia === guia).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** Cuenta de comentarios por guía, para mostrar un indicador en las tablas sin pedir uno por uno. */
export async function countCommentsByGuia(projectId: string): Promise<Record<string, number>> {
  const all = await listAll(projectId);
  const counts: Record<string, number> = {};
  for (const c of all) {
    counts[c.guia] = (counts[c.guia] ?? 0) + 1;
  }
  return counts;
}

export async function addComment(
  projectId: string,
  input: { guia: string; userId: string; userName: string; text: string }
): Promise<CommentRecord> {
  const all = await listAll(projectId);
  const comment: CommentRecord = {
    id: randomUUID(),
    guia: input.guia,
    userId: input.userId,
    userName: input.userName,
    text: input.text.trim(),
    createdAt: new Date().toISOString(),
    resolved: false,
  };
  all.push(comment);
  await writeJson(PATHS.comments(projectId), all);
  return comment;
}

/** Agrega el mismo texto de justificación a varias guías del proyecto de una sola vez. */
export async function addCommentBulk(
  projectId: string,
  guias: string[],
  input: { userId: string; userName: string; text: string }
): Promise<CommentRecord[]> {
  const all = await listAll(projectId);
  const now = new Date().toISOString();
  const text = input.text.trim();
  const created: CommentRecord[] = guias.map((guia) => ({
    id: randomUUID(),
    guia,
    userId: input.userId,
    userName: input.userName,
    text,
    createdAt: now,
    resolved: false,
  }));
  all.push(...created);
  await writeJson(PATHS.comments(projectId), all);
  return created;
}

/** Todos los comentarios del proyecto sin agrupar, para la bitácora de novedades. */
export async function listAllComments(projectId: string): Promise<CommentRecord[]> {
  return listAll(projectId);
}

/** Claves `${projectId}:${guia}` de toda guía que ya tiene al menos un comentario marcado como
 *  "Resuelto" (Alertas → Bitácora de novedades) — un comentario sin marcar NO cuenta, porque
 *  todavía falta validar que de verdad sirva para el cierre. Alimenta el contador "Sin justificar". */
export async function listValidadasKeys(projectIds: string[]): Promise<Set<string>> {
  const set = new Set<string>();
  const perProject = await Promise.all(
    projectIds.map(async (id) => ({ id, byGuia: await listCommentsByGuia(id) }))
  );
  for (const { id, byGuia } of perProject) {
    for (const [guia, list] of Object.entries(byGuia)) {
      if (list.some((c) => c.resolved)) set.add(`${id}:${guia}`);
    }
  }
  return set;
}

export async function setCommentResolved(
  projectId: string,
  commentId: string,
  resolved: boolean,
  resolvedBy: string
): Promise<CommentRecord> {
  const all = await listAll(projectId);
  const comment = all.find((c) => c.id === commentId);
  if (!comment) throw new Error("Comentario no encontrado");
  comment.resolved = resolved;
  comment.resolvedAt = resolved ? new Date().toISOString() : undefined;
  comment.resolvedBy = resolved ? resolvedBy : undefined;
  await writeJson(PATHS.comments(projectId), all);
  return comment;
}
