import {
  collection,
  doc,
  getDocs,
  writeBatch,
  serverTimestamp,
  DocumentReference,
} from "firebase/firestore";
import { db } from "./config";
import { INITIAL_GRAND_PRIX } from "@/data/f1InitialData";

const BATCH_LIMIT = 450;

const KNOWN_2026_GP_IDS = [
  "gp-australia-2026",
  "gp-azerbaiyan-2026",
  "gp-singapur-2026",
  "gp-usa-2026",
  "gp-mexico-2026",
  "gp-brasil-2026",
  "gp-las-vegas-2026",
  "gp-catar-2026",
  "gp-abu-dabi-2026",
];

export interface SeasonResetSummary {
  prediccionesEliminadas: number;
  minijuegosEliminados: number;
  grandPrixEliminados: number;
  grandPrixCargados: number;
  usuariosReseteados: number;
  driversStatsReseteados: number;
}

/**
 * Ejecuta eliminaciones en lotes seguros de hasta 450 operaciones (límite Firestore: 500).
 */
async function deleteRefsInBatches(refs: DocumentReference[]): Promise<number> {
  if (!db || refs.length === 0) return 0;
  let deleted = 0;
  for (let i = 0; i < refs.length; i += BATCH_LIMIT) {
    const chunk = refs.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
    deleted += chunk.length;
  }
  return deleted;
}

/**
 * Inicia la Temporada 2027 en Firestore:
 * 1. Borra todas las predicciones de la temporada anterior.
 * 2. Borra intentos, récords y leaderboards de minijuegos/trivias de 2026.
 * 3. Borra los GPs de 2026 y carga los 24 GPs oficiales de 2027.
 * 4. Pone en 0 los contadores de temporada en `users` (conservando perfiles, roles, autos e históricos).
 * 5. Resetea los contadores anuales en `drivers_stats` (conservando totales históricos).
 *
 * IMPORTANTE: NO toca ni lee la colección `pilotos` ni `escuderias`.
 */
