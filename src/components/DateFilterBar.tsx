"use client";

import type { DateFilterMode, DateFilterValue } from "@/lib/dateFilter";

const MODES: { value: DateFilterMode; label: string }[] = [
  { value: "all", label: "Todo" },
  { value: "day", label: "Día" },
  { value: "month", label: "Mes" },
  { value: "range", label: "Rango" },
];

// timeZone fijo a UTC: si no, el navegador corre el "1" del mes al día anterior cuando su
// zona va detrás de UTC (ej. Colombia, UTC-5), mostrando "octubre" para una fecha de noviembre.
const MONTH_LABEL_FORMATTER = new Intl.DateTimeFormat("es-CO", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12" -> "diciembre 2026" */
function formatMonthLabel(yyyyMM: string): string {
  const [y, m] = yyyyMM.split("-").map(Number);
  if (!y || !m) return yyyyMM;
  return MONTH_LABEL_FORMATTER.format(new Date(Date.UTC(y, m - 1, 1)));
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function DateFilterBar({
  value,
  onChange,
  availableMonths = [],
}: {
  value: DateFilterValue;
  onChange: (next: DateFilterValue) => void;
  /** Meses (YYYY-MM) que de verdad tienen guías — si se pasa, el modo "Mes" se limita a estos. */
  availableMonths?: string[];
}) {
  function setMode(mode: DateFilterMode) {
    if (mode === "day") onChange({ mode, date: value.date ?? todayIso() });
    else if (mode === "month") {
      onChange({ mode, month: value.month ?? availableMonths[availableMonths.length - 1] });
    } else if (mode === "range") onChange({ mode, from: value.from, to: value.to });
    else onChange({ mode: "all" });
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-muted)] px-3 py-2">
      <span className="label-xs shrink-0">Filtrar por</span>
      <div className="flex overflow-hidden rounded-md border border-[var(--border-strong)]">
        {MODES.map((m) => (
          <button
            key={m.value}
            onClick={() => setMode(m.value)}
            className={`px-2.5 py-1 text-xs font-medium ${
              value.mode === m.value
                ? "bg-[var(--accent)] text-white"
                : "bg-[var(--surface)] text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {value.mode === "day" && (
        <input
          type="date"
          value={value.date ?? ""}
          onChange={(e) => onChange({ mode: "day", date: e.target.value })}
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
        />
      )}

      {value.mode === "month" && availableMonths.length > 0 && (
        <select
          value={value.month ?? ""}
          onChange={(e) => onChange({ mode: "month", month: e.target.value })}
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
        >
          {availableMonths.map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)}
            </option>
          ))}
        </select>
      )}
      {value.mode === "month" && availableMonths.length === 0 && (
        <input
          type="month"
          value={value.month ?? ""}
          onChange={(e) => onChange({ mode: "month", month: e.target.value })}
          className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
        />
      )}

      {value.mode === "range" && (
        <div className="flex items-center gap-1.5">
          <input
            type="date"
            value={value.from ?? ""}
            onChange={(e) => onChange({ mode: "range", from: e.target.value, to: value.to })}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
          />
          <span className="text-xs text-[var(--muted)]">a</span>
          <input
            type="date"
            value={value.to ?? ""}
            onChange={(e) => onChange({ mode: "range", from: value.from, to: e.target.value })}
            className="rounded-md border border-[var(--border-strong)] bg-[var(--surface)] px-2 py-1 text-xs outline-none focus:border-[var(--accent)]"
          />
        </div>
      )}

      {value.mode !== "all" && (
        <button
          onClick={() => onChange({ mode: "all" })}
          className="ml-auto rounded-md px-2 py-1 text-xs text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--ink)]"
        >
          Limpiar filtro
        </button>
      )}
    </div>
  );
}
