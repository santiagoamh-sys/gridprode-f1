import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./config";
import { Piloto, DriverStats } from "@/types/f1";
import { pilotsData } from "@/data/pilotsData";
import { getDefaultDriverStats } from "@/services/driverStatsService";

// Puntos oficiales FIA F1
export const MAIN_RACE_POINTS_MAP: Record<number, number> = {
  1: 25,
  2: 18,
  3: 15,
  4: 12,
  5: 10,
  6: 8,
  7: 6,
  8: 4,
  9: 2,
  10: 1,
};

export const SPRINT_POINTS_MAP: Record<number, number> = {
  1: 8,
  2: 7,
  3: 6,
  4: 5,
  5: 4,
  6: 3,
  7: 2,
  8: 1,
};

export interface RacePositionItem {
  driverId: string;
  isDnf: boolean;
}

export interface UpdateDriverStatsPayload {
  gpId: string;
  gpNombre: string;
  gpBandera: string;
  isSprint: boolean;
  qualyPositions: string[]; // 22 pilotos ordenados P1 a P22
  racePositions: RacePositionItem[]; // 22 pilotos ordenados P1 a P22 con toggle DNF
  sprintTop8?: string[]; // Hasta 8 pilotos P1 a P8 de sprint
  syncBiographicalOnly?: boolean; // Si es true, solo sincroniza carreras, victorias y podios históricos sin duplicar puntos ni estadísticas anuales
}

export interface DriverPointsAwarded {
  driverId: string;
  nombre: string;
  escuderiaId: string;
  carrerasTotales: number;
  victoriasTotales: number;
  podiosTotales: number;
  puntosCarrera: number;
  puntosSprint: number;
  puntosSumados: number;
  puntosTotal: number;
  posicionAnterior: number;
  posicionNueva: number;
}

export interface UpdateDriverStatsResult {
  success: boolean;
  gpId: string;
  syncBiographicalOnly: boolean;
  updatedDriversCount: number;
  poleDriver: string;
  winnerDriver: string;
  podiumDrivers: string[];
  dnfDrivers: string[];
  pointsAwarded: DriverPointsAwarded[];
}

/**
 * Actualiza en Firestore las estadísticas de los 22 pilotos tras un Gran Premio.
 * - Perfil Biográfico en 'pilotos' y 'drivers_stats': carreras_totales (+1 a los 22), victorias_totales (+1 a P1), podios_totales (+1 a P1-P3).
 *   Soporta ambos nombres de campos (carreras_totales/carreras, victorias_totales/victorias, podios_totales/podios) para máxima robustez.
 * - Rendimiento Temporada en 'drivers_stats': puntos (carrera + sprint), ranking de campeonato reordenado,
 *   victorias_anio, dnfs_anio, poles_anio, H2H clasificación con compañero, frecuencias Q1/Q2/Q3,
 *   y racha FIFO de últimas 3 carreras.
 * - Idempotencia / Corrección: si syncBiographicalOnly es true, solo impacta en los datos biográficos históricos
 *   sin duplicar puntos del campeonato ni victorias anuales.
 */
