"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ConductorCount } from "@/lib/types";
import { EmptyState } from "./EstadoChart";

const COLOR = "#4f46e5";

export function ConductorChart({ data }: { data: ConductorCount[] }) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  const height = Math.max(220, data.length * 28);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ left: 24, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis type="category" dataKey="conductor" width={160} tick={{ fontSize: 12 }} />
        <Tooltip formatter={(value) => [value, "Guías pendientes"]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
        <Bar dataKey="count" fill={COLOR} radius={[0, 4, 4, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
