/**
 * Escala de color por tramos (no un gradiente continuo) para el % de efectividad.
 * Fondo sólido + texto blanco a propósito: el tinte claro (`--good-bg` etc., pensado
 * para resaltar filas completas) se notaba muy poco en una celda de tabla chica.
 */
export function effectivenessClass(pct: number): string {
  if (pct >= 95) return "font-semibold text-white bg-[var(--good)]";
  if (pct >= 80) return "font-semibold text-white bg-[var(--warn)]";
  return "font-semibold text-white bg-[var(--bad)]";
}
