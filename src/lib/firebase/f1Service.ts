import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  writeBatch,
  serverTimestamp,
  query,
  where,
} from "firebase/firestore";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./config";
import {
  AnnualPrediction2027,
  Escuderia,
  Piloto,
  GrandPrix,
  MAX_TURBOS_PER_SEASON,
  Prediccion,
  RespuestasPrediccion,
  ResultadosOficiales,
  Season2027Config,
} from "@/types/f1";
import { UserProfile } from "@/types/auth";
import {
  INITIAL_ESCUDERIAS,
  INITIAL_PILOTOS,
  INITIAL_GRAND_PRIX,
  CIRCUIT_IMAGES,
} from "@/data/f1InitialData";
import {
  calcularPuntajeAnual2027,
  calcularPuntajePrediccion,
  countUsedTurbos2027,
  isValidTurboField,
} from "@/lib/scoringEngine";
import { DEFAULT_DRIVERS_STATS } from "@/services/driverStatsService";

/**
 * Popula Firestore con las 11 escuderías, 22 pilotos y el calendario oficial de carreras
 */
export async function seedFirestoreF1Data(): Promise<{
  escuderiasCount: number;
  pilotosCount: number;
  grandPrixCount: number;
}> {
  if (!db) {
    throw new Error("Firestore no está inicializado. Verifica .env.local");
  }

  const batch = writeBatch(db);

  // 1. Escuderías
  INITIAL_ESCUDERIAS.forEach((escuderia) => {
    const ref = doc(db, "escuderias", escuderia.id);
    batch.set(ref, escuderia, { merge: true });
  });

  // 2. Pilotos
  INITIAL_PILOTOS.forEach((piloto) => {
    const ref = doc(db, "pilotos", piloto.id);
    batch.set(ref, piloto, { merge: true });
  });

  // 3. Grand Prix iniciales
  INITIAL_GRAND_PRIX.forEach((gp) => {
    const ref = doc(db, "grand_prix", gp.id);
    batch.set(ref, gp, { merge: true });
  });

  // 4. Estadísticas de pilotos (drivers_stats)
  Object.values(DEFAULT_DRIVERS_STATS).forEach((stats) => {
    const ref = doc(db, "drivers_stats", stats.driverId);
    batch.set(ref, stats, { merge: true });
  });

  await batch.commit();

  return {
    escuderiasCount: INITIAL_ESCUDERIAS.length,
    pilotosCount: INITIAL_PILOTOS.length,
    grandPrixCount: INITIAL_GRAND_PRIX.length,
  };
}

/**
 * Obtiene todas las escuderías (desde Firestore con fallback a constantes)
 */
export async function getEscuderias(): Promise<Escuderia[]> {
  if (!db) return INITIAL_ESCUDERIAS;
  try {
    const snapshot = await getDocs(collection(db, "escuderias"));
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => d.data() as Escuderia);
    }
    return INITIAL_ESCUDERIAS;
  } catch (err) {
    console.warn("No se pudieron cargar escuderías desde Firestore, usando datos iniciales:", err);
    return INITIAL_ESCUDERIAS;
  }
}

/**
 * Obtiene todos los pilotos (desde Firestore con fallback a constantes).
 * Si algún registro en Firestore conserva una URL antigua de Wikipedia/Wikimedia,
 * se normaliza automáticamente al headshot oficial de formula1.com.
 */
export async function getPilotos(): Promise<Piloto[]> {
  if (!db) return INITIAL_PILOTOS;
  try {
    const snapshot = await getDocs(collection(db, "pilotos"));
    if (!snapshot.empty) {
      const firestoreById = new Map<string, Piloto>();
      snapshot.docs.forEach((d) => {
        const data = d.data() as Piloto;
        if (data?.id) firestoreById.set(data.id, data);
      });

      return INITIAL_PILOTOS.map((initialDriver) => {
        const stored = firestoreById.get(initialDriver.id);
        const hasValidCustomPhoto =
          stored?.foto_url &&
          !stored.foto_url.includes("wikimedia.org") &&
          !stored.foto_url.includes("wikipedia.org");

        const storedCarreras =
          stored?.carreras_totales ?? (stored as any)?.carreras;
        const storedVictorias =
          stored?.victorias_totales ?? (stored as any)?.victorias;
        const storedPodios =
          stored?.podios_totales ?? (stored as any)?.podios;

        return {
          ...initialDriver,
          ...stored,
          carreras_totales:
            storedCarreras !== undefined
              ? storedCarreras
              : initialDriver.carreras_totales,
          victorias_totales:
            storedVictorias !== undefined
              ? storedVictorias
              : initialDriver.victorias_totales,
          podios_totales:
            storedPodios !== undefined
              ? storedPodios
              : initialDriver.podios_totales,
          foto_url: hasValidCustomPhoto ? stored.foto_url : initialDriver.foto_url,
        };
      });
    }
    return INITIAL_PILOTOS;
  } catch (err) {
    console.warn("No se pudieron cargar pilotos desde Firestore, usando datos iniciales:", err);
    return INITIAL_PILOTOS;
  }
}

