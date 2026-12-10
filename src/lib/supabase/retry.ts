/**
 * Reintenta una operación de Supabase que devuelva {error} cuando el error parece transitorio
 * (502/503/504/500 sin código de Postgres, o un fetch fallido) — pasó de verdad con la carga de
 * Colsubsidio (el proyecto más grande): el POST a /snapshots devolvía 500 genérico sin motivo,
 * y reintentar simplemente funcionaba. No reintenta errores reales de datos (ej. violación de
 * restricción), solo fallas de red/gateway.
 */
export async function withRetry<T extends { error: { message?: string; code?: string } | null }>(
  fn: () => PromiseLike<T>,
  attempts = 3,
  baseDelayMs = 1000
): Promise<T> {
  let last: T;
  for (let i = 0; i < attempts; i++) {
    last = await fn();
    if (!last.error) return last;
    const message = last.error.message ?? "";
    const transient = /50[0234]|timeout|fetch failed|network/i.test(message) || !last.error.code;
    if (!transient || i === attempts - 1) return last;
    await new Promise((r) => setTimeout(r, baseDelayMs * (i + 1)));
  }
  return last!;
}
