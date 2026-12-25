import {
  collection,
  doc,
  getDocs,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./config";
import { GrandPrix, Prediccion } from "@/types/f1";
import { UserProfile } from "@/types/auth";
import { INITIAL_GRAND_PRIX } from "@/data/f1InitialData";
import {
  evaluateUserSeasonBadges,
  isSeason2027Gp,
  OfficialRaceResults,
} from "@/utils/badgeEvaluator";

export interface UserBadgeAwardSummary {
  uid: string;
  nombre?: string | null;
  email?: string | null;
  awardedBadges: string[];
  newProgress: Record<string, number>;
}

export interface ProcessBadgesResult {
  totalPredictions: number;
  updatedUsersCount: number;
  usersSummary: UserBadgeAwardSummary[];
}

/**
 * Recalcula de forma 100% idempotente e independiente por usuario las 16 copas
 * de la Temporada 2027 recorriendo desde cero todos los GPs 2027 finalizados
 * (en orden cronológico por `ronda`, de 1 a 24) y las predicciones propias de cada usuario.
 *
 * Nunca realiza incrementos ciegos (`+= 1`): volver a editar y guardar cualquier GP
 * recalcula el progreso exacto sin duplicar aciertos.
 */
export async function processRaceBadgesBatch(
  grandPrixId: string,
  officialResults: OfficialRaceResults
): Promise<ProcessBadgesResult> {
  if (!db) {
    throw new Error("Firestore no está inicializado. Verifica tus credenciales.");
  }

  // 1. Leer todos los GPs, todas las predicciones y todos los usuarios
  const [gpSnap, allPredSnap, usersSnap] = await Promise.all([
    getDocs(collection(db, "grand_prix")),
    getDocs(collection(db, "predicciones")),
    getDocs(collection(db, "users")),
  ]);

  // Armar catálogo de GPs de 2027 (combinando Firestore con metadata de ronda de INITIAL_GRAND_PRIX)
  const gpMap = new Map<string, GrandPrix>();
  INITIAL_GRAND_PRIX.forEach((gp) => {
    if (isSeason2027Gp(gp)) {
      gpMap.set(gp.id, { ...gp });
    }
  });
  gpSnap.docs.forEach((d) => {
    const data = d.data() as GrandPrix;
    const id = data.id || d.id;
    const base = gpMap.get(id);
    const merged: GrandPrix = {
      ...(base || ({} as GrandPrix)),
      ...data,
      id,
      ronda: data.ronda ?? base?.ronda,
    };
    if (isSeason2027Gp(merged)) {
      gpMap.set(id, merged);
    }
  });

  // Asegurar que el GP que se acaba de guardar tenga los resultados oficiales más recientes y estado finalizado
  const targetGpExisting = gpMap.get(grandPrixId);
  if (targetGpExisting && isSeason2027Gp(targetGpExisting)) {
    gpMap.set(grandPrixId, {
      ...targetGpExisting,
      estado: "finalizado",
      isSprint: Boolean(officialResults.isSprint ?? targetGpExisting.isSprint),
      resultados_oficiales: {
        ...targetGpExisting.resultados_oficiales,
        q1: officialResults.q1 ?? targetGpExisting.resultados_oficiales?.q1 ?? null,
        q2: officialResults.q2 ?? targetGpExisting.resultados_oficiales?.q2 ?? null,
        q3: officialResults.q3 ?? targetGpExisting.resultados_oficiales?.q3 ?? null,
        pole: officialResults.pole ?? targetGpExisting.resultados_oficiales?.pole ?? null,
        p1: officialResults.p1 ?? null,
        p2: officialResults.p2 ?? null,
        p3: officialResults.p3 ?? null,
        dnfCount:
          typeof officialResults.dnfCount === "number"
            ? officialResults.dnfCount
            : typeof officialResults.dnf === "number"
            ? officialResults.dnf
            : null,
        dnf:
          typeof officialResults.dnfCount === "number"
            ? officialResults.dnfCount
            : typeof officialResults.dnf === "number"
            ? officialResults.dnf
            : null,
        safetyCar:
          typeof officialResults.safetyCar === "boolean"
            ? officialResults.safetyCar
            : targetGpExisting.resultados_oficiales?.safetyCar ?? null,
        dnf_drivers:
          officialResults.dnf_drivers ??
          officialResults.dnfDrivers ??
          targetGpExisting.resultados_oficiales?.dnf_drivers ??
          null,
        vuelta_rapida: officialResults.vuelta_rapida ?? null,
        piloto_del_dia: officialResults.piloto_del_dia ?? null,
        escuderia: officialResults.escuderia ?? null,
        posicion_colapinto: officialResults.posicion_colapinto ?? null,
        ...(officialResults.isSprint
          ? {
              sprintPole: officialResults.sprintPole ?? null,
              sprintP1: officialResults.sprintP1 ?? null,
              sprintP2: officialResults.sprintP2 ?? null,
              sprintP3: officialResults.sprintP3 ?? null,
            }
          : {}),
      },
    });
  }

  const season2027Gps = Array.from(gpMap.values());
  const season2027GpIds = new Set(season2027Gps.map((g) => g.id));

  // 2. Agrupar predicciones de la Temporada 2027 estrictamente por usuario (nunca mezclar usuarios)
  const predsByUserId = new Map<string, Prediccion[]>();
  let totalPredictionsThisGp = 0;

  allPredSnap.docs.forEach((d) => {
    const pred = d.data() as Prediccion;
    const uid = pred.usuario_id || pred.userId;
    if (!uid || !pred.grand_prix_id) return;
    if (!season2027GpIds.has(pred.grand_prix_id)) return;

    if (pred.grand_prix_id === grandPrixId) {
      totalPredictionsThisGp += 1;
    }

    const list = predsByUserId.get(uid) || [];
    list.push(pred);
    predsByUserId.set(uid, list);
  });

  // 3. Recalcular desde cero las 16 copas para cada usuario independientemente
  const userUpdates: Array<{
    uid: string;
    newProgress: Record<string, number>;
  }> = [];
  const usersSummary: UserBadgeAwardSummary[] = [];

  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    const userData = userDoc.data() as UserProfile;
    const userPreds = predsByUserId.get(uid) || [];

    // Vueltas Perfectas (40/40) de Temporada 2027 almacenadas en badges_progress.vueltas_perfectas
    const perfectLaps2027 = Number(userData?.badges_progress?.vueltas_perfectas) || 0;

    const { progress, awardedByGp } = evaluateUserSeasonBadges(
      season2027Gps,
      userPreds,
      perfectLaps2027
    );

    userUpdates.push({
      uid,
      newProgress: progress,
    });

    const awardedInThisGp = awardedByGp[grandPrixId] || [];
    if (awardedInThisGp.length > 0 || userPreds.some((p) => p.grand_prix_id === grandPrixId)) {
      usersSummary.push({
        uid,
        nombre: userData?.nombre || userData?.displayName || null,
        email: userData?.email || null,
        awardedBadges: awardedInThisGp,
        newProgress: progress,
      });
    }
  }

  // 4. Guardar en Firestore en lotes de hasta 400 operaciones (sobrescribiendo badges_progress completo para evitar claves viejas)
  const BATCH_CHUNK_SIZE = 400;
  for (let i = 0; i < userUpdates.length; i += BATCH_CHUNK_SIZE) {
    const chunk = userUpdates.slice(i, i + BATCH_CHUNK_SIZE);
    const batch = writeBatch(db);

    for (const update of chunk) {
      const userRef = doc(db, "users", update.uid);
      batch.set(
        userRef,
        {
          badges_progress: update.newProgress,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }

    if (i === 0) {
      const gpRef = doc(db, "grand_prix", grandPrixId);
      batch.set(
        gpRef,
        {
          badges_evaluated_at: serverTimestamp(),
          badges_evaluated: true,
        },
        { merge: true }
      );
    }

    await batch.commit();
  }

  return {
    totalPredictions: totalPredictionsThisGp,
    updatedUsersCount: userUpdates.length,
    usersSummary,
  };
}
