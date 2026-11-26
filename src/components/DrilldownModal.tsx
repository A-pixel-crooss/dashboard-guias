"use client";

import type { AgingGuia, GuiaRecord } from "@/lib/types";
import { GuiasTable } from "./GuiasTable";

type Row = (GuiaRecord & { proyecto?: string; proyectoId?: string }) | AgingGuia;

export function DrilldownModal({
  title,
  rows,
  projectId,
  exportFilename,
  loading = false,
  onClose,
}: {
  title: string;
  rows: Row[];
  projectId?: string;
  exportFilename: string;
  loading?: boolean;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="max-h-[85vh] w-full max-w-5xl overflow-hidden rounded-xl">
        <div className="flex items-center justify-between rounded-t-xl border border-b-0 border-[var(--border)] bg-[var(--surface)] px-4 py-3">
          <h2 className="panel-title">{title}</h2>
          <button onClick={onClose} className="text-[var(--muted)] hover:text-[var(--ink)]">
            ✕
          </button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto rounded-b-xl border border-t-0 border-[var(--border)] bg-[var(--surface)] p-3">
          {loading ? (
            <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>
          ) : (
            <GuiasTable
              title={title}
              rows={rows}
              exportFilename={exportFilename}
              projectId={projectId}
              showProyecto={rows.some((r) => "proyecto" in r && r.proyecto)}
              emptyMessage="No hay guías para este filtro."
            />
          )}
        </div>
      </div>
    </div>
  );
}
