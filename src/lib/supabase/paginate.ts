import type { PostgrestError } from "@supabase/supabase-js";

/**
 * Supabase/PostgREST limita cada respuesta a un máximo de filas (1000 por defecto en este
 * proyecto) aunque la tabla tenga muchas más — varios proyectos ya superan esa cifra (True Blue,
 * Medic, Medicarte). Esta función repite la consulta con `.range()` hasta traer todo.
 */
export async function selectAllPages<T>(
  build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
  pageSize = 1000
): Promise<{ data: T[]; error: PostgrestError | null }> {
  const all: T[] = [];
  let from = 0;
  for (;;) {
    const { data, error } = await build(from, from + pageSize - 1);
    if (error) return { data: all, error };
    all.push(...(data ?? []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }
  return { data: all, error: null };
}