/**
 * Obtiene la lista completa de Grand Prix combinando Firestore con el calendario inicial
 * para garantizar que el calendario desde Singapur esté siempre disponible.
 */
export async function getGrandPrixList(): Promise<GrandPrix[]> {
  if (!db) return INITIAL_GRAND_PRIX;
  try {
    const snapshot = await getDocs(collection(db, "grand_prix"));
    if (!snapshot.empty) {
      const firestoreMap = new Map<string, GrandPrix>();
      snapshot.docs.forEach((d) => {
        const gp = d.data() as GrandPrix;
        const id = gp.id || d.id;
        const circuito_img_url = CIRCUIT_IMAGES[id] || gp.circuito_img_url;
        firestoreMap.set(id, {
          ...gp,
          id,
          ...(circuito_img_url ? { circuito_img_url } : {}),
        });
      });

      // Combinar con INITIAL_GRAND_PRIX por si faltan las carreras desde Singapur en Firestore
      INITIAL_GRAND_PRIX.forEach((initialGp) => {
        if (!firestoreMap.has(initialGp.id)) {
          firestoreMap.set(initialGp.id, initialGp);
        }
      });

      return Array.from(firestoreMap.values()).sort(
        (a, b) =>
          new Date(a.qualyStartTime).getTime() -
          new Date(b.qualyStartTime).getTime()
      );
    }
    return INITIAL_GRAND_PRIX;
  } catch (err) {
    console.warn("No se pudieron cargar carreras desde Firestore, usando datos iniciales:", err);
    return INITIAL_GRAND_PRIX;
  }
}

/**
 * Guarda o actualiza la predicción de un usuario para un Grand Prix determinado.
 * Valida estrictamente el límite de 3 Turbos en la temporada 2027.
 */
export async function guardarPrediccion(
  usuarioId: string,
  grandPrixId: string,
  respuestas: RespuestasPrediccion
): Promise<Prediccion> {
  if (!db) {
    throw new Error("Firestore no disponible");
  }

  // Validación estricta de límite de 3 Turbos en la temporada 2027
  const userPreds = await getPrediccionesPorUsuario(usuarioId);
  const usedInOtherGps = countUsedTurbos2027(userPreds, grandPrixId);
  const wantsTurbo = isValidTurboField(respuestas.turboField);

  if (wantsTurbo && usedInOtherGps >= MAX_TURBOS_PER_SEASON) {
    throw new Error(
      `Ya utilizaste tus ${MAX_TURBOS_PER_SEASON} Turbos disponibles en la temporada 2027.`
    );
  }

  const normalizedRespuestas: RespuestasPrediccion = {
    ...respuestas,
    pole:
      respuestas.q3 && respuestas.q3.length > 0
        ? respuestas.q3[0]
        : respuestas.pole ?? null,
    dnfCount:
      respuestas.dnfCount !== undefined
        ? respuestas.dnfCount
        : respuestas.dnf ?? null,
    dnf:
      respuestas.dnfCount !== undefined
        ? respuestas.dnfCount
        : respuestas.dnf ?? null,
    turboField: wantsTurbo ? respuestas.turboField : null,
  };

  const id = `${usuarioId}_${grandPrixId}`;
  const prediccionRef = doc(db, "predicciones", id);
  const snap = await getDoc(prediccionRef);

  const prediccionData: Prediccion = {
    id,
    usuario_id: usuarioId,
    userId: usuarioId,
    grand_prix_id: grandPrixId,
    respuestas: normalizedRespuestas,
    updatedAt: serverTimestamp(),
    ...(snap.exists() ? {} : { createdAt: serverTimestamp() }),
  };

  await setDoc(prediccionRef, prediccionData, { merge: true });

  // Sincronizar contador de Turbos usados en el perfil del usuario
  const totalTurbosUsed = usedInOtherGps + (wantsTurbo ? 1 : 0);
  await setDoc(
    doc(db, "users", usuarioId),
    {
      turbos_usados_2027: totalTurbosUsed,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return prediccionData;
}

/**
 * Configuración global de Temporada 2027 (campeones oficiales y bloqueo anual)
 */
export async function getSeason2027Config(): Promise<Season2027Config> {
  if (!db) return {};
  try {
    const snap = await getDoc(doc(db, "season_config", "2027"));
    if (snap.exists()) {
      return snap.data() as Season2027Config;
    }
    return {};
  } catch (err) {
    console.warn("No se pudo leer season_config/2027:", err);
    return {};
  }
}

export async function saveSeason2027Config(
  partial: Partial<Season2027Config>
): Promise<void> {
  if (!db) throw new Error("Firestore no disponible");
  await setDoc(
    doc(db, "season_config", "2027"),
    {
      ...partial,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Predicciones Anuales 2027 (Piloto Campeón + Escudería Campeona)
 */
export async function getAnnualPrediction2027(
  userId: string
): Promise<AnnualPrediction2027 | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "predicciones_anuales_2027", userId));
    if (snap.exists()) {
      return snap.data() as AnnualPrediction2027;
    }
    return null;
  } catch (err) {
    console.error("Error al leer predicción anual 2027:", err);
    return null;
  }
}

export async function getAllAnnualPredictions2027(): Promise<
  AnnualPrediction2027[]
> {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, "predicciones_anuales_2027"));
    return snap.docs.map((d) => {
      const data = d.data() as AnnualPrediction2027;
      return { ...data, userId: data.userId || d.id };
    });
  } catch (err) {
    console.error("Error al leer predicciones anuales 2027:", err);
    return [];
  }
}

