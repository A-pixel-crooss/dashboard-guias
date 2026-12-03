"use client";

import { useState } from "react";
import type { GuiaRecord, ProjectReport } from "@/lib/types";
import { ReportStats } from "./ReportStats";
import { EstadoChart } from "./charts/EstadoChart";
import { EstadoPorMesTable } from "./charts/EstadoPorMesTable";
import { DailyChart } from "./charts/DailyChart";
import { GuiasTable } from "./GuiasTable";
import { DrilldownModal } from "./DrilldownModal";
import { MonthlySummary } from "./MonthlySummary";

export function ReportBody({
  report,
  showProyecto = false,
  filePrefix,
  projectId,
  hideStats = false,
}: {
  report: ProjectReport;
  showProyecto?: boolean;
  filePrefix: string;
  /** Id del proyecto activo (vista individual). En la vista unificada cada fila trae su propio proyectoId. */
  projectId?: string;
  /** El padre ya muestra los cuadritos (ej. vista General los pone al inicio, antes de las tablas). */
  hideStats?: boolean;
}) {
  const [estadoDrill, setEstadoDrill] = useState<{
    estado: string;
    rows: GuiaRecord[];
    loading: boolean;
  } | null>(null);
  const [estadoView, setEstadoView] = useState<"chart" | "table">("chart");

  async function handleEstadoClick(estado: string) {
    setEstadoDrill({ estado, rows: [], loading: true });
    const url = projectId
      ? `/api/projects/${projectId}/guides?estado=${encodeURIComponent(estado)}`
      : `/api/report/unified/guides?estado=${encodeURIComponent(estado)}`;
    const res = await fetch(url);
    const data = await res.json();
    setEstadoDrill({ estado, rows: data.records ?? [], loading: false });
  }

  return (
    <div className="space-y-5">
      {!hideStats && <ReportStats report={report} />}

      <div className="panel p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div>
            <h3 className="panel-title">Cantidad por estado</h3>
            <p className="panel-sub">
              {estadoView === "chart"
                ? "Todas las guías del período — clic en una barra para ver el detalle"
                : "Desglose por estado y mes — exporta para enviarlo al encargado"}
            </p>
          </div>
          <button
            onClick={() => setEstadoView((v) => (v === "chart" ? "table" : "chart"))}
            className="shrink-0 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
          >
            {estadoView === "chart" ? "Ver como tabla" : "Ver como gráfica"}
          </button>
        </div>
        {estadoView === "chart" ? (
          <EstadoChart data={report.byEstado} onBarClick={handleEstadoClick} />
        ) : (
          <EstadoPorMesTable data={report.porEstadoYMes} exportFilename={`${filePrefix}_estado_por_mes`} />
        )}
      </div>

      <div className="panel p-4">
        <h3 className="panel-title">Pico de guías creadas por día</h3>
        <p className="panel-sub mb-2">Columna &quot;Fecha&quot; — el día pico se resalta en rojo</p>
        <DailyChart data={report.picoPorDia} />
      </div>

      <div className="panel p-4">
        <h3 className="panel-title">Guías por cantidad de estados registrados</h3>
        <p className="panel-sub mb-2">
          1 = sin revisiones. Más de 1 suele indicar duplicados/reprocesos (ver columna &quot;Cantidad estados&quot; en la tabla).
        </p>
        <EstadoChart data={report.porCantidadEstados} />
      </div>

      <GuiasTable
        title="Guías en estado diferente a Finalizado"
        rows={report.pendientes}
        exportFilename={`${filePrefix}_pendientes`}
        showProyecto={showProyecto}
        projectId={projectId}
        emptyMessage="Todas las guías están Finalizadas."
      />

      {projectId && <MonthlySummary projectId={projectId} pendientes={report.pendientes} />}

      {estadoDrill && (
        <DrilldownModal
          title={`Guías en estado "${estadoDrill.estado}"`}
          rows={estadoDrill.rows}
          projectId={projectId}
          loading={estadoDrill.loading}
          exportFilename={`${filePrefix}_estado_${estadoDrill.estado}`}
          onClose={() => setEstadoDrill(null)}
        />
      )}
    </div>
  );
}
