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

const COLOR_SIN_NOVEDAD = "#10b981"; // emerald-500
const COLOR_NOVEDAD = "#f59e0b"; // amber-500

export function NovedadChart({ data }: { data: NovedadCount[] }) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-zinc-200 dark:stroke-zinc-800" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="novedad" width={160} tick={{ fontSize: 12 }} />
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
