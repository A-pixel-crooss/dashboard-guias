"use client";

import type { ProjectReport } from "@/lib/types";
import { StatCard } from "./StatCard";
import { formatNumber, formatPercent } from "@/lib/format";

export function ReportStats({ report }: { report: ProjectReport }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Total guías" value={formatNumber(report.totalGuias)} />
      <StatCard
        label="Finalizadas"
        value={formatNumber(report.totalFinalizado)}
        sublabel={formatPercent(report.porcentajeEfectividad)}
        tone="good"
      />
      <StatCard
        label="En otro estado"
        value={formatNumber(report.totalPendientes)}
        sublabel="Diferente a Finalizado"
        tone="warn"
      />
      <StatCard
        label="Abiertas +2 días"
        value={formatNumber(report.totalAbiertasMas2Dias)}
        sublabel="Sin finalizar, >2 días"
        tone="bad"
      />
    </div>
  );
}
