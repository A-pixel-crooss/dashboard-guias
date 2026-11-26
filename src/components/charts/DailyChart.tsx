"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DailyCount } from "@/lib/types";
import { formatDateDDMM } from "@/lib/format";
import { EmptyState } from "./EstadoChart";

const COLOR_LINE = "#4f46e5"; // var(--accent)
const COLOR_PICO = "#b91c1c"; // var(--bad)

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  return `${MESES[parseInt(m, 10) - 1] ?? m} ${y}`;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function PeakDot(props: { cx?: number; cy?: number; payload?: DailyCount; peakFecha?: string }) {
  const { cx, cy, payload, peakFecha } = props;
  if (cx == null || cy == null) return null;
  const isPeak = payload?.fecha === peakFecha;
  return (
    <circle cx={cx} cy={cy} r={isPeak ? 5 : 2.5} fill={isPeak ? COLOR_PICO : COLOR_LINE} />
  );
}

export function DailyChart({ data }: { data: DailyCount[] }) {
  const months = useMemo(() => {
    const set = new Set(data.map((d) => d.fecha.slice(0, 7)));
    return Array.from(set).sort();
  }, [data]);

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const current = currentMonthKey();
    return months.includes(current) ? current : (months[months.length - 1] ?? current);
  });

  if (data.length === 0) {
    return <EmptyState />;
  }

  const filtered = selectedMonth === "all" ? data : data.filter((d) => d.fecha.slice(0, 7) === selectedMonth);

  const localPeak = filtered.reduce<DailyCount | null>((max, curr) => {
    if (!max || curr.count > max.count) return curr;
    return max;
  }, null);

  return (
    <div>
      <div className="mb-2 flex justify-end">
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1 text-sm outline-none"
        >
          <option value="all">Todos los meses</option>
          {months.map((m) => (
            <option key={m} value={m}>
              {monthLabel(m)}
            </option>
          ))}
        </select>
      </div>
      {filtered.length === 0 ? (
        <EmptyState />
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={filtered} margin={{ left: 0, right: 16, top: 8, bottom: 8 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="fecha"
              tickFormatter={formatDateDDMM}
              tick={{ fontSize: 11 }}
              interval={0}
              angle={-45}
              textAnchor="end"
              height={50}
            />
            <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
            <Tooltip
              labelFormatter={(label) => formatDateDDMM(String(label))}
              formatter={(value) => [value, "Guías creadas"]}
              contentStyle={{ fontSize: 12, borderRadius: 8 }}
            />
            <Line
              type="monotone"
              dataKey="count"
              stroke={COLOR_LINE}
              strokeWidth={2}
              dot={(props) => {
                const { key, ...rest } = props as typeof props & { key?: string };
                return <PeakDot key={key} {...rest} peakFecha={localPeak?.fecha} />;
              }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
