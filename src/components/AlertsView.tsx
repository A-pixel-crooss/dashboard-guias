"use client";

import { useEffect, useMemo, useState } from "react";
import type { AgingGuia, GuiaRecord } from "@/lib/types";
import type { CommentRecord } from "@/lib/comments";
import { formatDateTime, formatNumber } from "@/lib/format";
import { DrilldownModal } from "./DrilldownModal";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/supabase/paginate";
import {
  projectFromRow,
  guiaFromRow,
  validadasFromComments,
  type ProjectRow,
  type GuiaRow,
  type CommentRow,
} from "@/lib/supabase/mappers";
import { computeReport, justificadaKeyFor } from "@/lib/report";

type TaggedGuia = (GuiaRecord & { proyecto: string; proyectoId: string }) | (AgingGuia & { proyecto: string; proyectoId: string });

interface AlertComment extends CommentRecord {
  proyecto: string;
  proyectoId: string;
}

interface ProjectAlertSummary {
  id: string;
  name: string;
  totalAbiertasMas2Dias: number;
  totalSinJustificar: number;
}

interface AlertsData {
  porProyecto: ProjectAlertSummary[];
  abiertasMas2Dias: TaggedGuia[];
  sinJustificar: TaggedGuia[];
  comments: AlertComment[];
}

const PAGE_STEP = 50;

