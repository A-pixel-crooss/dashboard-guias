"use client";

import { useEffect, useState } from "react";
import type { UnifiedReport } from "@/lib/types";
import { ReportBody } from "./ReportBody";
import { formatNumber, formatPercent } from "@/lib/format";

export function UnifiedView({ refreshKey }: { refreshKey: number }) {
  const [report, setReport] = useState<UnifiedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recarga el reporte unificado al cambiar refreshKey
    setLoading(true);
    fetch("/api/report/unified")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        if (active) setReport(data.report);
      })
      .catch(() => {
        if (active) setError("No se pudo cargar el reporte unificado.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  if (loading && !report) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }
  if (!report) return null;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
          Todos los proyectos
        </h2>
        <p className="panel-sub">Vista consolidada de los {report.porProyecto.length} proyectos.</p>
      </div>

      <div className="panel overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Proyecto</th>
              <th>Total</th>
              <th>Finalizadas</th>
              <th>% Finalizado</th>
              <th>En otro estado</th>
              <th>Abiertas +2 días</th>
            </tr>
          </thead>
          <tbody>
            {report.porProyecto.map((p) => (
              <tr key={p.id}>
                <td className="font-semibold text-[var(--ink)]">{p.name}</td>
                <td>{formatNumber(p.totalGuias)}</td>
                <td>{formatNumber(p.totalFinalizado)}</td>
                <td>{formatPercent(p.porcentajeFinalizado)}</td>
                <td>{formatNumber(p.totalPendientes)}</td>
                <td className={p.totalAbiertasMas2Dias > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(p.totalAbiertasMas2Dias)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReportBody report={report} showProyecto filePrefix="todos_los_proyectos" />
    </div>
  );
}
