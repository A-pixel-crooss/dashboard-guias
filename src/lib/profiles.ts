export interface ColumnMap {
  guia: string;
  estado: string;
  novedad?: string;
  cliente?: string;
  ciudad?: string;
  zona?: string;
  conductor?: string;
  recurso?: string;
  fecha?: string;
  fechaCreacion?: string;
  fechaAsignacion?: string;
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
 * Perfiles derivados de "DATAS DAHS DIARIO.xlsx" (hoja "analisis" + inspección de encabezados).
 * Cada hoja de origen tiene su propio esquema de columnas; algunas agrupan varios clientes
 * reales que se separan por una columna "PROYECTO(S)".
 */
export const PROJECT_PROFILES: ProjectProfile[] = [
  {
    key: "boticario",
    displayName: "Boticario",
    sourceSheet: "BOTICARIO",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "Ciudad",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha", // el encabezado real trae espacios extra; se compara recortado
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
  },
  {
    key: "loreal",
    displayName: "L'Oréal",
    sourceSheet: "LOREAL-SERVI",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Motivo",
      cliente: "Nombre Cliente",
      ciudad: "CIUDAD", // columna unificada (BD) según hoja "analisis"
      conductor: "Mensajero",
      fecha: "Fecha",
      fechaAsignacion: "Fecha salida Ruta", // esta hoja no tiene columna "asignado"
    },
    completedValues: ["entregado"],
    subProjectFilter: { column: "PROYECTOS", values: ["L'ORÉAL"] },
  },
  {
    key: "servienvios",
    displayName: "Servienvíos",
    sourceSheet: "LOREAL-SERVI",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Motivo",
      cliente: "Nombre Cliente",
      ciudad: "CIUDAD",
      conductor: "Mensajero",
      fecha: "Fecha",
      fechaAsignacion: "Fecha salida Ruta", // esta hoja no tiene columna "asignado"
    },
    completedValues: ["entregado"],
    subProjectFilter: { column: "PROYECTOS", values: ["SERVIENVIOS"] },
  },
  {
    key: "colsubsidio",
    displayName: "Colsubsidio",
    sourceSheet: "COLSUB",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    // Excluye "COLSUBSIDIO PLANTA FIJA": no pertenece a este reporte (indicación del usuario).
    subProjectFilter: { column: "PROYECTO", values: ["COLSUBSIDIO"] },
  },
  {
    key: "velino",
    displayName: "Velino",
    sourceSheet: "VELINO",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Destinatario",
      ciudad: "Ciudad destinatario",
      conductor: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["entregado"],
  },
  {
    key: "true-blue",
    displayName: "True Blue",
    sourceSheet: "TRUR BLUE",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFI8CADA", // typo original de la hoja fuente, se respeta tal cual
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
  },
  {
    key: "medicarte",
    displayName: "Medicarte",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    // Se agrupa "MEDICARTE LEGALIZACIÓN" dentro de Medicarte (mismo cliente, proceso de legalización).
    subProjectFilter: { column: "PROYECTOS", values: ["MEDICARTE", "MEDICARTE LEGALIZACIÓN"] },
  },
  {
    key: "medic",
    displayName: "Medic",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["MEDIC"] },
  },
  {
    key: "plintron",
    displayName: "Plintron",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["PLINTRON"] },
  },
  {
    key: "santillana",
    displayName: "Santillana",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["SANTILLANA"] },
  },
  {
    key: "skechers",
    displayName: "Skechers",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["SKECHERS"] },
  },
  {
    key: "cruz-verde",
    displayName: "Cruz Verde",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["CRUZ VERDE"] },
  },
  {
    key: "cafam",
    displayName: "Cafam",
    sourceSheet: "CROSS",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "CIUDAD UNIFICADA",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
    subProjectFilter: { column: "PROYECTOS", values: ["CAFAM"] },
  },
  {
    key: "shappi",
    displayName: "Shappi",
    sourceSheet: "SHAPPI",
    columns: {
      guia: "Guia",
      estado: "Estado",
      novedad: "Novedad",
      cliente: "Cliente",
      ciudad: "Ciudad",
      zona: "Zona",
      conductor: "Conductor",
      recurso: "Recurso",
      fecha: "Fecha",
      fechaCreacion: "Fecha de creacion",
      fechaAsignacion: "asignado",
    },
    completedValues: ["finalizado"],
  },
];
