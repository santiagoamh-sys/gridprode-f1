import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
  deleteDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./config";
import { GrandPrix } from "@/types/f1";
import {
  TriviaConfig,
  DEFAULT_MEXICO_TRIVIA,
  MEXICO_TRIVIA_QUESTIONS,
} from "@/data/triviaData";
import { getTriviaQuestions2027ForGp } from "@/data/triviaQuestions2027";
import { INITIAL_GRAND_PRIX } from "@/data/f1InitialData";

export interface TriviaTop3Entry {
  uid: string;
  nombre: string;
  totalAciertos: number;
  gpsJugados: number;
}

/**
 * Construye la Trivia oficial de 5 preguntas para un Gran Premio de la Temporada 2027.
 */
export function buildTriviaConfigForGp(gp: GrandPrix): TriviaConfig {
  const preguntas = getTriviaQuestions2027ForGp(gp.id);
  return {
    id: gp.id,
    grandPrixId: gp.id,
    titulo: gp.nombre,
    circuito: gp.circuito || gp.nombre,
    estado: "activa",
    totalPreguntas: preguntas.length,
    tiempoPorPreguntaMs: 15000,
    preguntas,
  };
}

/**
 * Obtiene la configuración de la trivia activa para un GP específico (o el primer GP de 2027 por defecto).
 */
export async function getActiveTrivia(activeGp?: GrandPrix | null): Promise<TriviaConfig> {
  if (activeGp) {
    return buildTriviaConfigForGp(activeGp);
  }
  const firstGp = INITIAL_GRAND_PRIX[0];
  if (firstGp) {
    return buildTriviaConfigForGp(firstGp);
  }
  return DEFAULT_MEXICO_TRIVIA;
}

/**
 * Resetea y activa una trivia semanal en Firebase (herramienta admin).
 */
export async function resetAndPublishTrivia(
  config?: Partial<TriviaConfig>,
  resetUserCompletions: boolean = false
): Promise<TriviaConfig> {
  if (!db) {
    throw new Error("Firestore no está disponible.");
  }

  const defaultGp = INITIAL_GRAND_PRIX[0];
  const triviaPayload: TriviaConfig = {
    id: config?.id || defaultGp?.id || "gp-bahrein-2027",
    grandPrixId: config?.grandPrixId || defaultGp?.id || "gp-bahrein-2027",
    titulo: config?.titulo || defaultGp?.nombre || "Gran Premio de Bahréin",
    circuito: config?.circuito || defaultGp?.circuito || "Bahrain International Circuit",
    estado: "activa",
    totalPreguntas: config?.totalPreguntas || 5,
    tiempoPorPreguntaMs: config?.tiempoPorPreguntaMs || 15000,
    preguntas:
      config?.preguntas ||
      (defaultGp ? getTriviaQuestions2027ForGp(defaultGp.id) : MEXICO_TRIVIA_QUESTIONS),
  };

  const triviaRef = doc(db, "trivias", triviaPayload.id);
  await setDoc(
    triviaRef,
    {
      ...triviaPayload,
      updatedAt: serverTimestamp(),
      activadaAt: serverTimestamp(),
    },
    { merge: true }
  );

  const actualRef = doc(db, "trivias", "actual");
  await setDoc(
    actualRef,
    {
      ...triviaPayload,
      updatedAt: serverTimestamp(),
      activadaAt: serverTimestamp(),
    },
    { merge: true }
  );

  if (resetUserCompletions) {
    try {
      const usersSnap = await getDocs(collection(db, "users"));
      for (const uDoc of usersSnap.docs) {
        try {
          const userTriviaRef = doc(db, "users", uDoc.id, "trivias", triviaPayload.id);
          await deleteDoc(userTriviaRef);
        } catch {}
      }
    } catch (e) {
      console.warn("Advertencia al resetear subcolecciones de usuarios:", e);
    }
  }

  return triviaPayload;
}

/**
 * Verifica si un usuario ya jugó la trivia de un GP específico (`users/{userId}/trivias/{gpId}`).
 */