export async function saveAnnualPrediction2027(
  userId: string,
  pilotoCampeon: string | null,
  escuderiaCampeona: string | null
): Promise<AnnualPrediction2027> {
  if (!db) throw new Error("Firestore no disponible");
  const ref = doc(db, "predicciones_anuales_2027", userId);
  const existing = await getDoc(ref);
  const payload: AnnualPrediction2027 = {
    userId,
    pilotoCampeon,
    escuderiaCampeona,
    updatedAt: serverTimestamp(),
    ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
  };
  await setDoc(ref, payload, { merge: true });
  return payload;
}

/**
 * Obtiene la predicción de un usuario para un Grand Prix
 */
export async function getPrediccionUsuario(
  usuarioId: string,
  grandPrixId: string
): Promise<Prediccion | null> {
  if (!db) return null;
  try {
    const id = `${usuarioId}_${grandPrixId}`;
    const snap = await getDoc(doc(db, "predicciones", id));
    if (snap.exists()) {
      return snap.data() as Prediccion;
    }
    return null;
  } catch (err) {
    console.error("Error al obtener predicción:", err);
    return null;
  }
}

/**
 * Obtiene todas las predicciones guardadas por un usuario en Firestore
 */
export async function getPrediccionesPorUsuario(
  usuarioId: string
): Promise<Prediccion[]> {
  if (!db) return [];
  try {
    const q = query(
      collection(db, "predicciones"),
      where("usuario_id", "==", usuarioId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Prediccion);
  } catch (err) {
    console.error("Error al obtener predicciones del usuario:", err);
    return [];
  }
}

/**
 * Obtiene todas las predicciones de todos los usuarios (para Ranking y Admin)
 */
export async function getAllPredicciones(): Promise<Prediccion[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, "predicciones"));
    return snap.docs.map((d) => d.data() as Prediccion);
  } catch (err) {
    console.error("Error al obtener todas las predicciones:", err);
    return [];
  }
}

export interface VueltaRapidaWinner {
  userId: string;
  nombre: string;
  puntajeTotal: number;
  tiempoReaccionTotal: number;
  gpId: string;
}

/**
 * Obtiene TODOS los ganadores (empatados en el puntaje máximo > 0) de la Vuelta Rápida semanal
 * para un Grand Prix específico.
 * Busca en `vuelta_rapida_semanal/{gpId}/participantes` (con fallback a `leaderboard_vuelta_semanal`).
 */
