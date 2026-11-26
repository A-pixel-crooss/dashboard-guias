"use client";

import { useState } from "react";
import type { AgingGuia, GuiaRecord } from "@/lib/types";
import { formatDateTime } from "@/lib/format";
import { downloadCsv } from "@/lib/exportCsv";
import { CommentsModal } from "./CommentsModal";

type Row = (GuiaRecord & { proyecto?: string; proyectoId?: string }) | AgingGuia;

function hasDiasAbierta(row: Row): row is AgingGuia {
  return "diasAbierta" in row;
}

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
  const [page, setPage] = useState(0);
  const [commentTarget, setCommentTarget] = useState<{ projectId: string; guia: string } | null>(null);
  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const visible = rows.slice(page * pageSize, page * pageSize + pageSize);

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm">
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 px-4 py-3">
        <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
          {title} <span className="text-zinc-400 font-normal">({rows.length})</span>
        </h3>
        <button
          onClick={() =>
            downloadCsv(
              exportFilename,
              rows.map((r) => ({
                Guia: r.guia,
                Estado: r.estado,
                Novedad: r.novedad,
                Cliente: r.cliente,
                Ciudad: r.ciudad,
                ...(showProyecto ? { Proyecto: r.proyecto ?? "" } : {}),
                "Fecha de creación": r.fechaCreacion ? formatDateTime(r.fechaCreacion) : "",
                ...(hasDiasAbierta(r) ? { "Días abierta": r.diasAbierta } : {}),
              }))
            )
          }
          disabled={rows.length === 0}
          className="shrink-0 rounded-md border border-zinc-300 dark:border-zinc-700 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Exportar CSV
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-zinc-400">{emptyMessage}</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  <th className="px-4 py-2 font-medium">Guía</th>
                  <th className="px-4 py-2 font-medium">Estado</th>
                  <th className="px-4 py-2 font-medium">Novedad</th>
                  <th className="px-4 py-2 font-medium">Cliente</th>
                  {showProyecto && <th className="px-4 py-2 font-medium">Proyecto</th>}
                  <th className="px-4 py-2 font-medium">Fecha</th>
                  {hasDiasAbierta(visible[0]) && <th className="px-4 py-2 font-medium">Días abierta</th>}
                  <th className="px-4 py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {visible.map((r, idx) => {
                  const effectiveProjectId = r.proyectoId ?? projectId;
                  return (
                    <tr key={`${r.guia}-${idx}`} className="text-zinc-700 dark:text-zinc-200">
                      <td className="px-4 py-2 font-mono text-xs">{r.guia}</td>
                      <td className="px-4 py-2">{r.estado}</td>
                      <td className="px-4 py-2">{r.novedad}</td>
                      <td className="px-4 py-2">{r.cliente || "—"}</td>
                      {showProyecto && <td className="px-4 py-2">{r.proyecto ?? "—"}</td>}
                      <td className="px-4 py-2 whitespace-nowrap">
                        {formatDateTime(r.fecha ?? r.fechaCreacion)}
                      </td>
                      {hasDiasAbierta(r) && (
                        <td className="px-4 py-2 font-semibold text-rose-600 dark:text-rose-400">
                          {r.diasAbierta}
                        </td>
                      )}
                      <td className="px-4 py-2 text-right">
                        {effectiveProjectId && (
                          <button
                            title="Ver / agregar comentario"
                            onClick={() => setCommentTarget({ projectId: effectiveProjectId, guia: r.guia })}
                            className="rounded px-1.5 py-0.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            💬
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-2 text-xs text-zinc-500 border-t border-zinc-200 dark:border-zinc-800">
              <span>
                Página {page + 1} de {totalPages}
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="rounded border border-zinc-300 dark:border-zinc-700 px-2 py-0.5 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </>
      )}
      {commentTarget && (
        <CommentsModal
          projectId={commentTarget.projectId}
          guia={commentTarget.guia}
          onClose={() => setCommentTarget(null)}
        />
      )}
    </div>
  );
}
