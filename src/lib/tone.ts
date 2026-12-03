/**
 * Escala de color por tramos (no un gradiente continuo) para el % de efectividad.
 * Fondo al 20% del color (no el tinte casi blanco de `--good-bg`, que no se notaba; ni el
 * color sólido, que quedaba muy cargado) + texto del mismo color para buen contraste.
 */
export function effectivenessClass(pct: number): string {
  if (pct >= 95) return "font-semibold text-[var(--good)] bg-[var(--good)]/20";
  if (pct >= 80) return "font-semibold text-[var(--warn)] bg-[var(--warn)]/20";
  return "font-semibold text-[var(--bad)] bg-[var(--bad)]/20";
}
