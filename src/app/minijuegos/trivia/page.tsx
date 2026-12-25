"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useF1Data } from "@/context/F1DataContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar, isEmailInInitialAdmins } from "@/components/Navbar";
import { GlassButton } from "@/components/GlassButton";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { getActiveMinigameGp } from "@/utils/minigameSchedule";
import {
  TriviaConfig,
  TriviaQuestion,
  DEFAULT_MEXICO_TRIVIA,
} from "@/data/triviaData";
import {
  getActiveTrivia,
  checkUserTriviaStatus,
  saveUserTriviaResult,
  resetAndPublishTrivia,
  getTop3Trivia2027,
  TriviaTop3Entry,
} from "@/lib/firebase/triviaService";
import {
  Brain,
  ArrowLeft,
  Clock,
  Trophy,
  Medal,
  CheckCircle2,
  XCircle,
  Gamepad2,
  Sparkles,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Flag,
} from "lucide-react";

const QUESTION_TIME_MS = 15000; // 15 segundos por pregunta
const TICK_INTERVAL_MS = 100;

export default function TriviaGamePage() {
  const { user, profile, loading: authLoading } = useAuth();
  const { allGrandPrixList, grandPrixList } = useF1Data();
  const isAdmin =
    isEmailInInitialAdmins(user?.email) || profile?.role === "Administrador";

  // GP activo de la Temporada 2027 (primer GP no finalizado ordenado por ronda)
  const activeGp = React.useMemo(
    () =>
      getActiveMinigameGp(
        allGrandPrixList && allGrandPrixList.length > 0
          ? allGrandPrixList
          : grandPrixList
      ),
    [allGrandPrixList, grandPrixList]
  );

  // Configuración de Trivia activa (GP activo 2027)
  const [triviaConfig, setTriviaConfig] =
    useState<TriviaConfig>(DEFAULT_MEXICO_TRIVIA);
  const [top3Trivia, setTop3Trivia] = useState<TriviaTop3Entry[]>([]);
  const [loadingTop3, setLoadingTop3] = useState<boolean>(true);

  // Estados de verificación y bloqueo en Firestore
  const [checkingStatus, setCheckingStatus] = useState<boolean>(true);
  const [hasPlayed, setHasPlayed] = useState<boolean>(false);
  const [previousScore, setPreviousScore] = useState<number | null>(null);
  const [isSavingResult, setIsSavingResult] = useState<boolean>(false);
  const [adminSyncing, setAdminSyncing] = useState<boolean>(false);
  const [adminMsg, setAdminMsg] = useState<string | null>(null);

  // Estados del juego de Trivia
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [score, setScore] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(QUESTION_TIME_MS);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [answersSummary, setAnswersSummary] = useState<
    Array<{ questionId: number; selected: number | null; isCorrect: boolean }>
  >([]);

  const advanceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const questions = triviaConfig.preguntas || DEFAULT_MEXICO_TRIVIA.preguntas;
  const currentQuestion: TriviaQuestion =
    questions[currentIndex] || questions[0];

  const clearAdvanceTimeout = useCallback(() => {
    if (advanceTimeoutRef.current) {
      clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  }, []);

  // 1. Cargar la trivia activa del GP 2027, verificar si el usuario ya participó y cargar Top 3 anual
  const loadTriviaAndUserStatus = useCallback(async () => {
    if (authLoading) return;

    try {
      setCheckingStatus(true);
      setLoadingTop3(true);
      const [active, top3] = await Promise.all([
        getActiveTrivia(activeGp),
        getTop3Trivia2027(),
      ]);
      setTriviaConfig(active);
      setTop3Trivia(top3);

      // Si el usuario está autenticado, comprobar si ya jugó la trivia de este GP
      if (user?.uid) {
        const { hasPlayed: played, score: prevScore } =
          await checkUserTriviaStatus(user.uid, active.id);
        setHasPlayed(played);
        setPreviousScore(prevScore);
      } else {
        setHasPlayed(false);
      }
    } catch (error) {
      console.error("Error al cargar trivia y verificar estado:", error);
    } finally {
      setCheckingStatus(false);
      setLoadingTop3(false);
    }
  }, [authLoading, user?.uid, activeGp]);

  useEffect(() => {
    loadTriviaAndUserStatus();
  }, [loadTriviaAndUserStatus]);

  // 2. Guardar resultado final en Firestore al completar las 5 preguntas y actualizar Top 3 anual
  const saveFinalScoreAndFinish = useCallback(
    async (finalScore: number) => {
      try {
        setIsSavingResult(true);
        if (user?.uid) {
          const displayName =
            profile?.nombre ||
            user.displayName ||
            user.email?.split("@")[0] ||
            "Piloto GridProde";
          await saveUserTriviaResult(
            user.uid,
            triviaConfig.id,
            finalScore,
            questions.length,
            answersSummary,
            displayName
          );
          const updatedTop3 = await getTop3Trivia2027();
          setTop3Trivia(updatedTop3);
        }
      } catch (error) {
        console.error("Error al guardar el resultado de la trivia en Firestore:", error);
      } finally {
        setIsSavingResult(false);
        setIsFinished(true);
      }
    },
    [user?.uid, user?.displayName, user?.email, profile?.nombre, triviaConfig.id, questions.length, answersSummary]
  );

  // Avanza a la siguiente pregunta o guarda y finaliza
  const moveToNextQuestion = useCallback(
    (updatedScore: number) => {
      clearAdvanceTimeout();
      if (currentIndex + 1 < questions.length) {
        setCurrentIndex((prev) => prev + 1);
        setSelectedOption(null);
        setIsLocked(false);
        setTimeLeftMs(QUESTION_TIME_MS);
      } else {
        saveFinalScoreAndFinish(updatedScore);
      }
    },
    [clearAdvanceTimeout, currentIndex, questions.length, saveFinalScoreAndFinish]
  );

  // Procesa la selección de una opción o el vencimiento del tiempo
  const handleSelectOption = useCallback(
    (optionIdx: number | null) => {
      if (
        checkingStatus ||
        hasPlayed ||
        isLocked ||
        isFinished ||
        isSavingResult ||
        triviaConfig.estado === "finalizada"
      ) {
        return;
      }
      setIsLocked(true);
      setSelectedOption(optionIdx);

      const isCorrect =
        optionIdx !== null && optionIdx === currentQuestion.correctIndex;

      const nextScore = isCorrect ? score + 1 : score;
      if (isCorrect) {
        setScore(nextScore);
      }

      setAnswersSummary((prev) => [
        ...prev,
        {
          questionId: currentQuestion.id,
          selected: optionIdx,
          isCorrect,
        },
      ]);

      advanceTimeoutRef.current = setTimeout(() => {
        moveToNextQuestion(nextScore);
      }, 700);
    },
    [
      checkingStatus,
      currentQuestion,
      hasPlayed,
      isFinished,
      isLocked,
      isSavingResult,
      moveToNextQuestion,
      score,
      triviaConfig.estado,
    ]
  );

  // Temporizador regresivo de 15 segundos
  useEffect(() => {
    if (
      checkingStatus ||
      hasPlayed ||
      isFinished ||
      isLocked ||
      isSavingResult ||
      triviaConfig.estado === "finalizada"
    ) {
      return;
    }

    const interval = setInterval(() => {
      setTimeLeftMs((prev) => {
        if (prev <= TICK_INTERVAL_MS) {
          clearInterval(interval);
          return 0;
        }
        return prev - TICK_INTERVAL_MS;
      });
    }, TICK_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [
    checkingStatus,
    currentIndex,
    hasPlayed,
    isFinished,
    isLocked,
    isSavingResult,
    triviaConfig.estado,
  ]);

  // Si el temporizador llega a 0, avanza automáticamente
  useEffect(() => {
    if (
      !checkingStatus &&
      !hasPlayed &&
      timeLeftMs === 0 &&
      !isLocked &&
      !isFinished &&
      !isSavingResult &&
      triviaConfig.estado === "activa"
    ) {
      handleSelectOption(null);
    }
  }, [
    checkingStatus,
    hasPlayed,
    timeLeftMs,
    isLocked,
    isFinished,
    isSavingResult,
    triviaConfig.estado,
    handleSelectOption,
  ]);

  useEffect(() => {
    return () => {
      clearAdvanceTimeout();
    };
  }, [clearAdvanceTimeout]);

  // Función exclusiva para que el Administrador reactive la trivia en Firebase
  const handleAdminResetAndActivate = async () => {
    if (!isAdmin) return;
    try {
      setAdminSyncing(true);
      setAdminMsg(null);
      await resetAndPublishTrivia(triviaConfig, false);
      await loadTriviaAndUserStatus();
      setAdminMsg(`¡Trivia de ${triviaConfig.titulo} sincronizada en Firebase!`);
      setTimeout(() => setAdminMsg(null), 4000);
    } catch (err: any) {
      console.error("Error al reactivar trivia como admin:", err);
      setAdminMsg(err.message || "Error al activar trivia.");
    } finally {
      setAdminSyncing(false);
    }
  };

  const progressRatio = Math.max(0, Math.min(1, timeLeftMs / QUESTION_TIME_MS));
  const secondsLeft = Math.ceil(timeLeftMs / 1000);
  const isUrgent = secondsLeft <= 3;

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-[#D0D0D2] flex flex-col">
        <Navbar />

        <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-10 space-y-5">
          {/* 🏆 TOP 3 TRIVIA 2027 (ACUMULADO ANUAL) */}
          <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 sm:p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#38BDF8]" />
                <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                  🏆 Top 3 Trivia 2027
                </h2>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#38BDF8] bg-[#38BDF8]/10 border border-[#38BDF8]/25 px-2.5 py-0.5 rounded-full">
                Aciertos Acumulados
              </span>
            </div>

            {loadingTop3 ? (
              <div className="flex items-center gap-2 text-xs text-[#8E96A4] py-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#38BDF8]" />
                <span>Cargando podio anual...</span>
              </div>
            ) : top3Trivia.length === 0 ? (
              <p className="text-xs text-[#8E96A4] italic">
                Aún no hay aciertos registrados en la Trivia 2027. ¡Sé el primero en liderar el podio anual!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {top3Trivia.map((entry, idx) => {
                  const medalColors = [
                    "border-[#ffd700]/40 bg-[#ffd700]/8 text-[#ffd700]",
                    "border-slate-300/35 bg-slate-300/8 text-slate-200",
                    "border-[#cd7f32]/40 bg-[#cd7f32]/8 text-[#cd7f32]",
                  ];
                  const isMe = entry.uid === user?.uid;
                  return (
                    <div
                      key={entry.uid}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
                        medalColors[idx] || "border-[#232A38] bg-[#0B0D12] text-white"
                      } ${isMe ? "ring-1 ring-emerald-400/60" : ""}`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Medal className="w-4 h-4 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-black text-white truncate">
                            #{idx + 1} {entry.nombre}
                          </p>
                          <p className="text-[10px] text-[#8E96A4] tabular-nums">
                            {entry.gpsJugados}{" "}
                            {entry.gpsJugados === 1 ? "GP jugado" : "GPs jugados"}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-base font-black font-mono tabular-nums leading-none">
                          {entry.totalAciertos}
                        </p>
                        <p className="text-[9px] uppercase font-bold opacity-80">
                          aciertos
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* BARRA SUPERIOR DE ADMINISTRADOR (SOLO ADMINS) */}
          {isAdmin && (
            <div className="rounded-2xl bg-[#141820] border border-amber-500/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs animate-in fade-in">
              <div className="flex items-center gap-2 text-amber-300 font-bold">
                <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  Control de Admin • Estado:{" "}
                  <strong className="text-white uppercase">
                    {triviaConfig.estado}
                  </strong>{" "}
                  ({triviaConfig.titulo})
                </span>
              </div>

              <div className="flex items-center gap-2">
                {adminMsg && (
                  <span className="text-[11px] font-bold text-emerald-400">
                    {adminMsg}
                  </span>
                )}
                <GlassButton
                  type="button"
                  onClick={handleAdminResetAndActivate}
                  disabled={adminSyncing}
                  variant="subtle"
                  size="sm"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      adminSyncing ? "animate-spin" : ""
                    }`}
                  />
                  <span>
                    {adminSyncing
                      ? "Actualizando..."
                      : "Publicar / Resetear"}
                  </span>
                </GlassButton>
              </div>
            </div>
          )}

          {/* Barra superior de navegación */}
          <div className="flex items-center justify-between gap-4">
            <GlassButton href="/minijuegos" variant="subtle" size="sm">
              <ArrowLeft className="w-4 h-4 text-[#38BDF8]" />
              <span>Volver al Hub</span>
            </GlassButton>

            {!checkingStatus &&
              !hasPlayed &&
              !isFinished &&
              triviaConfig.estado === "activa" && (
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-[#141820] border border-[#232A38] text-xs font-bold text-white tabular-nums">
                  <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                  <span>
                    Aciertos:{" "}
                    <strong className="text-emerald-400">{score}</strong> /{" "}
                    {questions.length}
                  </span>
                </div>
              )}
          </div>

          {/* =============================================================== */}
          {/* 1. ESTADO DE CARGA                                              */}
          {/* =============================================================== */}
          {checkingStatus || isSavingResult ? (
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-10 sm:p-14 shadow-xl text-center space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8] mx-auto">
                <Loader2 className="w-7 h-7 animate-spin" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-black text-white">
                  {isSavingResult
                    ? "Guardando tu puntaje oficial..."
                    : `Cargando trivia de ${activeGp?.nombre || "la fecha"}...`}
                </h2>
                <p className="text-xs sm:text-sm text-[#8E96A4]">
                  {isSavingResult
                    ? "Registrando tus respuestas en Firebase Firestore."
                    : "Comprobando la disponibilidad y tu participación en la base de datos."}
                </p>
              </div>
            </div>
          ) : triviaConfig.estado === "finalizada" ? (
            /* =============================================================== */
            /* 2. PANTALLA DE TRIVIA FINALIZADA                                */
            /* =============================================================== */
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-7 sm:p-10 shadow-xl text-center space-y-6 animate-in fade-in duration-200">
              <div className="w-16 h-16 rounded-2xl bg-[#0B0D12] border border-[#232A38] flex items-center justify-center text-[#8E96A4] mx-auto">
                <Lock className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0B0D12] border border-[#232A38] text-[#8E96A4] text-xs font-black uppercase tracking-wider">
                  <span>Trivia Cerrada • {triviaConfig.titulo}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  La trivia de esta semana ha finalizado
                </h1>
                <p className="text-xs sm:text-sm text-[#8E96A4] max-w-md mx-auto leading-relaxed">
                  El período de participación para este Gran Premio ha cerrado. ¡Mantente atento para el próximo evento del calendario!
                </p>
              </div>

              <div className="pt-4 border-t border-[#232A38] flex justify-center">
                <GlassButton href="/minijuegos" variant="cyan" size="md">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Volver al Hub de Minijuegos</span>
                </GlassButton>
              </div>
            </div>
          ) : hasPlayed ? (
            /* =============================================================== */
            /* 3. PANTALLA ESTÁTICA DE 'YA PARTICIPASTE'                        */
            /* =============================================================== */
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-7 sm:p-10 shadow-xl text-center space-y-6 animate-in fade-in duration-200">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                <Lock className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    Participación Registrada • {triviaConfig.titulo}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Ya completaste la trivia de esta semana
                </h1>
                <p className="text-xs sm:text-sm text-[#8E96A4] max-w-md mx-auto leading-relaxed">
                  Solo se permite un intento oficial por Gran Premio. Tu puntaje ya se encuentra guardado y sumado al Top 3 anual 2027.
                </p>
              </div>

              {/* Tarjeta con el puntaje obtenido */}
              <div className="max-w-sm mx-auto rounded-xl bg-[#0B0D12] border border-[#232A38] p-5 space-y-1.5">
                <p className="text-xs font-black uppercase tracking-widest text-[#8E96A4]">
                  Puntaje Obtenido
                </p>
                <p className="text-3xl sm:text-4xl font-black font-mono tabular-nums text-emerald-400">
                  {previousScore ?? 0}/{questions.length} aciertos
                </p>
              </div>

              <div className="pt-4 border-t border-[#232A38] flex justify-center">
                <GlassButton href="/minijuegos" variant="emerald" size="md">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Volver al Hub de Minijuegos</span>
                </GlassButton>
              </div>
            </div>
          ) : !isFinished ? (
            /* =============================================================== */
            /* 4. VISTA DE PREGUNTA ACTIVA                                     */
            /* =============================================================== */
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-8 shadow-xl space-y-6">
              {/* Cabecera: Contador de pregunta + Temporizador numérico */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#38BDF8]">
                      <Flag className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{currentQuestion.category}</span>
                    </span>
                    {activeGp?.isSprint && <SprintBadgeIcon />}
                  </div>
                  <p className="text-xs font-bold text-[#8E96A4] tabular-nums">
                    Pregunta{" "}
                    <span className="text-white font-black">
                      {currentIndex + 1}
                    </span>{" "}
                    de {questions.length}
                  </p>
                </div>

                <div
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl border font-mono text-sm font-black tabular-nums transition-colors ${
                    isUrgent
                      ? "bg-red-950/60 border-[#E10600] text-[#E10600] animate-pulse"
                      : "bg-[#0B0D12] border-[#232A38] text-white"
                  }`}
                >
                  <Clock className="w-4 h-4" />
                  <span>{secondsLeft}s</span>
                </div>
              </div>

              {/* Barra de Progreso del Temporizador (15 segundos) */}
              <div className="space-y-1.5">
                <div className="w-full h-2 rounded-full bg-[#0B0D12] border border-[#232A38] overflow-hidden">
                  <div
                    className={`h-full w-full origin-left transition-transform duration-100 ease-linear motion-reduce:transition-none rounded-full ${
                      isUrgent
                        ? "bg-[#E10600]"
                        : "bg-gradient-to-r from-[#38BDF8] to-emerald-400"
                    }`}
                    style={{ transform: `scaleX(${progressRatio})` }}
                  />
                </div>
              </div>

              {/* Enunciado de la Pregunta */}
              <div className="py-1">
                <h2 className="text-lg sm:text-xl font-black text-white leading-snug">
                  {currentQuestion.question}
                </h2>
              </div>

              {/* Opciones Múltiple Choice */}
              <div className="grid grid-cols-1 gap-3">
                {currentQuestion.options.map((optionText, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrectOption = idx === currentQuestion.correctIndex;

                  let buttonStyle =
                    "bg-[#0B0D12] border-[#232A38] text-[#D0D0D2] hover:border-[#38BDF8]/60 hover:text-white hover:bg-[#19202B]";

                  if (isLocked) {
                    if (isCorrectOption) {
                      buttonStyle =
                        "bg-emerald-950/60 border-emerald-400 text-white";
                    } else if (isSelected && !isCorrectOption) {
                      buttonStyle =
                        "bg-red-950/60 border-[#E10600] text-red-200";
                    } else {
                      buttonStyle =
                        "bg-[#0B0D12]/50 border-[#232A38]/50 text-[#8E96A4] opacity-55";
                    }
                  }

                  const optionLetters = ["A", "B", "C", "D"];

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-center justify-between gap-4 cursor-pointer disabled:cursor-default ${buttonStyle}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono text-xs font-black shrink-0 border ${
                            isLocked && isCorrectOption
                              ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                              : isLocked && isSelected && !isCorrectOption
                              ? "bg-[#E10600] text-white border-red-300"
                              : "bg-[#141820] text-[#38BDF8] border-[#232A38]"
                          }`}
                        >
                          {optionLetters[idx]}
                        </span>
                        <span className="text-sm sm:text-base font-bold">
                          {optionText}
                        </span>
                      </div>

                      {isLocked && isCorrectOption && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      )}
                      {isLocked && isSelected && !isCorrectOption && (
                        <XCircle className="w-5 h-5 text-[#E10600] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* =============================================================== */
            /* 5. PANTALLA DE RESULTADOS FINALES                              */
            /* =============================================================== */
            <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-7 sm:p-10 shadow-xl text-center space-y-6 animate-in fade-in duration-300">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mx-auto">
                <Trophy className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black uppercase tracking-wider">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    Puntaje Guardado • {triviaConfig.titulo}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Resultados de tu Trivia
                </h1>
                <p className="text-xs sm:text-sm text-[#8E96A4] max-w-md mx-auto">
                  {score === 5
                    ? "¡Pleno absoluto! Tu conocimiento de Fórmula 1 está en nivel campeonato."
                    : score >= 3
                    ? "¡Gran desempeño! Tus aciertos ya se sumaron al Top 3 anual 2027."
                    : "Tu participación quedó registrada. ¡A sumar en el próximo Gran Premio!"}
                </p>
              </div>

              {/* Tarjeta de Puntaje Total */}
              <div className="max-w-sm mx-auto rounded-xl bg-[#0B0D12] border border-[#232A38] p-5 space-y-1">
                <p className="text-xs font-black uppercase tracking-widest text-[#8E96A4]">
                  Puntaje Total Obtenido
                </p>
                <p className="text-4xl font-black font-mono tabular-nums text-white">
                  {score}/{questions.length}
                </p>
                <p className="text-xs font-bold text-emerald-400 pt-1 tabular-nums">
                  {score}/{questions.length} respuestas correctas (
                  {Math.round((score / questions.length) * 100)}%)
                </p>
              </div>

              {/* Resumen rápido por pregunta */}
              <div className="flex items-center justify-center gap-2.5">
                {answersSummary.map((item, idx) => (
                  <div
                    key={idx}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono text-xs font-black border ${
                      item.isCorrect
                        ? "bg-emerald-950/60 border-emerald-500/50 text-emerald-400"
                        : "bg-red-950/60 border-[#E10600]/50 text-[#E10600]"
                    }`}
                    title={`Pregunta #${idx + 1}: ${
                      item.isCorrect
                        ? "Correcta"
                        : "Incorrecta / Tiempo agotado"
                    }`}
                  >
                    #{idx + 1}
                  </div>
                ))}
              </div>

              {/* Botón de retorno al Hub */}
              <div className="flex items-center justify-center pt-4 border-t border-[#232A38]">
                <GlassButton href="/minijuegos" variant="emerald" size="md">
                  <Gamepad2 className="w-4 h-4" />
                  <span>Volver al Hub de Minijuegos</span>
                </GlassButton>
              </div>
            </div>
          )}
        </main>
      </div>
    </ProtectedRoute>
  );
}
