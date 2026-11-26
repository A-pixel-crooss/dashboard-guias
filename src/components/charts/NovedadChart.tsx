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
import type { NovedadCount } from "@/lib/types";
import { EmptyState } from "./EstadoChart";

const COLOR_SIN_NOVEDAD = "#15803d"; // var(--good)
const COLOR_NOVEDAD = "#b45309"; // var(--warn)

export function NovedadChart({ data }: { data: NovedadCount[] }) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  const height = Math.max(220, data.length * 34);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="novedad" width={170} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(value) => [value, "Guías"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
        <Bar dataKey="count" radius={[0, 4, 4, 0]}>
          {data.map((entry, idx) => (
            <Cell
              key={idx}
              fill={entry.novedad.trim().toLowerCase() === "sin novedad" ? COLOR_SIN_NOVEDAD : COLOR_NOVEDAD}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
