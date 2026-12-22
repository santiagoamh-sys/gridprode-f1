"use client";

import React from "react";
import { useF1Data } from "@/context/F1DataContext";
import {
  iniciarTemporada2027,
  SeasonResetSummary,
} from "@/lib/firebase/seasonResetService";
import {
  Database,
  Loader2,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  RefreshCw,
  X,
} from "lucide-react";

const CONFIRM_PHRASE = "TEMPORADA 2027";

export const AdminSeedCard: React.FC = () => {
  const { escuderias, pilotos, isSeeding, seedStatus, seedFirestore, refreshData } =
    useF1Data();
  const [isTriviaSyncing, setIsTriviaSyncing] = React.useState(false);
  const [triviaStatus, setTriviaStatus] = React.useState<string | null>(null);

  // Estado para el reseteo seguro de Temporada 2027 (doble confirmación)
  const [showResetModal, setShowResetModal] = React.useState(false);
  const [confirmStep, setConfirmStep] = React.useState<1 | 2>(1);
  const [confirmInput, setConfirmInput] = React.useState("");
  const [isResettingSeason, setIsResettingSeason] = React.useState(false);
  const [resetProgress, setResetProgress] = React.useState<string | null>(null);
  const [resetSummary, setResetSummary] = React.useState<SeasonResetSummary | null>(
    null
  );
  const [resetError, setResetError] = React.useState<string | null>(null);

  const handlePublishTrivia = async () => {
    try {
      setIsTriviaSyncing(true);
      setTriviaStatus(null);
      const { resetAndPublishTrivia } = await import("@/lib/firebase/triviaService");
      await resetAndPublishTrivia(undefined, true);
      setTriviaStatus(
        "¡Trivia de México activada exitosamente en Firestore para todos los usuarios!"
      );
    } catch (err: any) {
      console.error("Error al publicar trivia:", err);
      setTriviaStatus(err.message || "Error al publicar trivia en Firestore.");
    } finally {
      setIsTriviaSyncing(false);
    }
  };

  const openResetModal = () => {
    setConfirmStep(1);
    setConfirmInput("");
    setResetError(null);
    setResetProgress(null);
    setShowResetModal(true);
  };

  const closeResetModal = () => {
    if (isResettingSeason) return;
    setShowResetModal(false);
    setConfirmStep(1);
    setConfirmInput("");
  };

  const handleConfirmReset2027 = async () => {
    if (confirmInput.trim().toUpperCase() !== CONFIRM_PHRASE) return;
    try {
      setIsResettingSeason(true);
      setResetError(null);
      setResetSummary(null);
      const summary = await iniciarTemporada2027((msg) => setResetProgress(msg));
      setResetSummary(summary);
      setResetProgress("Refrescando calendario y datos en la app...");
      await refreshData();
      setShowResetModal(false);
      setConfirmStep(1);
      setConfirmInput("");
    } catch (err: any) {
      console.error("Error al iniciar Temporada 2027:", err);
      setResetError(
        err?.message ||
          "Ocurrió un error al ejecutar el reseteo de Temporada 2027 en Firestore."
      );
    } finally {
      setIsResettingSeason(false);
      setResetProgress(null);
    }
  };

  return (
    <div className="rounded-2xl bg-gradient-to-b from-amber-950/25 via-[#131722]/90 to-[#10141e] border border-amber-500/40 p-6 shadow-xl relative overflow-hidden backdrop-blur space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-amber-500/20">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
            <span className="text-[11px] font-bold text-amber-400 uppercase tracking-wider">
              Herramienta de Administración
            </span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-white">
            Popular Listas Maestras y Minijuegos en Firestore
          </h3>
          <p className="text-xs text-zinc-400 max-w-xl">
            Inserta las 11 escuderías, los 22 pilotos oficiales y el calendario 2027, o reactiva la Trivia Semanal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handlePublishTrivia}
            disabled={isTriviaSyncing || isResettingSeason}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-50 transition-all shadow-[0_0_20px_rgba(245,158,11,0.25)] cursor-pointer"
          >
            {isTriviaSyncing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <ShieldCheck className="w-4 h-4" />
            )}
            <span>{isTriviaSyncing ? "Activando..." : "Reactivar Trivia México"}</span>
          </button>

          <button
            onClick={seedFirestore}
            disabled={isSeeding || isResettingSeason}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-black bg-amber-400 hover:bg-amber-300 disabled:opacity-50 transition-all shadow-[0_0_20px_rgba(245,158,11,0.3)] cursor-pointer"
          >
            {isSeeding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            <span>{isSeeding ? "Populando..." : "Popular en Firestore"}</span>
          </button>
        </div>
      </div>

      {/* Sección dedicada: Transición a Temporada 2027 */}
      <div className="rounded-xl bg-red-950/25 border border-red-500/40 p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span className="text-[11px] font-black uppercase tracking-wider text-red-300">
              Transición de Temporada • Acción Irreversible
            </span>
          </div>
          <h4 className="text-sm sm:text-base font-black text-white">
            Iniciar Temporada 2027 (Calendario de 24 GPs)
          </h4>
          <p className="text-xs text-zinc-300 max-w-2xl leading-relaxed">
            Elimina predicciones y minijuegos de 2026, reemplaza los GPs{" "}
            <code className="font-mono text-red-200">*-2026</code> por los 24 GPs de
            2027 y reinicia en <code className="font-mono text-white">0</code> los
            contadores de temporada de <code className="font-mono text-white">users</code>{" "}
            y <code className="font-mono text-white">drivers_stats</code>.{" "}
            <strong className="text-emerald-300">
              Conserva intactos perfiles, roles, históricos y toda la colección{" "}
              <code className="font-mono">pilotos</code>.
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={openResetModal}
          disabled={isResettingSeason || isSeeding}
          className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-[#E10600] to-red-700 hover:from-red-500 hover:to-red-600 disabled:opacity-50 transition-all shadow-[0_0_20px_rgba(225,6,0,0.35)] cursor-pointer shrink-0"
        >
          {isResettingSeason ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
          <span>🔄 Iniciar Temporada 2027 (Resetear Puntajes y Cargar Calendario)</span>
        </button>
      </div>

      {resetSummary && (
        <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 space-y-1.5">
          <div className="flex items-center gap-2 font-black text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>¡Temporada 2027 iniciada correctamente en Firestore!</span>
          </div>
          <ul className="list-disc list-inside space-y-0.5 text-emerald-100/90">
            <li>Predicciones eliminadas: {resetSummary.prediccionesEliminadas}</li>
            <li>Registros de minijuegos/trivias eliminados: {resetSummary.minijuegosEliminados}</li>
            <li>
              Grandes Premios: {resetSummary.grandPrixEliminados} viejos eliminados →{" "}
              {resetSummary.grandPrixCargados} nuevos de 2027 cargados
            </li>
            <li>Usuarios reseteados a 0 (perfiles y roles intactos): {resetSummary.usuariosReseteados}</li>
            <li>
              Estadísticas anuales en <code className="font-mono">drivers_stats</code> reseteadas:{" "}
              {resetSummary.driversStatsReseteados} (colección <code className="font-mono">pilotos</code> intacta)
            </li>
          </ul>
        </div>
      )}

      {resetError && !showResetModal && (
        <div className="p-3 rounded-xl bg-red-950/50 border border-red-500/40 text-xs text-red-200 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
          <span>{resetError}</span>
        </div>
      )}

      {triviaStatus && (
        <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-300 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>{triviaStatus}</span>
        </div>
      )}

      {seedStatus && (
        <div className="p-3 rounded-xl bg-black/40 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{seedStatus}</span>
        </div>
      )}

      {/* Resumen del Dataset en Memoria / Frontend State */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
        <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
          <p className="text-[10px] text-zinc-400 uppercase font-semibold">
            Escuderías Cargadas
          </p>
          <p className="text-xl font-black text-white">{escuderias.length}</p>
        </div>

        <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
          <p className="text-[10px] text-zinc-400 uppercase font-semibold">
            Pilotos Cargados
          </p>
          <p className="text-xl font-black text-white">{pilotos.length}</p>
        </div>

        <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
          <p className="text-[10px] text-zinc-400 uppercase font-semibold">
            Colección Carreras
          </p>
          <p className="text-xl font-black text-amber-400">grand_prix</p>
        </div>

        <div className="bg-black/40 border border-white/5 p-3 rounded-xl">
          <p className="text-[10px] text-zinc-400 uppercase font-semibold">
            Colección Predicciones
          </p>
          <p className="text-xl font-black text-red-400">predicciones</p>
        </div>
      </div>

      {/* Modal de Doble Confirmación para Iniciar Temporada 2027 */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl bg-[#161822] border border-red-500/50 p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-red-400">
                    Confirmación {confirmStep} de 2
                  </span>
                  <h3 className="text-base font-black text-white">
                    Iniciar Temporada 2027
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                disabled={isResettingSeason}
                className="text-zinc-400 hover:text-white p-1 rounded-lg disabled:opacity-40 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmStep === 1 ? (
              <div className="space-y-4 text-xs text-zinc-300 leading-relaxed">
                <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/40 text-amber-200 font-semibold">
                  ⚠️ Recomendación: Antes de continuar, exportá un backup de Firestore
                  desde la Consola de Firebase. Esta operación no tiene papelera.
                </div>

                <div className="space-y-2">
                  <p className="font-bold text-red-300 uppercase text-[11px]">
                    Se va a eliminar de forma permanente:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-zinc-300">
                    <li>Todos los documentos de <code className="font-mono text-white">predicciones</code>.</li>
                    <li>
                      Intentos, récords y tablas de minijuegos/trivias de 2026 (
                      <code className="font-mono text-white">trivias</code>,{" "}
                      <code className="font-mono text-white">intentosVuelta</code>,{" "}
                      <code className="font-mono text-white">recordsVuelta</code>,{" "}
                      <code className="font-mono text-white">vuelta_rapida_semanal</code>,{" "}
                      <code className="font-mono text-white">leaderboard_vuelta_semanal</code>,{" "}
                      <code className="font-mono text-white">leaderboard_semaforo</code>).
                    </li>
                    <li>
                      Todos los Grandes Premios viejos (<code className="font-mono text-white">*-2026</code>) en{" "}
                      <code className="font-mono text-white">grand_prix</code>.
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <p className="font-bold text-amber-300 uppercase text-[11px]">
                    Se va a resetear / cargar:
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-zinc-300">
                    <li>Se cargarán los 24 Grandes Premios de 2027 en estado <code className="font-mono text-white">proximo</code>.</li>
                    <li>
                      En <code className="font-mono text-white">users</code>: puntos de temporada a{" "}
                      <code className="font-mono text-white">0</code> y{" "}
                      <code className="font-mono text-white">badges_progress</code> a{" "}
                      <code className="font-mono text-white">{"{}"}</code>.
                    </li>
                    <li>
                      En <code className="font-mono text-white">drivers_stats</code>: puntos y métricas del año a{" "}
                      <code className="font-mono text-white">0</code> (totales históricos preservados).
                    </li>
                  </ul>
                </div>

                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200">
                  <strong className="text-emerald-300">Se conserva 100% intacto:</strong>{" "}
                  la colección <code className="font-mono">pilotos</code> (estadísticas históricas acumulables),{" "}
                  <code className="font-mono">escuderias</code>, perfiles/roles/autos de usuarios, puntos históricos y{" "}
                  <code className="font-mono">vueltasPerfectas</code>.
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeResetModal}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-300 bg-white/5 hover:bg-white/10 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmStep(2)}
                    className="px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-[#E10600] hover:bg-red-500 cursor-pointer"
                  >
                    Entiendo, continuar al paso 2
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-xs text-zinc-300">
                <p>
                  Para confirmar el reseteo y cargar la Temporada 2027, escribí{" "}
                  <code className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-200 font-mono font-black">
                    {CONFIRM_PHRASE}
                  </code>{" "}
                  en el campo de abajo:
                </p>

                <input
                  type="text"
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  disabled={isResettingSeason}
                  placeholder={CONFIRM_PHRASE}
                  autoFocus
                  className="w-full rounded-xl bg-[#0D0F16] border border-red-500/40 px-3.5 py-2.5 text-sm font-mono font-bold text-white focus:outline-none focus:border-red-400"
                />

                {resetProgress && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>{resetProgress}</span>
                  </div>
                )}

                {resetError && (
                  <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                    <span>{resetError}</span>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setConfirmStep(1)}
                    disabled={isResettingSeason}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-zinc-400 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    ← Volver
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closeResetModal}
                      disabled={isResettingSeason}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-zinc-300 bg-white/5 hover:bg-white/10 disabled:opacity-40 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmReset2027}
                      disabled={
                        isResettingSeason ||
                        confirmInput.trim().toUpperCase() !== CONFIRM_PHRASE
                      }
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-[#E10600] hover:bg-red-500 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {isResettingSeason ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>
                        {isResettingSeason
                          ? "Ejecutando reseteo..."
                          : "Confirmar y Ejecutar"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
