"use client";

import { useEffect, useState } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import { recomputeAndSaveProjectGuias } from "@/lib/supabase/snapshots";

interface SnapshotMeta {
  date: string;
  uploadedAt: string;
  fileName: string;
  rowCount: number;
}

interface ProjectSnapshots {
  id: string;
  name: string;
  snapshots: SnapshotMeta[];
}

interface Row extends SnapshotMeta {
  proyectoId: string;
  proyectoNombre: string;
}

export function AllUploadsView() {
  const [porProyecto, setPorProyecto] = useState<ProjectSnapshots[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [{ data: projectRows, error: pErr }, { data: snapRows, error: sErr }] = await Promise.all([
        supabase.from("projects").select("id, name"),
        supabase.from("snapshots_meta").select("project_id, snapshot_date, file_name, row_count, created_at"),
      ]);
      if (pErr || sErr) throw new Error();
      const byProject = new Map<string, ProjectSnapshots>();
      for (const p of projectRows ?? []) byProject.set(p.id, { id: p.id, name: p.name, snapshots: [] });
      for (const s of snapRows ?? []) {
        const entry = byProject.get(s.project_id);
        if (!entry) continue;
        entry.snapshots.push({
          date: s.snapshot_date,
          uploadedAt: s.created_at,
          fileName: s.file_name ?? "",
          rowCount: s.row_count ?? 0,
        });
      }
      setPorProyecto(Array.from(byProject.values()));
    } catch {
      setError("No se pudo cargar el historial de cargas.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    load();
  }, []);

  async function handleDelete(proyectoId: string, date: string) {
    const key = `${proyectoId}:${date}`;
    if (!confirm(`¿Borrar la carga del ${date} en este proyecto? Esto quita del padrón actual las guías que solo venían de ese día.`)) {
      return;
    }
    setBusyKey(key);
    try {
      const { error } = await supabase
        .from("snapshots")
        .delete()
        .eq("project_id", proyectoId)
        .eq("snapshot_date", date);
      if (!error) {
        await recomputeAndSaveProjectGuias(proyectoId);
        load();
      }
    } finally {
      setBusyKey(null);
    }
  }

  if (loading && porProyecto.length === 0) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }

  const rows: Row[] = porProyecto
    .flatMap((p) => p.snapshots.map((s) => ({ ...s, proyectoId: p.id, proyectoNombre: p.name })))
    .sort((a, b) => a.date.localeCompare(b.date)); // las más viejas primero, para detectarlas rápido

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
          Historial de cargas
        </h2>
        <p className="panel-sub">
          Todas las cargas de todos los proyectos, de más vieja a más nueva — útil para encontrar una fecha
          que no debería estar (ej. de otra época) y borrarla sin entrar proyecto por proyecto.
        </p>
      </div>

      <div className="panel overflow-x-auto">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">Todavía no hay cargas registradas.</p>
        ) : (
          <table className="data-table">
            <thead className="sticky top-0 z-10">
              <tr>
                <th>Fecha</th>
                <th>Proyecto</th>
                <th>Guías</th>
                <th>Archivo</th>
                <th>Subido el</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const key = `${r.proyectoId}:${r.date}`;
                return (
                  <tr key={key}>
                    <td className="font-mono text-xs font-semibold text-[var(--ink)]">{r.date}</td>
                    <td>{r.proyectoNombre}</td>
                    <td>{formatNumber(r.rowCount)}</td>
                    <td className="max-w-[220px] truncate">{r.fileName}</td>
                    <td>{formatDateTime(r.uploadedAt)}</td>
                    <td>
                      <button
                        onClick={() => handleDelete(r.proyectoId, r.date)}
                        disabled={busyKey === key}
                        title="Borrar esta carga del historial (recalcula el padrón actual sin ella)"
                        className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)] disabled:opacity-50"
                      >
                        {busyKey === key ? "Borrando…" : "Borrar"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
