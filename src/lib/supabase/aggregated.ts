import { supabase } from "./client";
import { selectAllPages } from "./paginate";
import { guiaFromRow, type GuiaRow } from "./mappers";
import type { GuiaRecord } from "@/lib/types";

interface CerradoAggRow {
  project_id: string;
  ciudad: string | null;
  estado: string;
  novedad: string | null;
  cantidad_estados: number | null;
  dia_referencia: string | null;
  cnt: number;
}

/**
 * Las guías "cerradas" (completado=true) nunca se muestran fila por fila en ningún reporte —
 * solo alimentan conteos y gráficas — así que en vez de traer las ~75 mil completas (lento: en
 * producción eso tardaba decenas de segundos solo en transferirse), se traen ya agrupadas desde
 * Postgres (`guias_cerrados_agg`, ~1000 grupos en vez de 75 mil filas) y se "expanden" aquí en
 * memoria a registros sintéticos — el resultado que entra a computeReport/computeUnifiedReport
 * es exactamente el mismo que traer las filas reales, sin el costo de red de traerlas.
 */
function expandCerrado(g: CerradoAggRow, index: number): GuiaRecord & { proyectoId: string } {
  return {
    // Placeholder único por unidad expandida — nunca se muestra (los cerrados no aparecen fila
    // por fila en ningún drilldown), pero debe ser único: computeEncargados deduplica por
    // "project_id:guia", y un guia compartido ("") colapsaría cientos de grupos en uno solo.
    guia: `__agg_${g.project_id}_${index}`,
    estado: g.estado,
    completado: true,
    novedad: g.novedad ?? "",
    cliente: "",
    ciudad: g.ciudad ?? "",
    fechaCreacion: g.dia_referencia,
    fecha: g.dia_referencia,
    fechaAsignacion: null,
    cantidadEstados: g.cantidad_estados ?? undefined,
    proyectoId: g.project_id,
  };
}

/** Trae todas las guías "por revisar" (completado=false) de todos los proyectos a los que el
 * usuario tiene acceso — este subconjunto se mantiene chico con el tiempo (son las que siguen
 * abiertas, no el histórico completo), así que sí se trae fila por fila con detalle completo. */
export async function fetchPendientes(projectId?: string): Promise<(GuiaRecord & { proyectoId: string })[]> {
  const { data, error } = await selectAllPages<GuiaRow>((from, to, needCount) => {
    let q = supabase
      .from("guias")
      .select("*", needCount ? { count: "exact" } : undefined)
      .eq("completado", false);
    if (projectId) q = q.eq("project_id", projectId);
    return q.range(from, to);
  });
  if (error) throw error;
  return data.map((r) => ({ ...guiaFromRow(r), proyectoId: r.project_id }));
}

async function fetchCerradosExpandidos(projectId?: string): Promise<(GuiaRecord & { proyectoId: string })[]> {
  const { data, error } = await selectAllPages<CerradoAggRow>((from, to, needCount) =>
    supabase.rpc("guias_cerrados_agg", {}, needCount ? { count: "exact" } : undefined).range(from, to)
  );
  if (error) throw error;
  const filtered = projectId ? data.filter((g) => g.project_id === projectId) : data;
  let counter = 0;
  return filtered.flatMap((g) => Array.from({ length: g.cnt }, () => expandCerrado(g, counter++)));
}

/** Combina ambos: detalle real de lo abierto + lo cerrado expandido desde el resumen agrupado. */
export async function fetchAllGuiaRecords(projectId?: string): Promise<(GuiaRecord & { proyectoId: string })[]> {
  const [pendientes, cerrados] = await Promise.all([fetchPendientes(projectId), fetchCerradosExpandidos(projectId)]);
  return pendientes.concat(cerrados);
}
