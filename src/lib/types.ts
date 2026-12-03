export interface GuiaRecord {
  guia: string;
  estado: string;
  /** true cuando el estado equivale a "completado" para el perfil de este proyecto (ej: Finalizado, Entregado). */
  completado: boolean;
  novedad: string;
  cliente: string;
  ciudad: string;
  /** Placa del vehículo (formato de archivo "gestión" vigente desde noviembre 2026). */
  placa?: string;
  fechaCreacion: string | null; // ISO string
  fecha: string | null; // columna "Fecha" — fecha de referencia para antigüedad y pico por día
  fechaAsignacion: string | null; // columna "asignado" cuando el perfil la tiene
  /** true/false cuando el archivo trae el dato de legalización embebido ("Se legalizó?"); undefined si no aplica. */
  legalizado?: boolean;
  /** Fecha de legalización (ISO, solo día) cuando legalizado=true. */
  fechaLegalizacion?: string | null;
  /** Historial de estados previos al definitivo (columnas "estado 1".."estado 4"), en orden, sin vacíos. */
  estadosHistorial?: string[];
  /** Columna "Cantidad estados": cuántos estados distintos registró la guía (duplicados/revisiones). */
  cantidadEstados?: number;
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
  /** Distribución de guías por "Cantidad estados" (1, 2, 3…) — más de 1 indica revisión/duplicado. */
  porCantidadEstados: StatusCount[];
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

export interface CityStat {
  ciudad: string;
  totalGuias: number;
  totalFinalizado: number;
  porcentajeFinalizado: number;
  /** Guías con una novedad relevante (excluye "Sin novedad" y entregas sin problema). */
  totalNovedades: number;
}

export interface UnifiedReport extends ProjectReport {
  porProyecto: ProjectSummary[];
  /** Unificación por ciudad — cada ciudad tiene un encargado, sirve para ver efectividad/novedades por encargado. */
  porCiudad: CityStat[];
}
