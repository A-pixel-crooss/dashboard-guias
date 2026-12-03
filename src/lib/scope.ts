import { getSessionUser } from "./currentUser";
import { findUserById } from "./users";
import type { GuiaRecord } from "./types";

export interface UserScope {
  /** Proyectos asignados explícitamente: acceso completo (todas sus ciudades). */
  projectIds: Set<string>;
  /** Ciudades asignadas: acceso a las guías de esa ciudad en CUALQUIER proyecto, pero no
   *  al proyecto completo (solo esas filas). */
  cities: Set<string>;
}

/**
 * Alcance del usuario actual según lo asignado en Configuración > Gestionar usuarios.
 * `null` significa sin restricción: administradores siempre, y cuentas "viewer" sin
 * ningún proyecto/ciudad asignado (compatibilidad con cuentas que ya existían antes de
 * este control de acceso).
 */
export async function getCurrentScope(): Promise<UserScope | null> {
  const session = await getSessionUser();
  if (!session || session.role === "admin") return null;
  const full = await findUserById(session.userId);
  const projectIds = new Set(full?.assignedProjectIds ?? []);
  const cities = new Set((full?.assignedCities ?? []).map((c) => c.trim()).filter(Boolean));
  if (projectIds.size === 0 && cities.size === 0) return null;
  return { projectIds, cities };
}

/** true si el usuario puede entrar a la página completa de este proyecto. */
export function canAccessProject(scope: UserScope | null, projectId: string): boolean {
  if (!scope) return true;
  return scope.projectIds.has(projectId);
}

/**
 * Filtra las guías de un proyecto según el alcance: completas si el proyecto está
 * asignado directamente; solo las de sus ciudades asignadas si no; ninguna si no aplica.
 */
export function filterRecordsByScope(
  scope: UserScope | null,
  projectId: string,
  records: GuiaRecord[]
): GuiaRecord[] {
  if (!scope) return records;
  if (scope.projectIds.has(projectId)) return records;
  if (scope.cities.size === 0) return [];
  return records.filter((r) => scope.cities.has(r.ciudad?.trim() ?? ""));
}