export function AlertsView() {
  const [data, setData] = useState<AlertsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<"abiertas" | "sinJustificar" | null>(null);

  const [proyectoFilter, setProyectoFilter] = useState("");
  const [estadoFilter, setEstadoFilter] = useState<"" | "pendiente" | "resuelto">("pendiente");
  const [search, setSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [{ data: projectRows, error: pErr }, { data: guiaRows, error: gErr }, { data: comments }] =
        await Promise.all([
          supabase.from("projects").select("*"),
          selectAllPages<GuiaRow>((from, to) =>
            supabase.from("guias").select("*", { count: "exact" }).range(from, to)
          ),
          selectAllPages<CommentRow>((from, to) =>
            supabase.from("comments").select("*", { count: "exact" }).range(from, to)
          ),
        ]);
      if (pErr || gErr) throw new Error();
      const projects = ((projectRows as ProjectRow[]) ?? []).map(projectFromRow);
      const validadas = validadasFromComments(comments);

      const byProject = new Map<string, (GuiaRecord & { proyectoId: string })[]>();
      for (const r of guiaRows) {
        const list = byProject.get(r.project_id) ?? [];
        list.push({ ...guiaFromRow(r), proyectoId: r.project_id });
        byProject.set(r.project_id, list);
      }

      const porProyecto: ProjectAlertSummary[] = [];
      const abiertasMas2Dias: TaggedGuia[] = [];
      const sinJustificar: TaggedGuia[] = [];

      for (const p of projects) {
        const records = byProject.get(p.id) ?? [];
        const report = computeReport(records, new Date(), validadas);
        const sinJust = records
          .filter((r) => !r.completado && !validadas.has(justificadaKeyFor({ guia: r.guia, proyectoId: p.id })))
          .map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id }));
        porProyecto.push({
          id: p.id,
          name: p.name,
          totalAbiertasMas2Dias: report.totalAbiertasMas2Dias,
          totalSinJustificar: sinJust.length,
        });
        abiertasMas2Dias.push(...report.abiertasMas2Dias.map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id })));
        sinJustificar.push(...sinJust);
      }

      const commentsOut: AlertComment[] = comments
        .map((c) => {
          const proj = projects.find((p) => p.id === c.project_id);
          if (!proj) return null;
          const out: AlertComment = {
            id: c.id,
            guia: c.guia,
            userId: c.user_id ?? "",
            userName: c.user_name ?? "",
            text: c.text,
            createdAt: c.created_at,
            resolved: c.resolved ?? false,
            resolvedAt: c.resolved_at ?? undefined,
            resolvedBy: c.resolved_by ?? undefined,
            proyecto: proj.name,
            proyectoId: proj.id,
          };
          return out;
        })
        .filter((x): x is AlertComment => x !== null)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setData({ porProyecto, abiertasMas2Dias, sinJustificar, comments: commentsOut });
    } catch {
      setError("No se pudo cargar el panel de alertas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    load();
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reinicia la paginación al cambiar filtros
    setVisibleCount(PAGE_STEP);
  }, [proyectoFilter, estadoFilter, search]);

  const filteredComments = useMemo(() => {
    if (!data) return [];
    const term = search.trim().toLowerCase();
    return data.comments.filter((c) => {
      if (proyectoFilter && c.proyectoId !== proyectoFilter) return false;
      const resolved = c.resolved ?? false;
      if (estadoFilter === "pendiente" && resolved) return false;
      if (estadoFilter === "resuelto" && !resolved) return false;
      if (!term) return true;
      return c.guia.toLowerCase().includes(term) || c.text.toLowerCase().includes(term);
    });
  }, [data, proyectoFilter, estadoFilter, search]);

  const visibleComments = filteredComments.slice(0, visibleCount);

  async function toggleResolved(c: AlertComment) {
    setBusyId(c.id);
    const nextResolved = !(c.resolved ?? false);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      const { error } = await supabase
        .from("comments")
        .update({
          resolved: nextResolved,
          resolved_at: nextResolved ? new Date().toISOString() : null,
          resolved_by: nextResolved ? user?.id ?? null : null,
        })
        .eq("id", c.id);
      if (error) return;
      setData((prev) =>
        prev
          ? {
              ...prev,
              comments: prev.comments.map((x) => (x.id === c.id ? { ...x, resolved: nextResolved } : x)),
            }
          : prev
      );
    } finally {
      setBusyId(null);
    }
  }

  if (loading && !data) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }
  if (!data) return null;

  const totalAbiertas = data.abiertasMas2Dias.length;
  const totalSinJustificar = data.sinJustificar.length;
  const totalSinResolver = data.comments.filter((c) => !(c.resolved ?? false)).length;

  const porProyectoOrdenado = [...data.porProyecto].sort(
    (a, b) => b.totalAbiertasMas2Dias + b.totalSinJustificar - (a.totalAbiertasMas2Dias + a.totalSinJustificar)
  );

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
          Alertas y gestión
        </h2>
        <p className="panel-sub">
          Seguimiento consolidado de los {data.porProyecto.length} proyectos: guías en riesgo y novedades reportadas.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button onClick={() => setDrilldown("abiertas")} className="kpi-card text-left hover:brightness-95">
          <p className="label-xs">Abiertas +2 días (todos los proyectos)</p>
          <p className="kpi-value mt-1 text-[var(--bad)]">{formatNumber(totalAbiertas)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Clic para ver el detalle</p>
        </button>
        <button onClick={() => setDrilldown("sinJustificar")} className="kpi-card text-left hover:brightness-95">
          <p className="label-xs">Pendientes sin justificar</p>
          <p className="kpi-value mt-1 text-[var(--warn)]">{formatNumber(totalSinJustificar)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            Sin un comentario marcado &quot;Resuelto&quot; abajo · clic para ver el detalle
          </p>
        </button>
        <div className="kpi-card">
          <p className="label-xs">Novedades sin resolver</p>
          <p className="kpi-value mt-1 text-[var(--accent)]">{formatNumber(totalSinResolver)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Comentarios marcados como pendientes abajo</p>
        </div>
      </div>

      <div className="panel overflow-x-auto">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h3 className="panel-title">Resumen por proyecto</h3>
          <p className="panel-sub">Ordenado por mayor riesgo (abiertas +2 días + pendientes sin justificar).</p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Proyecto</th>
              <th>Abiertas +2 días</th>
              <th>Sin justificar</th>
            </tr>
          </thead>
          <tbody>
            {porProyectoOrdenado.map((p) => (
              <tr key={p.id}>
                <td className="font-semibold text-[var(--ink)]">{p.name}</td>
                <td className={p.totalAbiertasMas2Dias > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(p.totalAbiertasMas2Dias)}
                </td>
                <td className={p.totalSinJustificar > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                  {formatNumber(p.totalSinJustificar)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="panel">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h3 className="panel-title">Bitácora de novedades</h3>
          <p className="panel-sub">
            Todos los comentarios/justificaciones reportados, con estado Pendiente/Resuelto para dar seguimiento.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2 border-b border-[var(--border)] px-4 py-2.5">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar guía o texto…"
            className="min-w-[200px] flex-1 rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-3 py-1.5 text-sm outline-none focus:border-[var(--accent)]"
          />
          <select
            value={proyectoFilter}
            onChange={(e) => setProyectoFilter(e.target.value)}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
          >
            <option value="">Todos los proyectos</option>
            {data.porProyecto.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value as "" | "pendiente" | "resuelto")}
            className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
          >
            <option value="">Todas</option>
            <option value="pendiente">Pendientes</option>
            <option value="resuelto">Resueltas</option>
          </select>
        </div>

        {filteredComments.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">
            No hay novedades para este filtro.
          </p>
        ) : (
          <>
            <div className="overflow-auto" style={{ maxHeight: 480 }}>
              <table className="data-table">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th>Proyecto</th>
                    <th>Guía</th>
                    <th>Usuario</th>
                    <th>Comentario</th>
                    <th>Fecha</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleComments.map((c) => {
                    const resolved = c.resolved ?? false;
                    return (
                      <tr key={c.id}>
                        <td>{c.proyecto}</td>
                        <td className="font-mono text-xs">{c.guia}</td>
                        <td>{c.userName}</td>
                        <td className="max-w-[320px]">{c.text}</td>
                        <td>{formatDateTime(c.createdAt)}</td>
                        <td>
                          <span className={resolved ? "pill pill-good" : "pill pill-warn"}>
                            {resolved ? "Resuelto" : "Pendiente"}
                          </span>
                        </td>
                        <td>
                          <button
                            disabled={busyId === c.id}
                            onClick={() => toggleResolved(c)}
                            className="rounded border border-[var(--border-strong)] px-2 py-1 text-xs text-[var(--ink-soft)] hover:bg-[var(--surface-muted)] disabled:opacity-50"
                          >
                            {resolved ? "Marcar pendiente" : "Marcar resuelto"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {visibleCount < filteredComments.length && (
              <div className="border-t border-[var(--border)] px-4 py-2.5 text-center">
                <button
                  onClick={() => setVisibleCount((v) => v + PAGE_STEP)}
                  className="rounded-md border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
                >
                  Mostrar más ({visibleComments.length} de {filteredComments.length})
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {drilldown === "abiertas" && (
        <DrilldownModal
          title="Guías abiertas hace más de 2 días — todos los proyectos"
          rows={data.abiertasMas2Dias}
          exportFilename="alertas_abiertas_2dias"
          onClose={() => setDrilldown(null)}
        />
      )}
      {drilldown === "sinJustificar" && (
        <DrilldownModal
          title="Guías pendientes sin justificar — todos los proyectos"
          rows={data.sinJustificar}
          exportFilename="alertas_sin_justificar"
          onClose={() => setDrilldown(null)}
        />
      )}
    </div>
  );
}