export async function checkUserTriviaStatus(
  userId: string,
  triviaId: string
): Promise<{ hasPlayed: boolean; score: number | null }> {
  if (!db || !userId || !triviaId) return { hasPlayed: false, score: null };

  try {
    const triviaDocRef = doc(db, "users", userId, "trivias", triviaId);
    const snap = await getDoc(triviaDocRef);

    if (snap.exists()) {
      const data = snap.data();
      const score =
        typeof data.score === "number"
          ? data.score
          : typeof data.puntaje === "number"
          ? data.puntaje
          : 0;
      return { hasPlayed: true, score };
    }

    return { hasPlayed: false, score: null };
  } catch (err) {
    console.error("Error al verificar estado de trivia del usuario:", err);
    return { hasPlayed: false, score: null };
  }
}

/**
 * Guarda el resultado final de la trivia de un GP para un usuario en Firestore
 * y recalcula de forma idempotente su total anual de aciertos en Temporada 2027.
 */
export async function saveUserTriviaResult(
  userId: string,
  gpId: string,
  score: number,
  totalQuestions: number,
  answersSummary?: any[],
  userDisplayName?: string
): Promise<{ totalAciertos2027: number; gpsJugados2027: number }> {
  if (!db || !userId || !gpId) {
    return { totalAciertos2027: score, gpsJugados2027: 1 };
  }

  // 1. Guardar resultado por usuario y gpId (evita jugar dos veces el mismo GP)
  const userTriviaRef = doc(db, "users", userId, "trivias", gpId);
  await setDoc(
    userTriviaRef,
    {
      triviaId: gpId,
      gpId,
      season: 2027,
      score,
      totalQuestions,
      answersSummary: answersSummary || [],
      fecha: new Date().toISOString(),
      completedAt: serverTimestamp(),
    },
    { merge: true }
  );

  // 2. Recalcular el total anual de aciertos 2027 desde la subcolección users/{userId}/trivias (idempotente)
  const userTriviasSnap = await getDocs(collection(db, "users", userId, "trivias"));
  let totalAciertos2027 = 0;
  let gpsJugados2027 = 0;

  userTriviasSnap.docs.forEach((d) => {
    const data = d.data();
    const is2027 = d.id.endsWith("-2027") || data.season === 2027;
    if (!is2027) return;
    const s =
      typeof data.score === "number"
        ? data.score
        : typeof data.puntaje === "number"
        ? data.puntaje
        : 0;
    totalAciertos2027 += s;
    gpsJugados2027 += 1;
  });

  // 3. Persistir acumulado anual en users/{userId} y en trivias/{gpId}/participantes/{userId}
  const userRef = doc(db, "users", userId);
  await setDoc(
    userRef,
    {
      trivia_aciertos_2027: totalAciertos2027,
      trivia_gps_jugados_2027: gpsJugados2027,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  try {
    const partRef = doc(db, "trivias", gpId, "participantes", userId);
    await setDoc(
      partRef,
      {
        userId,
        nombre: userDisplayName || "Piloto GridProde",
        score,
        totalQuestions,
        completedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("No se pudo registrar en trivias/participantes:", err);
  }

  return { totalAciertos2027, gpsJugados2027 };
}

/**
 * Obtiene el Top 3 anual de Trivia 2027 (jugadores con más respuestas correctas acumuladas en todo el año).
 */
export async function getTop3Trivia2027(): Promise<TriviaTop3Entry[]> {
  if (!db) return [];
  try {
    const usersSnap = await getDocs(collection(db, "users"));
    const entries: TriviaTop3Entry[] = [];

    usersSnap.docs.forEach((d) => {
      const data = d.data();
      const totalAciertos = Number(data.trivia_aciertos_2027) || 0;
      const gpsJugados = Number(data.trivia_gps_jugados_2027) || 0;
      if (totalAciertos > 0 || gpsJugados > 0) {
        entries.push({
          uid: d.id,
          nombre:
            data.nombre ||
            data.displayName ||
            (typeof data.email === "string" ? data.email.split("@")[0] : "Piloto"),
          totalAciertos,
          gpsJugados,
        });
      }
    });

    entries.sort((a, b) => {
      if (b.totalAciertos !== a.totalAciertos) {
        return b.totalAciertos - a.totalAciertos;
      }
      return b.gpsJugados - a.gpsJugados;
    });

    return entries.slice(0, 3);
  } catch (err) {
    console.error("Error al obtener Top 3 Trivia 2027:", err);
    return [];
  }
}
