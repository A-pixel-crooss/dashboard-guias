import type {
  AgingGuia,
  ConductorCount,
  DailyCount,
  GuiaRecord,
  NovedadCount,
  ProjectReport,
  ProjectSummary,
  StatusCount,
  UnifiedReport,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Columna de referencia para antigüedad y pico por día: "Fecha", con respaldo en "Fecha de creación". */
function referenceDate(r: Pick<GuiaRecord, "fecha" | "fechaCreacion">): string | null {
  return r.fecha ?? r.fechaCreacion;
}

function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function countBy<T>(items: T[], keyFn: (item: T) => string): Map<string, number> {
  const map = new Map<string, number>();
  for (const item of items) {
    const key = keyFn(item) || "Sin dato";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export function computeReport(
  records: (GuiaRecord & { proyecto?: string; proyectoId?: string })[],
  now: Date = new Date()
): ProjectReport {
  const totalGuias = records.length;
  const finalizados = records.filter((r) => r.completado);
  const pendientes = records.filter((r) => !r.completado);

  const byEstadoMap = countBy(records, (r) => r.estado.trim());
  const byEstado: StatusCount[] = Array.from(byEstadoMap.entries())
    .map(([estado, count]) => ({ estado, count }))
    .sort((a, b) => b.count - a.count);

  const novedadMap = countBy(finalizados, (r) => r.novedad.trim());
  const finalizadoPorNovedad: NovedadCount[] = Array.from(novedadMap.entries())
    .map(([novedad, count]) => ({ novedad, count }))
    .sort((a, b) => b.count - a.count);

  const abiertasMas2Dias: AgingGuia[] = pendientes
    .filter((r) => referenceDate(r))
    .map((r) => {
      const creado = new Date(referenceDate(r) as string);
      const diasAbiertaExacto = (now.getTime() - creado.getTime()) / DAY_MS;
      return { ...r, diasAbierta: Math.floor(diasAbiertaExacto), diasAbiertaExacto };
    })
    .filter((r) => r.diasAbiertaExacto > 2)
    .sort((a, b) => b.diasAbiertaExacto - a.diasAbiertaExacto)
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- se descarta el valor exacto, solo se usa para ordenar/filtrar
    .map(({ diasAbiertaExacto, ...rest }) => rest);

  const dailyMap = countBy(
    records.filter((r) => referenceDate(r)),
    (r) => dayKey(new Date(referenceDate(r) as string))
  );
  const picoPorDia: DailyCount[] = Array.from(dailyMap.entries())
    .map(([fecha, count]) => ({ fecha, count }))
    .sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));

  const diaPico = picoPorDia.reduce<DailyCount | null>((max, curr) => {
    if (!max || curr.count > max.count) return curr;
    return max;
  }, null);

  const conductorMap = countBy(pendientes, (r) => r.conductor.trim() || "Sin asignar");
  const pendientesPorConductor: ConductorCount[] = Array.from(conductorMap.entries())
    .map(([conductor, count]) => ({ conductor, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 15);

  return {
    totalGuias,
    totalFinalizado: finalizados.length,
    totalPendientes: pendientes.length,
    totalAbiertasMas2Dias: abiertasMas2Dias.length,
    porcentajeFinalizado: totalGuias > 0 ? (finalizados.length / totalGuias) * 100 : 0,
    byEstado,
    finalizadoPorNovedad,
    pendientes,
    abiertasMas2Dias,
    picoPorDia,
    diaPico,
    pendientesPorConductor,
    generadoEn: now.toISOString(),
  };
}

export function computeUnifiedReport(
  projectsRecords: { id: string; name: string; records: GuiaRecord[] }[],
  now: Date = new Date()
): UnifiedReport {
  const allRecords = projectsRecords.flatMap((p) =>
    p.records.map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id }))
  );
  const base = computeReport(allRecords, now);

  const porProyecto: ProjectSummary[] = projectsRecords.map((p) => {
    const r = computeReport(p.records, now);
    return {
      id: p.id,
      name: p.name,
      totalGuias: r.totalGuias,
      totalFinalizado: r.totalFinalizado,
      totalPendientes: r.totalPendientes,
      totalAbiertasMas2Dias: r.totalAbiertasMas2Dias,
      porcentajeFinalizado: r.porcentajeFinalizado,
    };
  });

  return { ...base, porProyecto };
}
