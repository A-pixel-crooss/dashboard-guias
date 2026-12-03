"use client";

import type { ProjectReport } from "@/lib/types";
import { StatCard } from "./StatCard";
import { formatDateShort, formatNumber, formatPercent } from "@/lib/format";

export function ReportStats({ report }: { report: ProjectReport }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      <StatCard label="Total guías" value={formatNumber(report.totalGuias)} />
      <StatCard
        label="Finalizadas"
        value={formatNumber(report.totalFinalizado)}
        sublabel="Entrega exitosa"
        tone="good"
      />
      <StatCard
        label="Con novedad"
        value={formatNumber(report.totalNovedad)}
        sublabel="Cancelado / Fallido / Devolución"
        tone="bad"
      />
      <StatCard
        label="% Efectividad"
        value={formatPercent(report.porcentajeEfectividad)}
        sublabel="Finalizadas sobre lo ya cerrado"
        tone="good"
      />
      <StatCard
        label="Por revisar"
        value={formatNumber(report.totalPendientes)}
        sublabel="Estados abiertos"
        tone="warn"
      />
      <StatCard
        label="Abiertas +2 días"
        value={formatNumber(report.totalAbiertasMas2Dias)}
        sublabel="Por revisar, sin finalizar"
        tone="bad"
      />
      <StatCard
        label="Pico del período"
        value={report.diaPico ? formatNumber(report.diaPico.count) : "—"}
        sublabel={report.diaPico ? formatDateShort(report.diaPico.fecha) : "Sin fechas"}
      />
    </div>
  );
}