export async function getGanadoresVueltaRapidaSemanal(
  gpId: string
): Promise<VueltaRapidaWinner[]> {
  if (!db || !gpId) return [];
  try {
    let snap = await getDocs(
      collection(db, "vuelta_rapida_semanal", gpId, "participantes")
    );
    if (snap.empty) {
      snap = await getDocs(
        collection(db, "leaderboard_vuelta_semanal", gpId, "participantes")
      );
    }
    if (snap.empty) return [];

    const entries: VueltaRapidaWinner[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const puntajeTotal =
        typeof data.puntajeTotal === "number"
          ? data.puntajeTotal
          : typeof data.puntaje === "number"
          ? data.puntaje
          : 0;
      const tiempoReaccionTotal =
        typeof data.tiempoReaccionTotal === "number"
          ? data.tiempoReaccionTotal
          : 999999;

      if (puntajeTotal > 0) {
        entries.push({
          userId: data.userId || docSnap.id,
          nombre: data.nombre || "Piloto GridProde",
          puntajeTotal,
          tiempoReaccionTotal,
          gpId,
        });
      }
    });

    if (entries.length === 0) return [];

    const maxScore = Math.max(...entries.map((e) => e.puntajeTotal));
    return entries
      .filter((e) => e.puntajeTotal === maxScore)
      .sort((a, b) => a.tiempoReaccionTotal - b.tiempoReaccionTotal);
  } catch (err) {
    console.warn("No se pudo obtener ganadores de la Vuelta Rápida semanal:", err);
    return [];
  }
}

export async function getGanadorVueltaRapidaSemanal(
  gpId: string
): Promise<VueltaRapidaWinner | null> {
  const winners = await getGanadoresVueltaRapidaSemanal(gpId);
  return winners.length > 0 ? winners[0] : null;
}

/**
 * Obtiene todos los perfiles de usuario registrados para el Leaderboard / Ranking
 */
export async function getAllUsuariosRanking(): Promise<UserProfile[]> {
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, "users"));
    const users = snap.docs.map((d) => {
      const userData = d.data();
      return {
        ...userData,
        uid: userData.uid || d.id,
        puntaje_global: Number(userData.puntaje_global) || 0,
      } as UserProfile;
    });
    return users.sort(
      (a, b) => (b.puntaje_global ?? 0) - (a.puntaje_global ?? 0)
    );
  } catch (err) {
    console.error("Error al obtener usuarios para el ranking:", err);
    return [];
  }
}

/**
 * Recalcula de forma 100% idempotente el puntaje global de todos los usuarios en 2027:
 * Suma los puntos de todas las predicciones de GPs 2027 + los puntos de Predicciones Anuales 2027.
 */
