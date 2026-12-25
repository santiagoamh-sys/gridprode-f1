"use client";

import React, { useState } from "react";
import { usePredictionWizard } from "@/context/PredictionWizardContext";
import { useF1Data } from "@/context/F1DataContext";
import { DriverGrid, DriverBadgeInfo } from "./DriverGrid";
import { CircuitTrackSilhouette } from "./CircuitTrackSilhouette";
import { SprintBadgeIcon } from "./SprintBadgeIcon";
import { GlassButton } from "./GlassButton";
import { getCircuitImageUrl } from "@/data/f1InitialData";
import { MAX_TURBOS_PER_SEASON, TURBO_FIELD_LABELS, TurboField } from "@/types/f1";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Check,
  Loader2,
  Lock,
  Zap,
  AlertTriangle,
  RotateCcw,
  Flag,
  Shield,
  Flame,
  Timer,
  Car,
} from "lucide-react";

export const PredictionWizardModal: React.FC = () => {
  const {
    activeGp,
    isOpen,
    currentStep,
    totalSteps,
    state,
    loadingExisting,
    submitting,
    submitError,
    isLockedByTime,
    turbosRemaining,
    canUseTurbo,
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
  } = usePredictionWizard();

  const { pilotos, escuderias, getPiloto, getEscuderia } = useF1Data();

  const [activeQ3Slot, setActiveQ3Slot] = useState<number>(0);
  const [activePodiumSlot, setActivePodiumSlot] = useState<"p1" | "p2" | "p3">("p1");
  const [activeSprintSlot, setActiveSprintSlot] = useState<
    "sprintPole" | "sprintP1" | "sprintP2" | "sprintP3"
  >("sprintPole");
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen || !activeGp) return null;

  const handleFinalSubmit = async () => {
    const ok = await submitPrediction();
    if (ok) {
      setSavedSuccess(true);
      setTimeout(() => {
        setSavedSuccess(false);
        closeWizard();
      }, 1200);
    }
  };

  const stepTitles: Record<number, { tag: string; title: string; subtitle: string }> = {
    1: {
      tag: "PASO 1 • QUALY TOP 10 (MÁX. 11 PTS)",
      title: "Orden exacto del Top 10 de Clasificación",
      subtitle:
        "1 pt por cada piloto en su posición exacta (P1 a P10) + 1 pt extra por acertar la Pole Position (P1).",
    },
    2: {
      tag: "PASO 2 • CARRERA PRINCIPAL (PODIO, COLAPA Y DNFs)",
      title: "Podio, Posición de Colapinto y Cantidad de DNFs",
      subtitle:
        "P1 (5 pts), P2 (3 pts), P3 (2 pts), Posición Colapa (2 pts) y Cantidad exacta de DNFs (1 pt). Podés activar ⚡ Turbo en 1 campo de Carrera.",
    },
    3: {
      tag: "PASO 3 • CARRERA ESPECIALES Y SAFETY CAR",
      title: "Vuelta Rápida, Piloto del Día, Escudería Top y Safety Car",
      subtitle:
        "Cada acierto suma 1 pt (4 pts en total). También elegibles para tu ⚡ Turbo del fin de semana.",
    },
    4: {
      tag: "PASO 4 • CARRERA SPRINT (MÁX. 7 PTS)",
      title: "Pole y Podio de la Sprint",
      subtitle:
        "Pole Sprint (1 pt), P1 Sprint (3 pts), P2 Sprint (2 pts) y P3 Sprint (1 pt).",
    },
  };

  const currentStepMeta = stepTitles[currentStep] || stepTitles[1];

  const q3Badges: Record<string, DriverBadgeInfo> = {};
  state.q3Grid.forEach((driverId, idx) => {
    if (driverId) {
      q3Badges[driverId] = {
        label: idx === 0 ? "P1 • POLE" : `P${idx + 1}`,
        bgClass: idx === 0 ? "bg-amber-400 text-black" : "bg-[#38BDF8] text-[#0B0D12]",
      };
    }
  });

  const podiumBadges: Record<string, DriverBadgeInfo> = {};
  if (state.p1) podiumBadges[state.p1] = { label: "🥇 P1 (5)", bgClass: "bg-amber-400 text-black" };
  if (state.p2) podiumBadges[state.p2] = { label: "🥈 P2 (3)", bgClass: "bg-slate-200 text-black" };
  if (state.p3) podiumBadges[state.p3] = { label: "🥉 P3 (2)", bgClass: "bg-amber-700 text-white" };

  const sprintBadges: Record<string, DriverBadgeInfo> = {};
  if (state.sprintP1) sprintBadges[state.sprintP1] = { label: "SPRINT P1", bgClass: "bg-amber-400 text-black" };
  if (state.sprintP2) sprintBadges[state.sprintP2] = { label: "SPRINT P2", bgClass: "bg-slate-200 text-black" };
  if (state.sprintP3) sprintBadges[state.sprintP3] = { label: "SPRINT P3", bgClass: "bg-amber-700 text-white" };
  if (state.sprintPole) {
    sprintBadges[state.sprintPole] = {
      label: sprintBadges[state.sprintPole]
        ? `POLE + ${sprintBadges[state.sprintPole].label}`
        : "⚡ POLE SPRINT",
      bgClass: "bg-[#E10600] text-white",
    };
  }

  const renderTurboButton = (field: TurboField) => {
    const isActive = state.turboField === field;
    const isDisabled = isLockedByTime || (!isActive && !canUseTurbo);
    return (
      <button
        type="button"
        disabled={isDisabled}
        onClick={(e) => {
          e.stopPropagation();
          toggleTurboField(field);
        }}
        title={
          isActive
            ? "Quitar Turbo de este campo"
            : isDisabled
            ? `Ya utilizaste tus ${MAX_TURBOS_PER_SEASON} Turbos de la temporada 2027`
            : "Activar Turbo (duplica puntos si acertás este campo)"
        }
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
          isActive
            ? "bg-amber-400 text-[#0B0D12] border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.45)]"
            : "bg-[#0B0D12] text-amber-300 border-amber-400/35 hover:bg-amber-400/15"
        }`}
      >
        <Zap className="w-3 h-3 fill-current" />
        <span>{isActive ? "TURBO 2x" : "Turbo"}</span>
      </button>
    );
  };

  const sortedPilotos = [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre));

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#0B0D12]/95 backdrop-blur-md overflow-hidden animate-in fade-in duration-200">
      {/* Cabecera fija con marca de agua SVG */}
      <div className="relative overflow-hidden border-b border-[#232A38] bg-[#141820] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 shrink-0">
        <div
          aria-hidden="true"
          className="absolute right-14 -top-4 opacity-[0.07] pointer-events-none w-32 h-32 flex items-center justify-center"
        >
          <CircuitTrackSilhouette
            silueta={getCircuitImageUrl(activeGp)}
            alt={activeGp.nombre}
            size="md"
            className="w-full h-full"
          />
        </div>

        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <span className="text-2xl shrink-0">{activeGp.bandera || "🏁"}</span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                {activeGp.nombre}
              </h2>
              {activeGp.isSprint && <SprintBadgeIcon />}
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 text-[10px] font-black tabular-nums">
                <Zap className="w-3 h-3 fill-current" />
                Turbos: {turbosRemaining}/{MAX_TURBOS_PER_SEASON}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {activeGp.circuito || activeGp.pais} &bull; Paso {currentStep} de {totalSteps}
            </p>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="hidden md:flex items-center gap-1.5">
            {Array.from({ length: totalSteps }).map((_, idx) => {
              const stepNum = idx + 1;
              const isCurrent = stepNum === currentStep;
              const isPast = stepNum < currentStep;
              return (
                <button
                  key={stepNum}
                  type="button"
                  onClick={() => goToStep(stepNum)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    isCurrent
                      ? "w-8 bg-emerald-400"
                      : isPast
                      ? "w-4 bg-emerald-500/50 hover:bg-emerald-400"
                      : "w-3 bg-[#232A38] hover:bg-slate-600"
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            onClick={closeWizard}
            className="w-8 h-8 rounded-xl bg-[#0B0D12] border border-[#232A38] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cuerpo scrolleable */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 max-w-6xl w-full mx-auto space-y-5">
        {isLockedByTime && (
          <div className="rounded-xl bg-[#E10600]/10 border border-[#E10600]/35 px-4 py-3 flex items-center gap-3 text-xs text-red-200">
            <Lock className="w-4 h-4 text-[#E10600] shrink-0" />
            <span>
              Las predicciones para este Gran Premio están cerradas (solo lectura).
            </span>
          </div>
        )}

        {submitError && (
          <div className="rounded-xl bg-[#E10600]/15 border border-[#E10600]/40 px-4 py-3 flex items-center gap-3 text-xs text-red-200">
            <AlertTriangle className="w-4 h-4 text-[#E10600] shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {loadingExisting ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
            <p className="text-xs font-semibold">Cargando tu pronóstico 2027...</p>
          </div>
        ) : savedSuccess ? (
          <div className="py-24 flex flex-col items-center justify-center gap-4 text-center">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400">
              <Check className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-black text-white">
              ¡Pronóstico 2027 Guardado!
            </h3>
            <p className="text-xs text-slate-400">
              Tus elecciones {state.turboField ? `(con ⚡ Turbo en ${TURBO_FIELD_LABELS[state.turboField]})` : ""} ya quedaron registradas.
            </p>
          </div>
        ) : (
          <>
            {/* Encabezado del paso */}
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-[#38BDF8]">
                  {currentStepMeta.tag}
                </span>
                <h3 className="text-base sm:text-lg font-black text-white">
                  {currentStepMeta.title}
                </h3>
                <p className="text-xs text-slate-400">{currentStepMeta.subtitle}</p>
              </div>
              {state.turboField && (currentStep === 2 || currentStep === 3) && (
                <div className="px-3 py-2 rounded-xl bg-amber-400/10 border border-amber-400/40 text-amber-300 text-xs font-bold flex items-center gap-2 shrink-0">
                  <Zap className="w-4 h-4 fill-current shrink-0" />
                  <span>Turbo activo: {TURBO_FIELD_LABELS[state.turboField]}</span>
                </div>
              )}
            </div>

            {/* ==================== PASO 1: QUALY TOP 10 ==================== */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-300 tabular-nums">
                    Casilleros completos:{" "}
                    <strong className="text-emerald-400">
                      {state.q3Grid.filter(Boolean).length}/10
                    </strong>{" "}
                    &bull; Seleccionando:{" "}
                    <strong className="text-amber-300">
                      {activeQ3Slot === 0 ? "P1 (POLE)" : `P${activeQ3Slot + 1}`}
                    </strong>
                  </span>
                  {!isLockedByTime && (
                    <button
                      type="button"
                      onClick={clearQ3Grid}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-400 hover:text-white px-3 py-1.5 rounded-xl bg-[#141820] border border-[#232A38] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Limpiar Top 10
                    </button>
                  )}
                </div>

                {/* 10 Casilleros P1..P10 */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {state.q3Grid.map((driverId, idx) => {
                    const p = getPiloto(driverId);
                    const isFocused = activeQ3Slot === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveQ3Slot(idx)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          isFocused
                            ? "bg-[#19202C] border-[#38BDF8] ring-1 ring-[#38BDF8]/50"
                            : driverId
                            ? "bg-[#141820] border-emerald-500/35"
                            : "bg-[#141820] border-[#232A38] hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-[10px] font-black font-mono uppercase ${
                              idx === 0 ? "text-amber-400" : "text-[#38BDF8]"
                            }`}
                          >
                            {idx === 0 ? "P1 • POLE (+2)" : `P${idx + 1} (+1)`}
                          </span>
                          {driverId && !isLockedByTime && (
                            <span
                              onClick={(e) => {
                                e.stopPropagation();
                                assignQ3Position(idx, null);
                              }}
                              className="text-slate-500 hover:text-red-400 text-[10px] font-bold px-1"
                            >
                              ✕
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-black text-white truncate mt-1">
                          {p ? `${p.id} • ${p.nombre.split(" ").pop()}` : "Elegir piloto..."}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <DriverGrid
                  compact
                  selectable={!isLockedByTime}
                  selectedDriverIds={state.q3Grid.filter(Boolean) as string[]}
                  driverBadges={q3Badges}
                  onSelectDriver={(driver) => {
                    if (isLockedByTime) return;
                    assignQ3Position(activeQ3Slot, driver.id);
                    const nextEmpty = state.q3Grid.findIndex(
                      (id, i) => i > activeQ3Slot && !id
                    );
                    if (nextEmpty !== -1) {
                      setActiveQ3Slot(nextEmpty);
                    } else if (activeQ3Slot < 9) {
                      setActiveQ3Slot(activeQ3Slot + 1);
                    }
                  }}
                />
              </div>
            )}

            {/* ==================== PASO 2: PODIO + COLAPA + DNFs ==================== */}
            {currentStep === 2 && (
              <div className="space-y-5">
                {/* Podio P1 / P2 / P3 con Turbo */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {(
                    [
                      { key: "p1" as const, label: "🥇 P1 Ganador", pts: "5 pts", val: state.p1 },
                      { key: "p2" as const, label: "🥈 P2 Segundo", pts: "3 pts", val: state.p2 },
                      { key: "p3" as const, label: "🥉 P3 Tercero", pts: "2 pts", val: state.p3 },
                    ] as const
                  ).map((slot) => {
                    const p = getPiloto(slot.val);
                    const isFocused = activePodiumSlot === slot.key;
                    return (
                      <div
                        key={slot.key}
                        onClick={() => setActivePodiumSlot(slot.key)}
                        className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          isFocused
                            ? "bg-[#19202C] border-emerald-400"
                            : "bg-[#141820] border-[#232A38] hover:border-slate-600"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-xs font-black text-white">
                            {slot.label}{" "}
                            <span className="text-emerald-400 font-mono text-[10px]">
                              ({slot.pts})
                            </span>
                          </span>
                          {renderTurboButton(slot.key)}
                        </div>
                        <p className="text-sm font-black text-slate-200 truncate">
                          {p ? `${p.nombre} (${p.id})` : "Tocá un piloto abajo..."}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <DriverGrid
                  compact
                  selectable={!isLockedByTime}
                  selectedDriverIds={[state.p1, state.p2, state.p3].filter(Boolean) as string[]}
                  driverBadges={podiumBadges}
                  onSelectDriver={(driver) => {
                    if (isLockedByTime) return;
                    assignRacePodium(activePodiumSlot, driver.id);
                    if (activePodiumSlot === "p1") setActivePodiumSlot("p2");
                    else if (activePodiumSlot === "p2") setActivePodiumSlot("p3");
                  }}
                />

                {/* Posición Colapa + Cantidad exacta de DNFs */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Posición Colapa */}
                  <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Flag className="w-4 h-4 text-[#38BDF8]" />
                        <span className="text-xs font-black uppercase text-white">
                          Posición Colapa{" "}
                          <span className="text-emerald-400 font-mono">(2 pts)</span>
                        </span>
                      </div>
                      {renderTurboButton("colapa")}
                    </div>
                    <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5">
                      {[...Array.from({ length: 22 }, (_, i) => i + 1), 0].map((pos) => {
                        const active = state.posicionColapinto === pos;
                        return (
                          <button
                            key={pos}
                            type="button"
                            disabled={isLockedByTime}
                            onClick={() => setPosicionColapinto(pos)}
                            className={`py-2 rounded-lg text-xs font-black font-mono border transition-all cursor-pointer ${
                              active
                                ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                                : "bg-[#0B0D12] text-slate-300 border-[#232A38] hover:border-slate-500"
                            }`}
                          >
                            {pos === 0 ? "DNF" : `P${pos}`}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cantidad exacta de DNFs (Número Entero) */}
                  <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-black uppercase text-white">
                          Cantidad exacta de DNFs{" "}
                          <span className="text-emerald-400 font-mono">(1 pt)</span>
                        </span>
                      </div>
                      {renderTurboButton("dnfCount")}
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Número entero exacto de autos que abandonan la carrera (0 a 22).
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={isLockedByTime}
                          onClick={() => setDnfCount(n)}
                          className={`w-10 h-10 rounded-xl font-mono text-sm font-black border transition-all cursor-pointer ${
                            state.dnfCount === n
                              ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                              : "bg-[#0B0D12] text-slate-300 border-[#232A38] hover:border-slate-500"
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={0}
                        max={22}
                        step={1}
                        disabled={isLockedByTime}
                        value={state.dnfCount ?? ""}
                        onChange={(e) =>
                          setDnfCount(
                            e.target.value === "" ? null : Number(e.target.value)
                          )
                        }
                        className="w-20 h-10 px-3 rounded-xl bg-[#0B0D12] border border-[#232A38] text-white font-mono text-sm font-black text-center focus:outline-none focus:border-[#38BDF8]"
                        placeholder="Otro"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PASO 3: VR, DOTD, ESCUDERÍA Y SAFETY CAR ==================== */}
            {currentStep === 3 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Vuelta Rápida */}
                <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Timer className="w-4 h-4 text-purple-400" />
                      <span className="text-xs font-black uppercase text-white">
                        Vuelta Rápida <span className="text-emerald-400 font-mono">(1 pt)</span>
                      </span>
                    </div>
                    {renderTurboButton("vueltaRapida")}
                  </div>
                  <select
                    disabled={isLockedByTime}
                    value={state.vueltaRapidaId || ""}
                    onChange={(e) => setVueltaRapidaId(e.target.value || null)}
                    className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]"
                  >
                    <option value="">-- Elegir piloto --</option>
                    {sortedPilotos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Piloto del Día (DOTD) */}
                <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Flame className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-black uppercase text-white">
                        Piloto del Día (DOTD){" "}
                        <span className="text-emerald-400 font-mono">(1 pt)</span>
                      </span>
                    </div>
                    {renderTurboButton("dotd")}
                  </div>
                  <select
                    disabled={isLockedByTime}
                    value={state.pilotoDelDiaId || ""}
                    onChange={(e) => setPilotoDelDiaId(e.target.value || null)}
                    className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]"
                  >
                    <option value="">-- Elegir piloto --</option>
                    {sortedPilotos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Escudería que más puntos suma */}
                <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#38BDF8]" />
                      <span className="text-xs font-black uppercase text-white">
                        Escudería que más suma{" "}
                        <span className="text-emerald-400 font-mono">(1 pt)</span>
                      </span>
                    </div>
                    {renderTurboButton("escuderiaTop")}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {escuderias.map((e) => {
                      const active = state.escuderiaId === e.id;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          disabled={isLockedByTime}
                          onClick={() => setEscuderiaId(e.id)}
                          className={`px-3 py-2 rounded-xl border text-left flex items-center gap-2 text-xs font-bold transition-all cursor-pointer ${
                            active
                              ? "bg-[#19202C] border-emerald-400 text-white"
                              : "bg-[#0B0D12] border-[#232A38] text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: e.color_hex }}
                          />
                          <span className="truncate">{e.nombre}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Safety Car (Sí / No) */}
                <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Car className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-black uppercase text-white">
                        ¿Hay Safety Car en Carrera?{" "}
                        <span className="text-emerald-400 font-mono">(1 pt)</span>
                      </span>
                    </div>
                    {renderTurboButton("safetyCar")}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Predice si saldrá el Safety Car físico durante la carrera principal.
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      disabled={isLockedByTime}
                      onClick={() => setSafetyCar(true)}
                      className={`py-4 rounded-xl border text-sm font-black uppercase tracking-wider transition-all cursor-pointer ${
                        state.safetyCar === true
                          ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                          : "bg-[#0B0D12] text-slate-300 border-[#232A38] hover:border-slate-500"
                      }`}
                    >
                      Sí, habrá SC
                    </button>
                    <button
                      type="button"
                      disabled={isLockedByTime}
                      onClick={() => setSafetyCar(false)}
                      className={`py-4 rounded-xl border text-sm font-black uppercase tracking-wider transition-all cursor-pointer ${
                        state.safetyCar === false
                          ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                          : "bg-[#0B0D12] text-slate-300 border-[#232A38] hover:border-slate-500"
                      }`}
                    >
                      No habrá SC
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* ==================== PASO 4: SPRINT (CONDICIONAL) ==================== */}
            {currentStep === 4 && activeGp.isSprint && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(
                    [
                      { key: "sprintPole" as const, label: "⚡ Pole Sprint (1 pt)", val: state.sprintPole },
                      { key: "sprintP1" as const, label: "🥇 P1 Sprint (3 pts)", val: state.sprintP1 },
                      { key: "sprintP2" as const, label: "🥈 P2 Sprint (2 pts)", val: state.sprintP2 },
                      { key: "sprintP3" as const, label: "🥉 P3 Sprint (1 pt)", val: state.sprintP3 },
                    ] as const
                  ).map((slot) => {
                    const p = getPiloto(slot.val);
                    const isFocused = activeSprintSlot === slot.key;
                    return (
                      <button
                        key={slot.key}
                        type="button"
                        onClick={() => setActiveSprintSlot(slot.key)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isFocused
                            ? "bg-[#19202C] border-amber-400"
                            : "bg-[#141820] border-[#232A38]"
                        }`}
                      >
                        <span className="text-[10px] font-black uppercase text-amber-300 block">
                          {slot.label}
                        </span>
                        <p className="text-xs font-black text-white truncate mt-1">
                          {p ? `${p.id} • ${p.nombre.split(" ").pop()}` : "Elegir..."}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <DriverGrid
                  compact
                  selectable={!isLockedByTime}
                  selectedDriverIds={
                    [state.sprintPole, state.sprintP1, state.sprintP2, state.sprintP3].filter(
                      Boolean
                    ) as string[]
                  }
                  driverBadges={sprintBadges}
                  onSelectDriver={(driver) => {
                    if (isLockedByTime) return;
                    assignSprintField(activeSprintSlot, driver.id);
                    if (activeSprintSlot === "sprintPole") setActiveSprintSlot("sprintP1");
                    else if (activeSprintSlot === "sprintP1") setActiveSprintSlot("sprintP2");
                    else if (activeSprintSlot === "sprintP2") setActiveSprintSlot("sprintP3");
                  }}
                />
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer fijo */}
      {!loadingExisting && !savedSuccess && (
        <div className="border-t border-[#232A38] bg-[#141820] px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <GlassButton
            type="button"
            variant="subtle"
            size="sm"
            onClick={currentStep === 1 ? closeWizard : prevStep}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{currentStep === 1 ? "Cancelar" : "Anterior"}</span>
          </GlassButton>

          <div className="flex items-center gap-2.5">
            {currentStep < totalSteps ? (
              <GlassButton
                type="button"
                variant="cyan"
                size="md"
                disabled={!canProceedCurrentStep()}
                onClick={nextStep}
              >
                <span>Siguiente</span>
                <ChevronRight className="w-4 h-4" />
              </GlassButton>
            ) : (
              <GlassButton
                type="button"
                variant="emerald"
                size="md"
                disabled={isLockedByTime || submitting || !canProceedCurrentStep()}
                onClick={handleFinalSubmit}
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>{submitting ? "Guardando..." : "Guardar Pronóstico"}</span>
              </GlassButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PredictionWizardModal;
