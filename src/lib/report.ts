import type {
  AgingGuia,
  CityStat,
  DailyCount,
  GuiaRecord,
  NovedadCount,
  ProjectReport,
  ProjectSummary,
  StatusCount,
  UnifiedReport,
} from "./types";
import { canonicalEstado } from "./estadoNormalize";
import { normalizeLower } from "./text";
import { UNIFIED_NOVEDAD_VALUES } from "./profiles";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Novedades que no representan un problema real (entrega exitosa, sin novedad). */
const NOVEDAD_EXCLUIDA_DE_GRAFICA = new Set(
  ["sin novedad", "entregado", "entregado previamente", "entregadopreviamente", "entrega"].map(
    normalizeLower
  )
);

const ESTADOS_NOVEDAD = new Set(UNIFIED_NOVEDAD_VALUES);

/** Dentro de lo ya cerrado: true si cerró con problema (Cancelado/Fallido/Devolución). */
function esCierreConNovedad(r: Pick<GuiaRecord, "estado">): boolean {
  return ESTADOS_NOVEDAD.has(normalizeLower(r.estado));
}

/** Columna de referencia para antigüedad y pico por día: "Fecha de creación", con respaldo en "Fecha". */
export function referenceDate(r: Pick<GuiaRecord, "fecha" | "fechaCreacion">): string | null {
  return r.fechaCreacion ?? r.fecha;
}

/** Meses (YYYY-MM) que de verdad tienen guías, para no ofrecer en el filtro meses vacíos. */
export function computeAvailableMonths(
  records: Pick<GuiaRecord, "fecha" | "fechaCreacion">[]
): string[] {
  const set = new Set<string>();
  for (const r of records) {
    const ref = referenceDate(r);
    if (ref) set.add(ref.slice(0, 7));
  }
  return Array.from(set).sort();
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
  const cerrados = records.filter((r) => r.completado);
  const pendientes = records.filter((r) => !r.completado);
  const finalizados = cerrados.filter((r) => !esCierreConNovedad(r));
  const conNovedad = cerrados.filter((r) => esCierreConNovedad(r));

  const byEstadoMap = countBy(records, (r) => canonicalEstado(r.estado));
  const byEstado: StatusCount[] = Array.from(byEstadoMap.entries())
    .map(([estado, count]) => ({ estado, count }))
    .sort((a, b) => b.count - a.count);

  const cantidadEstadosMap = countBy(
    records.filter((r) => typeof r.cantidadEstados === "number"),
    (r) => String(r.cantidadEstados)
  );
  const porCantidadEstados: StatusCount[] = Array.from(cantidadEstadosMap.entries())
    .map(([estado, count]) => ({ estado, count }))
    .sort((a, b) => Number(a.estado) - Number(b.estado));

  const novedadMap = countBy(
    finalizados.filter((r) => !NOVEDAD_EXCLUIDA_DE_GRAFICA.has(normalizeLower(r.novedad))),
    (r) => r.novedad.trim()
  );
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

  const totalCerrado = finalizados.length + conNovedad.length;

  return {
    totalGuias,
    totalFinalizado: finalizados.length,
    totalNovedad: conNovedad.length,
    totalPendientes: pendientes.length,
    totalAbiertasMas2Dias: abiertasMas2Dias.length,
    porcentajeEfectividad: totalCerrado > 0 ? (finalizados.length / totalCerrado) * 100 : 0,
    byEstado,
    porCantidadEstados,
    finalizadoPorNovedad,
    pendientes,
    abiertasMas2Dias,
    picoPorDia,
    diaPico,
    generadoEn: now.toISOString(),
  };
}

/** Unificación por ciudad: cada ciudad tiene un encargado, esto permite comparar efectividad/novedades entre ellos. */
function computeByCiudad(records: GuiaRecord[]): CityStat[] {
  const map = new Map<string, { total: number; finalizado: number; novedad: number; pendiente: number }>();
  for (const r of records) {
    const key = r.ciudad?.trim() || "Sin ciudad";
    const entry = map.get(key) ?? { total: 0, finalizado: 0, novedad: 0, pendiente: 0 };
    entry.total++;
    if (!r.completado) entry.pendiente++;
    else if (esCierreConNovedad(r)) entry.novedad++;
    else entry.finalizado++;
    map.set(key, entry);
  }
  return Array.from(map.entries())
    .map(([ciudad, v]) => ({
      ciudad,
      totalGuias: v.total,
      totalFinalizado: v.finalizado,
      totalNovedad: v.novedad,
      totalPendientes: v.pendiente,
      porcentajeEfectividad: v.finalizado + v.novedad > 0 ? (v.finalizado / (v.finalizado + v.novedad)) * 100 : 0,
    }))
    .sort((a, b) => b.totalGuias - a.totalGuias);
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
      totalNovedad: r.totalNovedad,
      totalPendientes: r.totalPendientes,
      totalAbiertasMas2Dias: r.totalAbiertasMas2Dias,
      porcentajeEfectividad: r.porcentajeEfectividad,
    };
  });

  const porCiudad = computeByCiudad(allRecords);

  return { ...base, porProyecto, porCiudad };
}
