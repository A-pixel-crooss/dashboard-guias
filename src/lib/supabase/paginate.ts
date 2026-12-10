import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Supabase/PostgREST limita cada respuesta a un máximo de filas (1000 por defecto en este
 * proyecto) aunque la tabla tenga muchas más. `build(from, to, needCount)` debe pedir
 * `{ count: "exact" }` en su `.select()` SOLO cuando `needCount` es true — contar bajo RLS es
 * caro (~4s medido en producción), así que solo se pide una vez en la primera página; el resto
 * de páginas se piden todas en paralelo sin count, de lo contrario el costo del conteo se
 * multiplica por cada página en paralelo y termina siendo mucho más lento que en serie.
 */
export async function selectAllPages<T>(
  build: (
    from: number,
    to: number,
    needCount: boolean
  ) => PromiseLike<{ data: T[] | null; error: PostgrestError | null; count?: number | null }>,
  pageSize = 1000
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const first = await build(0, pageSize - 1, true);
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
      return build(from, from + pageSize - 1, false);
    })
  );
  const failed = rest.find((r) => r.error);
  if (failed?.error) return { data: firstData, error: failed.error };

  const all = firstData.concat(...rest.map((r) => r.data ?? []));
  return { data: all, error: null };
}
