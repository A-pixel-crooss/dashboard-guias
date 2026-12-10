"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { CityStat, ProjectSummary, UnifiedReport } from "@/lib/types";
import { ReportBody } from "./ReportBody";
import { ReportStats } from "./ReportStats";
import { DateFilterBar } from "./DateFilterBar";
import { ALL_DATE_FILTER, filterRecordsByDate, type DateFilterValue } from "@/lib/dateFilter";
import { formatNumber, formatPercent } from "@/lib/format";
import { effectivenessClass } from "@/lib/tone";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/supabase/paginate";
import { projectFromRow, guiaFromRow, validadasFromComments, type ProjectRow, type GuiaRow, type CommentRow } from "@/lib/supabase/mappers";
import { computeAvailableMonths, computeUnifiedReport } from "@/lib/report";

type SortKey = keyof Pick<
  ProjectSummary,
  | "name"
  | "totalGuias"
  | "totalFinalizado"
  | "totalNovedad"
  | "totalPendientes"
  | "totalSinJustificar"
  | "totalAbiertasMas2Dias"
  | "porcentajeEfectividad"
>;

type CitySortKey = keyof Pick<
  CityStat,
  "ciudad" | "totalGuias" | "totalFinalizado" | "totalNovedad" | "totalPendientes" | "totalSinJustificar" | "porcentajeEfectividad"
>;

