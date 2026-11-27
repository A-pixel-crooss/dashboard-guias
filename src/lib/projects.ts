import { randomUUID } from "crypto";
import { readJson, writeJson, deleteJson, PATHS } from "./storage";
import type { ProjectMeta } from "./types";
import { PROJECT_PROFILES } from "./profiles";

function defaultProjects(): ProjectMeta[] {
  const now = new Date().toISOString();
  return PROJECT_PROFILES.map((profile) => ({
    id: profile.key,
    name: profile.displayName,
    createdAt: now,
    lastUploadAt: null,
    lastFileName: null,
    rowCount: 0,
    profileKey: profile.key,
  }));
}

export async function listProjects(): Promise<ProjectMeta[]> {
  const existing = await readJson<ProjectMeta[]>(PATHS.config);
  if (!existing || existing.length === 0) {
    const seeded = defaultProjects();
    await writeJson(PATHS.config, seeded);
    return seeded;
  }

  // Registra automáticamente cualquier perfil nuevo agregado en profiles.ts
  // (ej. un nuevo proyecto dentro de una hoja compartida) sin tocar los existentes.
  const existingKeys = new Set(existing.map((p) => p.profileKey).filter(Boolean));
  const missing = defaultProjects().filter((p) => !existingKeys.has(p.profileKey));
  if (missing.length > 0) {
    const merged = [...existing, ...missing];
    await writeJson(PATHS.config, merged);
    return merged;
  }
  return existing;
}

async function saveProjects(projects: ProjectMeta[]): Promise<void> {
  await writeJson(PATHS.config, projects);
}

export async function getProject(id: string): Promise<ProjectMeta | null> {
  const projects = await listProjects();
  return projects.find((p) => p.id === id) ?? null;
}

export async function getProjectByProfileKey(profileKey: string): Promise<ProjectMeta | null> {
  const projects = await listProjects();
  return projects.find((p) => p.profileKey === profileKey) ?? null;
}

export async function createProject(name: string): Promise<ProjectMeta> {
  const projects = await listProjects();
  const project: ProjectMeta = {
    id: randomUUID(),
    name: name.trim() || `Proyecto ${projects.length + 1}`,
    createdAt: new Date().toISOString(),
    lastUploadAt: null,
    lastFileName: null,
    rowCount: 0,
  };
  projects.push(project);
  await saveProjects(projects);
  return project;
}

export async function renameProject(id: string, name: string): Promise<ProjectMeta | null> {
  const projects = await listProjects();
  const project = projects.find((p) => p.id === id);
  if (!project) return null;
  project.name = name.trim() || project.name;
  await saveProjects(projects);
  return project;
}

export async function deleteProject(id: string): Promise<void> {
  const projects = await listProjects();
  const filtered = projects.filter((p) => p.id !== id);
  await saveProjects(filtered);
  await deleteJson(PATHS.projectData(id));
}

export async function updateProjectMeta(
  id: string,
  patch: Partial<Pick<ProjectMeta, "lastUploadAt" | "lastFileName" | "rowCount">>
): Promise<ProjectMeta | null> {
  const projects = await listProjects();
  const project = projects.find((p) => p.id === id);
  if (!project) return null;
  Object.assign(project, patch);
  await saveProjects(projects);
  return project;
}
