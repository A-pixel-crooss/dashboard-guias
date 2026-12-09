import type { GuiaRecord, ProjectMeta } from "@/lib/types";

export interface ProjectRow {
  id: string;
  name: string;
  created_at: string;
  last_upload_at: string | null;
  last_file_name: string | null;
  row_count: number;
  profile_key: string | null;
}

export function projectFromRow(r: ProjectRow): ProjectMeta {
  return {
    id: r.id,
    name: r.name,
    createdAt: r.created_at,
    lastUploadAt: r.last_upload_at,
    lastFileName: r.last_file_name,
    rowCount: r.row_count,
    profileKey: r.profile_key ?? undefined,
  };
}

export interface GuiaRow {
  project_id: string;
  guia: string;
  estado: string | null;
  completado: boolean | null;
  novedad: string | null;
  cliente: string | null;
  ciudad: string | null;
  placa: string | null;
  fecha_creacion: string | null;
  fecha: string | null;
  fecha_asignacion: string | null;
  legalizado: boolean | null;
  fecha_legalizacion: string | null;
  estados_historial: string[] | null;
  cantidad_estados: number | null;
}

export function guiaFromRow(r: GuiaRow): GuiaRecord {
  return {
    guia: r.guia,
    estado: r.estado ?? "",
    completado: r.completado ?? false,
    novedad: r.novedad ?? "",
    cliente: r.cliente ?? "",
    ciudad: r.ciudad ?? "",
    placa: r.placa ?? undefined,
    fechaCreacion: r.fecha_creacion,
    fecha: r.fecha,
    fechaAsignacion: r.fecha_asignacion,
    legalizado: r.legalizado ?? undefined,
    fechaLegalizacion: r.fecha_legalizacion,
    estadosHistorial: r.estados_historial ?? undefined,
    cantidadEstados: r.cantidad_estados ?? undefined,
  };
}

export interface CommentRow {
  id: string;
  project_id: string;
  guia: string;
  user_id: string | null;
  user_name: string | null;
  text: string;
  created_at: string;
  resolved: boolean | null;
  resolved_at: string | null;
  resolved_by: string | null;
}

/** Set `${projectId}:${guia}` de guías con al menos un comentario marcado "Resuelto". */
export function validadasFromComments(rows: Pick<CommentRow, "project_id" | "guia" | "resolved">[]): Set<string> {
  const set = new Set<string>();
  for (const c of rows) {
    if (c.resolved) set.add(`${c.project_id}:${c.guia}`);
  }
  return set;
}
