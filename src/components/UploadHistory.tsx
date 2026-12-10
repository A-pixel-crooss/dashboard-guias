"use client";

import { useEffect, useState } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";

interface LogEntry {
  id: number;
  uploadedAt: string;
  fileName: string;
  rowCount: number;
}

export function UploadHistory({ projectId, refreshKey }: { projectId: string; refreshKey: number }) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function load() {
    const { data } = await supabase
      .from("upload_log")
      .select("id, uploaded_at, file_name, row_count")
      .eq("project_id", projectId)
      .order("uploaded_at", { ascending: false });
    setEntries(
      (data ?? []).map((l) => ({
        id: l.id,
        uploadedAt: l.uploaded_at,
        fileName: l.file_name ?? "",
        rowCount: l.row_count ?? 0,
      }))
    );
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, refreshKey]);

  async function handleDelete(id: number) {
    if (!confirm("¿Borrar esta entrada del historial? Las guías ya guardadas no se ven afectadas, solo se quita el registro de cuándo se subió.")) {
      return;
    }
    setBusyId(id);
    try {
      const { error } = await supabase.from("upload_log").delete().eq("id", id);
      if (!error) await load();
    } finally {
      setBusyId(null);
    }
  }

  if (entries.length === 0) return null;

  return (
    <div className="panel">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
      >
        <span className="panel-title">
          Historial de cargas{" "}
          <span className="font-sans text-xs font-normal normal-case tracking-normal text-[var(--muted)]">
            ({entries.length} carga{entries.length === 1 ? "" : "s"})
          </span>
        </span>
        <span className="text-[var(--muted)]">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="overflow-auto border-t border-[var(--border)]" style={{ maxHeight: 260 }}>
          <table className="data-table">
            <thead className="sticky top-0">
              <tr>
                <th>Subido el</th>
                <th>Guías en el archivo</th>
                <th>Archivo</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="font-semibold text-[var(--ink)]">{formatDateTime(e.uploadedAt)}</td>
                  <td>{formatNumber(e.rowCount)}</td>
                  <td className="max-w-[220px] truncate">{e.fileName}</td>
                  <td>
                    <button
                      onClick={() => handleDelete(e.id)}
                      disabled={busyId === e.id}
                      title="Borrar esta entrada del historial (no afecta las guías ya guardadas)"
                      className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)] disabled:opacity-50"
                    >
                      {busyId === e.id ? "Borrando…" : "Borrar"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
