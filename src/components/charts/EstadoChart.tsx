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

const COLOR_FINALIZADO = "#10b981"; // emerald-500
const COLOR_DEFAULT = "#6366f1"; // indigo-500

export function EstadoChart({ data }: { data: StatusCount[] }) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-zinc-200 dark:stroke-zinc-800" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis
          type="category"
          dataKey="estado"
          width={140}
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
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function EmptyState() {
  return (
    <div className="flex h-40 items-center justify-center text-sm text-zinc-400">
      Sin datos todavía — sube un archivo para ver el reporte.
    </div>
  );
}
