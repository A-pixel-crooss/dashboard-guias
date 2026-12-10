"use client";

import { useEffect, useMemo, useState } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";

interface LogEntry {
  id: number;
  uploadedAt: string;
  fileName: string;
  rowCount: number;
  proyectoId: string;
  proyectoNombre: string;
}

export function AllUploadsView() {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [{ data: projectRows, error: pErr }, { data: logRows, error: lErr }] = await Promise.all([
        supabase.from("projects").select("id, name"),
        supabase.from("upload_log").select("id, project_id, uploaded_at, file_name, row_count"),
      ]);
      if (pErr || lErr) throw new Error();
      const nameById = new Map((projectRows ?? []).map((p) => [p.id, p.name]));
      const list: LogEntry[] = (logRows ?? [])
        .filter((l) => nameById.has(l.project_id))
        .map((l) => ({
          id: l.id,
          uploadedAt: l.uploaded_at,
          fileName: l.file_name ?? "",
          rowCount: l.row_count ?? 0,
          proyectoId: l.project_id,
          proyectoNombre: nameById.get(l.project_id)!,
        }));
      setEntries(list);
      setSelected(new Set());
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

  const rows = useMemo(
    () => [...entries].sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt)), // más viejas primero
    [entries]
  );

  async function deleteOne(id: number) {
    const { error } = await supabase.from("upload_log").delete().eq("id", id);
    return !error;
  }

  async function handleDelete(id: number) {
    if (!confirm("¿Borrar esta entrada del historial? Las guías ya guardadas no se ven afectadas, solo se quita el registro de cuándo se subió.")) {
      return;
    }
    setBusyId(id);
    try {
      if (await deleteOne(id)) await load();
    } finally {
      setBusyId(null);
    }
  }

  function toggleRow(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) => (prev.size === rows.length ? new Set() : new Set(rows.map((r) => r.id))));
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return;
    if (
      !confirm(
        `¿Borrar ${selected.size} entrada${selected.size === 1 ? "" : "s"} del historial? Las guías ya guardadas no se ven afectadas, solo se quitan esos registros.`
      )
    ) {
      return;
    }
    setBulkBusy(true);
    try {
      await Promise.all(Array.from(selected).map((id) => deleteOne(id)));
      await load();
    } finally {
      setBulkBusy(false);
    }
  }

  if (loading && entries.length === 0) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }

  const allSelected = rows.length > 0 && selected.size === rows.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
            Historial de cargas
          </h2>
          <p className="panel-sub">
            Registro de cuándo se subió cada archivo, por proyecto — es solo un historial informativo: las
            guías ya guardadas están ancladas por número de guía, así que borrar una entrada de aquí no borra
            ni modifica ningún dato. Marca varias con las casillas para borrarlas juntas.
          </p>
        </div>
        {selected.size > 0 && (
          <button
            onClick={handleBulkDelete}
            disabled={bulkBusy}
            className="shrink-0 rounded-md border border-[var(--bad)] bg-[var(--bad-bg)] px-3 py-1.5 text-sm font-medium text-[var(--bad)] hover:brightness-95 disabled:opacity-50"
          >
            {bulkBusy ? "Borrando…" : `Borrar ${selected.size} seleccionada${selected.size === 1 ? "" : "s"}`}
          </button>
        )}
      </div>

      <div className="panel overflow-x-auto">
        {rows.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-[var(--muted)]">Todavía no hay cargas registradas.</p>
        ) : (
          <table className="data-table">
            <thead className="sticky top-0 z-10">
              <tr>
                <th className="w-8">
                  <input type="checkbox" checked={allSelected} onChange={toggleAll} title="Seleccionar todas" />
                </th>
                <th>Proyecto</th>
                <th>Guías en el archivo</th>
                <th>Archivo</th>
                <th>Subido el</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <input type="checkbox" checked={selected.has(r.id)} onChange={() => toggleRow(r.id)} />
                  </td>
                  <td>{r.proyectoNombre}</td>
                  <td>{formatNumber(r.rowCount)}</td>
                  <td className="max-w-[220px] truncate">{r.fileName}</td>
                  <td>{formatDateTime(r.uploadedAt)}</td>
                  <td>
                    <button
                      onClick={() => handleDelete(r.id)}
                      disabled={busyId === r.id || bulkBusy}
                      title="Borrar esta entrada del historial (no afecta las guías ya guardadas)"
                      className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)] disabled:opacity-50"
                    >
                      {busyId === r.id ? "Borrando…" : "Borrar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
