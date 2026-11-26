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
import type { DailyCount } from "@/lib/types";
import { formatDateShort } from "@/lib/format";
import { EmptyState } from "./EstadoChart";

const COLOR_DEFAULT = "#4f46e5"; // var(--accent)
const COLOR_PICO = "#b91c1c"; // var(--bad)

export function DailyChart({ data, peak }: { data: DailyCount[]; peak: DailyCount | null }) {
  if (data.length === 0) {
    return <EmptyState />;
  }
  return (
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data} margin={{ left: 0, right: 16, top: 8, bottom: 8 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
        <XAxis
          dataKey="fecha"
          tickFormatter={formatDateShort}
          tick={{ fontSize: 11 }}
          interval={Math.max(0, Math.floor(data.length / 12))}
        />
        <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
        <Tooltip
          labelFormatter={(label) => formatDateShort(String(label))}
          formatter={(value) => [value, "Guías creadas"]}
          contentStyle={{ fontSize: 12, borderRadius: 8 }}
        />
        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
          {data.map((entry, idx) => (
            <Cell key={idx} fill={peak && entry.fecha === peak.fecha ? COLOR_PICO : COLOR_DEFAULT} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