export function UnifiedView({ refreshKey }: { refreshKey: number }) {
  const [report, setReport] = useState<UnifiedReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("totalGuias");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [citySortKey, setCitySortKey] = useState<CitySortKey>("totalGuias");
  const [citySortDir, setCitySortDir] = useState<"asc" | "desc">("desc");
  const [expandedCities, setExpandedCities] = useState<Set<string>>(new Set());
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());

  function toggleCityExpanded(ciudad: string) {
    setExpandedCities((prev) => {
      const next = new Set(prev);
      if (next.has(ciudad)) next.delete(ciudad);
      else next.add(ciudad);
      return next;
    });
  }

  function toggleProjectExpanded(id: string) {
    setExpandedProjects((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const [dateFilter, setDateFilter] = useState<DateFilterValue>(ALL_DATE_FILTER);
  const [filterLoading, setFilterLoading] = useState(false);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- recarga todo el reporte al cambiar filtro/refreshKey
    (dateFilter.mode === "all" ? setLoading : setFilterLoading)(true);

    async function load() {
      const [{ data: projectRows, error: projectsErr }, { data: guiaRows, error: guiasErr }, { data: commentRows }] =
        await Promise.all([
          supabase.from("projects").select("*"),
          selectAllPages<GuiaRow>((from, to) =>
            supabase.from("guias").select("*", { count: "exact" }).range(from, to)
          ),
          selectAllPages<Pick<CommentRow, "project_id" | "guia" | "resolved">>((from, to) =>
            supabase.from("comments").select("project_id, guia, resolved", { count: "exact" }).range(from, to)
          ),
        ]);
      if (!active) return;
      if (projectsErr || guiasErr) {
        setError("No se pudo cargar el reporte unificado.");
        return;
      }
      const projects = ((projectRows as ProjectRow[]) ?? []).map(projectFromRow);
      const allGuias = guiaRows.map((r) => ({ ...guiaFromRow(r), __projectId: r.project_id }));
      const validadas = validadasFromComments(commentRows);

      // Histórico completo (sin filtro de fecha), para no ofrecer en el selector un mes vacío.
      setAvailableMonths(computeAvailableMonths(allGuias));

      const filtered = filterRecordsByDate(allGuias, dateFilter);
      const byProject = new Map<string, { id: string; name: string; records: typeof allGuias }>();
      for (const p of projects) byProject.set(p.id, { id: p.id, name: p.name, records: [] });
      for (const r of filtered) {
        const entry = byProject.get(r.__projectId);
        if (entry) entry.records.push(r);
      }
      const projectsRecords = Array.from(byProject.values()).map(({ id, name, records }) => ({
        id,
        name,
        records: records.map(({ __projectId, ...rest }) => {
          void __projectId;
          return rest;
        }),
      }));
      setReport(computeUnifiedReport(projectsRecords, new Date(), validadas));
    }

    load()
      .catch(() => {
        if (active) setError("No se pudo cargar el reporte unificado.");
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setFilterLoading(false);
        }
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
    const base = report?.porProyecto ?? [];
    const copy = [...base];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      if (sortKey === "name") return a.name.localeCompare(b.name) * dir;
      return (a[sortKey] - b[sortKey]) * dir;
    });
    return copy;
  }, [report, sortKey, sortDir]);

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
          <div>
            <h3 className="panel-title">Comparativa por proyecto</h3>
            <p className="panel-sub">Clic en un proyecto para ver su desglose por ciudad.</p>
          </div>
          {filterLoading && <span className="text-xs text-[var(--muted)]">Actualizando…</span>}
        </div>
        <DateFilterBar value={dateFilter} onChange={setDateFilter} availableMonths={availableMonths} />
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
              <th
                className="sortable-th"
                onClick={() => toggleSort("totalSinJustificar")}
                title="De las 'Por revisar', cuántas no tienen todavía un comentario marcado como Resuelto"
              >
                Sin justificar{sortIndicator("totalSinJustificar")}
              </th>
              <th className="sortable-th" onClick={() => toggleSort("totalAbiertasMas2Dias")}>
                Abiertas +2 días{sortIndicator("totalAbiertasMas2Dias")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedProyectos.map((p) => {
              const isExpanded = expandedProjects.has(p.id);
              return (
                <Fragment key={p.id}>
                  <tr className="cursor-pointer" onClick={() => toggleProjectExpanded(p.id)}>
                    <td className="font-semibold text-[var(--ink)]">
                      {isExpanded ? "▾ " : "▸ "}
                      {p.name}
                    </td>
                    <td>{formatNumber(p.totalGuias)}</td>
                    <td>{formatNumber(p.totalFinalizado)}</td>
                    <td className={p.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                      {formatNumber(p.totalNovedad)}
                    </td>
                    <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(p.porcentajeEfectividad)}`}>
                      {formatPercent(p.porcentajeEfectividad)}
                    </td>
                    <td className={p.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                      {formatNumber(p.totalPendientes)}
                    </td>
                    <td className={p.totalSinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                      {formatNumber(p.totalSinJustificar)}
                    </td>
                    <td className={p.totalAbiertasMas2Dias > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                      {formatNumber(p.totalAbiertasMas2Dias)}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={8} className="bg-[var(--surface-muted)] p-0">
                        <table className="data-table w-full">
                          <thead>
                            <tr>
                              <th className="pl-8">Ciudad (en {p.name})</th>
                              <th>Total</th>
                              <th>Finalizado</th>
                              <th>Novedad</th>
                              <th>% Efectividad</th>
                              <th>Por revisar</th>
                              <th>Sin justificar</th>
                            </tr>
                          </thead>
                          <tbody>
                            {p.porCiudad.map((c) => (
                              <tr key={c.ciudad}>
                                <td className="pl-8">{c.ciudad}</td>
                                <td>{formatNumber(c.totalGuias)}</td>
                                <td>{formatNumber(c.totalFinalizado)}</td>
                                <td className={c.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                                  {formatNumber(c.totalNovedad)}
                                </td>
                                <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(c.porcentajeEfectividad)}`}>
                                  {formatPercent(c.porcentajeEfectividad)}
                                </td>
                                <td className={c.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                                  {formatNumber(c.totalPendientes)}
                                </td>
                                <td className={c.totalSinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                                  {formatNumber(c.totalSinJustificar)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="panel space-y-3 overflow-x-auto p-4">
        <h3 className="panel-title">Unificación por ciudad</h3>
        <p className="panel-sub">
          Cada ciudad tiene un encargado — úsala para comparar efectividad y cantidad de novedades entre ellos.
          Clic en una ciudad para ver su desglose por proyecto.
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
              <th
                className="sortable-th"
                onClick={() => toggleCitySort("totalSinJustificar")}
                title="De las 'Por revisar', cuántas no tienen todavía un comentario marcado como Resuelto"
              >
                Sin justificar{citySortIndicator("totalSinJustificar")}
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedCiudades.map((c) => {
              const isExpanded = expandedCities.has(c.ciudad);
              return (
                <Fragment key={c.ciudad}>
                  <tr className="cursor-pointer" onClick={() => toggleCityExpanded(c.ciudad)}>
                    <td className="font-semibold text-[var(--ink)]">
                      {isExpanded ? "▾ " : "▸ "}
                      {c.ciudad}
                    </td>
                    <td>{formatNumber(c.totalGuias)}</td>
                    <td>{formatNumber(c.totalFinalizado)}</td>
                    <td className={c.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                      {formatNumber(c.totalNovedad)}
                    </td>
                    <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(c.porcentajeEfectividad)}`}>
                      {formatPercent(c.porcentajeEfectividad)}
                    </td>
                    <td className={c.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                      {formatNumber(c.totalPendientes)}
                    </td>
                    <td className={c.totalSinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                      {formatNumber(c.totalSinJustificar)}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={7} className="bg-[var(--surface-muted)] p-0">
                        <table className="data-table w-full">
                          <thead>
                            <tr>
                              <th className="pl-8">Proyecto (en {c.ciudad})</th>
                              <th>Total</th>
                              <th>Finalizado</th>
                              <th>Novedad</th>
                              <th>% Efectividad</th>
                              <th>Por revisar</th>
                              <th>Sin justificar</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.porProyecto.map((p) => (
                              <tr key={p.proyectoId}>
                                <td className="pl-8">{p.proyectoNombre}</td>
                                <td>{formatNumber(p.totalGuias)}</td>
                                <td>{formatNumber(p.totalFinalizado)}</td>
                                <td className={p.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                                  {formatNumber(p.totalNovedad)}
                                </td>
                                <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(p.porcentajeEfectividad)}`}>
                                  {formatPercent(p.porcentajeEfectividad)}
                                </td>
                                <td className={p.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                                  {formatNumber(p.totalPendientes)}
                                </td>
                                <td className={p.totalSinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                                  {formatNumber(p.totalSinJustificar)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <ReportBody report={report} showProyecto filePrefix="general" hideStats />
    </div>
  );
}
