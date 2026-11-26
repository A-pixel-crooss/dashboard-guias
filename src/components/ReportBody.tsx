"use client";

import type { ProjectReport } from "@/lib/types";
import { StatCard } from "./StatCard";
import { EstadoChart } from "./charts/EstadoChart";
import { NovedadChart } from "./charts/NovedadChart";
import { DailyChart } from "./charts/DailyChart";
import { GuiasTable } from "./GuiasTable";
import { formatDateShort, formatNumber, formatPercent } from "@/lib/format";

export function ReportBody({
  report,
  showProyecto = false,
  filePrefix,
  projectId,
}: {
  report: ProjectReport;
  showProyecto?: boolean;
  filePrefix: string;
  /** Id del proyecto activo (vista individual). En la vista unificada cada fila trae su propio proyectoId. */
  projectId?: string;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard label="Total guías" value={formatNumber(report.totalGuias)} />
        <StatCard
          label="Finalizadas"
          value={formatNumber(report.totalFinalizado)}
          sublabel={formatPercent(report.porcentajeFinalizado)}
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
        <StatCard
          label="Pico del período"
          value={report.diaPico ? formatNumber(report.diaPico.count) : "—"}
          sublabel={report.diaPico ? formatDateShort(report.diaPico.fecha) : "Sin fechas"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            Cantidad por estado
          </h3>
          <EstadoChart data={report.byEstado} />
        </div>
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
          <h3 className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            Finalizadas por tipo de novedad
          </h3>
          <NovedadChart data={report.finalizadoPorNovedad} />
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 shadow-sm">
        <h3 className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
          Pico de guías creadas por día
        </h3>
        <DailyChart data={report.picoPorDia} peak={report.diaPico} />
      </div>

      <GuiasTable
        title="Guías en estado diferente a Finalizado"
        rows={report.pendientes}
        exportFilename={`${filePrefix}_pendientes.csv`}
        showProyecto={showProyecto}
        projectId={projectId}
        emptyMessage="Todas las guías están Finalizadas."
      />

      <GuiasTable
        title="Guías abiertas hace más de 2 días (sin Finalizar)"
        rows={report.abiertasMas2Dias}
        exportFilename={`${filePrefix}_abiertas_2dias.csv`}
        showProyecto={showProyecto}
        projectId={projectId}
        emptyMessage="No hay guías abiertas con más de 2 días."
      />
    </div>
  );
}
