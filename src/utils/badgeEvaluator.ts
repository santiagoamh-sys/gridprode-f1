import {
  GrandPrix,
  RespuestasPrediccion,
  Prediccion,
} from "@/types/f1";
import { INITIAL_PILOTOS } from "@/data/f1InitialData";
import {
  normalizeDriverList,
  normalizeDnfCount,
  normalizeSafetyCar,
} from "@/lib/scoringEngine";

/**
 * Representa los resultados oficiales de la carrera necesarios para evaluar insignias.
 */
export interface OfficialRaceResults {
  q1?: string[] | string | null;
  q2?: string[] | string | null;
  q3?: string[] | string | null;
  p1: string | null;
  p2: string | null;
  p3: string | null;
  pole?: string | null;
  piloto_del_dia?: string | null;
  escuderia?: string | null;
  dnf?: number | string[] | string | null;
  dnfCount?: number | null;
  dnfDrivers?: string[] | null;
  dnf_drivers?: string[] | null;
  posicion_colapinto?: number | null;
  vuelta_rapida?: string | null;
  safetyCar?: boolean | null;
  isSprint?: boolean;
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;
}

/**
 * Representa el pronóstico de un usuario (acepta RespuestasPrediccion, Prediccion o campos sueltos).
 */
export interface UserRacePrediction {
  respuestas?: RespuestasPrediccion;
  q1?: string[] | string | null;
  q2?: string[] | string | null;
  q3?: string[] | string | null;
  p1?: string | null;
  p2?: string | null;
  p3?: string | null;
  pole?: string | null;
  piloto_del_dia?: string | null;
  escuderia?: string | null;
  dnf?: number | string[] | string | null;
  dnfCount?: number | null;
  posicion_colapinto?: number | null;
  vuelta_rapida?: string | null;
  safetyCar?: boolean | null;
  sprintPole?: string | null;
  sprintP1?: string | null;
  sprintP2?: string | null;
  sprintP3?: string | null;
}

export interface BadgeEvaluatorOptions {
  driverTeamMap?: Record<string, string>;
}

/**
 * Mapa de escuderías por defecto (ID piloto -> ID escudería).
 */
export const DEFAULT_DRIVER_TEAM_MAP: Record<string, string> = {
  VER: "RBR",
  HAD: "RBR",
  LEC: "FER",
  HAM: "FER",
  NOR: "MCL",
  PIA: "MCL",
  RUS: "MER",
  ANT: "MER",
  ALO: "AMR",
  STR: "AMR",
  ALB: "WIL",
  SAI: "WIL",
  GAS: "ALP",
  COL: "ALP",
  TSU: "VCARB",
  LAW: "VCARB",
  LIN: "VCARB",
  HUL: "HAA",
  BEA: "HAA",
  CAM: "HAA",
  BOR: "AUD",
  BOT: "AUD",
  PER: "CAD",
  MAL: "CAD",
};

INITIAL_PILOTOS.forEach((p) => {
  if (p.id && p.escuderia_id) {
    DEFAULT_DRIVER_TEAM_MAP[p.id.toUpperCase()] = p.escuderia_id.toUpperCase();
  }
});

/**
 * Escuderías Top 4 (Red Bull, Mercedes, Ferrari, McLaren)
 */
export const TOP_TEAMS = new Set(["RBR", "MER", "FER", "MCL"]);

/**
 * Los 16 IDs canónicos de las copas oficiales (coinciden 1:1 con BADGES_DATA).
 */
export const CANONICAL_BADGE_IDS = [
  "ojo_clinico",
  "el_estratega",
  "asistencia_perfecta",
  "oraculo_del_caos",
  "rey_del_sabado",
  "pulso_argento",
  "contra_la_corriente",
  "pleno_perfecto",
  "fidelidad_absoluta",
  "monopolio",
  "el_mufa",
  "voto_popular",
  "carrera_limpia",
  "caos_ordenado",
  "maestro_del_sprint",
  "vueltas_perfectas",
] as const;

export type CanonicalBadgeId = (typeof CANONICAL_BADGE_IDS)[number];

/**
 * Determina si un Gran Premio pertenece a la Temporada 2027.
 */
export function isSeason2027Gp(gp: Pick<GrandPrix, "id" | "qualyStartTime">): boolean {
  if (gp.id && gp.id.endsWith("-2027")) return true;
  if (gp.qualyStartTime) {
    const year = new Date(gp.qualyStartTime).getFullYear();
    if (year === 2027) return true;
  }
  return false;
}