export async function recalcularCampeonesAnualesYGlobales2027(
  pilotoCampeonOficial: string | null,
  escuderiaCampeonaOficial: string | null,
  annualPredictionsLocked?: boolean
): Promise<{ usuariosActualizados: number }> {
  if (!db) throw new Error("Firestore no está inicializado.");

  const configUpdate: Partial<Season2027Config> = {
    pilotoCampeonOficial,
    escuderiaCampeonaOficial,
  };
  if (typeof annualPredictionsLocked === "boolean") {
    configUpdate.annualPredictionsLocked = annualPredictionsLocked;
  }
  await saveSeason2027Config(configUpdate);

  const [usersSnap, predsSnap, annualsSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(collection(db, "predicciones")),
    getDocs(collection(db, "predicciones_anuales_2027")),
  ]);

  const gpPtsByUser = new Map<string, number>();
  predsSnap.docs.forEach((d) => {
    const p = d.data() as Prediccion;
    const uid = p.usuario_id || p.userId;
    if (!uid || !p.grand_prix_id?.endsWith("-2027")) return;
    const pts = typeof p.puntos_totales === "number" ? p.puntos_totales : 0;
    gpPtsByUser.set(uid, (gpPtsByUser.get(uid) ?? 0) + pts);
  });

  const annualByUser = new Map<string, AnnualPrediction2027>();
  annualsSnap.docs.forEach((d) => {
    const a = d.data() as AnnualPrediction2027;
    annualByUser.set(a.userId || d.id, a);
  });

  const seasonCfg: Season2027Config = {
    pilotoCampeonOficial,
    escuderiaCampeonaOficial,
  };

  const batch = writeBatch(db);
  let usuariosActualizados = 0;

  usersSnap.docs.forEach((uDoc) => {
    const uid = uDoc.id;
    const gpPts = gpPtsByUser.get(uid) ?? 0;
    const annualPred = annualByUser.get(uid);
    const annualScore = calcularPuntajeAnual2027(annualPred, seasonCfg);
    const totalGlobal = gpPts + annualScore.total;

    if (annualPred) {
      batch.set(
        doc(db!, "predicciones_anuales_2027", uid),
        {
          puntos_anuales: annualScore.total,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    batch.set(
      doc(db!, "users", uid),
      {
        puntaje_global: totalGlobal,
        puntos_pronosticos_gp: gpPts,
        puntos_anuales_2027: annualScore.total,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    usuariosActualizados += 1;
  });

  await batch.commit();
  return { usuariosActualizados };
}

/**
 * Guarda los Resultados Oficiales de un Grand Prix y ejecuta el Motor de Puntajes 2027 (100% Idempotente):
 * 1. Actualiza `grand_prix/{grandPrixId}` con `resultados_oficiales` y `estado: "finalizado"`.
 * 2. Recalcula desde cero todas las predicciones de ese GP con `calcularPuntajePrediccion` + bono +1 Vuelta Rápida.
 * 3. Recalcula el `puntaje_global` de cada usuario sumando GPs 2027 + Predicciones Anuales 2027.
 */
export async function guardarResultadosYCalcularPuntajes(
  gp: GrandPrix,
  resultados: ResultadosOficiales
): Promise<{
  prediccionesEvaluadas: number;
  usuariosActualizados: number;
  resumenUsuarios: Array<{
    usuario_id: string;
    puntos_gp: number;
    nuevo_puntaje_global: number;
  }>;
}> {
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const normalizedResults: ResultadosOficiales = {
    ...resultados,
    pole:
      Array.isArray(resultados.q3) && resultados.q3.length > 0
        ? resultados.q3[0]
        : resultados.pole ?? null,
    dnfCount:
      resultados.dnfCount !== undefined
        ? resultados.dnfCount
        : resultados.dnf ?? null,
    dnf:
      resultados.dnfCount !== undefined
        ? resultados.dnfCount
        : resultados.dnf ?? null,
  };

  // 1. Guardar resultados oficiales en el documento del GP
  const gpRef = doc(db, "grand_prix", gp.id);
  await setDoc(
    gpRef,
    {
      ...gp,
      estado: "finalizado",
      resultados_oficiales: normalizedResults,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // 2. Obtener todas las predicciones, ganadores de Vuelta Rápida, config anual y predicciones anuales
  const [allPredsSnap, vrWinners, seasonCfg, annualsSnap] = await Promise.all([
    getDocs(collection(db, "predicciones")),
    getGanadoresVueltaRapidaSemanal(gp.id),
    getSeason2027Config(),
    getDocs(collection(db, "predicciones_anuales_2027")),
  ]);
  const allPreds = allPredsSnap.docs.map((d) => d.data() as Prediccion);
  const vrWinnerIds = new Set(vrWinners.map((w) => w.userId));
  const annualByUser = new Map<string, AnnualPrediction2027>();
  annualsSnap.docs.forEach((d) => {
    const a = d.data() as AnnualPrediction2027;
    annualByUser.set(a.userId || d.id, a);
  });

  const batch = writeBatch(db);
  let prediccionesEvaluadas = 0;

  // Mapa de usuario_id -> suma total de puntos en todos los GPs 2027
  const totalPorUsuario = new Map<string, number>();
  const puntosGpPorUsuario = new Map<string, number>();
  const usersWithPredInThisGp = new Set<string>();

  for (const pred of allPreds) {
    const predUid = pred.usuario_id || pred.userId;
    if (!predUid || !pred.grand_prix_id?.endsWith("-2027")) continue;
    let puntosDeEstaPred = pred.puntos_totales ?? 0;

    if (pred.grand_prix_id === gp.id) {
      usersWithPredInThisGp.add(predUid);
      const calc = calcularPuntajePrediccion(
        pred.respuestas,
        normalizedResults,
        gp.isSprint
      );
      const isVrWinner = vrWinnerIds.has(predUid);
      const bonusVr = isVrWinner ? 1 : 0;
      const puntosConBonus = calc.puntos_totales + bonusVr;
      const desgloseConBonus = {
        ...calc.desglose_puntos,
        bonus_vuelta_rapida: bonusVr,
      };

      puntosDeEstaPred = puntosConBonus;
      prediccionesEvaluadas += 1;
      puntosGpPorUsuario.set(predUid, puntosConBonus);

      const predRef = doc(db, "predicciones", pred.id);
      batch.set(
        predRef,
        {
          puntos_totales: puntosConBonus,
          desglose_puntos: desgloseConBonus,
          bonus_vuelta_rapida: bonusVr,
          calculadoAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    const prevTotal = totalPorUsuario.get(predUid) ?? 0;
    totalPorUsuario.set(predUid, prevTotal + puntosDeEstaPred);
  }

  // Si algún ganador empatado de Vuelta Rápida no envió predicción en este GP,
  // creamos/actualizamos su registro de bono de Vuelta Rápida en predicciones (idempotente)
  for (const winner of vrWinners) {
    if (!usersWithPredInThisGp.has(winner.userId)) {
      const predId = `${winner.userId}_${gp.id}`;
      const predRef = doc(db, "predicciones", predId);
      batch.set(
        predRef,
        {
          id: predId,
          usuario_id: winner.userId,
          userId: winner.userId,
          grand_prix_id: gp.id,
          respuestas: {},
          puntos_totales: 1,
          bonus_vuelta_rapida: 1,
          desglose_puntos: {
            qualy_exactos: 0,
            qualy_pole_bonus: 0,
            qualy_total: 0,
            carrera_p1: 0,
            carrera_p2: 0,
            carrera_p3: 0,
            posicion_colapinto: 0,
            dnfCount: 0,
            vuelta_rapida: 0,
            piloto_del_dia: 0,
            escuderia: 0,
            safetyCar: 0,
            carrera_base_total: 0,
            turbo_field: null,
            turbo_bonus: 0,
            carrera_total: 0,
            sprint_pole: 0,
            sprint_p1: 0,
            sprint_p2: 0,
            sprint_p3: 0,
            sprint_total: 0,
            bonus_vuelta_rapida: 1,
          },
          calculadoAt: serverTimestamp(),
        },
        { merge: true }
      );
      const prevTotal = totalPorUsuario.get(winner.userId) ?? 0;
      totalPorUsuario.set(winner.userId, prevTotal + 1);
      puntosGpPorUsuario.set(winner.userId, 1);
    }
  }

  // 3. Actualizar puntaje_global (GPs 2027 + Predicciones Anuales 2027)
  const resumenUsuarios: Array<{
    usuario_id: string;
    puntos_gp: number;
    nuevo_puntaje_global: number;
  }> = [];

  for (const [uid, totalGps] of Array.from(totalPorUsuario.entries())) {
    const annualScore = calcularPuntajeAnual2027(
      annualByUser.get(uid),
      seasonCfg
    );
    const nuevoTotal = totalGps + annualScore.total;

    const userRef = doc(db, "users", uid);
    batch.set(
      userRef,
      {
        puntaje_global: nuevoTotal,
        puntos_pronosticos_gp: totalGps,
        puntos_anuales_2027: annualScore.total,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    resumenUsuarios.push({
      usuario_id: uid,
      puntos_gp: puntosGpPorUsuario.get(uid) ?? 0,
      nuevo_puntaje_global: nuevoTotal,
    });
  }

  await batch.commit();

  return {
    prediccionesEvaluadas,
    usuariosActualizados: resumenUsuarios.length,
    resumenUsuarios,
  };
}

/**
 * Actualiza el piloto y la escudería favorita de un usuario en Firestore
 */
export async function actualizarFavoritosUsuario(
  uid: string,
  pilotoId: string | null,
  escuderiaId: string | null
): Promise<void> {
  if (!db) return;
  const userRef = doc(db, "users", uid);
  await setDoc(
    userRef,
    {
      piloto_favorito_id: pilotoId,
      escuderia_favorita_id: escuderiaId,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

/**
 * Sube un headshot oficial (PNG transparente) a Firebase Storage en avatars_pilotos/{pilotoId}.png
 * y actualiza el campo foto_url en el documento del piloto en Firestore.
 */
export async function subirAvatarPiloto(
  pilotoId: string,
  imageBlobOrFile: Blob | Uint8Array,
  contentType = "image/png"
): Promise<string> {
  if (!storage || !db) {
    throw new Error("Firebase Storage o Firestore no están inicializados");
  }

  const avatarRef = storageRef(storage, `avatars_pilotos/${pilotoId}.png`);
  await uploadBytes(avatarRef, imageBlobOrFile, { contentType });
  const downloadUrl = await getDownloadURL(avatarRef);

  // Actualizar en Firestore
  const pilotoDocRef = doc(db, "pilotos", pilotoId);
  await setDoc(
    pilotoDocRef,
    {
      foto_url: downloadUrl,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return downloadUrl;
}
