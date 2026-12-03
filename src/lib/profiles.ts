export interface ColumnMap {
  guia: string;
  estado: string;
  novedad?: string;
  cliente?: string;
  ciudad?: string;
  placa?: string;
  fecha?: string;
  fechaCreacion?: string;
  fechaAsignacion?: string;
  /** Columna "Se legalizó?" (valores "Si"/"No") cuando el archivo trae el dato embebido. */
  legalizado?: string;
  /** Columna "Fecha de legalización" cuando el archivo trae el dato embebido. */
  fechaLegalizacion?: string;
  /** Columnas "estado 1".."estado 4": historial de estados previos al definitivo (duplicados/revisiones). */
  estado1?: string;
  estado2?: string;
  estado3?: string;
  estado4?: string;
  /** Columna "Cantidad estados": cuántos estados distintos registró la guía. */
  cantidadEstados?: string;
}

export interface SubProjectFilter {
  /** Encabezado de la columna que identifica el proyecto dentro de una hoja compartida. */
  column: string;
  /** Valores (tal como aparecen en la celda) que pertenecen a este proyecto. */
  values: string[];
}

export interface ProjectProfile {
  key: string;
  displayName: string;
  sourceSheet: string;
  columns: ColumnMap;
  /** Valores de "Estado" (en minúsculas, sin tildes) que cuentan como completado/finalizado. */
  completedValues: string[];
  subProjectFilter?: SubProjectFilter;
}

/**
 * Formato vigente desde noviembre 2026 ("Estados Cross Noviembre.xlsx" en adelante):
 * una sola hoja "gestión" con los proyectos mezclados, separados por la columna "PROYECTO".
 * El mismo esquema de columnas sirve también para la subida por proyecto individual
 * (ver ingestSingleProjectWorkbook en excelIngest.ts), que sencillamente no aplica
 * subProjectFilter porque el archivo ya viene de un solo proyecto.
 */
export const UNIFIED_SHEET = "gestión";

export const UNIFIED_COLUMNS: ColumnMap = {
  guia: "Guia",
  estado: "estado final",
  novedad: "OBSERBACIÓN", // typo original del encabezado de la hoja fuente, se respeta tal cual
  cliente: "Cliente",
  ciudad: "CIUDAD",
  placa: "PLACA",
  fecha: "Fecha",
  fechaAsignacion: "Fecha asignado",
  legalizado: "Se leaglizo?", // idem, typo original
  fechaLegalizacion: "Fecha de legalización",
  estado1: "estado 1",
  estado2: "estado 2",
  estado3: "estado 3",
  estado4: "estado 4",
  cantidadEstados: "Cantidad estados",
};

/**
 * Estados que ya cerraron el servicio y no necesitan más revisión (indicación del usuario):
 * Finalizado, Cancelado, Entregado, Fallido, Devolución. El resto (No asignado, En Bodega,
 * Aceptado, Llegada, Asignado, Pendiente, Investigación, Bodega No Entrega) sigue abierto.
 */
export const UNIFIED_COMPLETED_VALUES = ["finalizado", "cancelado", "entregado", "fallido", "devolucion"];

/**
 * De los estados cerrados (UNIFIED_COMPLETED_VALUES), estos cerraron con un problema —
 * se cuentan aparte como "novedad" en los reportes (Finalizado/Entregado cuentan como éxito).
 */
export const UNIFIED_NOVEDAD_VALUES = ["cancelado", "fallido", "devolucion"];

export const PROJECT_PROFILES: ProjectProfile[] = [
  {
    key: "boticario",
    displayName: "Boticario",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["BOTICARIO"] },
  },
  {
    key: "loreal",
    displayName: "L'Oréal",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["L'ORÉAL"] },
  },
  {
    key: "servienvios",
    displayName: "Servienvíos",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["SERVIENVIOS"] },
  },
  {
    key: "colsubsidio",
    displayName: "Colsubsidio",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["COLSUBSIDIO"] },
  },
  {
    key: "velino",
    displayName: "Velino",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["VELINO"] },
  },
  {
    key: "true-blue",
    displayName: "True Blue",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["TRUE BLUE"] },
  },
  {
    key: "medicarte",
    displayName: "Medicarte",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    // Se agrupa "MEDICARTE LEGALIZACIÓN" dentro de Medicarte (mismo cliente, proceso de legalización).
    subProjectFilter: { column: "PROYECTO", values: ["MEDICARTE", "MEDICARTE LEGALIZACIÓN"] },
  },
  {
    key: "medic",
    displayName: "Medic",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["MEDIC"] },
  },
  {
    key: "plintron",
    displayName: "Plintron",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["PLINTRON"] },
  },
  {
    key: "santillana",
    displayName: "Santillana",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["SANTILLANA"] },
  },
  {
    key: "skechers",
    displayName: "Skechers",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["SKECHERS"] },
  },
  {
    key: "cruz-verde",
    displayName: "Cruz Verde",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["CRUZ VERDE"] },
  },
  {
    key: "cafam",
    displayName: "Cafam",
    sourceSheet: UNIFIED_SHEET,
    columns: UNIFIED_COLUMNS,
    completedValues: UNIFIED_COMPLETED_VALUES,
    subProjectFilter: { column: "PROYECTO", values: ["CAFAM"] },
  },
];
