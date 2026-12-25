"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import {
  GrandPrix,
  MAX_TURBOS_PER_SEASON,
  RespuestasPrediccion,
  TurboField,
} from "@/types/f1";
import { useAuth } from "@/context/AuthContext";
import {
  getPrediccionUsuario,
  getPrediccionesPorUsuario,
  guardarPrediccion,
} from "@/lib/firebase/f1Service";
import {
  countUsedTurbos2027,
  isValidTurboField,
  normalizeDnfCount,
  normalizeDriverList,
  normalizeSafetyCar,
} from "@/lib/scoringEngine";

export interface WizardState {
  q3Grid: (string | null)[]; // Top 10 Qualy (índice 0 = P1 Pole, índice 9 = P10)
  p1: string | null;
  p2: string | null;
  p3: string | null;
  posicionColapinto: number | null; // 1..22 o 0 (DNF)
  dnfCount: number | null; // Número entero exacto >= 0
  vueltaRapidaId: string | null;
  pilotoDelDiaId: string | null;
  escuderiaId: string | null;
  safetyCar: boolean | null;
  turboField: TurboField | null;
  sprintPole: string | null;
  sprintP1: string | null;
  sprintP2: string | null;
  sprintP3: string | null;
}

const createInitialWizardState = (): WizardState => ({
  q3Grid: Array(10).fill(null),
  p1: null,
  p2: null,
  p3: null,
  posicionColapinto: 10,
  dnfCount: 2,
  vueltaRapidaId: null,
  pilotoDelDiaId: null,
  escuderiaId: null,
  safetyCar: null,
  turboField: null,
  sprintPole: null,
  sprintP1: null,
  sprintP2: null,
  sprintP3: null,
});

interface PredictionWizardContextType {
  activeGp: GrandPrix | null;
  isOpen: boolean;
  currentStep: number;
  totalSteps: number;
  state: WizardState;
  loadingExisting: boolean;
  submitting: boolean;
  submitError: string | null;
  isLockedByTime: boolean;
  minutesUntilLock: number | null;
  turbosUsedInOtherGps: number;
  turbosRemaining: number;
  canUseTurbo: boolean;
  openWizard: (gp: GrandPrix) => Promise<void>;
  closeWizard: () => void;
  goToStep: (step: number) => void;
  nextStep: () => void;
  prevStep: () => void;
  assignQ3Position: (positionIndex: number, driverId: string | null) => void;
  clearQ3Grid: () => void;
  assignRacePodium: (slot: "p1" | "p2" | "p3", driverId: string | null) => void;
  setPosicionColapinto: (pos: number | null) => void;
  setDnfCount: (count: number | null) => void;
  setVueltaRapidaId: (driverId: string | null) => void;
  setPilotoDelDiaId: (driverId: string | null) => void;
  setEscuderiaId: (teamId: string | null) => void;
  setSafetyCar: (val: boolean | null) => void;
  toggleTurboField: (field: TurboField) => void;
  assignSprintField: (
    slot: "sprintPole" | "sprintP1" | "sprintP2" | "sprintP3",
    driverId: string | null
  ) => void;
  canProceedCurrentStep: () => boolean;
  submitPrediction: () => Promise<boolean>;
}

const PredictionWizardContext = createContext<
  PredictionWizardContextType | undefined
>(undefined);

