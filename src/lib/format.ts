export function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Para fechas que son solo "día" sin hora real (ej. fecha de legalización): se fija a UTC
 * para que no se corra un día según la zona horaria de quien la ve. */
export function formatDateOnly(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" });
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short" });
}

/** "2026-11-05" -> "05/11" */
export function formatDateDDMM(isoDay: string): string {
  const [, m, d] = isoDay.split("-");
  if (!m || !d) return isoDay;
  return `${d}/${m}`;
}

const MONTH_LABEL_FORMATTER = new Intl.DateTimeFormat("es-CO", {
  month: "long",
  year: "numeric",
  // Fijo a UTC: si no, el navegador corre el "1" del mes al día anterior cuando su zona va
  // detrás de UTC (ej. Colombia, UTC-5), mostrando el mes equivocado.
  timeZone: "UTC",
});

/** "2026-11" -> "noviembre 2026" */
export function formatMonthLabel(yyyyMM: string): string {
  const [y, m] = yyyyMM.split("-").map(Number);
  if (!y || !m) return yyyyMM;
  return MONTH_LABEL_FORMATTER.format(new Date(Date.UTC(y, m - 1, 1)));
}

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("es-CO");
}
