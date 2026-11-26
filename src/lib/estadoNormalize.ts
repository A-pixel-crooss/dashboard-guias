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