export const PredictionWizardProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { user } = useAuth();
  const [activeGp, setActiveGp] = useState<GrandPrix | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [state, setState] = useState<WizardState>(createInitialWizardState);
  const [loadingExisting, setLoadingExisting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [turbosUsedInOtherGps, setTurbosUsedInOtherGps] = useState(0);

  // Pasos 2027: 1 Qualy Top 10, 2 Carrera Principal + Colapa + DNF, 3 Carrera Especiales + SC, (4 Sprint si aplica)
  const totalSteps = activeGp?.isSprint ? 4 : 3;

  // Regla de cierre: cierra al arrancar Qualy (o Sprint Qualy si isSprint === true) — 60 min antes
  const qualyTimeMs = activeGp
    ? new Date(activeGp.qualyStartTime).getTime()
    : null;
  const nowMs = Date.now();
  const diffMinutes =
    qualyTimeMs && !isNaN(qualyTimeMs)
      ? Math.floor((qualyTimeMs - nowMs) / (1000 * 60))
      : null;
  const isLockedByTime =
    activeGp?.estado === "finalizado" ||
    activeGp?.estado === "cancelado" ||
    (diffMinutes !== null && diffMinutes < 60);

  const turbosUsedTotal =
    turbosUsedInOtherGps + (state.turboField ? 1 : 0);
  const turbosRemaining = Math.max(0, MAX_TURBOS_PER_SEASON - turbosUsedTotal);
  const canUseTurbo =
    !isLockedByTime &&
    (turbosUsedInOtherGps < MAX_TURBOS_PER_SEASON);

  const openWizard = useCallback(
    async (gp: GrandPrix) => {
      setActiveGp(gp);
      setCurrentStep(1);
      setState(createInitialWizardState());
      setSubmitError(null);
      setIsOpen(true);

      if (!user) return;
      try {
        setLoadingExisting(true);
        const [existing, allUserPreds] = await Promise.all([
          getPrediccionUsuario(user.uid, gp.id),
          getPrediccionesPorUsuario(user.uid),
        ]);

        const usedElsewhere = countUsedTurbos2027(allUserPreds, gp.id);
        setTurbosUsedInOtherGps(usedElsewhere);

        if (existing?.respuestas) {
          const r = existing.respuestas;
          const rawQ3 = normalizeDriverList(r.q3).slice(0, 10);
          const q3Slots: (string | null)[] = Array(10)
            .fill(null)
            .map((_, idx) => rawQ3[idx] || null);

          setState({
            q3Grid: q3Slots,
            p1: r.p1 || null,
            p2: r.p2 || null,
            p3: r.p3 || null,
            posicionColapinto:
              r.posicion_colapinto !== null &&
              r.posicion_colapinto !== undefined
                ? Number(r.posicion_colapinto)
                : 10,
            dnfCount: normalizeDnfCount(r.dnfCount ?? r.dnf) ?? 2,
            vueltaRapidaId: r.vuelta_rapida || null,
            pilotoDelDiaId: r.piloto_del_dia || null,
            escuderiaId: r.escuderia || null,
            safetyCar: normalizeSafetyCar(r.safetyCar),
            turboField: isValidTurboField(r.turboField) ? r.turboField : null,
            sprintPole: r.sprintPole || null,
            sprintP1: r.sprintP1 || null,
            sprintP2: r.sprintP2 || null,
            sprintP3: r.sprintP3 || null,
          });
        }
      } catch (err) {
        console.error("Error al cargar pronóstico previo en el Wizard:", err);
      } finally {
        setLoadingExisting(false);
      }
    },
    [user]
  );

  const closeWizard = useCallback(() => {
    setIsOpen(false);
    setActiveGp(null);
    setCurrentStep(1);
    setSubmitError(null);
  }, []);

  // Paso 1: Asignar posición exacta P1..P10 en Qualy Top 10
  const assignQ3Position = useCallback(
    (positionIndex: number, driverId: string | null) => {
      setState((prev) => {
        const nextGrid = [...prev.q3Grid];
        if (driverId) {
          for (let i = 0; i < nextGrid.length; i++) {
            if (nextGrid[i] === driverId) {
              nextGrid[i] = null;
            }
          }
        }
        nextGrid[positionIndex] = driverId;
        return { ...prev, q3Grid: nextGrid };
      });
    },
    []
  );

  const clearQ3Grid = useCallback(() => {
    setState((prev) => ({ ...prev, q3Grid: Array(10).fill(null) }));
  }, []);

  // Paso 2: Podio Carrera Principal (P1, P2, P3 mutuamente excluyentes)
  const assignRacePodium = useCallback(
    (slot: "p1" | "p2" | "p3", driverId: string | null) => {
      setState((prev) => {
        const next = { p1: prev.p1, p2: prev.p2, p3: prev.p3 };
        if (driverId) {
          if (next.p1 === driverId) next.p1 = null;
          if (next.p2 === driverId) next.p2 = null;
          if (next.p3 === driverId) next.p3 = null;
        }
        next[slot] = driverId;
        return { ...prev, ...next };
      });
    },
    []
  );

  const setPosicionColapinto = useCallback((pos: number | null) => {
    setState((prev) => ({ ...prev, posicionColapinto: pos }));
  }, []);

  const setDnfCount = useCallback((count: number | null) => {
    setState((prev) => ({
      ...prev,
      dnfCount:
        count === null || !Number.isFinite(count)
          ? null
          : Math.max(0, Math.min(22, Math.floor(count))),
    }));
  }, []);

  const setVueltaRapidaId = useCallback((driverId: string | null) => {
    setState((prev) => ({ ...prev, vueltaRapidaId: driverId }));
  }, []);

  const setPilotoDelDiaId = useCallback((driverId: string | null) => {
    setState((prev) => ({ ...prev, pilotoDelDiaId: driverId }));
  }, []);

  const setEscuderiaId = useCallback((teamId: string | null) => {
    setState((prev) => ({ ...prev, escuderiaId: teamId }));
  }, []);

  const setSafetyCar = useCallback((val: boolean | null) => {
    setState((prev) => ({ ...prev, safetyCar: val }));
  }, []);

  const toggleTurboField = useCallback(
    (field: TurboField) => {
      if (isLockedByTime) return;
      setState((prev) => {
        if (prev.turboField === field) {
          return { ...prev, turboField: null };
        }
        if (turbosUsedInOtherGps >= MAX_TURBOS_PER_SEASON) {
          return prev;
        }
        return { ...prev, turboField: field };
      });
    },
    [isLockedByTime, turbosUsedInOtherGps]
  );

  const assignSprintField = useCallback(
    (
      slot: "sprintPole" | "sprintP1" | "sprintP2" | "sprintP3",
      driverId: string | null
    ) => {
      setState((prev) => {
        const next = {
          sprintPole: prev.sprintPole,
          sprintP1: prev.sprintP1,
          sprintP2: prev.sprintP2,
          sprintP3: prev.sprintP3,
        };
        if (slot !== "sprintPole" && driverId) {
          if (next.sprintP1 === driverId) next.sprintP1 = null;
          if (next.sprintP2 === driverId) next.sprintP2 = null;
          if (next.sprintP3 === driverId) next.sprintP3 = null;
        }
        next[slot] = driverId;
        return { ...prev, ...next };
      });
    },
    []
  );

  const canProceedCurrentStep = useCallback((): boolean => {
    switch (currentStep) {
      case 1:
        return (
          state.q3Grid.length === 10 &&
          state.q3Grid.every((id) => Boolean(id))
        );
      case 2:
        return (
          Boolean(state.p1 && state.p2 && state.p3) &&
          state.posicionColapinto !== null &&
          state.posicionColapinto >= 0 &&
          state.posicionColapinto <= 22 &&
          state.dnfCount !== null &&
          state.dnfCount >= 0
        );
      case 3:
        return (
          Boolean(state.vueltaRapidaId) &&
          Boolean(state.pilotoDelDiaId) &&
          Boolean(state.escuderiaId) &&
          typeof state.safetyCar === "boolean"
        );
      case 4:
        if (!activeGp?.isSprint) return true;
        return Boolean(
          state.sprintPole &&
            state.sprintP1 &&
            state.sprintP2 &&
            state.sprintP3
        );
      default:
        return false;
    }
  }, [currentStep, state, activeGp]);

  const goToStep = useCallback(
    (step: number) => {
      if (step >= 1 && step <= totalSteps) {
        setCurrentStep(step);
      }
    },
    [totalSteps]
  );

  const nextStep = useCallback(() => {
    if (currentStep < totalSteps && canProceedCurrentStep()) {
      setCurrentStep((s) => s + 1);
    }
  }, [currentStep, totalSteps, canProceedCurrentStep]);

  const prevStep = useCallback(() => {
    if (currentStep > 1) {
      setCurrentStep((s) => s - 1);
    }
  }, [currentStep]);

  const submitPrediction = useCallback(async (): Promise<boolean> => {
    if (!user || !activeGp || isLockedByTime) return false;
    try {
      setSubmitting(true);
      setSubmitError(null);
      const q3Clean = state.q3Grid.filter(Boolean) as string[];
      const payload: RespuestasPrediccion = {
        q3: q3Clean,
        pole: q3Clean[0] || null,
        p1: state.p1,
        p2: state.p2,
        p3: state.p3,
        posicion_colapinto: state.posicionColapinto,
        dnfCount: state.dnfCount,
        dnf: state.dnfCount,
        vuelta_rapida: state.vueltaRapidaId,
        piloto_del_dia: state.pilotoDelDiaId,
        escuderia: state.escuderiaId,
        safetyCar: state.safetyCar,
        turboField: state.turboField,
      };

      if (activeGp.isSprint) {
        payload.sprintPole = state.sprintPole;
        payload.sprintP1 = state.sprintP1;
        payload.sprintP2 = state.sprintP2;
        payload.sprintP3 = state.sprintP3;
      }

      await guardarPrediccion(user.uid, activeGp.id, payload);
      return true;
    } catch (err: any) {
      console.error("Error al guardar predicción del Wizard:", err);
      setSubmitError(err?.message || "No se pudo guardar tu pronóstico.");
      return false;
    } finally {
      setSubmitting(false);
    }
  }, [user, activeGp, isLockedByTime, state]);

  return (
    <PredictionWizardContext.Provider
      value={{
        activeGp,
        isOpen,
        currentStep,
        totalSteps,
        state,
        loadingExisting,
        submitting,
        submitError,
        isLockedByTime,
        minutesUntilLock: diffMinutes,
        turbosUsedInOtherGps,
        turbosRemaining,
        canUseTurbo,
        openWizard,
        closeWizard,
        goToStep,
        nextStep,
        prevStep,
        assignQ3Position,
        clearQ3Grid,
        assignRacePodium,
        setPosicionColapinto,
        setDnfCount,
        setVueltaRapidaId,
        setPilotoDelDiaId,
        setEscuderiaId,
        setSafetyCar,
        toggleTurboField,
        assignSprintField,
        canProceedCurrentStep,
        submitPrediction,
      }}
    >
      {children}
    </PredictionWizardContext.Provider>
  );
};

export const usePredictionWizard = () => {
  const ctx = useContext(PredictionWizardContext);
  if (!ctx) {
    throw new Error(
      "usePredictionWizard debe usarse dentro de un PredictionWizardProvider"
    );
  }
  return ctx;
};
