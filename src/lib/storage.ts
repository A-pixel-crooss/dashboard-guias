import { put, get, del } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";

const useBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
const LOCAL_DIR = path.join(process.cwd(), ".data");

function localFile(pathname: string): string {
  return path.join(LOCAL_DIR, pathname);
}

/** Lee un JSON desde Vercel Blob (o filesystem local en desarrollo sin token). */
export async function readJson<T>(pathname: string): Promise<T | null> {
  if (useBlob) {
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    try {
      return JSON.parse(text) as T;
    } catch {
      return null;
    }
  }
  try {
    const text = await fs.readFile(localFile(pathname), "utf-8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/** Escribe (o sobrescribe) un JSON en Vercel Blob (o filesystem local). */
export async function writeJson(pathname: string, data: unknown): Promise<void> {
  const text = JSON.stringify(data);
  if (useBlob) {
    await put(pathname, text, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
    });
    return;
  }
  const file = localFile(pathname);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, text, "utf-8");
}

/** Elimina un objeto (si existe). */
export async function deleteJson(pathname: string): Promise<void> {
  if (useBlob) {
    await del(pathname);
    return;
  }
  await fs.rm(localFile(pathname), { force: true });
}

export const PATHS = {
  config: "config/projects.json",
  projectData: (id: string) => `data/${id}.json`,
  users: "auth/users.json",
  comments: (projectId: string) => `comments/${projectId}.json`,
  lastIngest: "config/last-ingest.json",
  snapshotData: (projectId: string, date: string) => `data/${projectId}/snapshots/${date}.json`,
  snapshotIndex: (projectId: string) => `data/${projectId}/snapshots/index.json`,
};
