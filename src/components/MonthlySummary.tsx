"use client";

import { useEffect, useMemo, useState } from "react";
import type { GuiaRecord } from "@/lib/types";
import { formatNumber } from "@/lib/format";
import { DrilldownModal } from "./DrilldownModal";
import { supabase } from "@/lib/supabase/client";
import { selectAllPages } from "@/lib/supabase/paginate";
import type { CommentRow } from "@/lib/supabase/mappers";

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function monthLabel(key: string): string {
  const [y, m] = key.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${MESES[idx] ?? m} ${y}`;
}

export function MonthlySummary({
  projectId,
  pendientes,
}: {
  projectId: string;
  pendientes: (GuiaRecord & { proyecto?: string; proyectoId?: string })[];
}) {
  const [validadaByGuia, setValidadaByGuia] = useState<Record<string, boolean>>({});
  const [openMonth, setOpenMonth] = useState<string | null>(null);

  useEffect(() => {
    selectAllPages<Pick<CommentRow, "guia" | "resolved">>((from, to, needCount) =>
      supabase
        .from("comments")
        .select("guia, resolved", needCount ? { count: "exact" } : undefined)
        .eq("project_id", projectId)
        .range(from, to)
    )
      .then(({ data }) => {
        const map: Record<string, boolean> = {};
        for (const c of data) {
          if (c.resolved) map[c.guia] = true;
        }
        setValidadaByGuia(map);
      });
  }, [projectId]);

  const rows = useMemo(() => {
    const byMonth = new Map<string, number>();
    const sinJustificarByMonth = new Map<string, number>();
    for (const r of pendientes) {
      const d = r.fecha ?? r.fechaCreacion;
      if (!d) continue;
      const key = d.slice(0, 7);
      byMonth.set(key, (byMonth.get(key) ?? 0) + 1);
      if (!validadaByGuia[r.guia]) {
        sinJustificarByMonth.set(key, (sinJustificarByMonth.get(key) ?? 0) + 1);
      }
    }
    return Array.from(byMonth.entries())
      .map(([month, total]) => {
        const sinJustificar = sinJustificarByMonth.get(month) ?? 0;
        return { month, total, sinJustificar, justificadas: total - sinJustificar };
      })
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [pendientes, validadaByGuia]);

  const drilldownRows = openMonth
    ? pendientes.filter((r) => (r.fecha ?? r.fechaCreacion ?? "").slice(0, 7) === openMonth)
    : [];

  if (rows.length === 0) return null;

  return (
    <div className="panel">
      <div className="border-b border-[var(--border)] px-4 py-3">
        <h3 className="panel-title">Resumen mensual de pendientes</h3>
        <p className="panel-sub">
          Guías en estado diferente a Finalizado, agrupadas por mes — para validar si cada mes
          quedó todo legalizado/justificado o sigue con pendientes. Clic en un mes para ver el
          detalle.
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Total pendientes</th>
              <th>Sin justificar</th>
              <th>Justificadas (validadas)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.month}
                className="cursor-pointer"
                onClick={() => setOpenMonth(r.month)}
              >
                <td className="font-semibold text-[var(--ink)]">{monthLabel(r.month)}</td>
                <td>{formatNumber(r.total)}</td>
                <td className={r.sinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(r.sinJustificar)}
                </td>
                <td className="text-[var(--good)]">{formatNumber(r.justificadas)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {openMonth && (
        <DrilldownModal
          title={`Pendientes de ${monthLabel(openMonth)}`}
          rows={drilldownRows}
          projectId={projectId}
          exportFilename={`pendientes_${openMonth}`}
          onClose={() => setOpenMonth(null)}
        />
      )}
    </div>
  );
}
