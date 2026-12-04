"use client";

import { Fragment, useEffect, useState } from "react";
import { formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { effectivenessClass } from "@/lib/tone";

interface EncargadoMesStat {
  mes: string;
  totalGuias: number;
  porcentajeEfectividad: number;
}

interface EncargadoStat {
  userId: string;
  userName: string;
  userEmail: string;
  proyectos: string[];
  ciudades: string[];
  totalGuias: number;
  totalFinalizado: number;
  totalNovedad: number;
  totalPendientes: number;
  totalSinJustificar: number;
  porcentajeEfectividad: number;
  porMes: EncargadoMesStat[];
  slaAlerta: boolean;
}

interface Comentario {
  id: string;
  guia: string;
  userId: string;
  text: string;
  createdAt: string;
  resolved?: boolean;
  proyecto: string;
}

/** "2026-12" -> "Dic 2026" */
function formatMesCorto(mes: string): string {
  const [y, m] = mes.split("-").map(Number);
  if (!y || !m) return mes;
  const d = new Date(Date.UTC(y, m - 1, 1));
  return d.toLocaleDateString("es-CO", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function EncargadosView() {
  const [encargados, setEncargados] = useState<EncargadoStat[]>([]);
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al montar
    setLoading(true);
    Promise.all([fetch("/api/encargados"), fetch("/api/alerts")])
      .then(async ([encRes, alertsRes]) => {
        if (!encRes.ok) throw new Error();
        const encData = await encRes.json();
        setEncargados(encData.encargados ?? []);
        if (alertsRes.ok) {
          const alertsData = await alertsRes.json();
          setComentarios(alertsData.comments ?? []);
        }
      })
      .catch(() => setError("No se pudo cargar el seguimiento por encargado."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="py-10 text-center text-sm text-[var(--muted)]">Cargando…</p>;
  }
  if (error) {
    return <p className="py-10 text-center text-sm text-[var(--bad)]">{error}</p>;
  }

  const totalAlertas = encargados.filter((e) => e.slaAlerta).length;

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[var(--ink)]">
          Seguimiento por encargado
        </h2>
        <p className="panel-sub">
          Efectividad y novedades de cada usuario sobre los proyectos/ciudades que tiene a cargo. Asigna
          proyectos y ciudades desde Configuración → Gestionar usuarios.
        </p>
      </div>

      {encargados.length === 0 ? (
        <p className="panel px-4 py-8 text-center text-sm text-[var(--muted)]">
          Todavía no hay usuarios con proyectos o ciudades asignadas.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="kpi-card">
              <p className="label-xs">Encargados con proyectos/ciudad asignada</p>
              <p className="kpi-value mt-1 text-[var(--ink)]">{formatNumber(encargados.length)}</p>
            </div>
            <div className="kpi-card">
              <p className="label-xs">En alerta de SLA</p>
              <p className={`kpi-value mt-1 ${totalAlertas > 0 ? "text-[var(--bad)]" : "text-[var(--good)]"}`}>
                {formatNumber(totalAlertas)}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">Efectividad bajo 80% en los últimos 2 meses seguidos</p>
            </div>
          </div>

          <div className="panel overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Encargado</th>
                  <th>Proyectos</th>
                  <th>Ciudades</th>
                  <th>Total</th>
                  <th>Finalizado</th>
                  <th>Novedad</th>
                  <th>% Efectividad</th>
                  <th>Por revisar</th>
                  <th title="De las 'Por revisar', cuántas no tienen todavía un comentario marcado como Resuelto">
                    Sin justificar
                  </th>
                  <th>SLA</th>
                </tr>
              </thead>
              <tbody>
                {encargados.map((e) => {
                  const isExpanded = expandedId === e.userId;
                  const misComentarios = comentarios.filter((c) => c.userId === e.userId);
                  return (
                    <Fragment key={e.userId}>
                      <tr className="cursor-pointer" onClick={() => setExpandedId(isExpanded ? null : e.userId)}>
                        <td className="font-semibold text-[var(--ink)]">
                          {isExpanded ? "▾ " : "▸ "}
                          {e.userName}
                        </td>
                        <td className="max-w-[160px] truncate" title={e.proyectos.join(", ")}>
                          {e.proyectos.join(", ") || "—"}
                        </td>
                        <td className="max-w-[140px] truncate" title={e.ciudades.join(", ")}>
                          {e.ciudades.join(", ") || "—"}
                        </td>
                        <td>{formatNumber(e.totalGuias)}</td>
                        <td>{formatNumber(e.totalFinalizado)}</td>
                        <td className={e.totalNovedad > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                          {formatNumber(e.totalNovedad)}
                        </td>
                        <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(e.porcentajeEfectividad)}`}>
                          {formatPercent(e.porcentajeEfectividad)}
                        </td>
                        <td className={e.totalPendientes > 0 ? "font-semibold text-[var(--warn)]" : ""}>
                          {formatNumber(e.totalPendientes)}
                        </td>
                        <td className={e.totalSinJustificar > 0 ? "font-semibold text-[var(--bad)]" : ""}>
                          {formatNumber(e.totalSinJustificar)}
                        </td>
                        <td>
                          {e.slaAlerta ? (
                            <span className="pill pill-bad">⚠ Alerta</span>
                          ) : (
                            <span className="pill pill-good">Ok</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={10} className="bg-[var(--surface-muted)] p-4">
                            <div className="grid gap-4 lg:grid-cols-2">
                              <div>
                                <p className="label-xs mb-2">Efectividad por mes</p>
                                {e.porMes.length === 0 ? (
                                  <p className="text-xs text-[var(--muted)]">Sin fechas suficientes.</p>
                                ) : (
                                  <table className="data-table">
                                    <thead>
                                      <tr>
                                        <th>Mes</th>
                                        <th>Guías</th>
                                        <th>% Efectividad</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {e.porMes.map((m) => (
                                        <tr key={m.mes}>
                                          <td>{formatMesCorto(m.mes)}</td>
                                          <td>{formatNumber(m.totalGuias)}</td>
                                          <td className={`rounded px-1.5 py-0.5 ${effectivenessClass(m.porcentajeEfectividad)}`}>
                                            {formatPercent(m.porcentajeEfectividad)}
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                )}
                              </div>
                              <div>
                                <p className="label-xs mb-2">
                                  Bitácora de cierres/justificaciones ({misComentarios.length})
                                </p>
                                {misComentarios.length === 0 ? (
                                  <p className="text-xs text-[var(--muted)]">
                                    Este usuario no ha dejado comentarios/justificaciones todavía.
                                  </p>
                                ) : (
                                  <div className="overflow-auto" style={{ maxHeight: 220 }}>
                                    <table className="data-table">
                                      <thead className="sticky top-0">
                                        <tr>
                                          <th>Proyecto</th>
                                          <th>Guía</th>
                                          <th>Comentario</th>
                                          <th>Fecha</th>
                                          <th>Estado</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {misComentarios.map((c) => (
                                          <tr key={c.id}>
                                            <td>{c.proyecto}</td>
                                            <td className="font-mono text-xs">{c.guia}</td>
                                            <td className="max-w-[260px]">{c.text}</td>
                                            <td>{formatDateTime(c.createdAt)}</td>
                                            <td>
                                              <span className={`pill ${c.resolved ? "pill-good" : "pill-warn"}`}>
                                                {c.resolved ? "Resuelto" : "Pendiente"}
                                              </span>
                                            </td>
                                          </tr>
                                        ))}
                                      </tbody>
                                    </table>
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
