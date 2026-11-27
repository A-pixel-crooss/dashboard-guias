export interface GuiaRecord {
  guia: string;
  estado: string;
  /** true cuando el estado equivale a "completado" para el perfil de este proyecto (ej: Finalizado, Entregado). */
  completado: boolean;
  novedad: string;
  cliente: string;
  ciudad: string;
  zona: string;
  conductor: string;
  /** Columna "Recurso" cuando el perfil la tiene como campo independiente del conductor. */
  recurso: string;
  fechaCreacion: string | null; // ISO string
  fecha: string | null; // columna "Fecha" — fecha de referencia para antigüedad y pico por día
  fechaAsignacion: string | null; // columna "asignado" cuando el perfil la tiene
}

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  lastUploadAt: string | null;
  lastFileName: string | null;
  rowCount: number;
  /** Clave de perfil en profiles.ts cuando este proyecto se alimenta del Excel maestro. */
  profileKey?: string;
}

export interface StatusCount {
  estado: string;
  count: number;
}

export interface NovedadCount {
  novedad: string;
  count: number;
}

export interface DailyCount {
  fecha: string; // yyyy-mm-dd
  count: number;
}

export interface AgingGuia extends GuiaRecord {
  diasAbierta: number;
  proyecto?: string;
  proyectoId?: string;
}

export interface ProjectReport {
  totalGuias: number;
  totalFinalizado: number;
  totalPendientes: number;
  totalAbiertasMas2Dias: number;
  porcentajeFinalizado: number;
  byEstado: StatusCount[];
  finalizadoPorNovedad: NovedadCount[];
  pendientes: (GuiaRecord & { proyecto?: string; proyectoId?: string })[];
  abiertasMas2Dias: AgingGuia[];
  picoPorDia: DailyCount[];
  diaPico: DailyCount | null;
  generadoEn: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  totalGuias: number;
  totalFinalizado: number;
  totalPendientes: number;
  totalAbiertasMas2Dias: number;
  porcentajeFinalizado: number;
}

export interface UnifiedReport extends ProjectReport {
  porProyecto: ProjectSummary[];
}
