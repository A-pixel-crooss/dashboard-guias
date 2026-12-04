import type { GuiaRecord } from "./types";
import type { PublicUser } from "./users";
import { UNIFIED_NOVEDAD_VALUES } from "./profiles";
import { normalizeLower } from "./text";
import { justificadaKeyFor } from "./report";

const ESTADOS_NOVEDAD = new Set(UNIFIED_NOVEDAD_VALUES);

function esCierreConNovedad(r: Pick<GuiaRecord, "estado">): boolean {
  return ESTADOS_NOVEDAD.has(normalizeLower(r.estado));
}

function referenceDate(r: Pick<GuiaRecord, "fecha" | "fechaCreacion">): string | null {
  return r.fechaCreacion ?? r.fecha;
}

/** Bajo este % de efectividad en un mes, ese mes cuenta como "mal" para la alerta de SLA. */
const SLA_UMBRAL = 80;

interface BaseStats {
  totalGuias: number;
  totalFinalizado: number;
  totalNovedad: number;
  totalPendientes: number;
  totalSinJustificar: number;
  porcentajeEfectividad: number;
}

function statsFromRecords(
  records: (Pick<GuiaRecord, "estado" | "completado" | "guia"> & { proyectoId?: string })[],
  validadas: Set<string>
): BaseStats {
  let finalizado = 0;
  let novedad = 0;
  let pendiente = 0;
  let sinJustificar = 0;
  for (const r of records) {
    if (!r.completado) {
      pendiente++;
      // Igual que en report.ts: solo cuenta como justificada si tiene un comentario marcado
      // "Resuelto" — uno sin marcar todavía no valida de verdad el cierre.
      if (!validadas.has(justificadaKeyFor(r))) sinJustificar++;
    } else if (esCierreConNovedad(r)) novedad++;
    else finalizado++;
  }
  const total = records.length;
  return {
    totalGuias: total,
    totalFinalizado: finalizado,
    totalNovedad: novedad,
    totalPendientes: pendiente,
    totalSinJustificar: sinJustificar,
    porcentajeEfectividad: total > 0 ? ((total - pendiente) / total) * 100 : 0,
  };
}

export interface EncargadoMesStat {
  mes: string; // yyyy-mm
  totalGuias: number;
  porcentajeEfectividad: number;
}

export interface EncargadoStat extends BaseStats {
  userId: string;
  userName: string;
  userEmail: string;
  proyectos: string[];
  ciudades: string[];
  porMes: EncargadoMesStat[];
  /** true si los últimos 2 meses con datos están ambos bajo SLA_UMBRAL de efectividad. */
  slaAlerta: boolean;
}

/**
 * Para cada usuario con proyectos y/o ciudades a cargo, junta (sin duplicar) las guías de
 * esos proyectos y de esas ciudades (en cualquier proyecto), y calcula sus mismas métricas
 * de efectividad — además del desglose mes a mes para la alerta de SLA.
 */
export function computeEncargados(
  users: PublicUser[],
  projects: { id: string; name: string; records: GuiaRecord[] }[],
  validadas: Set<string> = new Set()
): EncargadoStat[] {
  const result: EncargadoStat[] = [];

  for (const u of users) {
    const projectIds = u.assignedProjectIds ?? [];
    const ciudades = (u.assignedCities ?? []).map((c) => c.trim()).filter(Boolean);
    if (projectIds.length === 0 && ciudades.length === 0) continue;

    const citySet = new Set(ciudades);
    const seen = new Set<string>();
    const matched: (GuiaRecord & { proyectoId: string })[] = [];
    const proyectosNombres = new Set<string>();

    for (const p of projects) {
      const porProyectoAsignado = projectIds.includes(p.id);
      for (const r of p.records) {
        const porCiudadAsignada = citySet.has(r.ciudad?.trim() ?? "");
        if (!porProyectoAsignado && !porCiudadAsignada) continue;
        const key = `${p.id}:${r.guia}`;
        if (seen.has(key)) continue;
        seen.add(key);
        matched.push({ ...r, proyectoId: p.id });
        proyectosNombres.add(p.name);
      }
    }

    const base = statsFromRecords(matched, validadas);

    const byMonth = new Map<string, (GuiaRecord & { proyectoId: string })[]>();
    for (const r of matched) {
      const mes = referenceDate(r)?.slice(0, 7);
      if (!mes) continue;
      const list = byMonth.get(mes) ?? [];
      list.push(r);
      byMonth.set(mes, list);
    }
    const porMes: EncargadoMesStat[] = Array.from(byMonth.entries())
      .map(([mes, recs]) => ({ mes, ...statsFromRecords(recs, validadas) }))
      .sort((a, b) => a.mes.localeCompare(b.mes))
      .map(({ mes, totalGuias, porcentajeEfectividad }) => ({ mes, totalGuias, porcentajeEfectividad }));

    const ultimos2 = porMes.slice(-2);
    const slaAlerta = ultimos2.length === 2 && ultimos2.every((m) => m.porcentajeEfectividad < SLA_UMBRAL);

    result.push({
      userId: u.id,
      userName: u.name,
      userEmail: u.email,
      proyectos: Array.from(proyectosNombres).sort(),
      ciudades: Array.from(citySet).sort(),
      ...base,
      porMes,
      slaAlerta,
    });
  }

  return result.sort((a, b) => a.userName.localeCompare(b.userName));
}