/**
 * Determina si un GP tiene resultados oficiales cargados / está finalizado para evaluar copas.
 */
export function isGpEvaluatedForBadges(gp: GrandPrix): boolean {
  if (gp.estado === "finalizado") return true;
  const res = gp.resultados_oficiales;
  return Boolean(res && res.p1 && res.p2 && res.p3);
}

function normalizeUpper(val?: string | null): string | null {
  if (!val) return null;
  const trimmed = String(val).trim().toUpperCase();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeListUpper(val: unknown): string[] {
  return normalizeDriverList(val as any).map((d) => d.trim().toUpperCase()).filter(Boolean);
}

function extractPredictionData(userPrediction: UserRacePrediction) {
  const resp = (userPrediction.respuestas || userPrediction) as any;

  const q1 = normalizeListUpper(resp.q1).slice(0, 6);
  const q2 = normalizeListUpper(resp.q2).slice(0, 6);
  const q3 = normalizeListUpper(resp.q3).slice(0, 10);

  const p1 = normalizeUpper(resp.p1);
  const p2 = normalizeUpper(resp.p2);
  const p3 = normalizeUpper(resp.p3);

  // Pole puede venir en resp.pole o como el primer clasificado de Q3 (q3[0])
  const pole = normalizeUpper(resp.pole) || (q3.length > 0 ? q3[0] : null);

  const piloto_del_dia = normalizeUpper(resp.piloto_del_dia);
  const vuelta_rapida = normalizeUpper(resp.vuelta_rapida);
  const escuderia = normalizeUpper(resp.escuderia);
  const dnf = normalizeDnfCount(resp.dnfCount ?? resp.dnf);
  const safetyCar = normalizeSafetyCar(resp.safetyCar);

  let posicion_colapinto: number | null = null;
  if (resp.posicion_colapinto !== undefined && resp.posicion_colapinto !== null) {
    const parsed = Number(resp.posicion_colapinto);
    if (!isNaN(parsed)) posicion_colapinto = parsed;
  }

  const sprintPole = normalizeUpper(resp.sprintPole);
  const sprintP1 = normalizeUpper(resp.sprintP1);
  const sprintP2 = normalizeUpper(resp.sprintP2);
  const sprintP3 = normalizeUpper(resp.sprintP3);

  const hasAnyField = Boolean(
    q1.length > 0 ||
      q2.length > 0 ||
      q3.length > 0 ||
      p1 ||
      p2 ||
      p3 ||
      pole ||
      piloto_del_dia ||
      escuderia ||
      dnf !== null ||
      posicion_colapinto !== null
  );

  return {
    q1,
    q2,
    q3,
    p1,
    p2,
    p3,
    pole,
    piloto_del_dia,
    vuelta_rapida,
    escuderia,
    dnf,
    safetyCar,
    posicion_colapinto,
    sprintPole,
    sprintP1,
    sprintP2,
    sprintP3,
    hasAnyField,
  };
}

function extractOfficialData(officialResults: OfficialRaceResults) {
  const q1 = normalizeListUpper(officialResults.q1).slice(0, 6);
  const q2 = normalizeListUpper(officialResults.q2).slice(0, 6);
  const q3 = normalizeListUpper(officialResults.q3).slice(0, 10);

  const p1 = normalizeUpper(officialResults.p1);
  const p2 = normalizeUpper(officialResults.p2);
  const p3 = normalizeUpper(officialResults.p3);

  const pole = normalizeUpper(officialResults.pole) || (q3.length > 0 ? q3[0] : null);
  const piloto_del_dia = normalizeUpper(officialResults.piloto_del_dia);
  const vuelta_rapida = normalizeUpper(officialResults.vuelta_rapida);
  const escuderia = normalizeUpper(officialResults.escuderia);
  const dnf = normalizeDnfCount(officialResults.dnfCount ?? (typeof officialResults.dnf === "number" ? officialResults.dnf : null));
  const safetyCar = normalizeSafetyCar(officialResults.safetyCar);

  let posicion_colapinto: number | null = null;
  if (
    officialResults.posicion_colapinto !== undefined &&
    officialResults.posicion_colapinto !== null
  ) {
    const parsed = Number(officialResults.posicion_colapinto);
    if (!isNaN(parsed)) posicion_colapinto = parsed;
  }

  const rawDnfDrivers =
    officialResults.dnfDrivers ||
    officialResults.dnf_drivers ||
    (Array.isArray(officialResults.dnf) ? officialResults.dnf : []);

  const dnfDrivers = normalizeListUpper(rawDnfDrivers);
  if (posicion_colapinto === 0 && !dnfDrivers.includes("COL")) {
    dnfDrivers.push("COL");
  }

  const isSprint = Boolean(officialResults.isSprint);
  const sprintPole = normalizeUpper(officialResults.sprintPole);
  const sprintP1 = normalizeUpper(officialResults.sprintP1);
  const sprintP2 = normalizeUpper(officialResults.sprintP2);
  const sprintP3 = normalizeUpper(officialResults.sprintP3);

  return {
    q1,
    q2,
    q3,
    p1,
    p2,
    p3,
    pole,
    piloto_del_dia,
    vuelta_rapida,
    escuderia,
    dnf,
    safetyCar,
    dnfDrivers,
    posicion_colapinto,
    isSprint,
    sprintPole,
    sprintP1,
    sprintP2,
    sprintP3,
  };
}

function setsEqualExact(a: string[], b: string[], expectedSize: number): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== expectedSize || setB.size !== expectedSize) return false;
  return Array.from(setA).every((item) => setB.has(item));
}

