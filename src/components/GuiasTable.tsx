"use client";

import { useEffect, useMemo, useState } from "react";
import type { AgingGuia, GuiaRecord } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { downloadCsv } from "@/lib/exportCsv";
import { CommentsModal } from "./CommentsModal";

type Row = (GuiaRecord & { proyecto?: string; proyectoId?: string }) | AgingGuia;

function hasDiasAbierta(row: Row | undefined): row is AgingGuia {
  return !!row && "diasAbierta" in row;
}

type SortKey = "guia" | "estado" | "cliente" | "conductor" | "fecha" | "diasAbierta";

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
  exportFilename: string;
  showProyecto?: boolean;
  /** Proyecto por defecto para comentarios cuando la fila no trae su propio proyectoId (vista unificada). */
  projectId?: string;
  emptyMessage?: string;
}) {
  const [commentTarget, setCommentTarget] = useState<{ projectId: string; guia: string } | null>(null);
  const [search, setSearch] = useState("");
  const [estadoFilter, setEstadoFilter] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>(hasDiasAbierta(rows[0]) ? "diasAbierta" : "fecha");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicia la ventana visible al cambiar filtros/orden
    setVisibleCount(PAGE_STEP);
  }, [search, estadoFilter, sortKey, sortDir, rows]);

  useEffect(() => {
    const ids = Array.from(new Set(rows.map((r) => r.proyectoId ?? projectId).filter(Boolean))) as string[];
    if (ids.length === 0) return;
    let cancelled = false;
    Promise.all(
      ids.map((id) =>
        fetch(`/api/projects/${id}/comments`)
          .then((r) => (r.ok ? r.json() : { counts: {} }))
          .then((d) => ({ id, counts: (d.counts ?? {}) as Record<string, number> }))
      )
    ).then((results) => {
      if (cancelled) return;
      const map: Record<string, number> = {};
      for (const { id, counts } of results) {
        for (const [guia, count] of Object.entries(counts)) map[`${id}:${guia}`] = count;
      }
      setCommentCounts(map);
    });
    return () => {
      cancelled = true;
    };
  }, [rows, projectId]);

  const estadosDisponibles = useMemo(() => {
    const set = new Set(rows.map((r) => r.estado.trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [rows]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (estadoFilter && r.estado.trim() !== estadoFilter) return false;
      if (!term) return true;
      return r.guia.toLowerCase().includes(term) || r.cliente.toLowerCase().includes(term);
    });
  }, [rows, search, estadoFilter]);

  const sorted = useMemo(() => {
    const copy = [...filtered];
    const dir = sortDir === "asc" ? 1 : -1;
    copy.sort((a, b) => {
      switch (sortKey) {
        case "diasAbierta": {
          const av = hasDiasAbierta(a) ? a.diasAbierta : -Infinity;
          const bv = hasDiasAbierta(b) ? b.diasAbierta : -Infinity;
          return (av - bv) * dir;
        }
        case "fecha": {
          const av = a.fecha ?? a.fechaCreacion ?? "";
          const bv = b.fecha ?? b.fechaCreacion ?? "";
          return av.localeCompare(bv) * dir;
        }
        default: {
          const key = sortKey as "guia" | "estado" | "cliente" | "conductor";
          return (a[key] ?? "").localeCompare(b[key] ?? "") * dir;
        }
      }
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const visible = sorted.slice(0, visibleCount);
  const showDiasAbierta = hasDiasAbierta(rows[0]);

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

  return (
    <div className="panel">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3">
        <h3 className="panel-title">
          {title} <span className="font-sans text-xs font-normal normal-case tracking-normal text-[var(--muted)]">({sorted.length} de {rows.length})</span>
        </h3>
        <button
          onClick={() =>
            downloadCsv(
              exportFilename,
              sorted.map((r) => ({
                Guia: r.guia,
                Estado: r.estado,
                Novedad: r.novedad,
                Cliente: r.cliente,
                Ciudad: r.ciudad,
                Conductor: r.conductor,
                ...(showProyecto ? { Proyecto: r.proyecto ?? "" } : {}),
                Fecha: r.fecha ? formatDateTime(r.fecha) : r.fechaCreacion ? formatDateTime(r.fechaCreacion) : "",
                ...(hasDiasAbierta(r) ? { "Días abierta": r.diasAbierta } : {}),
              }))
            )
          }
          disabled={sorted.length === 0}
          className="shrink-0 rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Exportar CSV
        </button>
      </div>

      {rows.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar guía o cliente…"
            className="min-w-[200px] flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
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
                  <th>Novedad</th>
                  <th className="sortable-th" onClick={() => toggleSort("cliente")}>
                    Cliente{sortIndicator("cliente")}
                  </th>
                  <th className="sortable-th" onClick={() => toggleSort("conductor")}>
                    Conductor / recurso{sortIndicator("conductor")}
                  </th>
                  {showProyecto && <th>Proyecto</th>}
                  <th className="sortable-th" onClick={() => toggleSort("fecha")}>
                    Fecha{sortIndicator("fecha")}
                  </th>
                  {showDiasAbierta && (
                    <th className="sortable-th" onClick={() => toggleSort("diasAbierta")}>
                      Días abierta{sortIndicator("diasAbierta")}
                    </th>
                  )}
                  <th>Comentarios</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((r, idx) => {
                  const effectiveProjectId = r.proyectoId ?? projectId;
                  const count = effectiveProjectId ? commentCounts[`${effectiveProjectId}:${r.guia}`] ?? 0 : 0;
                  return (
                    <tr key={`${r.guia}-${idx}`}>
                      <td className="font-mono text-xs">{r.guia}</td>
                      <td>{r.estado}</td>
                      <td>{r.novedad}</td>
                      <td>{r.cliente || "—"}</td>
                      <td>{r.conductor || "—"}</td>
                      {showProyecto && <td>{r.proyecto ?? "—"}</td>}
                      <td>{formatDateTime(r.fecha ?? r.fechaCreacion)}</td>
                      {hasDiasAbierta(r) && (
                        <td className="font-semibold text-[var(--bad)]">{r.diasAbierta}</td>
                      )}
                      <td>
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
          onCountChange={(count) => {
            const key = `${commentTarget.projectId}:${commentTarget.guia}`;
            setCommentCounts((prev) => ({ ...prev, [key]: count }));
          }}
        />
      )}
    </div>
  );
}
