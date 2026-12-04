import type {
  AgingGuia,
  CityStat,
  DailyCount,
  EstadoMesCount,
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

/** Clave usada para cruzar una guía contra el set de "ya validadas" (comentario marcado Resuelto),
 *  consistente entre un solo proyecto (sin proyectoId) y la vista unificada (con proyectoId por guía). */
export function justificadaKeyFor(r: Pick<GuiaRecord, "guia"> & { proyectoId?: string }): string {
  return r.proyectoId ? `${r.proyectoId}:${r.guia}` : r.guia;
}

/** true si la guía ya tiene un comentario marcado como "Resuelto" (Alertas → Bitácora de
 *  novedades) — solo entonces se considera justificada de verdad, no por el solo hecho de
 *  tener un comentario sin revisar. No afecta "Por revisar" (que sigue siendo por estado),
 *  solo alimenta el contador aparte "Sin justificar". */
function estaValidada(
  r: Pick<GuiaRecord, "guia"> & { proyectoId?: string },
  validadas: Set<string>
): boolean {
  return validadas.has(justificadaKeyFor(r));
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
  now: Date = new Date(),
  validadas: Set<string> = new Set()
): ProjectReport {
  const totalGuias = records.length;
  const cerrados = records.filter((r) => r.completado);
  const pendientes = records.filter((r) => !r.completado);
  const pendientesSinJustificar = pendientes.filter((r) => !estaValidada(r, validadas));
  const finalizados = cerrados.filter((r) => !esCierreConNovedad(r));
  const conNovedad = cerrados.filter((r) => esCierreConNovedad(r));

  const byEstadoMap = countBy(records, (r) => canonicalEstado(r.estado));
  const byEstado: StatusCount[] = Array.from(byEstadoMap.entries())
    .map(([estado, count]) => ({ estado, count }))
    .sort((a, b) => b.count - a.count);

  // Mismo conteo que byEstado, pero cruzado con el mes — para la tabla que se puede enviar
  // al encargado y filtrar por mes (ver "Cantidad por estado" -> botón "Ver como tabla").
  const estadoYMesMap = new Map<string, number>();
  for (const r of records) {
    const mes = referenceDate(r)?.slice(0, 7);
    if (!mes) continue;
    const key = `${canonicalEstado(r.estado)}|${mes}`;
    estadoYMesMap.set(key, (estadoYMesMap.get(key) ?? 0) + 1);
  }
  const porEstadoYMes: EstadoMesCount[] = Array.from(estadoYMesMap.entries()).map(([key, count]) => {
    const [estado, mes] = key.split("|");
    return { estado, mes, count };
  });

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

  return {
    totalGuias,
    totalFinalizado: finalizados.length,
    totalNovedad: conNovedad.length,
    // "Por revisar" = por estado (diferente a Finalizado/Novedad), sin mirar comentarios.
    totalPendientes: pendientes.length,
    // "Sin justificar" = de esas abiertas, cuántas NO tienen todavía un comentario marcado
    // "Resuelto" en Alertas → Bitácora de novedades. Un comentario sin marcar sigue contando
    // aquí — así se obliga a validar que la justificación de verdad sirva para el cierre.
    totalSinJustificar: pendientesSinJustificar.length,
    totalAbiertasMas2Dias: abiertasMas2Dias.length,
    // Efectividad = (Total - Por revisar) / Total: qué porción del total ya quedó resuelta
    // (bien o con novedad), sin contar lo que todavía está abierto/por revisar.
    porcentajeEfectividad: totalGuias > 0 ? ((totalGuias - pendientes.length) / totalGuias) * 100 : 0,
    byEstado,
    porEstadoYMes,
    porCantidadEstados,
    finalizadoPorNovedad,
    pendientes,
    abiertasMas2Dias,
    picoPorDia,
    diaPico,
    generadoEn: now.toISOString(),
  };
}

interface CiudadAcc {
  total: number;
  finalizado: number;
  novedad: number;
  pendiente: number;
  sinJustificar: number;
}

function newAcc(): CiudadAcc {
  return { total: 0, finalizado: 0, novedad: 0, pendiente: 0, sinJustificar: 0 };
}

function addToAcc(
  acc: CiudadAcc,
  r: Pick<GuiaRecord, "estado" | "completado" | "guia"> & { proyectoId?: string },
  validadas: Set<string>
): void {
  acc.total++;
  if (!r.completado) {
    acc.pendiente++;
    if (!estaValidada(r, validadas)) acc.sinJustificar++;
  } else if (esCierreConNovedad(r)) acc.novedad++;
  else acc.finalizado++;
}

function accToStat(v: CiudadAcc) {
  return {
    totalGuias: v.total,
    totalFinalizado: v.finalizado,
    totalNovedad: v.novedad,
    totalPendientes: v.pendiente,
    totalSinJustificar: v.sinJustificar,
    // Mismo criterio que porcentajeEfectividad en computeReport: (Total - Por revisar) / Total.
    porcentajeEfectividad: v.total > 0 ? ((v.total - v.pendiente) / v.total) * 100 : 0,
  };
}

/** Desglose por ciudad DENTRO de un solo proyecto (espejo de computeByCiudad pero sin anidar
 *  otro nivel de proyecto, porque aquí ya estamos adentro de uno). */
function computeCiudadBreakdown(
  records: (Pick<GuiaRecord, "estado" | "completado" | "ciudad" | "guia"> & { proyectoId?: string })[],
  validadas: Set<string>
) {
  const map = new Map<string, CiudadAcc>();
  for (const r of records) {
    const ciudad = r.ciudad?.trim() || "Sin ciudad";
    addToAcc(map.get(ciudad) ?? map.set(ciudad, newAcc()).get(ciudad)!, r, validadas);
  }
  return Array.from(map.entries())
    .map(([ciudad, acc]) => ({ ciudad, ...accToStat(acc) }))
    .sort((a, b) => b.totalGuias - a.totalGuias);
}

/**
 * Unificación por ciudad: cada ciudad tiene un encargado, esto permite comparar efectividad/
 * novedades entre ellos. Cada ciudad trae además su propio desglose por proyecto, para ver
 * qué proyecto concentra el problema dentro de esa ciudad.
 */
function computeByCiudad(
  records: (GuiaRecord & { proyecto?: string; proyectoId?: string })[],
  validadas: Set<string>
): CityStat[] {
  const byCiudad = new Map<string, CiudadAcc>();
  const byCiudadProyecto = new Map<string, Map<string, { nombre: string; acc: CiudadAcc }>>();

  for (const r of records) {
    const ciudad = r.ciudad?.trim() || "Sin ciudad";
    const proyectoId = r.proyectoId ?? "sin-proyecto";
    const proyectoNombre = r.proyecto ?? "Sin proyecto";

    addToAcc(byCiudad.get(ciudad) ?? byCiudad.set(ciudad, newAcc()).get(ciudad)!, r, validadas);

    const porProyecto = byCiudadProyecto.get(ciudad) ?? byCiudadProyecto.set(ciudad, new Map()).get(ciudad)!;
    const entry = porProyecto.get(proyectoId) ?? porProyecto.set(proyectoId, { nombre: proyectoNombre, acc: newAcc() }).get(proyectoId)!;
    addToAcc(entry.acc, r, validadas);
  }

  return Array.from(byCiudad.entries())
    .map(([ciudad, acc]) => ({
      ciudad,
      ...accToStat(acc),
      porProyecto: Array.from((byCiudadProyecto.get(ciudad) ?? new Map()).entries())
        .map(([proyectoId, { nombre, acc: pAcc }]) => ({
          proyectoId,
          proyectoNombre: nombre,
          ...accToStat(pAcc),
        }))
        .sort((a, b) => b.totalGuias - a.totalGuias),
    }))
    .sort((a, b) => b.totalGuias - a.totalGuias);
}

export function computeUnifiedReport(
  projectsRecords: { id: string; name: string; records: GuiaRecord[] }[],
  now: Date = new Date(),
  validadas: Set<string> = new Set()
): UnifiedReport {
  const allRecords = projectsRecords.flatMap((p) =>
    p.records.map((r) => ({ ...r, proyecto: p.name, proyectoId: p.id }))
  );
  const base = computeReport(allRecords, now, validadas);

  const porProyecto: ProjectSummary[] = projectsRecords.map((p) => {
    const taggedRecords = p.records.map((r) => ({ ...r, proyectoId: p.id }));
    const r = computeReport(taggedRecords, now, validadas);
    return {
      id: p.id,
      name: p.name,
      totalGuias: r.totalGuias,
      totalFinalizado: r.totalFinalizado,
      totalNovedad: r.totalNovedad,
      totalPendientes: r.totalPendientes,
      totalSinJustificar: r.totalSinJustificar,
      totalAbiertasMas2Dias: r.totalAbiertasMas2Dias,
      porcentajeEfectividad: r.porcentajeEfectividad,
      porCiudad: computeCiudadBreakdown(taggedRecords, validadas),
    };
  });

  const porCiudad = computeByCiudad(allRecords, validadas);

  return { ...base, porProyecto, porCiudad };
}
