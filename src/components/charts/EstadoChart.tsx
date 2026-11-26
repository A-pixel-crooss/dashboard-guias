"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { StatusCount } from "@/lib/types";

const COLOR_FINALIZADO = "#15803d"; // var(--good)
const COLOR_DEFAULT = "#4f46e5"; // var(--accent)

export function EstadoChart({
  data,
  onBarClick,
}: {
  data: StatusCount[];
  onBarClick?: (estado: string) => void;
}) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  const height = Math.max(220, data.length * 34);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis
          type="category"
          dataKey="estado"
          width={150}
          tick={{ fontSize: 12 }}
        />
        <Tooltip
          formatter={(value) => [value, "Guías"]}
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
        />
        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
          {data.map((entry, idx) => (
            <Cell
              key={idx}
              fill={entry.estado.trim().toLowerCase() === "finalizado" ? COLOR_FINALIZADO : COLOR_DEFAULT}
              onClick={() => onBarClick?.(entry.estado)}
              style={{ cursor: onBarClick ? "pointer" : undefined }}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function EmptyState() {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-[var(--muted)]">
      Sin datos todavía — sube un archivo para ver el reporte.
    </div>
  );
}
