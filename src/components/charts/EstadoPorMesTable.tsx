"use client";

import { useMemo, useState } from "react";
import type { EstadoMesCount } from "@/lib/types";
import { downloadCsv } from "@/lib/exportCsv";
import { downloadXlsx } from "@/lib/exportXlsx";

/** "2026-12" -> "Dic 2026" */
function formatMesCorto(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  if (!y || !m) return mes;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("es-CO", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function EstadoPorMesTable({
  data,
  exportFilename,
}: {
  data: EstadoMesCount[];
  exportFilename: string;
}) {
  const [mesFiltro, setMesFiltro] = useState("");

  const mesesDisponibles = useMemo(
    () => Array.from(new Set(data.map((d) => d.mes))).sort(),
    [data]
  );

  const meses = mesFiltro ? [mesFiltro] : mesesDisponibles;

  const { estados, matriz } = useMemo(() => {
    const totalPorEstado = new Map<string, number>();
    const matriz = new Map<string, Map<string, number>>();
    for (const d of data) {
      if (mesFiltro && d.mes !== mesFiltro) continue;
      totalPorEstado.set(d.estado, (totalPorEstado.get(d.estado) ?? 0) + d.count);
      const fila = matriz.get(d.estado) ?? new Map<string, number>();
      fila.set(d.mes, d.count);
      matriz.set(d.estado, fila);
    }
    const estados = Array.from(totalPorEstado.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([estado]) => estado);
    return { estados, matriz };
  }, [data, mesFiltro]);

  function totalFila(estado: string): number {
    const fila = matriz.get(estado);
    if (!fila) return 0;
    return Array.from(fila.values()).reduce((a, b) => a + b, 0);
  }

  function buildExportRows() {
    return estados.map((estado) => {
      const row: Record<string, string | number> = { Estado: estado };
      for (const mes of meses) {
        row[formatMesCorto(mes)] = matriz.get(estado)?.get(mes) ?? 0;
      }
      row["Total"] = totalFila(estado);
      return row;
    });
  }

  if (data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-[var(--muted)]">
        Sin datos todavía — sube un archivo para ver el reporte.
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <select
          value={mesFiltro}
          onChange={(e) => setMesFiltro(e.target.value)}
          className="rounded-md border border-[var(--border)] bg-[var(--surface-muted)] px-2 py-1.5 text-sm outline-none"
        >
          <option value="">Todos los meses</option>
          {mesesDisponibles.map((m) => (
            <option key={m} value={m}>
              {formatMesCorto(m)}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button
            onClick={() => downloadCsv(`${exportFilename}.csv`, buildExportRows())}
            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
          >
            Exportar CSV
          </button>
          <button
            onClick={() => downloadXlsx(`${exportFilename}.xlsx`, buildExportRows())}
            className="rounded-md border border-[var(--border)] px-2.5 py-1 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
          >
            Exportar Excel
          </button>
        </div>
      </div>
      <div className="overflow-auto" style={{ maxHeight: 420 }}>
        <table className="data-table">
          <thead className="sticky top-0 z-10">
            <tr>
              <th>Estado</th>
              {meses.map((m) => (
                <th key={m}>{formatMesCorto(m)}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {estados.map((estado) => (
              <tr key={estado}>
                <td className="font-semibold text-[var(--ink)]">{estado}</td>
                {meses.map((m) => (
                  <td key={m}>{matriz.get(estado)?.get(m) ?? 0}</td>
                ))}
                <td className="font-semibold">{totalFila(estado)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
