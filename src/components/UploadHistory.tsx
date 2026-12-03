"use client";

import { useEffect, useState } from "react";
import { formatDateTime, formatNumber } from "@/lib/format";

interface SnapshotMeta {
  date: string;
  uploadedAt: string;
  fileName: string;
  rowCount: number;
}

export function UploadHistory({ projectId, refreshKey }: { projectId: string; refreshKey: number }) {
  const [snapshots, setSnapshots] = useState<SnapshotMeta[]>([]);
  const [open, setOpen] = useState(false);
  const [busyDate, setBusyDate] = useState<string | null>(null);

  function load() {
    fetch(`/api/projects/${projectId}/snapshots`)
      .then((r) => (r.ok ? r.json() : { snapshots: [] }))
      .then((d) => setSnapshots(d.snapshots ?? []));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, refreshKey]);

  async function handleDelete(date: string) {
    if (!confirm(`¿Borrar la carga del ${date}? Esto quita del padrón actual las guías que solo venían de ese día.`)) {
      return;
    }
    setBusyDate(date);
    try {
      const res = await fetch(`/api/projects/${projectId}/snapshots?date=${encodeURIComponent(date)}`, {
        method: "DELETE",
      });
      if (res.ok) load();
    } finally {
      setBusyDate(null);
    }
  }

  if (snapshots.length === 0) return null;

  return (
    <div className="panel">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
      >
        <span className="panel-title">
          Historial de cargas{" "}
          <span className="font-sans text-xs font-normal normal-case tracking-normal text-[var(--muted)]">
            ({snapshots.length} día{snapshots.length === 1 ? "" : "s"})
          </span>
        </span>
        <span className="text-[var(--muted)]">{open ? "▲" : "▼"}</span>
      </button>
      {open && (
        <div className="overflow-auto border-t border-[var(--border)]" style={{ maxHeight: 260 }}>
          <table className="data-table">
            <thead className="sticky top-0">
              <tr>
                <th>Día de la carga</th>
                <th>Guías</th>
                <th>Archivo</th>
                <th>Subido el</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.date}>
                  <td className="font-semibold text-[var(--ink)]">{s.date}</td>
                  <td>{formatNumber(s.rowCount)}</td>
                  <td className="max-w-[220px] truncate">{s.fileName}</td>
                  <td>{formatDateTime(s.uploadedAt)}</td>
                  <td>
                    <button
                      onClick={() => handleDelete(s.date)}
                      disabled={busyDate === s.date}
                      title="Borrar esta carga del historial (recalcula el padrón actual sin ella)"
                      className="rounded border border-[var(--border-strong)] px-2 py-0.5 text-xs text-[var(--bad)] hover:bg-[var(--bad-bg)] disabled:opacity-50"
                    >
                      {busyDate === s.date ? "Borrando…" : "Borrar"}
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