export async function updateDriverStatsForGrandPrix(
  payload: UpdateDriverStatsPayload
): Promise<UpdateDriverStatsResult> {
  if (!db) {
    throw new Error("Base de datos Firestore no inicializada.");
  }

  const {
    gpId,
    gpNombre,
    gpBandera,
    isSprint,
    qualyPositions,
    racePositions,
    sprintTop8 = [],
    syncBiographicalOnly = false,
  } = payload;

  if (!qualyPositions || qualyPositions.length < 22) {
    throw new Error("La Clasificación debe contener los 22 pilotos ordenados.");
  }
  if (!racePositions || racePositions.length < 22) {
    throw new Error("La Carrera debe contener los 22 puestos ordenados.");
  }

  // 1. Obtener los documentos actuales de 'pilotos' y 'drivers_stats'
  const [pilotosSnap, statsSnap] = await Promise.all([
    getDocs(collection(db, "pilotos")),
    getDocs(collection(db, "drivers_stats")),
  ]);

  const existingPilotosMap = new Map<string, Partial<Piloto>>();
  pilotosSnap.docs.forEach((d) => {
    existingPilotosMap.set(d.id.toUpperCase(), d.data() as Piloto);
  });

  const existingStatsMap = new Map<string, DriverStats>();
  statsSnap.docs.forEach((d) => {
    existingStatsMap.set(d.id.toUpperCase(), d.data() as DriverStats);
  });

  const poleDriverId = qualyPositions[0].toUpperCase();
  const winnerDriverId = racePositions[0].driverId.toUpperCase();
  const podiumDriverIds = racePositions
    .slice(0, 3)
    .map((r) => r.driverId.toUpperCase());
  const dnfDriverIds = racePositions
    .filter((r) => r.isDnf)
    .map((r) => r.driverId.toUpperCase());

  // Preparar arrays para cálculo de H2H
  // 11 equipos de 2 pilotos. Determinamos quién clasificó por delante de su compañero
  const teammatesDuelingDone = new Set<string>();
  const h2hDuelingResult = new Map<
    string,
    { victoriasDelta: number; derrotasDelta: number }
  >();

  pilotsData.forEach((p) => {
    const codA = p.codigo.toUpperCase();
    const codB = (p.companeroCodigo || "").toUpperCase();

    const pairKey = [codA, codB].sort().join("_");
    if (!teammatesDuelingDone.has(pairKey) && codA && codB) {
      teammatesDuelingDone.add(pairKey);

      const posA = qualyPositions.indexOf(codA);
      const posB = qualyPositions.indexOf(codB);

      if (posA !== -1 && posB !== -1) {
        if (posA < posB) {
          // A clasificó por delante de B
          h2hDuelingResult.set(codA, { victoriasDelta: 1, derrotasDelta: 0 });
          h2hDuelingResult.set(codB, { victoriasDelta: 0, derrotasDelta: 1 });
        } else {
          // B clasificó por delante de A
          h2hDuelingResult.set(codB, { victoriasDelta: 1, derrotasDelta: 0 });
          h2hDuelingResult.set(codA, { victoriasDelta: 0, derrotasDelta: 1 });
        }
      }
    }
  });

  // Estructura temporal para calcular nuevos puntos de todos los pilotos
  interface DriverTempCalculation {
    driverId: string;
    nombre: string;
    escuderiaId: string;
    carrerasTotales: number;
    victoriasTotales: number;
    podiosTotales: number;
    pilotoDocUpdates: Record<string, any>;
    statsDoc: DriverStats;
    puntosSumadosCarrera: number;
    puntosSumadosSprint: number;
    puntosSumadosTotal: number;
    puntosTotalNuevo: number;
    posicionAnterior: number;
  }

  const driverCalculations: DriverTempCalculation[] = [];

  // 2. Iterar por los 22 pilotos de pilotsData
  for (const pilotMeta of pilotsData) {
    const driverId = pilotMeta.codigo.toUpperCase();

    // A. Perfil Biográfico Histórico (en 'pilotos' y 'drivers_stats')
    const currentPiloto = existingPilotosMap.get(driverId) || {};
    const fallbackStats = getDefaultDriverStats(driverId);
    const currentStats = existingStatsMap.get(driverId) || fallbackStats;

    // Rescatar valores base comprobando ambas convenciones (carreras_totales y carreras)
    const baseCarreras =
      currentPiloto.carreras_totales ??
      (currentPiloto as any).carreras ??
      currentStats.carreras_totales ??
      currentStats.carreras ??
      pilotMeta.carreras;

    const baseVictorias =
      currentPiloto.victorias_totales ??
      (currentPiloto as any).victorias ??
      currentStats.victorias_totales ??
      currentStats.victorias ??
      pilotMeta.victorias;

    const basePodios =
      currentPiloto.podios_totales ??
      (currentPiloto as any).podios ??
      currentStats.podios_totales ??
      currentStats.podios ??
      pilotMeta.podios;

    // Incrementar perfil biográfico histórico
    const carrerasTotales = baseCarreras + 1;
    let victoriasTotales = baseVictorias;
    let podiosTotales = basePodios;

    if (driverId === winnerDriverId) {
      victoriasTotales += 1;
    }
    if (podiumDriverIds.includes(driverId)) {
      podiosTotales += 1;
    }

    // Documento a guardar en 'pilotos' (escribimos ambas propiedades para 100% compatibilidad)
    const pilotoDocUpdates: Record<string, any> = {
      id: driverId,
      nombre: pilotMeta.nombreCompleto,
      escuderia_id: pilotMeta.escuderiaId,
      carreras_totales: carrerasTotales,
      carreras: carrerasTotales,
      victorias_totales: victoriasTotales,
      victorias: victoriasTotales,
      podios_totales: podiosTotales,
      podios: podiosTotales,
    };

    // B. Rendimiento Temporada Actual en 'drivers_stats'
    if (syncBiographicalOnly) {
      // Modo Sincronización Biográfica Faltante: No duplicar puntos ni victorias anuales
      const updatedStatsDoc: DriverStats = {
        ...currentStats,
        driverId,
        carreras_totales: carrerasTotales,
        carreras: carrerasTotales,
        victorias_totales: victoriasTotales,
        victorias: victoriasTotales,
        podios_totales: podiosTotales,
        podios: podiosTotales,
      };

      driverCalculations.push({
        driverId,
        nombre: pilotMeta.nombreCompleto,
        escuderiaId: pilotMeta.escuderiaId,
        carrerasTotales,
        victoriasTotales,
        podiosTotales,
        pilotoDocUpdates,
        statsDoc: updatedStatsDoc,
        puntosSumadosCarrera: 0,
        puntosSumadosSprint: 0,
        puntosSumadosTotal: 0,
        puntosTotalNuevo: currentStats.puntos_campeonato || 0,
        posicionAnterior: currentStats.posicion_campeonato || pilotMeta.posicion,
      });
    } else {
      // Modo Completo: Puntos, Victorias año, DNF año, Poles, Cortes, H2H y Racha FIFO
      // 1) Puntos de Carrera Principal
      const raceIndex = racePositions.findIndex(
        (r) => r.driverId.toUpperCase() === driverId
      );
      const racePos = raceIndex !== -1 ? raceIndex + 1 : 22;
      const isDnf = raceIndex !== -1 ? racePositions[raceIndex].isDnf : false;
      const puntosCarrera = !isDnf ? MAIN_RACE_POINTS_MAP[racePos] || 0 : 0;

      // 2) Puntos de Sprint (si aplica)
      let puntosSprint = 0;
      if (isSprint && sprintTop8.length > 0) {
        const sprintIndex = sprintTop8
          .map((s) => s.toUpperCase())
          .indexOf(driverId);
        if (sprintIndex !== -1 && sprintIndex < 8) {
          const sprintPos = sprintIndex + 1;
          puntosSprint = SPRINT_POINTS_MAP[sprintPos] || 0;
        }
      }

      const puntosSumados = puntosCarrera + puntosSprint;
      const puntosTotalNuevo =
        (currentStats.puntos_campeonato || 0) + puntosSumados;

      // 3) Victorias en el año
      const victoriasAnio =
        (currentStats.victorias_anio || 0) + (driverId === winnerDriverId ? 1 : 0);

      // 4) DNF en el año
      const dnfsAnio = (currentStats.dnfs_anio || 0) + (isDnf ? 1 : 0);

      // 5) Poles en el año
      const polesAnio =
        (currentStats.poles_anio || 0) + (driverId === poleDriverId ? 1 : 0);

      // 6) Cortes clasificatorios (Q1, Q2, Q3)
      const qualyIndex = qualyPositions.indexOf(driverId);
      const qualyPos = qualyIndex !== -1 ? qualyIndex + 1 : 22;

      let vecesQ1 = currentStats.veces_q1 || 0;
      let vecesQ2 = currentStats.veces_q2 || 0;
      let vecesQ3 = currentStats.veces_q3 || 0;

      if (qualyPos <= 10) {
        vecesQ3 += 1;
      } else if (qualyPos <= 16) {
        vecesQ2 += 1;
      } else {
        vecesQ1 += 1;
      }

      // 7) H2H con compañero
      const h2hDelta = h2hDuelingResult.get(driverId) || {
        victoriasDelta: 0,
        derrotasDelta: 0,
      };
      const currentH2H = currentStats.h2h_qualy || {
        victorias: pilotMeta.h2hVictorias,
        derrotas: pilotMeta.h2hDerrotas,
        companero: pilotMeta.companero,
        companeroId: pilotMeta.companeroCodigo,
      };

      const newH2H = {
        victorias: (currentH2H.victorias || 0) + h2hDelta.victoriasDelta,
        derrotas: (currentH2H.derrotas || 0) + h2hDelta.derrotasDelta,
        companero: currentH2H.companero || pilotMeta.companero,
        companeroId: currentH2H.companeroId || pilotMeta.companeroCodigo,
      };

      // 8) Racha de Últimas 3 Carreras (Cola FIFO)
      const currentRacha = Array.isArray(currentStats.ultimas_carreras)
        ? [...currentStats.ultimas_carreras]
        : [];

      const nuevoResultadoCarrera = {
        gpNombre: gpNombre || "Gran Premio",
        gpBandera: gpBandera || "🏁",
        posicion: (isDnf ? "DNF" : racePos) as number | "DNF",
      };

      let nuevaRacha = [];
      if (currentRacha.length >= 3) {
        nuevaRacha = [...currentRacha.slice(-2), nuevoResultadoCarrera];
      } else {
        nuevaRacha = [...currentRacha, nuevoResultadoCarrera];
      }

      const updatedStatsDoc: DriverStats = {
        ...currentStats,
        driverId,
        carreras_totales: carrerasTotales,
        carreras: carrerasTotales,
        victorias_totales: victoriasTotales,
        victorias: victoriasTotales,
        podios_totales: podiosTotales,
        podios: podiosTotales,
        puntos_campeonato: puntosTotalNuevo,
        victorias_anio: victoriasAnio,
        dnfs_anio: dnfsAnio,
        poles_anio: polesAnio,
        veces_q1: vecesQ1,
        veces_q2: vecesQ2,
        veces_q3: vecesQ3,
        h2h_qualy: newH2H,
        ultimas_carreras: nuevaRacha,
      };

      driverCalculations.push({
        driverId,
        nombre: pilotMeta.nombreCompleto,
        escuderiaId: pilotMeta.escuderiaId,
        carrerasTotales,
        victoriasTotales,
        podiosTotales,
        pilotoDocUpdates,
        statsDoc: updatedStatsDoc,
        puntosSumadosCarrera: puntosCarrera,
        puntosSumadosSprint: puntosSprint,
        puntosSumadosTotal: puntosSumados,
        puntosTotalNuevo,
        posicionAnterior: currentStats.posicion_campeonato || pilotMeta.posicion,
      });
    }
  }

  // 3. Reordenar el Campeonato de Pilotos (1º al 22º) si no es solo sync biográfico
  if (!syncBiographicalOnly) {
    driverCalculations.sort((a, b) => {
      if (b.puntosTotalNuevo !== a.puntosTotalNuevo) {
        return b.puntosTotalNuevo - a.puntosTotalNuevo;
      }
      return (b.statsDoc.victorias_anio || 0) - (a.statsDoc.victorias_anio || 0);
    });

    driverCalculations.forEach((item, index) => {
      item.statsDoc.posicion_campeonato = index + 1;
    });
  }

  // 4. Escribir en Firestore mediante un WriteBatch atómico
  const batch = writeBatch(db);

  // A. Actualizar los 22 documentos de 'pilotos' (Perfil Biográfico)
  driverCalculations.forEach((item) => {
    const pilotoRef = doc(db, "pilotos", item.driverId);
    batch.set(pilotoRef, item.pilotoDocUpdates, { merge: true });
  });

  // B. Actualizar los 22 documentos de 'drivers_stats' (Perfil Biográfico y Temporada)
  driverCalculations.forEach((item) => {
    const statsRef = doc(db, "drivers_stats", item.driverId);
    batch.set(statsRef, item.statsDoc, { merge: true });
  });

  // C. Marcar el Gran Premio como procesado para Idempotencia
  const gpRef = doc(db, "grand_prix", gpId);
  batch.set(
    gpRef,
    {
      driverStatsProcessed: true,
      driverStatsProcessedAt: new Date().toISOString(),
      driverStatsData: {
        qualyPositions,
        racePositions,
        sprintTop8,
        poleDriver: poleDriverId,
        winnerDriver: winnerDriverId,
        podiumDrivers: podiumDriverIds,
        dnfDrivers: dnfDriverIds,
        syncBiographicalOnly,
      },
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  await batch.commit();

  // 5. Preparar reporte detallado de salida
  const pointsAwarded: DriverPointsAwarded[] = driverCalculations.map((item) => ({
    driverId: item.driverId,
    nombre: item.nombre,
    escuderiaId: item.escuderiaId,
    carrerasTotales: item.carrerasTotales,
    victoriasTotales: item.victoriasTotales,
    podiosTotales: item.podiosTotales,
    puntosCarrera: item.puntosSumadosCarrera,
    puntosSprint: item.puntosSumadosSprint,
    puntosSumados: item.puntosSumadosTotal,
    puntosTotal: item.puntosTotalNuevo,
    posicionAnterior: item.posicionAnterior,
    posicionNueva: item.statsDoc.posicion_campeonato,
  }));

  return {
    success: true,
    gpId,
    syncBiographicalOnly,
    updatedDriversCount: driverCalculations.length,
    poleDriver: poleDriverId,
    winnerDriver: winnerDriverId,
    podiumDrivers: podiumDriverIds,
    dnfDrivers: dnfDriverIds,
    pointsAwarded,
  };
}

/**
 * Datos oficiales y perfil de rookie de Rafael Câmara (#88, Haas F1 Team, Brasil)
 */
export const RAFAEL_CAMARA_DATA = {
  id: "CAM",
  codigo: "CAM",
  nombre: "Rafael Câmara",
  nombreCompleto: "Rafael Câmara",
  escuderia_id: "HAA",
  escuderia: "Haas",
  pais: "Brasil",
  bandera: "🇧🇷",
  edad: 21,
  debut_anio: 2026,
  debutEnF1: 2026,
  numero: 88,
  foto_url:
    "https://media.formula1.com/image/upload/c_fill,w_440,h_440,g_north/q_auto/d_common:f1:2026:fallback:driver:2026fallbackdriverright.webp/v1740000001/common/f1/2026/haasf1team/rafcam01/2026haasf1teamrafcam01right.png",
  // Estadísticas de Rookie (1 sola carrera disputada)
  carreras: 1,
  carreras_totales: 1,
  mundiales: 0,
  titulos_mundiales: 0,
  campeonatos: 0,
  victorias: 0,
  victorias_totales: 0,
  victorias_anio: 0,
  victoriasTemp: 0,
  podios: 0,
  podios_totales: 0,
  puntos: 0,
  puntos_anio: 0,
  puntos_campeonato: 0,
  posicion: 20,
  posicion_campeonato: 20,
  poles: 0,
  poles_anio: 0,
  dnfs_anio: 0,
  dnfs: 0,
  veces_q1: 1,
  veces_q2: 0,
  veces_q3: 0,
  frecuenciaQ1: 1,
  frecuenciaQ2: 0,
  frecuenciaQ3: 0,
  h2h_qualy: {
    victorias: 0,
    derrotas: 1,
    companero: "Oliver Bearman",
    companeroId: "BEA",
  },
  h2h_carrera: {
    victorias: 0,
    derrotas: 1,
    companero: "Oliver Bearman",
    companeroId: "BEA",
  },
  ultimas_carreras: [
    {
      gpNombre: "Austin",
      gpBandera: "🇺🇸",
      posicion: 16 as number | "DNF",
    },
  ],
};

/**
 * Aplica el reemplazo de Esteban Ocon (OCO) / Ryō Hirakawa (HIR) por Rafael Câmara (CAM) en Firebase.
 * - Escribe el documento 'CAM' en 'pilotos' y 'drivers_stats'.
 * - Actualiza a Oliver Bearman (BEA) en ambas colecciones con Rafael Câmara como compañero.
 * - Elimina los documentos obsoletos 'OCO' e 'HIR' de ambas colecciones.
 * - Todo dentro de un WriteBatch atómico.
 */
export async function aplicarReemplazoRafaelCamara(): Promise<{
  success: boolean;
  message: string;
}> {
  if (!db) {
    throw new Error("Base de datos Firestore no inicializada.");
  }

  // 1. Obtener documento actual de Oliver Bearman en 'drivers_stats' si existe
  const bearmanStatsRef = doc(db, "drivers_stats", "BEA");
  const bearmanStatsSnap = await getDoc(bearmanStatsRef);
  const currentBearmanStats = bearmanStatsSnap.exists()
    ? (bearmanStatsSnap.data() as DriverStats)
    : getDefaultDriverStats("BEA");

  // 2. Preparar batch atómico
  const batch = writeBatch(db);

  // A. Guardar Rafael Câmara en 'pilotos' (Perfil Biográfico)
  const camPilotoRef = doc(db, "pilotos", "CAM");
  batch.set(
    camPilotoRef,
    {
      id: "CAM",
      nombre: RAFAEL_CAMARA_DATA.nombre,
      escuderia_id: RAFAEL_CAMARA_DATA.escuderia_id,
      numero: RAFAEL_CAMARA_DATA.numero,
      pais: RAFAEL_CAMARA_DATA.pais,
      bandera: RAFAEL_CAMARA_DATA.bandera,
      edad: RAFAEL_CAMARA_DATA.edad,
      debut_anio: RAFAEL_CAMARA_DATA.debut_anio,
      carreras: RAFAEL_CAMARA_DATA.carreras,
      carreras_totales: RAFAEL_CAMARA_DATA.carreras_totales,
      mundiales: RAFAEL_CAMARA_DATA.mundiales,
      titulos_mundiales: RAFAEL_CAMARA_DATA.titulos_mundiales,
      victorias: RAFAEL_CAMARA_DATA.victorias,
      victorias_totales: RAFAEL_CAMARA_DATA.victorias_totales,
      podios: RAFAEL_CAMARA_DATA.podios,
      podios_totales: RAFAEL_CAMARA_DATA.podios_totales,
      foto_url: RAFAEL_CAMARA_DATA.foto_url,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // B. Guardar Rafael Câmara en 'drivers_stats' (Perfil Biográfico y Temporada)
  const camStatsRef = doc(db, "drivers_stats", "CAM");
  const camStatsPayload: DriverStats = {
    driverId: "CAM",
    carreras: RAFAEL_CAMARA_DATA.carreras,
    carreras_totales: RAFAEL_CAMARA_DATA.carreras_totales,
    victorias: RAFAEL_CAMARA_DATA.victorias,
    victorias_totales: RAFAEL_CAMARA_DATA.victorias_totales,
    victorias_anio: RAFAEL_CAMARA_DATA.victorias_anio,
    podios: RAFAEL_CAMARA_DATA.podios,
    podios_totales: RAFAEL_CAMARA_DATA.podios_totales,
    posicion_campeonato: RAFAEL_CAMARA_DATA.posicion_campeonato,
    puntos_campeonato: RAFAEL_CAMARA_DATA.puntos_campeonato,
    poles_anio: RAFAEL_CAMARA_DATA.poles_anio,
    dnfs_anio: RAFAEL_CAMARA_DATA.dnfs_anio,
    veces_q1: RAFAEL_CAMARA_DATA.veces_q1,
    veces_q2: RAFAEL_CAMARA_DATA.veces_q2,
    veces_q3: RAFAEL_CAMARA_DATA.veces_q3,
    h2h_qualy: RAFAEL_CAMARA_DATA.h2h_qualy,
    h2h_carrera: RAFAEL_CAMARA_DATA.h2h_carrera,
    ultimas_carreras: RAFAEL_CAMARA_DATA.ultimas_carreras,
  };
  batch.set(
    camStatsRef,
    {
      ...camStatsPayload,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // C. Actualizar Oliver Bearman (BEA) en 'pilotos' y 'drivers_stats'
  const bearmanPilotoRef = doc(db, "pilotos", "BEA");
  batch.set(
    bearmanPilotoRef,
    {
      companero: "Rafael Câmara",
      companeroId: "CAM",
      companeroCodigo: "CAM",
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  const updatedBearmanStats: DriverStats = {
    ...currentBearmanStats,
    h2h_qualy: {
      victorias: Math.max(1, currentBearmanStats.h2h_qualy?.victorias || 1),
      derrotas: currentBearmanStats.h2h_qualy?.derrotas || 0,
      companero: "Rafael Câmara",
      companeroId: "CAM",
    },
    h2h_carrera: {
      victorias: Math.max(1, currentBearmanStats.h2h_carrera?.victorias || 1),
      derrotas: currentBearmanStats.h2h_carrera?.derrotas || 0,
      companero: "Rafael Câmara",
      companeroId: "CAM",
    },
  };
  batch.set(
    bearmanStatsRef,
    {
      ...updatedBearmanStats,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // D. Eliminar documentos obsoletos de OCO y HIR
  batch.delete(doc(db, "pilotos", "OCO"));
  batch.delete(doc(db, "drivers_stats", "OCO"));
  batch.delete(doc(db, "pilotos", "HIR"));
  batch.delete(doc(db, "drivers_stats", "HIR"));

  await batch.commit();

  return {
    success: true,
    message:
      "Reemplazo oficial aplicado con éxito: Rafael Câmara (CAM #88) activo en 'pilotos' y 'drivers_stats', Oliver Bearman (BEA) vinculado como compañero y registros de OCO/HIR eliminados.",
  };
}
