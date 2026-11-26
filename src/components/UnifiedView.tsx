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
    return <p className="py-10 text-center text-sm text-zinc-400">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-rose-500">{error}</p>;
  }
  if (!report) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
          Todos los proyectos
        </h2>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Vista consolidada de los {report.porProyecto.length} proyectos.
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              <th className="px-4 py-2 font-medium">Proyecto</th>
              <th className="px-4 py-2 font-medium">Total</th>
              <th className="px-4 py-2 font-medium">Finalizadas</th>
              <th className="px-4 py-2 font-medium">% Finalizado</th>
              <th className="px-4 py-2 font-medium">En otro estado</th>
              <th className="px-4 py-2 font-medium">Abiertas +2 días</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {report.porProyecto.map((p) => (
              <tr key={p.id} className="text-zinc-700 dark:text-zinc-200">
                <td className="px-4 py-2 font-medium">{p.name}</td>
                <td className="px-4 py-2">{formatNumber(p.totalGuias)}</td>
                <td className="px-4 py-2">{formatNumber(p.totalFinalizado)}</td>
                <td className="px-4 py-2">{formatPercent(p.porcentajeFinalizado)}</td>
                <td className="px-4 py-2">{formatNumber(p.totalPendientes)}</td>
                <td
                  className={`px-4 py-2 font-semibold ${p.totalAbiertasMas2Dias > 0 ? "text-rose-600 dark:text-rose-400" : ""}`}
                >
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
