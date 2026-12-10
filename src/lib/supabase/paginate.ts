import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Supabase/PostgREST limita cada respuesta a un máximo de filas (1000 por defecto en este
 * proyecto) aunque la tabla tenga muchas más — varios proyectos ya superan esa cifra (True Blue,
 * Medic, Medicarte, Colsubsidio). Para no hacer decenas de ida-y-vuelta en serie (lento: la
 * pestaña "General" ya ronda los 60 mil registros), `build` debe pedir `{ count: "exact" }` en su
 * `.select()` — con eso, la primera página trae el total y el resto de páginas se piden todas en
 * paralelo de una vez.
 */
export async function selectAllPages<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null; count?: number | null }>,
  pageSize = 1000
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const first = await build(0, pageSize - 1);
  if (first.error) return { data: [], error: first.error };
  const firstData = first.data ?? [];
  const total = first.count ?? firstData.length;

  if (firstData.length < pageSize || total <= pageSize) {
    return { data: firstData, error: null };
  }

  const remainingPages = Math.ceil((total - pageSize) / pageSize);
  const rest = await Promise.all(
    Array.from({ length: remainingPages }, (_, i) => {
      const from = pageSize * (i + 1);
      return build(from, from + pageSize - 1);
    })
  );
  const failed = rest.find((r) => r.error);
  if (failed?.error) return { data: firstData, error: failed.error };

  const all = firstData.concat(...rest.map((r) => r.data ?? []));
  return { data: all, error: null };
}