export async function iniciarTemporada2027(
  onProgress?: (message: string) => void
): Promise<SeasonResetSummary> {
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const report = (msg: string) => {
    if (onProgress) onProgress(msg);
  };

  // 1. Borrar todas las predicciones (GPs + Anuales 2027) y resetear config de temporada
  report("1/5 • Eliminando predicciones y campeones anuales...");
  const [predsSnap, annualsSnap] = await Promise.all([
    getDocs(collection(db, "predicciones")),
    getDocs(collection(db, "predicciones_anuales_2027")),
  ]);
  const prediccionesEliminadas = await deleteRefsInBatches([
    ...predsSnap.docs.map((d) => d.ref),
    ...annualsSnap.docs.map((d) => d.ref),
  ]);
  const cfgBatch = writeBatch(db);
  cfgBatch.set(
    doc(db, "season_config", "2027"),
    {
      annualPredictionsLocked: false,
      pilotoCampeonOficial: null,
      escuderiaCampeonaOficial: null,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  await cfgBatch.commit();

  // 2. Borrar intentos/récords de minijuegos y trivias de 2026
  report("2/5 • Limpiando minijuegos, trivias y tablas semanales de 2026...");
  const minigameRefsToDelete: DocumentReference[] = [];

  const usersSnap = await getDocs(collection(db, "users"));
  for (const userDoc of usersSnap.docs) {
    const uid = userDoc.id;
    const [triviasSnap, intentosSnap, recordsSnap] = await Promise.all([
      getDocs(collection(db, "users", uid, "trivias")),
      getDocs(collection(db, "users", uid, "intentosVuelta")),
      getDocs(collection(db, "users", uid, "recordsVuelta")),
    ]);
    triviasSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));
    intentosSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));
    recordsSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));
  }

  // Tablas globales de Vuelta Rápida y Semáforo
  const [gpSnap, vrSemanalSnap, lbVrSnap, lbSemaforoSnap] = await Promise.all([
    getDocs(collection(db, "grand_prix")),
    getDocs(collection(db, "vuelta_rapida_semanal")),
    getDocs(collection(db, "leaderboard_vuelta_semanal")),
    getDocs(collection(db, "leaderboard_semaforo")),
  ]);

  const gpIdsToClean = new Set<string>(KNOWN_2026_GP_IDS);
  gpSnap.docs.forEach((d) => {
    if (d.id.endsWith("-2026")) gpIdsToClean.add(d.id);
  });
  vrSemanalSnap.docs.forEach((d) => {
    gpIdsToClean.add(d.id);
    minigameRefsToDelete.push(d.ref);
  });
  lbVrSnap.docs.forEach((d) => {
    gpIdsToClean.add(d.id);
    minigameRefsToDelete.push(d.ref);
  });
  lbSemaforoSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));

  for (const gpId of Array.from(gpIdsToClean)) {
    const [vrPartSnap, lbPartSnap] = await Promise.all([
      getDocs(collection(db, "vuelta_rapida_semanal", gpId, "participantes")),
      getDocs(collection(db, "leaderboard_vuelta_semanal", gpId, "participantes")),
    ]);
    vrPartSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));
    lbPartSnap.docs.forEach((d) => minigameRefsToDelete.push(d.ref));
  }

  const minijuegosEliminados = await deleteRefsInBatches(minigameRefsToDelete);

  // 3. Reemplazar GPs de 2026 por los 24 GPs oficiales de 2027
  report("3/5 • Reemplazando calendario 2026 por los 24 GPs de 2027...");
  const oldGpRefs = gpSnap.docs
    .filter((d) => d.id.endsWith("-2026"))
    .map((d) => d.ref);
  const grandPrixEliminados = await deleteRefsInBatches(oldGpRefs);

  const gpWriteBatch = writeBatch(db);
  INITIAL_GRAND_PRIX.forEach((gp) => {
    const ref = doc(db!, "grand_prix", gp.id);
    gpWriteBatch.set(ref, {
      ...gp,
      estado: "proximo",
      updatedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
    });
  });
  await gpWriteBatch.commit();
  const grandPrixCargados = INITIAL_GRAND_PRIX.length;

  // 4. Resetear contadores de temporada en `users` (sin tocar perfil, rol, auto ni históricos)
  report("4/5 • Reseteando puntajes e insignias de temporada de los usuarios...");
  let usuariosReseteados = 0;
  for (let i = 0; i < usersSnap.docs.length; i += BATCH_LIMIT) {
    const chunk = usersSnap.docs.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((userDoc) => {
      batch.set(
        userDoc.ref,
        {
          puntaje_global: 0,
          puntos_pronosticos_gp: 0,
          puntos_anuales_2027: 0,
          turbos_usados_2027: 0,
          puntosTotales: 0,
          puntos_totales: 0,
          puntosBase: 0,
          puntos_base: 0,
          puntosPrevios: 0,
          trivia_aciertos_2027: 0,
          trivia_gps_jugados_2027: 0,
          badges_progress: {},
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    });
    await batch.commit();
    usuariosReseteados += chunk.length;
  }

  // 5. Resetear contadores anuales en `drivers_stats` (conservando totales históricos)
  report("5/5 • Reseteando rendimiento anual en drivers_stats...");
  const statsSnap = await getDocs(collection(db, "drivers_stats"));
  let driversStatsReseteados = 0;
  for (let i = 0; i < statsSnap.docs.length; i += BATCH_LIMIT) {
    const chunk = statsSnap.docs.slice(i, i + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((statDoc, idx) => {
      const data = statDoc.data();
      const h2hQualy = data.h2h_qualy || {};
      const h2hCarrera = data.h2h_carrera || {};
      batch.set(
        statDoc.ref,
        {
          posicion_campeonato: i + idx + 1,
          puntos_campeonato: 0,
          victorias_anio: 0,
          dnfs_anio: 0,
          poles_anio: 0,
          veces_q1: 0,
          veces_q2: 0,
          veces_q3: 0,
          ultimas_carreras: [],
          h2h_qualy: {
            companero: h2hQualy.companero || "",
            companeroId: h2hQualy.companeroId || "",
            victorias: 0,
            derrotas: 0,
          },
          ...(data.h2h_carrera
            ? {
                h2h_carrera: {
                  companero: h2hCarrera.companero || "",
                  companeroId: h2hCarrera.companeroId || "",
                  victorias: 0,
                  derrotas: 0,
                },
              }
            : {}),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    });
    await batch.commit();
    driversStatsReseteados += chunk.length;
  }

  return {
    prediccionesEliminadas,
    minijuegosEliminados,
    grandPrixEliminados,
    grandPrixCargados,
    usuariosReseteados,
    driversStatsReseteados,
  };
}
