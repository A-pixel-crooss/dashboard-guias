/** Quita tildes, recorta espacios. No cambia mayúsculas/minúsculas. */
export function stripAccents(s: string | null | undefined): string {
  return (s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export function normalizeUpper(s: string | null | undefined): string {
  return stripAccents(s).toUpperCase();
}

export function normalizeLower(s: string | null | undefined): string {
  return stripAccents(s).toLowerCase();
}
