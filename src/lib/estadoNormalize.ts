import { normalizeLower } from "./text";

/**
 * Algunos proyectos usan palabras distintas para el mismo estado real
 * (ej: "Entregado" en unos, "Finalizado" en otros). Esto unifica esas
 * etiquetas para que no aparezcan duplicadas en gráficas/filtros.
 */
const SYNONYMS: Record<string, string> = {
  finalizado: "Finalizado",
  entregado: "Finalizado",
  llegada: "Llegada",
  llegado: "Llegada",
};

export function canonicalEstado(raw: string): string {
  const key = normalizeLower(raw);
  return SYNONYMS[key] ?? raw.trim();
}

/** El archivo trae "Ok" y "OK" como el mismo valor; esto evita que aparezcan como dos opciones distintas al filtrar. */
const NOVEDAD_SYNONYMS: Record<string, string> = {
  ok: "Ok",
};

export function canonicalNovedad(raw: string): string {
  const key = normalizeLower(raw);
  return NOVEDAD_SYNONYMS[key] ?? raw.trim();
}

/** Novedades (columna "OBSERBACIÓN") que indican que el servicio toca revisar o corregir. */
export const NOVEDADES_POR_REVISAR = new Set(
  ["revisar", "cancelar o eliminar estados duplicados"].map(normalizeLower)
);

export function necesitaRevision(novedad: string): boolean {
  return NOVEDADES_POR_REVISAR.has(normalizeLower(novedad));
}
