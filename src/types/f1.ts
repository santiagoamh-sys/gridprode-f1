export interface Escuderia {
  id: string;
  nombre: string;
  color_hex: string;
}

export interface Piloto {
  id: string;
  nombre: string;
  escuderia_id: string;
  foto_url?: string;
  // Perfil Biográfico (Datos Estáticos)
  numero?: number;
  pais?: string;
  bandera?: string;
  edad?: number;
  debut_anio?: number;
  carreras_totales?: number;
  titulos_mundiales?: number;
  victorias_totales?: number;
  podios_totales?: number;
}

export interface DriverStats {
  driverId: string;
  // Perfil Biográfico Histórico (Sincronizado)
  carreras_totales?: number;
  carreras?: number;
  victorias_totales?: number;
  victorias?: number;
  podios_totales?: number;
  podios?: number;
  // Campeonato
  posicion_campeonato: number;
  puntos_campeonato: number;
  // Clasificación (Dato clave)
  h2h_qualy: {
    victorias: number;
    derrotas: number;
    companero: string;
    companeroId: string;
  };
  h2h_carrera?: {
    victorias: number;
    derrotas: number;
    companero: string;
    companeroId: string;
  };
  veces_q1: number;
  veces_q2: number;
  veces_q3: number;
  poles_anio: number;
  // Carrera
  victorias_anio: number;
  dnfs_anio: number;
  // Racha últimas 3 carreras
  ultimas_carreras: {
    gpNombre: string;
    gpBandera: string;
    posicion: number | "DNF";
  }[];
}

/**
 * Campos de Carrera elegibles para aplicar el Turbo (duplica los puntos de ese único campo).
 */
export type TurboField =
  | "p1"
  | "p2"
  | "p3"
  | "colapa"
  | "dnfCount"
  | "vueltaRapida"
  | "dotd"
  | "escuderiaTop"
  | "safetyCar";

export const TURBO_FIELDS: readonly TurboField[] = [
  "p1",
  "p2",
  "p3",
  "colapa",
  "dnfCount",
  "vueltaRapida",
  "dotd",
  "escuderiaTop",
  "safetyCar",
] as const;

export const TURBO_FIELD_LABELS: Record<TurboField, string> = {
  p1: "P1 Carrera (5 → 10 pts)",
  p2: "P2 Carrera (3 → 6 pts)",
  p3: "P3 Carrera (2 → 4 pts)",
  colapa: "Posición Colapa (2 → 4 pts)",
  dnfCount: "Cantidad DNFs (1 → 2 pts)",
  vueltaRapida: "Vuelta Rápida (1 → 2 pts)",
  dotd: "Piloto del Día (1 → 2 pts)",
  escuderiaTop: "Escudería Top (1 → 2 pts)",
  safetyCar: "Safety Car (1 → 2 pts)",
};

export const MAX_TURBOS_PER_SEASON = 3;

export interface ResultadosOficiales {
  // Qualy: Top 10 ordenado del P1 (Pole) al P10
  q3: string[] | string | null;
  pole?: string | null;
  // Carrera Principal
  p1: string | null;
  p2: string | null;
  p3: string | null;
  // Posición final de Franco Colapinto (1 a 22, o 0 si es DNF)
  posicion_colapinto: number | null;
  // Cantidad exacta de abandonos (DNF) en la carrera (número entero 0..22)
  dnfCount?: number | null;
  dnf?: number | null;
  // Opcional para estadísticas de pilotos / insignia El Mufa
  dnf_drivers?: string[] | null;
  vuelta_rapida: string | null;
  piloto_del_dia: string | null;
  escuderia: string | null;
  safetyCar: boolean | null;

  // Campos exclusivos si el Grand Prix tiene formato Sprint (isSprint: true)
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;

  // Compatibilidad opcional para AdminDriverStatsTab (no participa en puntajes)
  q1?: string[] | string | null;
  q2?: string[] | string | null;
}

export type GrandPrixEstado = "proximo" | "en_curso" | "finalizado" | "cancelado";

export interface GrandPrix {
  id: string;
  nombre: string;
  circuito?: string;
  circuito_img_url?: string;
  pais?: string;
  bandera?: string;
  ronda?: number;
  estado: GrandPrixEstado;
  qualyStartTime: string; // ISO string
  carreraStartTime?: string;
  isSprint: boolean;
  resultados_oficiales: ResultadosOficiales;
  createdAt?: any;
  updatedAt?: any;
}

export interface RespuestasPrediccion {
  // Qualy Top 10 ordenado del P1 (Pole) al P10
  q3?: string[] | null;
  pole?: string | null;
  // Carrera Principal
  p1?: string | null;
  p2?: string | null;
  p3?: string | null;
  posicion_colapinto?: number | null;
  dnfCount?: number | null;
  dnf?: number | null;
  vuelta_rapida?: string | null;
  piloto_del_dia?: string | null;
  escuderia?: string | null;
  safetyCar?: boolean | null;
  // Turbo (máx. 1 por GP, 3 por temporada 2027)
  turboField?: TurboField | null;

  // Si isSprint es true
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;
}

export interface DesglosePuntos {
  // Qualy (máx. 11 pts: 1 pt por cada exacto en Top 10 + 1 pt extra por Pole)
  qualy_exactos: number;
  qualy_pole_bonus: number;
  qualy_total: number;
  // Carrera (máx. 17 pts base + Turbo)
  carrera_p1: number;
  carrera_p2: number;
  carrera_p3: number;
  posicion_colapinto: number;
  dnfCount: number;
  vuelta_rapida: number;
  piloto_del_dia: number;
  escuderia: number;
  safetyCar: number;
  carrera_base_total: number;
  turbo_field: TurboField | null;
  turbo_bonus: number;
  carrera_total: number;
  // Sprint (máx. 7 pts solo si isSprint === true)
  sprint_pole: number;
  sprint_p1: number;
  sprint_p2: number;
  sprint_p3: number;
  sprint_total: number;
  // Extra del minijuego Vuelta Rápida
  bonus_vuelta_rapida?: number;
}

export interface Prediccion {
  id: string; // ${usuario_id}_${grand_prix_id}
  usuario_id: string;
  userId?: string;
  grand_prix_id: string;
  respuestas: RespuestasPrediccion;
  puntos_totales?: number;
  bonus_vuelta_rapida?: number;
  desglose_puntos?: DesglosePuntos;
  calculadoAt?: any;
  createdAt?: any;
  updatedAt?: any;
}

export interface AnnualPrediction2027 {
  userId: string;
  pilotoCampeon: string | null;
  escuderiaCampeona: string | null;
  puntos_anuales?: number;
  updatedAt?: any;
  createdAt?: any;
}

export interface Season2027Config {
  annualPredictionsLocked?: boolean;
  pilotoCampeonOficial?: string | null;
  escuderiaCampeonaOficial?: string | null;
  updatedAt?: any;
}