function arraysEqualExact(a: string[], b: string[], expectedSize: number): boolean {
  if (a.length !== expectedSize || b.length !== expectedSize) return false;
  for (let i = 0; i < expectedSize; i++) {
    if (!a[i] || a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Evalúa las copas de un único GP (sin contar rachas multi-GP ni Vuelta Rápida).
 * Devuelve el mapa booleano de qué copas individuales se cumplieron en este GP.
 */
export function evaluateSingleGpBadges(
  officialResults: OfficialRaceResults,
  userPrediction: UserRacePrediction,
  options?: BadgeEvaluatorOptions
): Record<string, boolean> {
  const u = extractPredictionData(userPrediction);
  const o = extractOfficialData(officialResults);

  const driverToTeam: Record<string, string> = {
    ...DEFAULT_DRIVER_TEAM_MAP,
    ...(options?.driverTeamMap || {}),
  };

  const getTeam = (driverId: string | null): string | null => {
    if (!driverId) return null;
    return driverToTeam[driverId.toUpperCase()] || null;
  };

  // 1. Ojo Clínico: podio exacto P1, P2 y P3 en orden exacto
  const ojo_clinico = Boolean(
    u.p1 && u.p2 && u.p3 &&
      o.p1 && o.p2 && o.p3 &&
      u.p1 === o.p1 && u.p2 === o.p2 && u.p3 === o.p3
  );

  // 2. El Estratega: DOTD y Escudería Ganadora en el mismo GP
  const el_estratega = Boolean(
    u.piloto_del_dia && o.piloto_del_dia && u.piloto_del_dia === o.piloto_del_dia &&
      u.escuderia && o.escuderia && u.escuderia === o.escuderia
  );

  // 3. Asistencia Perfecta: cargar pronóstico en un GP de la temporada
  const asistencia_perfecta = u.hasAnyField;

  // 4. Oráculo del Caos: acertar exactamente la cantidad de DNFs del GP
  const oraculo_del_caos = Boolean(
    u.dnf !== null && o.dnf !== null && u.dnf === o.dnf
  );

  // 5. Rey del Sábado: acertar la Pole Position
  const rey_del_sabado = Boolean(u.pole && o.pole && u.pole === o.pole);

  // 6. Pulso Argento: acertar la posición final exacta de Franco Colapinto
  const pulso_argento = Boolean(
    u.posicion_colapinto !== null &&
      o.posicion_colapinto !== null &&
      u.posicion_colapinto === o.posicion_colapinto
  );

  // 7. Contra la Corriente: acertar un piloto en el podio (cualquier puesto P1/P2/P3)
  //    cuya escudería NO sea Red Bull, Ferrari, McLaren ni Mercedes
  const predPodium = [u.p1, u.p2, u.p3].filter(Boolean) as string[];
  const oficPodium = [o.p1, o.p2, o.p3].filter(Boolean) as string[];
  const contra_la_corriente = predPodium.some((driverId) => {
    if (!oficPodium.includes(driverId)) return false;
    const team = getTeam(driverId);
    return Boolean(team && !TOP_TEAMS.has(team));
  });

  // 15. Maestro del Sprint: en fines de semana con isSprint === true, acertar Pole, P1, P2 y P3 (todos en orden)
  const maestro_del_sprint = Boolean(
    o.isSprint &&
      u.sprintPole && o.sprintPole && u.sprintPole === o.sprintPole &&
      u.sprintP1 && o.sprintP1 && u.sprintP1 === o.sprintP1 &&
      u.sprintP2 && o.sprintP2 && u.sprintP2 === o.sprintP2 &&
      u.sprintP3 && o.sprintP3 && u.sprintP3 === o.sprintP3
  );

  // 8. Pleno Perfecto (Esquema 2027): acertar TODOS los puntos posibles en el fin de semana
  const q3Perfect = arraysEqualExact(u.q3, o.q3, 10);
  const vrPerfect = Boolean(u.vuelta_rapida && o.vuelta_rapida && u.vuelta_rapida === o.vuelta_rapida);
  const scPerfect = u.safetyCar !== null && o.safetyCar !== null && u.safetyCar === o.safetyCar;
  const sprintPerfect = !o.isSprint || maestro_del_sprint;
  const pleno_perfecto = Boolean(
    q3Perfect &&
      ojo_clinico &&
      el_estratega &&
      oraculo_del_caos &&
      pulso_argento &&
      vrPerfect &&
      scPerfect &&
      sprintPerfect
  );

  // 10. Monopolio: acertar el 1-2 de la misma escudería (en el resultado real P1 y P2 son de la misma escudería y el usuario acertó ese 1-2 exacto)
  const teamOficP1 = getTeam(o.p1);
  const teamOficP2 = getTeam(o.p2);
  const monopolio = Boolean(
    u.p1 && u.p2 && o.p1 && o.p2 &&
      o.p1 !== o.p2 &&
      teamOficP1 && teamOficP2 &&
      teamOficP1 === teamOficP2 &&
      u.p1 === o.p1 && u.p2 === o.p2
  );

  // 11. El Mufa: el piloto elegido por el usuario como ganador (P1) abandona la carrera (DNF)
  const el_mufa = Boolean(u.p1 && o.dnfDrivers.includes(u.p1));

  // 12. Voto Popular: acertar DOTD cuando ese piloto NO terminó en el podio (no es P1, P2 ni P3)
  const voto_popular = Boolean(
    u.piloto_del_dia && o.piloto_del_dia &&
      u.piloto_del_dia === o.piloto_del_dia &&
      o.piloto_del_dia !== o.p1 &&
      o.piloto_del_dia !== o.p2 &&
      o.piloto_del_dia !== o.p3
  );

  // 13. Carrera Limpia: acertar que hubo exactamente 0 DNFs en la carrera
  const carrera_limpia = Boolean(u.dnf === 0 && o.dnf === 0);

  // 14. Caos Ordenado: acertar los 3 pilotos del podio pero en desorden (si están en orden exacto es Ojo Clínico, no Caos Ordenado)
  const predPodiumSet = new Set(predPodium);
  const oficPodiumSet = new Set(oficPodium);
  const same3Drivers =
    predPodiumSet.size === 3 &&
    oficPodiumSet.size === 3 &&
    Array.from(predPodiumSet).every((d) => oficPodiumSet.has(d));
  const caos_ordenado = Boolean(same3Drivers && !ojo_clinico);

  return {
    ojo_clinico,
    el_estratega,
    asistencia_perfecta,
    oraculo_del_caos,
    rey_del_sabado,
    pulso_argento,
    contra_la_corriente,
    pleno_perfecto,
    monopolio,
    el_mufa,
    voto_popular,
    carrera_limpia,
    caos_ordenado,
    maestro_del_sprint,
  };
}

export interface SeasonBadgesEvaluationResult {
  progress: Record<string, number>;
  awardedByGp: Record<string, string[]>;
  fidelidadCurrentStreak: number;
}

/**
 * Motor idempotente de Temporada 2027:
 * Recalcula desde cero el progreso de las 16 copas de UN usuario recorriendo
 * cronológicamente por `ronda` (1..24) sus predicciones sobre GPs 2027 finalizados
 * (o con resultados oficiales cargados), más sus Vueltas Perfectas (40/40) de 2027.
 *
 * Garantías:
 * - 100% independiente por jugador (solo evalúa `userPredictions` de ese usuario).
 * - Idempotente: volver a guardar resultados de cualquier GP produce exactamente el mismo resultado.
 * - Fidelidad Absoluta con bloques no superpuestos de 3 carreras consecutivas.
 */
export function evaluateUserSeasonBadges(
  allGps: GrandPrix[],
  userPredictions: Prediccion[],
  perfectLaps2027: number,
  options?: BadgeEvaluatorOptions
): SeasonBadgesEvaluationResult {
  const progress: Record<string, number> = {};
  CANONICAL_BADGE_IDS.forEach((id) => {
    progress[id] = 0;
  });

  const awardedByGp: Record<string, string[]> = {};

  // 1. Filtrar solo GPs de la Temporada 2027 y ordenarlos cronológicamente por ronda (1..24)
  const season2027Gps = allGps
    .filter((gp) => isSeason2027Gp(gp))
    .sort(
      (a, b) =>
        (a.ronda ?? 999) - (b.ronda ?? 999) ||
        new Date(a.qualyStartTime || 0).getTime() -
          new Date(b.qualyStartTime || 0).getTime()
    );

  // Indexar las predicciones del usuario por grand_prix_id
  const predByGpId = new Map<string, Prediccion>();
  userPredictions.forEach((p) => {
    if (p && p.grand_prix_id) {
      predByGpId.set(p.grand_prix_id, p);
    }
  });

  // 2. Determinar el rango de GPs evaluados (finalizados o con resultados_oficiales cargados)
  const evaluatedGps = season2027Gps.filter((gp) => isGpEvaluatedForBadges(gp));

  // Variables para Fidelidad Absoluta (bloques no superpuestos de 3 carreras consecutivas en orden de ronda)
  let streakDriver: string | null = null;
  let streakCount = 0;

  // Para detectar ausencias en rondas intermedias entre GPs finalizados, recorremos todos los GPs 2027
  // hasta la última ronda finalizada (inclusive).
  const maxEvaluatedRound =
    evaluatedGps.length > 0
      ? Math.max(...evaluatedGps.map((g) => g.ronda ?? 0))
      : 0;

  for (const gp of season2027Gps) {
    const gpRound = gp.ronda ?? 0;
    const isEvaluated = isGpEvaluatedForBadges(gp);
    const pred = predByGpId.get(gp.id);

    // Evaluar fidelidad_absoluta solo hasta la última ronda disputada/finalizada
    let earnedFidelidadThisGp = false;
    if (gpRound <= maxEvaluatedRound && isEvaluated) {
      const predP1 = pred ? extractPredictionData(pred).p1 : null;
      if (!predP1) {
        // Faltó a la carrera o no eligió P1 -> la racha vuelve a 0
        streakDriver = null;
        streakCount = 0;
      } else if (predP1 === streakDriver) {
        streakCount += 1;
        if (streakCount === 3) {
          progress.fidelidad_absoluta += 1;
          earnedFidelidadThisGp = true;
          // Reiniciar racha para el siguiente bloque no superpuesto
          streakDriver = null;
          streakCount = 0;
        }
      } else {
        // Cambió de piloto -> racha pasa a 1 con el nuevo piloto
        streakDriver = predP1;
        streakCount = 1;
      }
    }

    if (!isEvaluated || !pred) {
      continue;
    }

    const official: OfficialRaceResults = {
      ...(gp.resultados_oficiales || {}),
      p1: gp.resultados_oficiales?.p1 ?? null,
      p2: gp.resultados_oficiales?.p2 ?? null,
      p3: gp.resultados_oficiales?.p3 ?? null,
      isSprint: Boolean(gp.isSprint),
    };

    const singleEval = evaluateSingleGpBadges(official, pred, options);
    const awardedHere: string[] = [];

    for (const [badgeId, earned] of Object.entries(singleEval)) {
      if (earned) {
        progress[badgeId] = (progress[badgeId] || 0) + 1;
        awardedHere.push(badgeId);
      }
    }

    if (earnedFidelidadThisGp) {
      awardedHere.push("fidelidad_absoluta");
    }

    awardedByGp[gp.id] = awardedHere;
  }

  // 16. Vuelta Perfecta (40/40) de la Temporada 2027
  progress.vueltas_perfectas = Math.max(0, Math.floor(Number(perfectLaps2027) || 0));

  return {
    progress,
    awardedByGp,
    fidelidadCurrentStreak: streakCount,
  };
}
