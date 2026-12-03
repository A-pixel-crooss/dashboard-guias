import { getSessionUser } from "./currentUser";
import { findUserById } from "./users";
import type { GuiaRecord } from "./types";

export interface UserScope {
  /** Proyectos asignados explícitamente. Si no está vacío, el usuario SOLO entra a estos
   *  proyectos — ya no se expande a otros proyectos por ciudad (ver filterRecordsByScope). */
  projectIds: Set<string>;
  /** Ciudades asignadas.
   *  - Sin proyectos asignados: acceso a esa ciudad en CUALQUIER proyecto (encargado de ciudad).
   *  - Con proyectos asignados: filtra DENTRO de esos proyectos a solo esa ciudad (proyecto Y
   *    ciudad, no proyecto O ciudad) — ej. "True Blue" + "Bogotá" = solo Bogotá dentro de
   *    True Blue, nada de otros proyectos aunque también tengan guías en Bogotá. */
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

/** true si el usuario puede entrar a la página de este proyecto (sea completo o filtrado por ciudad). */
export function canAccessProject(scope: UserScope | null, projectId: string): boolean {
  if (!scope) return true;
  if (scope.projectIds.size > 0) return scope.projectIds.has(projectId);
  // Sin proyectos fijos: solo "encargado de ciudad" entra a cualquier proyecto (se filtra dentro).
  return scope.cities.size > 0;
}

/**
 * Filtra las guías de un proyecto según el alcance.
 */
export function filterRecordsByScope(
  scope: UserScope | null,
  projectId: string,
  records: GuiaRecord[]
): GuiaRecord[] {
  if (!scope) return records;

  const tieneProyectoAsignado = scope.projectIds.has(projectId);
  if (!tieneProyectoAsignado) {
    // No está en los proyectos fijos. Solo se asoma a este proyecto si NO tiene ningún
    // proyecto fijo (encargado de ciudad "pura", sin proyecto específico) y la ciudad aplica.
    if (scope.projectIds.size > 0) return [];
    if (scope.cities.size === 0) return [];
    return records.filter((r) => scope.cities.has(r.ciudad?.trim() ?? ""));
  }

  // Está en los proyectos fijos. Sin ciudad asignada, ve el proyecto completo; con ciudad
  // asignada, se filtra DENTRO de este proyecto a esa ciudad (proyecto Y ciudad, no O).
  if (scope.cities.size === 0) return records;
  return records.filter((r) => scope.cities.has(r.ciudad?.trim() ?? ""));
}
