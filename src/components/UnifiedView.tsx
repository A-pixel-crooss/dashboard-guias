"use client";

import { useEffect, useMemo, useState } from "react";
import type { CityStat, ProjectSummary, UnifiedReport } from "@/lib/types";
import { ReportBody } from "./ReportBody";
import { ReportStats } from "./ReportStats";
import { DateFilterBar } from "./DateFilterBar";
import { ALL_DATE_FILTER, dateFilterToSearchParams, type DateFilterValue } from "@/lib/dateFilter";
import { formatNumber, formatPercent } from "@/lib/format";

type SortKey = keyof Pick<
  ProjectSummary,
  "name" | "totalGuias" | "totalFinalizado" | "totalNovedad" | "totalPendientes" | "totalAbiertasMas2Dias" | "porcentajeEfectividad"
>;

type CitySortKey = keyof Pick<
  CityStat,
  "ciudad" | "totalGuias" | "totalFinalizado" | "totalNovedad" | "totalPendientes" | "porcentajeEfectividad"
>;

export function UnifiedView({ refreshKey }: { refreshKey: number }) {
  const [report, setReport] = useState<UnifiedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("totalGuias");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [citySortKey, setCitySortKey] = useState<CitySortKey>("totalGuias");
  const [citySortDir, setCitySortDir] = useState<"asc" | "desc">("desc");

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

  function toggleCitySort(key: CitySortKey) {
    if (citySortKey === key) {
      setCitySortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setCitySortKey(key);
      setCitySortDir(key === "ciudad" ? "asc" : "desc");
    }
  }

  function citySortIndicator(key: CitySortKey) {
    if (citySortKey !== key) return "";
    return citySortDir === "asc" ? " ▲" : " ▼";
  }

  const sortedCiudades = useMemo(() => {
    const base = report?.porCiudad ?? [];
    const copy = [...base];
    const dir = citySortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (citySortKey === "ciudad") return a.ciudad.localeCompare(b.ciudad) * dir;
      return (a[citySortKey] - b[citySortKey]) * dir;
    });
    return copy;
  }, [report, citySortKey, citySortDir]);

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

      <ReportStats report={report} />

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
                Total finalizado{sortIndicator("totalFinalizado")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalNovedad")}>
                Total novedad{sortIndicator("totalNovedad")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("porcentajeEfectividad")}>
                % Efectividad{sortIndicator("porcentajeEfectividad")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalPendientes")}>
                Por revisar{sortIndicator("totalPendientes")}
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
                <td className={p.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(p.totalNovedad)}
                </td>
                <td>{formatPercent(p.porcentajeEfectividad)}</td>
                <td className={p.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                  {formatNumber(p.totalPendientes)}
                </td>
                <td className={p.totalAbiertasMas2Dias > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(p.totalAbiertasMas2Dias)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel space-y-3 overflow-x-auto p-4">
        <h3 className="panel-title">Unificación por ciudad</h3>
        <p className="panel-sub">
          Cada ciudad tiene un encargado — úsala para comparar efectividad y cantidad de novedades entre ellos.
        </p>
        <table className="data-table">
          <thead>
            <tr>
              <th className="sortable-th" onClick={() => toggleCitySort("ciudad")}>
                Ciudad{citySortIndicator("ciudad")}
              </th>
              <th className="sortable-th" onClick={() => toggleCitySort("totalGuias")}>
                Total{citySortIndicator("totalGuias")}
              </th>
              <th className="sortable-th" onClick={() => toggleCitySort("totalFinalizado")}>
                Total finalizado{citySortIndicator("totalFinalizado")}
              </th>
              <th className="sortable-th" onClick={() => toggleCitySort("totalNovedad")}>
                Total novedad{citySortIndicator("totalNovedad")}
              </th>
              <th className="sortable-th" onClick={() => toggleCitySort("porcentajeEfectividad")}>
                % Efectividad{citySortIndicator("porcentajeEfectividad")}
              </th>
              <th className="sortable-th" onClick={() => toggleCitySort("totalPendientes")}>
                Por revisar{citySortIndicator("totalPendientes")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedCiudades.map((c) => (
              <tr key={c.ciudad}>
                <td className="font-semibold text-[var(--ink)]">{c.ciudad}</td>
                <td>{formatNumber(c.totalGuias)}</td>
                <td>{formatNumber(c.totalFinalizado)}</td>
                <td className={c.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(c.totalNovedad)}
                </td>
                <td>{formatPercent(c.porcentajeEfectividad)}</td>
                <td className={c.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                  {formatNumber(c.totalPendientes)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ReportBody report={report} showProyecto filePrefix="general" hideStats />
    </div>
  );
}
