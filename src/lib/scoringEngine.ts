import {
  AnnualPrediction2027,
  DesglosePuntos,
  MAX_TURBOS_PER_SEASON,
  Prediccion,
  RespuestasPrediccion,
  ResultadosOficiales,
  Season2027Config,
  TURBO_FIELDS,
  TurboField,
} from "@/types/f1";

/**
 * Normaliza un listado de IDs de pilotos (Top 10 de Qualy, etc.).
 */
export function normalizeDriverList(
  val: string[] | string | null | undefined
): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof val === "string") {
    return val
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Normaliza la cantidad de DNFs estrictamente a un número entero >= 0 o null.
 */
export function normalizeDnfCount(
  val: number | string | null | undefined
): number | null {
  if (val === null || val === undefined || val === "") return null;
  const parsed = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return Math.floor(parsed);
}

/**
 * Normaliza Safety Car a booleano estricto o null.
 */
export function normalizeSafetyCar(val: unknown): boolean | null {
  if (typeof val === "boolean") return val;
  if (val === "true" || val === "si" || val === "sí") return true;
  if (val === "false" || val === "no") return false;
  return null;
}

/**
 * Valida que un campo Turbo pertenezca exclusivamente a los 9 campos de Carrera.
 */
export function isValidTurboField(val: unknown): val is TurboField {
  return typeof val === "string" && (TURBO_FIELDS as readonly string[]).includes(val);
}

/**
 * Cuenta cuántos Turbos ha usado un usuario en la Temporada 2027.
 * Permite excluir un `excludeGpId` al editar el pronóstico de esa misma fecha.
 */
export function countUsedTurbos2027(
  predictions: Prediccion[],
  excludeGpId?: string
): number {
  let count = 0;
  for (const pred of predictions) {
    if (!pred?.grand_prix_id?.endsWith("-2027")) continue;
    if (excludeGpId && pred.grand_prix_id === excludeGpId) continue;
    if (isValidTurboField(pred.respuestas?.turboField)) {
      count += 1;
    }
  }
  return count;
}

export function getRemainingTurbos2027(
  predictions: Prediccion[],
  excludeGpId?: string
): number {
  const used = countUsedTurbos2027(predictions, excludeGpId);
  return Math.max(0, MAX_TURBOS_PER_SEASON - used);
}

/**
 * MOTOR DE PUNTAJES OFICIAL — TEMPORADA 2027 (Fuente Única de Verdad, 100% Idempotente)
 *
 * - Qualy (máx. 11 pts):
 *     * Top 10 (P1 a P10): 1 pt por cada piloto acertado en su posición exacta.
 *     * +1 pt extra si acierta la Pole Position (P1 exacto de Qualy).
 * - Carrera (máx. 17 pts base):
 *     * P1 exacto: 5 pts
 *     * P2 exacto: 3 pts
 *     * P3 exacto: 2 pts
 *     * Posición exacta de Franco Colapinto ("Posición Colapa"): 2 pts
 *     * Cantidad exacta de DNFs (número entero): 1 pt
 *     * Vuelta Rápida: 1 pt
 *     * Piloto del Día (DOTD): 1 pt
 *     * Escudería que más puntos suma en el GP: 1 pt
 *     * Safety Car (Sí / No): 1 pt
 * - Turbo (máx. 1 campo de Carrera por GP, 3 usos en la temporada):
 *     * Si acierta esa predicción, duplica sus puntos (+puntos base de ese único campo).
 * - Sprint (máx. 7 pts — solo si isSprint === true):
 *     * Pole Position Sprint: 1 pt
 *     * P1 Sprint exacto: 3 pts
 *     * P2 Sprint exacto: 2 pts
 *     * P3 Sprint exacto: 1 pt
 */
export function calcularPuntajePrediccion(
  pred: RespuestasPrediccion,
  oficial: ResultadosOficiales,
  isSprint: boolean
): {
  puntos_totales: number;
  desglose_puntos: DesglosePuntos;
} {
  // 1. QUALY TOP 10 (máx. 11 pts)
  const predQ3 = normalizeDriverList(pred.q3).slice(0, 10);
  const oficQ3 = normalizeDriverList(oficial.q3).slice(0, 10);

  let qualy_exactos = 0;
  let qualy_pole_bonus = 0;

  for (let i = 0; i < 10; i++) {
    const pDriver = predQ3[i];
    const oDriver = oficQ3[i];
    if (pDriver && oDriver && pDriver === oDriver) {
      qualy_exactos += 1;
      if (i === 0) {
        qualy_pole_bonus = 1;
      }
    }
  }

  const qualy_total = qualy_exactos + qualy_pole_bonus;

  // 2. CARRERA PRINCIPAL (máx. 17 pts base)
  const carrera_p1 = pred.p1 && oficial.p1 && pred.p1 === oficial.p1 ? 5 : 0;
  const carrera_p2 = pred.p2 && oficial.p2 && pred.p2 === oficial.p2 ? 3 : 0;
  const carrera_p3 = pred.p3 && oficial.p3 && pred.p3 === oficial.p3 ? 2 : 0;

  const predCol =
    pred.posicion_colapinto !== null && pred.posicion_colapinto !== undefined
      ? Number(pred.posicion_colapinto)
      : null;
  const oficCol =
    oficial.posicion_colapinto !== null &&
    oficial.posicion_colapinto !== undefined
      ? Number(oficial.posicion_colapinto)
      : null;
  const posicion_colapinto =
    predCol !== null &&
    oficCol !== null &&
    Number.isFinite(predCol) &&
    Number.isFinite(oficCol) &&
    predCol === oficCol
      ? 2
      : 0;

  const predDnf = normalizeDnfCount(pred.dnfCount ?? pred.dnf);
  const oficDnf = normalizeDnfCount(oficial.dnfCount ?? oficial.dnf);
  const dnfCount =
    predDnf !== null && oficDnf !== null && predDnf === oficDnf ? 1 : 0;

  const vuelta_rapida =
    pred.vuelta_rapida &&
    oficial.vuelta_rapida &&
    pred.vuelta_rapida === oficial.vuelta_rapida
      ? 1
      : 0;

  const piloto_del_dia =
    pred.piloto_del_dia &&
    oficial.piloto_del_dia &&
    pred.piloto_del_dia === oficial.piloto_del_dia
      ? 1
      : 0;

  const escuderia =
    pred.escuderia && oficial.escuderia && pred.escuderia === oficial.escuderia
      ? 1
      : 0;

  const predSc = normalizeSafetyCar(pred.safetyCar);
  const oficSc = normalizeSafetyCar(oficial.safetyCar);
  const safetyCar =
    predSc !== null && oficSc !== null && predSc === oficSc ? 1 : 0;

  const carrera_base_total =
    carrera_p1 +
    carrera_p2 +
    carrera_p3 +
    posicion_colapinto +
    dnfCount +
    vuelta_rapida +
    piloto_del_dia +
    escuderia +
    safetyCar;

  // 3. TURBO (duplica únicamente el campo de Carrera elegido)
  const turbo_field: TurboField | null = isValidTurboField(pred.turboField)
    ? pred.turboField
    : null;

  const raceFieldPoints: Record<TurboField, number> = {
    p1: carrera_p1,
    p2: carrera_p2,
    p3: carrera_p3,
    colapa: posicion_colapinto,
    dnfCount,
    vueltaRapida: vuelta_rapida,
    dotd: piloto_del_dia,
    escuderiaTop: escuderia,
    safetyCar,
  };

  const turbo_bonus = turbo_field ? raceFieldPoints[turbo_field] : 0;
  const carrera_total = carrera_base_total + turbo_bonus;

  // 4. SPRINT (máx. 7 pts — solo si isSprint === true)
  let sprint_pole = 0;
  let sprint_p1 = 0;
  let sprint_p2 = 0;
  let sprint_p3 = 0;

  if (isSprint) {
    sprint_pole =
      pred.sprintPole &&
      oficial.sprintPole &&
      pred.sprintPole === oficial.sprintPole
        ? 1
        : 0;
    sprint_p1 =
      pred.sprintP1 && oficial.sprintP1 && pred.sprintP1 === oficial.sprintP1
        ? 3
        : 0;
    sprint_p2 =
      pred.sprintP2 && oficial.sprintP2 && pred.sprintP2 === oficial.sprintP2
        ? 2
        : 0;
    sprint_p3 =
      pred.sprintP3 && oficial.sprintP3 && pred.sprintP3 === oficial.sprintP3
        ? 1
        : 0;
  }

  const sprint_total = sprint_pole + sprint_p1 + sprint_p2 + sprint_p3;

  const desglose_puntos: DesglosePuntos = {
    qualy_exactos,
    qualy_pole_bonus,
    qualy_total,
    carrera_p1,
    carrera_p2,
    carrera_p3,
    posicion_colapinto,
    dnfCount,
    vuelta_rapida,
    piloto_del_dia,
    escuderia,
    safetyCar,
    carrera_base_total,
    turbo_field,
    turbo_bonus,
    carrera_total,
    sprint_pole,
    sprint_p1,
    sprint_p2,
    sprint_p3,
    sprint_total,
    bonus_vuelta_rapida: 0,
  };

  const puntos_totales = qualy_total + carrera_total + sprint_total;

  return {
    puntos_totales,
    desglose_puntos,
  };
}

/**
 * Calcula los puntos de las Predicciones Anuales 2027 (25 pts Piloto + 25 pts Constructores = máx. 50 pts).
 */
export function calcularPuntajeAnual2027(
  pred: AnnualPrediction2027 | null | undefined,
  config: Season2027Config | null | undefined
): {
  pilotoPts: number;
  escuderiaPts: number;
  total: number;
} {
  if (!pred || !config) {
    return { pilotoPts: 0, escuderiaPts: 0, total: 0 };
  }
  const pilotoPts =
    pred.pilotoCampeon &&
    config.pilotoCampeonOficial &&
    pred.pilotoCampeon === config.pilotoCampeonOficial
      ? 25
      : 0;
  const escuderiaPts =
    pred.escuderiaCampeona &&
    config.escuderiaCampeonaOficial &&
    pred.escuderiaCampeona === config.escuderiaCampeonaOficial
      ? 25
      : 0;
  return {
    pilotoPts,
    escuderiaPts,
    total: pilotoPts + escuderiaPts,
  };
}
