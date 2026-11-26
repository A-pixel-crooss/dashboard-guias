"use client";

import type { ProjectReport } from "@/lib/types";
import { StatCard } from "./StatCard";
import { EstadoChart } from "./charts/EstadoChart";
import { NovedadChart } from "./charts/NovedadChart";
import { DailyChart } from "./charts/DailyChart";
import { ConductorChart } from "./charts/ConductorChart";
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
    <div className="space-y-5">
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

      <div className="panel p-4">
        <h3 className="panel-title">Cantidad por estado</h3>
        <p className="panel-sub mb-2">Todas las guías del período</p>
        <EstadoChart data={report.byEstado} />
      </div>

      <div className="panel p-4">
        <h3 className="panel-title">Finalizadas por tipo de novedad</h3>
        <p className="panel-sub mb-2">Solo guías en estado completado</p>
        <NovedadChart data={report.finalizadoPorNovedad} />
      </div>

      <div className="panel p-4">
        <h3 className="panel-title">Pico de guías creadas por día</h3>
        <p className="panel-sub mb-2">Columna &quot;Fecha&quot; — el día pico se resalta</p>
        <DailyChart data={report.picoPorDia} peak={report.diaPico} />
      </div>

      <div className="panel p-4">
        <h3 className="panel-title">Guías pendientes por conductor / recurso</h3>
        <p className="panel-sub mb-2">Quién tiene actualmente las guías sin finalizar (top 15)</p>
        <ConductorChart data={report.pendientesPorConductor} />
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
