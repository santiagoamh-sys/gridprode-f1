import {
  doc,
  getDoc,
  setDoc,
  collection,
  query,
  where,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./config";

export interface ManualPredictionResult {
  success: boolean;
  message: string;
  docId: string;
  userDisplayName?: string;
  clonedStructureFound: boolean;
  hamiltonDriverId: string;
}

/**
 * Carga de forma manual la predicción enviada por WhatsApp para el GP de Las Vegas
 * por el usuario con ID 5wiTxzUN1abFD8nOKri7da0TiSR2.
 */
export async function cargarPrediccionManualLasVegas(): Promise<ManualPredictionResult> {
  if (!db) {
    throw new Error("Firestore no está inicializado.");
  }

  const USER_ID = "5wiTxzUN1abFD8nOKri7da0TiSR2";
  const GP_ID = "gp-las-vegas-2026";
  const DOC_ID = `${USER_ID}_${GP_ID}`;

  // 1. Determinar el driverId oficial de Lewis Hamilton en la colección pilotos (HAM o LEW)
  let hamiltonDriverId = "HAM";
  try {
    const hamDoc = await getDoc(doc(db, "pilotos", "HAM"));
    if (hamDoc.exists()) {
      hamiltonDriverId = "HAM";
    } else {
      const lewDoc = await getDoc(doc(db, "pilotos", "LEW"));
      if (lewDoc.exists()) {
        hamiltonDriverId = "LEW";
      }
    }
  } catch (err) {
    console.warn("No se pudo verificar colección pilotos para Hamilton, usando 'HAM':", err);
    hamiltonDriverId = "HAM";
  }

  // 2. Intentar leer un documento existente de gp-las-vegas-2026 en 'predicciones' para clonar/verificar estructura exacta
  let clonedStructureFound = false;
  let referenceTemplate: any = null;
  try {
    const q = query(
      collection(db, "predicciones"),
      where("grand_prix_id", "==", GP_ID),
      limit(1)
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      clonedStructureFound = true;
      referenceTemplate = snap.docs[0].data();
      console.log("Estructura de referencia encontrada en predicciones:", snap.docs[0].id, referenceTemplate);
    }
  } catch (err) {
    console.warn("No se pudo consultar documento existente de gp-las-vegas-2026:", err);
  }

  // 3. Obtener nombre o email del usuario si existe en users/{USER_ID}
  let userDisplayName = USER_ID;
  try {
    const userDoc = await getDoc(doc(db, "users", USER_ID));
    if (userDoc.exists()) {
      const uData = userDoc.data();
      userDisplayName = uData.nombre || uData.displayName || uData.email || USER_ID;
    }
  } catch (err) {
    console.warn("No se pudo obtener información del usuario:", err);
  }

  // 4. Preparar respuestas con datos exactos solicitados
  const respuestas = {
    q1: ["ALB", "CAM", "PER", "ALO", "STR", "BOT"],
    q2: ["LIN", "PIA", "SAI", "HUL", "BEA", "BOR"],
    q3: ["RUS", "ANT", "NOR", "LEC", "VER", hamiltonDriverId, "LAW", "COL", "GAS", "HAD"],
    pole: "RUS", // Russell P1 en Q3
    p1: "RUS",
    p2: "NOR",
    p3: "ANT",
    escuderia: "MER",
    dnf: 4, // como number
    posicion_colapinto: 22, // como number
    piloto_del_dia: "SAI",
  };

  // 5. Verificar si ya existe este documento para respetar createdAt original
  const predDocRef = doc(db, "predicciones", DOC_ID);
  const existingDocSnap = await getDoc(predDocRef);
  const existingData = existingDocSnap.exists() ? existingDocSnap.data() : null;

  const docPayload: Record<string, any> = {
    id: DOC_ID,
    usuario_id: USER_ID,
    userId: USER_ID,
    grand_prix_id: GP_ID,
    respuestas,
    updatedAt: serverTimestamp(),
  };

  if (existingData?.createdAt) {
    docPayload.createdAt = existingData.createdAt;
  } else {
    docPayload.createdAt = serverTimestamp();
  }

  // Si la plantilla de referencia tenía campos adicionales estándar, respetarlos sin pisar los nuestros
  if (referenceTemplate) {
    Object.keys(referenceTemplate).forEach((key) => {
      if (
        key !== "id" &&
        key !== "usuario_id" &&
        key !== "userId" &&
        key !== "grand_prix_id" &&
        key !== "respuestas" &&
        key !== "puntos_totales" &&
        key !== "desglose_puntos" &&
        key !== "bonus_vuelta_rapida" &&
        key !== "calculadoAt" &&
        key !== "createdAt" &&
        key !== "updatedAt"
      ) {
        if (docPayload[key] === undefined) {
          docPayload[key] = referenceTemplate[key];
        }
      }
    });
  }

  // 6. Guardar en Firestore con setDoc y merge: true
  await setDoc(predDocRef, docPayload, { merge: true });

  return {
    success: true,
    message: `Predicción guardada exitosamente para ${userDisplayName} (${DOC_ID}) con Hamilton=${hamiltonDriverId}.`,
    docId: DOC_ID,
    userDisplayName,
    clonedStructureFound,
    hamiltonDriverId,
  };
}
