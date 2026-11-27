"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProjectSummary, UnifiedReport } from "@/lib/types";
import { ReportBody } from "./ReportBody";
import { DateFilterBar } from "./DateFilterBar";
import { ALL_DATE_FILTER, dateFilterToSearchParams, type DateFilterValue } from "@/lib/dateFilter";
import { formatNumber, formatPercent } from "@/lib/format";

type SortKey = keyof Pick<
  ProjectSummary,
  "name" | "totalGuias" | "totalFinalizado" | "porcentajeFinalizado" | "totalPendientes" | "totalAbiertasMas2Dias"
>;

export function UnifiedView({ refreshKey }: { refreshKey: number }) {
  const [report, setReport] = useState<UnifiedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("totalGuias");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

  const [dateFilter, setDateFilter] = useState<DateFilterValue>(ALL_DATE_FILTER);
  const [filteredProyectos, setFilteredProyectos] = useState<ProjectSummary[] | null>(null);
  const [filterLoading, setFilterLoading] = useState(false);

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

  useEffect(() => {
    if (dateFilter.mode === "all") {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sin filtro, la tabla usa el reporte completo
      setFilteredProyectos(null);
      return;
    }
    let active = true;
    setFilterLoading(true);
    const params = dateFilterToSearchParams(dateFilter);
    fetch(`/api/report/unified?${params.toString()}`)
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        if (active) setFilteredProyectos((data.report as UnifiedReport).porProyecto);
      })
      .catch(() => {
        if (active) setFilteredProyectos(null);
      })
      .finally(() => {
        if (active) setFilterLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dateFilter, refreshKey]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir(key === "name" ? "asc" : "desc");
    }
  }

  function sortIndicator(key: SortKey) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  }

  const sortedProyectos = useMemo(() => {
    const base = filteredProyectos ?? report?.porProyecto ?? [];
    const copy = [...base];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
      return (a[sortKey] - b[sortKey]) * dir;
    });
    return copy;
  }, [report, filteredProyectos, sortKey, sortDir]);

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
          General
        </h2>
        <p className="panel-sub">Vista consolidada de los {report.porProyecto.length} proyectos.</p>
      </div>

      <div className="panel space-y-3 overflow-x-auto p-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="panel-title">Comparativa por proyecto</h3>
          {filterLoading && <span className="text-xs text-[var(--muted)]">Actualizando…</span>}
        </div>
        <DateFilterBar value={dateFilter} onChange={setDateFilter} />
        <table className="data-table">
          <thead>
            <tr>
              <th className="sortable-th" onClick={() => toggleSort("name")}>
                Proyecto{sortIndicator("name")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalGuias")}>
                Total{sortIndicator("totalGuias")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalFinalizado")}>
                Finalizadas{sortIndicator("totalFinalizado")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("porcentajeFinalizado")}>
                % Finalizado{sortIndicator("porcentajeFinalizado")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalPendientes")}>
                En otro estado{sortIndicator("totalPendientes")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalAbiertasMas2Dias")}>
                Abiertas +2 días{sortIndicator("totalAbiertasMas2Dias")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedProyectos.map((p) => (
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

      <ReportBody report={report} showProyecto filePrefix="general" />
    </div>
  );
}
