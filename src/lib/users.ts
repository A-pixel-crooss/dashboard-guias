import { randomUUID } from "crypto";
import { readJson, writeJson, PATHS } from "./storage";
import { hashPassword } from "./password";

export interface UserRecord {
  id: string;
  email: string;
  name: string;
  role: "admin" | "viewer";
  active: boolean;
  passwordHash: string;
  createdAt: string;
  /** Proyectos a cargo de este usuario (ids de ProjectMeta) — para seguimiento por encargado. */
  assignedProjectIds?: string[];
  /** Ciudades a cargo de este usuario (nombre tal como aparece en "CIUDAD" del archivo). */
  assignedCities?: string[];
}

export type PublicUser = Omit<UserRecord, "passwordHash">;

function toPublic(u: UserRecord): PublicUser {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- se descarta el hash, solo se usa el resto
  const { passwordHash, ...rest } = u;
  return rest;
}

async function listAll(): Promise<UserRecord[]> {
  return (await readJson<UserRecord[]>(PATHS.users)) ?? [];
}

export async function listUsers(): Promise<PublicUser[]> {
  return (await listAll()).map(toPublic);
}

export async function countUsers(): Promise<number> {
  return (await listAll()).length;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const users = await listAll();
  const normalized = email.trim().toLowerCase();
  return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
}

export async function findUserById(id: string): Promise<UserRecord | null> {
  const users = await listAll();
  return users.find((u) => u.id === id) ?? null;
}

export async function createUser(input: {
  email: string;
  name: string;
  password: string;
  role: "admin" | "viewer";
  assignedProjectIds?: string[];
  assignedCities?: string[];
}): Promise<PublicUser> {
  const users = await listAll();
  const normalized = input.email.trim().toLowerCase();
  if (users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new Error("Ya existe un usuario con ese correo");
  }
  const user: UserRecord = {
    id: randomUUID(),
    email: input.email.trim(),
    name: input.name.trim() || input.email.trim(),
    role: input.role,
    active: true,
    passwordHash: await hashPassword(input.password),
    createdAt: new Date().toISOString(),
    assignedProjectIds: input.assignedProjectIds ?? [],
    assignedCities: input.assignedCities ?? [],
  };
  users.push(user);
  await writeJson(PATHS.users, users);
  return toPublic(user);
}

export async function deleteUser(id: string): Promise<void> {
  const users = await listAll();
  await writeJson(
    PATHS.users,
    users.filter((u) => u.id !== id)
  );
}

export async function updateUserPassword(id: string, newPassword: string): Promise<void> {
  const users = await listAll();
  const user = users.find((u) => u.id === id);
  if (!user) throw new Error("Usuario no encontrado");
  user.passwordHash = await hashPassword(newPassword);
  await writeJson(PATHS.users, users);
}

export interface UserProfileUpdate {
  name?: string;
  email?: string;
  role?: "admin" | "viewer";
  active?: boolean;
  assignedProjectIds?: string[];
  assignedCities?: string[];
}

export async function updateUserProfile(id: string, patch: UserProfileUpdate): Promise<PublicUser> {
  const users = await listAll();
  const user = users.find((u) => u.id === id);
  if (!user) throw new Error("Usuario no encontrado");

  if (patch.email !== undefined) {
    const normalized = patch.email.trim().toLowerCase();
    if (!normalized) throw new Error("El correo no puede estar vacío");
    if (users.some((u) => u.id !== id && u.email.toLowerCase() === normalized)) {
      throw new Error("Ya existe un usuario con ese correo");
    }
    user.email = patch.email.trim();
  }
  if (patch.name !== undefined) {
    user.name = patch.name.trim() || user.email;
  }
  if (patch.role !== undefined) {
    user.role = patch.role;
  }
  if (patch.active !== undefined) {
    user.active = patch.active;
  }
  if (patch.assignedProjectIds !== undefined) {
    user.assignedProjectIds = patch.assignedProjectIds;
  }
  if (patch.assignedCities !== undefined) {
    user.assignedCities = patch.assignedCities;
  }

  await writeJson(PATHS.users, users);
  return toPublic(user);
}
