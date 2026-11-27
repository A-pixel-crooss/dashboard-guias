"use client";

import { useEffect, useState } from "react";
import type { GuiaRecord } from "@/lib/types";
import { formatNumber } from "@/lib/format";
import { DrilldownModal } from "./DrilldownModal";

type TaggedGuia = GuiaRecord & {
  proyecto: string;
  proyectoId: string;
  legalizado: boolean;
  fechaLegalizacion: string | null;
};
type DrilldownFilter = "finalizadasSinLegalizar" | "sinLegalizar" | "todas";

interface ProjectLegalizacion {
  id: string;
  name: string;
  totalGuias: number;
  totalLegalizadas: number;
  totalFinalizadasSinLegalizar: number;
  totalSinLegalizar: number;
  cubierto: boolean;
}

interface LegalizacionSummary {
  porProyecto: ProjectLegalizacion[];
  errores: string[];
}

const DRILLDOWN_TITLES: Record<DrilldownFilter, string> = {
  finalizadasSinLegalizar: "Guías finalizadas sin legalizar",
  sinLegalizar: "Guías pendientes por legalizar (todos los estados)",
  todas: "Todas las guías — legalizadas y sin legalizar",
};

export function LegalizacionView() {
  const [data, setData] = useState<LegalizacionSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<{
    filter: DrilldownFilter;
    projectName?: string;
    rows: TaggedGuia[];
    loading: boolean;
    total: number;
    truncated: boolean;
  } | null>(null);

  function load() {
    setLoading(true);
    setError(null);
    fetch("/api/legalizacion")
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((d) => setData(d))
      .catch(() => setError("No se pudo cargar la información de legalización."))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    load();
  }, []);

  async function openDrilldown(filter: DrilldownFilter, projectId?: string, projectName?: string) {
    setDrilldown({ filter, projectName, rows: [], loading: true, total: 0, truncated: false });
    const params = new URLSearchParams({ filter });
    if (projectId) params.set("projectId", projectId);
    const res = await fetch(`/api/legalizacion/guides?${params.toString()}`);
    const d = await res.json();
    setDrilldown({
      filter,
      projectName,
      rows: d.records ?? [],
      loading: false,
      total: d.total ?? (d.records?.length ?? 0),
      truncated: !!d.truncated,
    });
  }

  if (loading && !data) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Consultando las hojas de legalización en vivo…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }
  if (!data) return null;

  const totalFinalizadasSinLegalizar = data.porProyecto.reduce((acc, p) => acc + p.totalFinalizadasSinLegalizar, 0);
  const totalSinLegalizar = data.porProyecto.reduce((acc, p) => acc + p.totalSinLegalizar, 0);
  const totalLegalizadas = data.porProyecto.reduce((acc, p) => acc + p.totalLegalizadas, 0);
  const cubiertos = data.porProyecto.filter((p) => p.cubierto);
  const sinCobertura = data.porProyecto.filter((p) => !p.cubierto);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
            Legalización
          </h2>
          <p className="panel-sub">
            Cruce en vivo contra las hojas de legalización de los coordinadores — valida que toda guía
            finalizada (u otro estado que ya legaliza) quede registrada.
          </p>
        </div>
        <button
          onClick={load}
          className="shrink-0 rounded-md border border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium text-[var(--ink-soft)] hover:bg-[var(--surface-muted)]"
        >
          Actualizar
        </button>
      </div>

      {data.errores.length > 0 && (
        <div className="rounded-md bg-[var(--warn-bg)] px-3 py-2 text-xs text-[var(--warn)]">
          Algunas pestañas no se pudieron leer: {data.errores.join(" · ")}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          onClick={() => openDrilldown("finalizadasSinLegalizar")}
          className="kpi-card text-left hover:brightness-95"
        >
          <p className="label-xs">Finalizadas sin legalizar</p>
          <p className="kpi-value mt-1 text-[var(--bad)]">{formatNumber(totalFinalizadasSinLegalizar)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">La guía ya cerró pero no aparece legalizada · clic para ver el detalle</p>
        </button>
        <div className="kpi-card">
          <p className="label-xs">Guías legalizadas</p>
          <p className="kpi-value mt-1 text-[var(--good)]">{formatNumber(totalLegalizadas)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">En cualquier estado — ya quedó registrada por el coordinador</p>
        </div>
        <button onClick={() => openDrilldown("sinLegalizar")} className="kpi-card text-left hover:brightness-95">
          <p className="label-xs">Pendientes por legalizar (todos los estados)</p>
          <p className="kpi-value mt-1 text-[var(--warn)]">{formatNumber(totalSinLegalizar)}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">Incluye estados que aún no cierran · clic para ver el detalle</p>
        </button>
      </div>

      <div className="panel overflow-x-auto">
        <div className="border-b border-[var(--border)] px-4 py-3">
          <h3 className="panel-title">Resumen por proyecto</h3>
          <p className="panel-sub">
            Solo se valida contra proyectos con hoja de legalización asociada (Colsubsidio, Cafam,
            Medicarte, Medic, Plintron, Servienvíos, y lo que reporten las pestañas por ciudad).
          </p>
        </div>
        <table className="data-table">
          <thead>
            <tr>
              <th>Proyecto</th>
              <th>Total guías</th>
              <th>Legalizadas</th>
              <th>Finalizadas sin legalizar</th>
            </tr>
          </thead>
          <tbody>
            {cubiertos.map((p) => (
              <tr
                key={p.id}
                className="cursor-pointer"
                onClick={() => openDrilldown("todas", p.id, p.name)}
                title="Clic para ver todas las guías de este proyecto, marcadas como legalizadas o no"
              >
                <td className="font-semibold text-[var(--ink)]">{p.name}</td>
                <td>{formatNumber(p.totalGuias)}</td>
                <td className="text-[var(--good)]">{formatNumber(p.totalLegalizadas)}</td>
                <td className={p.totalFinalizadasSinLegalizar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                  {formatNumber(p.totalFinalizadasSinLegalizar)}
                </td>
              </tr>
            ))}
            {sinCobertura.map((p) => (
              <tr key={p.id} className="opacity-50">
                <td className="font-semibold text-[var(--ink)]">{p.name}</td>
                <td colSpan={3} className="text-xs italic text-[var(--muted)]">
                  Sin hoja de legalización asociada todavía
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {drilldown && (
        <DrilldownModal
          title={
            `${DRILLDOWN_TITLES[drilldown.filter]}${drilldown.projectName ? ` — ${drilldown.projectName}` : ""}` +
            (drilldown.truncated
              ? ` (mostrando ${formatNumber(drilldown.rows.length)} de ${formatNumber(drilldown.total)} — acota por proyecto o exporta en partes)`
              : "")
          }
          rows={drilldown.rows}
          loading={drilldown.loading}
          exportFilename={`legalizacion_${drilldown.filter}${drilldown.projectName ? `_${drilldown.projectName}` : ""}`}
          onClose={() => setDrilldown(null)}
        />
      )}
    </div>
  );
}
