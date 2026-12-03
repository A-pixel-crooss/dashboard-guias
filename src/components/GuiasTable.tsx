"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { AgingGuia, GuiaRecord } from "@/lib/types";
import { formatDateTime, formatDateOnly } from "@/lib/format";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadXlsx } from "@/lib/exportXlsx";
import { canonicalEstado, canonicalNovedad } from "@/lib/estadoNormalize";
import { CommentsModal } from "./CommentsModal";

type Row =
  | (GuiaRecord & {
      proyecto?: string;
      proyectoId?: string;
      legalizado?: boolean;
      fechaLegalizacion?: string | null;
    })
  | (AgingGuia & { legalizado?: boolean; fechaLegalizacion?: string | null });

interface CommentItem {
  text: string;
  userName: string;
  createdAt: string;
}

function hasDiasAbierta(row: Row | undefined): row is AgingGuia {
  return !!row && "diasAbierta" in row;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function diasAbiertaFor(r: Row): number | null {
  if (hasDiasAbierta(r)) return r.diasAbierta;
  const ref = r.fechaCreacion ?? r.fecha;
  if (!ref) return null;
  return Math.floor((Date.now() - new Date(ref).getTime()) / DAY_MS);
}

type SortKey =
  | "guia"
  | "estado"
  | "cliente"
  | "ciudad"
  | "placa"
  | "fechaCreacion"
  | "fechaAsignacion"
  | "diasAbierta"
  | "legalizado"
  | "cantidadEstados";

const PAGE_STEP = 100;
const MAX_HEIGHT = 440;

export function GuiasTable({
  title,
  rows,
  exportFilename,
  showProyecto = false,
  projectId,
  emptyMessage = "No hay guías en esta categoría.",
}: {
  title: string;
  rows: Row[];
  /** Nombre base del archivo, sin extensión (se agrega .csv / .xlsx según el botón). */
  exportFilename: string;
  showProyecto?: boolean;
  /** Proyecto por defecto para comentarios cuando la fila no trae su propio proyectoId (vista unificada). */
  projectId?: string;
  emptyMessage?: string;
}) {
  const [commentTarget, setCommentTarget] = useState<{ projectId: string; guia: string } | null>(null);
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState("");
  const [novedadFilter, setNovedadFilter] = useState("");
  const [ciudadFilter, setCiudadFilter] = useState("");
  const [legalizadoFilter, setLegalizadoFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("fechaCreacion");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [commentsByGuia, setCommentsByGuia] = useState<Record<string, CommentItem[]>>({});
  const [legalizacionByKey, setLegalizacionByKey] = useState<Record<string, string | null>>({});
  const [coveredProjectIds, setCoveredProjectIds] = useState<Set<string>>(new Set());
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set());

  function toggleExpanded(key: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicia la ventana visible al cambiar filtros/orden
    setVisibleCount(PAGE_STEP);
  }, [search, estadoFilter, novedadFilter, ciudadFilter, legalizadoFilter, fromDate, toDate, sortKey, sortDir, rows]);

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r.proyectoId ?? projectId).filter(Boolean))) as string[];
    if (ids.length === 0) return;
    let cancelled = false;
    Promise.all(
      ids.map((id) =>
        fetch(`/api/projects/${id}/comments`)
          .then((r) => (r.ok ? r.json() : { byGuia: {} }))
          .then((d) => ({ id, byGuia: (d.byGuia ?? {}) as Record<string, CommentItem[]> }))
      )
    ).then((results) => {
      if (cancelled) return;
      const map: Record<string, CommentItem[]> = {};
      for (const { id, byGuia } of results) {
        for (const [guia, list] of Object.entries(byGuia)) map[`${id}:${guia}`] = list;
      }
      setCommentsByGuia(map);
    });
    return () => {
      cancelled = true;
    };
  }, [rows, projectId]);

  useEffect(() => {
    // Si las filas ya traen "legalizado" (ej. la propia pestaña de Legalización), no hace
    // falta volver a consultarlo aparte.
    if (rows.length > 0 && rows.every((r) => typeof r.legalizado === "boolean")) return;
    const items = rows
      .map((r) => {
        const pid = r.proyectoId ?? projectId;
        return pid ? { projectId: pid, guia: r.guia } : null;
      })
      .filter((x): x is { projectId: string; guia: string } => !!x);
    if (items.length === 0) return;
    let cancelled = false;
    // Una sola consulta por carga de tabla, con solo las guías que de verdad están en pantalla
    // (no el padrón histórico completo), para no saturar la hoja de Google con muchas tablas a la vez.
    fetch("/api/legalizacion/match", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items }),
    })
      .then((r) => (r.ok ? r.json() : { tags: {}, coveredProjectIds: [] }))
      .then((d) => {
        if (cancelled) return;
        setLegalizacionByKey((d.tags ?? {}) as Record<string, string | null>);
        setCoveredProjectIds(new Set((d.coveredProjectIds ?? []) as string[]));
      });
    return () => {
      cancelled = true;
    };
  }, [rows, projectId]);

  const estadosDisponibles = useMemo(() => {
    const set = new Set(rows.map((r) => canonicalEstado(r.estado)).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const novedadesDisponibles = useMemo(() => {
    const set = new Set(rows.map((r) => canonicalNovedad(r.novedad)).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const ciudadesDisponibles = useMemo(() => {
    const set = new Set(rows.map((r) => r.ciudad?.trim()).filter((c): c is string => !!c));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const hasLegalizadoData = useMemo(
    () => rows.some((r) => typeof r.legalizado === "boolean") || coveredProjectIds.size > 0,
    [rows, coveredProjectIds]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (estadoFilter && canonicalEstado(r.estado) !== estadoFilter) return false;
      if (novedadFilter && canonicalNovedad(r.novedad) !== novedadFilter) return false;
      if (ciudadFilter && r.ciudad?.trim() !== ciudadFilter) return false;
      if (legalizadoFilter === "si" && !legalizadoFor(r)) return false;
      if (legalizadoFilter === "no" && legalizadoFor(r) !== false) return false;
      const ref = r.fechaCreacion ?? r.fecha;
      if (fromDate && (!ref || ref.slice(0, 10) < fromDate)) return false;
      if (toDate && (!ref || ref.slice(0, 10) > toDate)) return false;
      if (!term) return true;
      return r.guia.toLowerCase().includes(term) || r.cliente.toLowerCase().includes(term);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- legalizadoFor cierra sobre legalizacionByKey/coveredProjectIds, ya listados
  }, [rows, search, estadoFilter, novedadFilter, ciudadFilter, legalizadoFilter, fromDate, toDate, legalizacionByKey, coveredProjectIds]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortKey) {
        case "diasAbierta": {
          const av = diasAbiertaFor(a) ?? -Infinity;
          const bv = diasAbiertaFor(b) ?? -Infinity;
          return (av - bv) * dir;
        }
        case "fechaCreacion": {
          const av = a.fechaCreacion ?? a.fecha ?? "";
          const bv = b.fechaCreacion ?? b.fecha ?? "";
          return av.localeCompare(bv) * dir;
        }
        case "fechaAsignacion": {
          const av = a.fechaAsignacion ?? "";
          const bv = b.fechaAsignacion ?? "";
          return av.localeCompare(bv) * dir;
        }
        case "legalizado": {
          const av = legalizadoFor(a) ? 1 : 0;
          const bv = legalizadoFor(b) ? 1 : 0;
          return (av - bv) * dir;
        }
        case "cantidadEstados": {
          const av = a.cantidadEstados ?? -Infinity;
          const bv = b.cantidadEstados ?? -Infinity;
          return (av - bv) * dir;
        }
        default: {
          const key = sortKey as "guia" | "estado" | "cliente" | "ciudad" | "placa";
          return (a[key] ?? "").localeCompare(b[key] ?? "") * dir;
        }
      }
    });
    return copy;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- legalizadoFor cierra sobre estado ya reflejado en "filtered"
  }, [filtered, sortKey, sortDir]);

  const visible = sorted.slice(0, visibleCount);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  function sortIndicator(key: SortKey) {
    if (sortKey !== key) return "";
    return sortDir === "asc" ? " ▲" : " ▼";
  }

  function commentsKeyFor(r: Row): string | undefined {
    const pid = r.proyectoId ?? projectId;
    return pid ? `${pid}:${r.guia}` : undefined;
  }

  /** undefined = no hay fuente de legalización para el proyecto de esta fila (no aplica). */
  function legalizadoFor(r: Row): boolean | undefined {
    if (typeof r.legalizado === "boolean") return r.legalizado;
    const pid = r.proyectoId ?? projectId;
    if (!pid || !coveredProjectIds.has(pid)) return undefined;
    return `${pid}:${r.guia}` in legalizacionByKey;
  }

  function fechaLegalizacionFor(r: Row): string | null | undefined {
    if (typeof r.legalizado === "boolean") return r.fechaLegalizacion ?? null;
    const pid = r.proyectoId ?? projectId;
    if (!pid || !coveredProjectIds.has(pid)) return undefined;
    const key = `${pid}:${r.guia}`;
    return key in legalizacionByKey ? legalizacionByKey[key] : undefined;
  }

  function buildExportRows() {
    return sorted.map((r) => {
      const key = commentsKeyFor(r);
      const comments = key ? commentsByGuia[key] ?? [] : [];
      return {
        Guia: r.guia,
        Estado: canonicalEstado(r.estado),
        Novedad: r.novedad,
        Cliente: r.cliente,
        Ciudad: r.ciudad,
        Placa: r.placa ?? "",
        ...(showProyecto ? { Proyecto: r.proyecto ?? "" } : {}),
        "Fecha creación": formatDateTime(r.fechaCreacion ?? r.fecha),
        "Fecha asignación": formatDateTime(r.fechaAsignacion),
        "Días abierta": diasAbiertaFor(r) ?? "",
        "Cantidad estados": r.cantidadEstados ?? "",
        "Estados previos": (r.estadosHistorial ?? []).join(" > "),
        ...(hasLegalizadoData
          ? {
              Legalizado:
                legalizadoFor(r) === undefined ? "N/A" : legalizadoFor(r) ? "Sí" : "No",
              "Fecha legalización": formatDateOnly(fechaLegalizacionFor(r) ?? null),
            }
          : {}),
        Comentarios: comments.map((c) => `${c.text} (${c.userName}, ${formatDateTime(c.createdAt)})`).join(" | "),
      };
    });
  }

  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <h3 className="panel-title">
          {title}{" "}
          <span className="font-sans text-xs font-normal normal-case tracking-normal text-[var(--muted)]">
            ({sorted.length} de {rows.length})
          </span>
        </h3>
        <div className="flex gap-2">
          <button
            onClick={() => downloadCsv(`${exportFilename}.csv`, buildExportRows())}
            disabled={sorted.length === 0}
            className="shrink-0 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Exportar CSV
          </button>
          <button
            onClick={() => downloadXlsx(`${exportFilename}.xlsx`, buildExportRows())}
            disabled={sorted.length === 0}
            className="shrink-0 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Exportar Excel
          </button>
        </div>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-wrap items-end gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar guía o cliente…"
            className="min-w-[180px] flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
          />
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
          >
            <option value="">Todos los estados</option>
            {estadosDisponibles.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </select>
          {novedadesDisponibles.length > 0 && (
            <select
              value={novedadFilter}
              onChange={(e) => setNovedadFilter(e.target.value)}
              title="Filtra por la columna Observación — úsalo para centrarte en lo que toca revisar"
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            >
              <option value="">Observación: todas</option>
              {novedadesDisponibles.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          )}
          <select
            value={ciudadFilter}
            onChange={(e) => setCiudadFilter(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
          >
            <option value="">Todas las ciudades</option>
            {ciudadesDisponibles.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <label className="text-xs text-[var(--muted)]">Desde</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            />
          </div>
          <div className="flex items-center gap-1">
            <label className="text-xs text-[var(--muted)]">Hasta</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            />
          </div>
          {hasLegalizadoData && (
            <select
              value={legalizadoFilter}
              onChange={(e) => setLegalizadoFilter(e.target.value)}
              className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
            >
              <option value="">Legalizado: todas</option>
              <option value="si">Solo legalizadas</option>
              <option value="no">Solo sin legalizar</option>
            </select>
          )}
          {(fromDate || toDate) && (
            <button
              onClick={() => {
                setFromDate("");
                setToDate("");
              }}
              className="text-xs text-[var(--muted)] underline hover:text-[var(--ink)]"
            >
              Limpiar rango
            </button>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">{emptyMessage}</p>
      ) : sorted.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">
          Sin resultados para ese filtro/búsqueda.
        </p>
      ) : (
        <>
          <div className="overflow-auto" style={{ maxHeight: MAX_HEIGHT }}>
            <table className="data-table">
              <thead className="sticky top-0 z-10">
                <tr>
                  <th className="sortable-th" onClick={() => toggleSort("guia")}>
                    Guía{sortIndicator("guia")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("estado")}>
                    Estado{sortIndicator("estado")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("cantidadEstados")} title="Clic en el número de una fila para ver los estados previos">
                    Cantidad estados{sortIndicator("cantidadEstados")}
                  </th>
                  <th>Novedad</th>
                  <th className="sortable-th" onClick={() => toggleSort("cliente")}>
                    Cliente{sortIndicator("cliente")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("ciudad")}>
                    Ciudad{sortIndicator("ciudad")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("placa")}>
                    Placa{sortIndicator("placa")}
                  </th>
                  {showProyecto && <th>Proyecto</th>}
                  <th className="sortable-th" onClick={() => toggleSort("fechaCreacion")}>
                    Fecha creación{sortIndicator("fechaCreacion")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("fechaAsignacion")}>
                    Fecha asignación{sortIndicator("fechaAsignacion")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("diasAbierta")}>
                    Días abierta{sortIndicator("diasAbierta")}
                  </th>
                  {hasLegalizadoData && (
                    <>
                      <th className="sortable-th" onClick={() => toggleSort("legalizado")}>
                        Legalizado{sortIndicator("legalizado")}
                      </th>
                      <th>Fecha legalización</th>
                    </>
                  )}
                  <th className="col-sticky-end">Comentarios</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, idx) => {
                  const effectiveProjectId = r.proyectoId ?? projectId;
                  const key = commentsKeyFor(r);
                  const count = key ? (commentsByGuia[key]?.length ?? 0) : 0;
                  const dias = diasAbiertaFor(r);
                  const legalizado = legalizadoFor(r);
                  const fechaLeg = fechaLegalizacionFor(r);
                  const rowTint =
                    legalizado === undefined ? "" : legalizado ? "bg-[var(--good-bg)]" : "bg-[var(--bad-bg)]";
                  const rowKey = `${r.guia}-${idx}`;
                  const historial = r.estadosHistorial ?? [];
                  const isExpanded = expandedRows.has(rowKey);
                  return (
                    <Fragment key={rowKey}>
                    <tr className={rowTint}>
                      <td className="font-mono text-xs">{r.guia}</td>
                      <td>{canonicalEstado(r.estado)}</td>
                      <td>
                        {r.cantidadEstados != null ? (
                          <button
                            onClick={() => toggleExpanded(rowKey)}
                            disabled={historial.length === 0}
                            title={historial.length > 0 ? "Ver los estados previos de esta guía" : undefined}
                            className={`pill ${r.cantidadEstados > 1 ? "pill-warn" : "pill-good"} ${historial.length === 0 ? "cursor-default" : ""}`}
                          >
                            {r.cantidadEstados}
                            {historial.length > 0 ? (isExpanded ? " ▲" : " ▼") : ""}
                          </button>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td>{r.novedad}</td>
                      <td>{r.cliente || "—"}</td>
                      <td>{r.ciudad || "—"}</td>
                      <td>{r.placa || "—"}</td>
                      {showProyecto && <td>{r.proyecto ?? "—"}</td>}
                      <td>{formatDateTime(r.fechaCreacion ?? r.fecha)}</td>
                      <td>{formatDateTime(r.fechaAsignacion)}</td>
                      <td className={dias != null && dias > 2 ? "font-semibold text-[var(--bad)]" : ""}>
                        {dias ?? "—"}
                      </td>
                      {hasLegalizadoData && (
                        <>
                          <td>
                            {legalizado === undefined ? (
                              "—"
                            ) : (
                              <span className={`pill ${legalizado ? "pill-good" : "pill-bad"}`}>
                                {legalizado ? "Legalizado" : "Sin legalizar"}
                              </span>
                            )}
                          </td>
                          <td>{fechaLeg ? formatDateOnly(fechaLeg) : "—"}</td>
                        </>
                      )}
                      <td className="col-sticky-end">
                        {effectiveProjectId && (
                          <button
                            title="Ver / agregar comentario"
                            onClick={() => setCommentTarget({ projectId: effectiveProjectId, guia: r.guia })}
                            className={`pill ${count > 0 ? "pill-good" : "pill-warn"}`}
                          >
                            💬 {count > 0 ? count : "justificar"}
                          </button>
                        )}
                      </td>
                    </tr>
                    {isExpanded && historial.length > 0 && (
                      <tr className="bg-[var(--surface-muted)]">
                        <td colSpan={100} className="text-xs text-[var(--ink-soft)]">
                          Estados previos (en orden): {historial.join(" → ")} → <strong>{canonicalEstado(r.estado)}</strong> (definitivo)
                        </td>
                      </tr>
                    )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {visibleCount < sorted.length && (
            <div className="border-t border-[var(--border)] px-4 py-2.5 text-center">
              <button
                onClick={() => setVisibleCount((v) => v + PAGE_STEP)}
                className="rounded-md border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
              >
                Mostrar más ({visible.length} de {sorted.length})
              </button>
            </div>
          )}
        </>
      )}
      {commentTarget && (
        <CommentsModal
          projectId={commentTarget.projectId}
          guia={commentTarget.guia}
          onClose={() => setCommentTarget(null)}
          onCountChange={() => {
            // Refresca el mapa completo para mantener también el texto de los comentarios.
            const key = `${commentTarget.projectId}:${commentTarget.guia}`;
            fetch(`/api/projects/${commentTarget.projectId}/comments?guia=${encodeURIComponent(commentTarget.guia)}`)
              .then((r) => (r.ok ? r.json() : { comments: [] }))
              .then((d) => setCommentsByGuia((prev) => ({ ...prev, [key]: d.comments ?? [] })));
          }}
        />
      )}
    </div>
  );
}
