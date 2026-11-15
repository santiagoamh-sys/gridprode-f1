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

export interface ResultadosOficiales {
  // Q1: 6 pilotos eliminados (sin orden)
  q1: string[] | string | null;
  // Q2: 6 pilotos eliminados (sin orden)
  q2: string[] | string | null;
  // Q3: 10 pilotos ordenados del 1 (Pole Position) al 10
  q3: string[] | string | null;
  pole?: string | null;
  // Podio Carrera Principal
  p1: string | null;
  p2: string | null;
  p3: string | null;
  // Cantidad exacta de abandonos (DNF) en la carrera (0 a 22)
  dnf: number | string[] | string | null;
  dnf_drivers?: string[] | null;
  vuelta_rapida?: string | null;
  piloto_del_dia: string | null;
  escuderia: string | null;
  // Posición final de Franco Colapinto (1 a 22, o 0 si es DNF)
  posicion_colapinto: number | null;

  // Campos exclusivos si el Grand Prix tiene formato Sprint (isSprint: true)
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;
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
  q1?: string[] | string | null;
  q2?: string[] | string | null;
  q3?: string[] | string | null;
  pole?: string | null;
  p1?: string | null;
  p2?: string | null;
  p3?: string | null;
  dnf?: number | string[] | string | null;
  dnfCount?: number | null;
  dnf_drivers?: string[] | null;
  vuelta_rapida?: string | null;
  piloto_del_dia?: string | null;
  escuderia?: string | null;
  posicion_colapinto?: number | null;

  // Si isSprint es true
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;
}

export interface DesglosePuntos {
  q1: number;
  q2: number;
  q3_top10: number;
  q3_exactos: number;
  q3_pole_bonus: number;
  q3_total: number;
  carrera_p1: number;
  carrera_p2: number;
  carrera_p3: number;
  carrera_total: number;
  sprint_pole: number;
  sprint_p1: number;
  sprint_p2: number;
  sprint_p3: number;
  sprint_total: number;
  dnf: number;
  escuderia: number;
  piloto_del_dia: number;
  posicion_colapinto: number;
  especiales_total: number;
}

export interface Prediccion {
  id: string; // ${usuario_id}_${grand_prix_id}
  usuario_id: string;
  userId?: string;
  grand_prix_id: string;
  respuestas: RespuestasPrediccion;
  puntos_totales?: number;
  bonus_vuelta_rapida?: number;
  desglose_puntos?: DesglosePuntos | Record<string, number>;
  calculadoAt?: any;
  createdAt?: any;
  updatedAt?: any;
}
