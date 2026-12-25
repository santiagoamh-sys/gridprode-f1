"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { CustomF1Car } from "@/components/CustomF1Car";
import { CarCustomizerModal } from "@/components/CarCustomizerModal";
import { DriverGrid } from "@/components/DriverGrid";
import { CircuitTrackSilhouette } from "@/components/CircuitTrackSilhouette";
import { GlassButton } from "@/components/GlassButton";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { useAuth } from "@/context/AuthContext";
import { useF1Data } from "@/context/F1DataContext";
import { usePredictionWizard } from "@/context/PredictionWizardContext";
import { getCircuitImageUrl } from "@/data/f1InitialData";
import { getActiveMinigameGp } from "@/utils/minigameSchedule";
import {
  AnnualPrediction2027,
  GrandPrix,
  Prediccion,
  Season2027Config,
} from "@/types/f1";
import { db } from "@/lib/firebase/config";
import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import {
  getAllAnnualPredictions2027,
  getAnnualPrediction2027,
  getPrediccionesPorUsuario,
  getAllPredicciones,
  getSeason2027Config,
  saveAnnualPrediction2027,
} from "@/lib/firebase/f1Service";
import { calcularPuntajeAnual2027 } from "@/lib/scoringEngine";
import {
  Clock,
  Flag,
  Settings,
  X,
  CheckCircle2,
  Lock,
  Trophy,
  Brain,
  Gauge,
  Timer,
  BarChart3,
  ChevronRight,
  Save,
  Loader2,
} from "lucide-react";

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

function calculateTimeRemaining(targetDateStr?: string): TimeRemaining {
  if (!targetDateStr) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }
  const target = new Date(targetDateStr).getTime();
  const now = Date.now();
  const diff = target - now;
  if (isNaN(target) || diff <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
  }
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds, isExpired: false };
}

export default function InicioPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-slate-200 flex flex-col">
        <Navbar />
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-24 md:pb-10">
          <InicioContent />
        </main>
      </div>
    </ProtectedRoute>
  );
}

function InicioContent() {
  const { user, profile } = useAuth();
  const {
    pilotos,
    escuderias,
    getPiloto,
    getEscuderia,
    grandPrixList,
    allGrandPrixList,
  } = useF1Data();
  const { openWizard } = usePredictionWizard();

  // Modales
  const [isCarModalOpen, setIsCarModalOpen] = useState(false);
  const [isDriverModalOpen, setIsDriverModalOpen] = useState(false);

  // Predicciones del usuario, estado del Leaderboard e intentos Vuelta Rápida
  const [userPreds, setUserPreds] = useState<Prediccion[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [puntosGps, setPuntosGps] = useState<number>(0);
  const [vueltaAttempts, setVueltaAttempts] = useState<number>(0);

  // Predicción de Temporada 2027 (Piloto Campeón + Constructores, 25 pts c/u)
  const [seasonCfg, setSeasonCfg] = useState<Season2027Config>({});
  const [annualPred, setAnnualPred] = useState<AnnualPrediction2027 | null>(null);
  const [annualDriver, setAnnualDriver] = useState<string>("");
  const [annualTeam, setAnnualTeam] = useState<string>("");
  const [savingAnnual, setSavingAnnual] = useState<boolean>(false);
  const [annualSavedMsg, setAnnualSavedMsg] = useState<string | null>(null);

  const favPiloto = getPiloto(profile?.piloto_favorito_id);

  const calendarGps = useMemo(
    () =>
      grandPrixList && grandPrixList.length > 0
        ? grandPrixList
        : allGrandPrixList,
    [grandPrixList, allGrandPrixList]
  );

  // 1. Gran Premio Activo (primer GP 2027 no finalizado ordenado por ronda)
  const activeGp: GrandPrix | null = useMemo(
    () => getActiveMinigameGp(calendarGps),
    [calendarGps]
  );

  // Último GP finalizado de la temporada 2027
  const lastFinishedGp: GrandPrix | null = useMemo(() => {
    const finished = calendarGps
      .filter(
        (g) =>
          g.estado === "finalizado" &&
          Boolean(g.resultados_oficiales?.p1)
      )
      .sort((a, b) => (b.ronda ?? 0) - (a.ronda ?? 0));
    return finished[0] || null;
  }, [calendarGps]);

  // 2. Contador regresivo hacia qualyStartTime del Gran Premio activo
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining>(() =>
    calculateTimeRemaining(activeGp?.qualyStartTime)
  );

  useEffect(() => {
    if (!activeGp?.qualyStartTime) return;
    setTimeRemaining(calculateTimeRemaining(activeGp.qualyStartTime));
    const timer = setInterval(() => {
      setTimeRemaining(calculateTimeRemaining(activeGp.qualyStartTime));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeGp?.qualyStartTime]);

  // 3. Cargar predicciones del usuario, posición en el Leaderboard e intentos de Vuelta Rápida
  useEffect(() => {
    if (!user?.uid) return;

    let isMounted = true;

    async function loadStatsAndRanking() {
      try {
        const [
          preds,
          allPreds,
          usersSnap,
          attemptsSnap,
          myAnnual,
          allAnnuals,
          cfg,
        ] = await Promise.all([
          getPrediccionesPorUsuario(user!.uid),
          getAllPredicciones(),
          db ? getDocs(collection(db, "users")) : Promise.resolve(null),
          db && activeGp?.id
            ? getDoc(
                doc(db, "users", user!.uid, "intentosVuelta", activeGp.id)
              ).catch(() => null)
            : Promise.resolve(null),
          getAnnualPrediction2027(user!.uid),
          getAllAnnualPredictions2027(),
          getSeason2027Config(),
        ]);

        if (!isMounted) return;

        setUserPreds(preds);
        setAnnualPred(myAnnual);
        setSeasonCfg(cfg);
        setAnnualDriver(myAnnual?.pilotoCampeon || "");
        setAnnualTeam(myAnnual?.escuderiaCampeona || "");

        if (attemptsSnap && attemptsSnap.exists()) {
          const data = attemptsSnap.data();
          setVueltaAttempts(
            typeof data.contador === "number" ? data.contador : 0
          );
        } else {
          setVueltaAttempts(0);
        }

        const annualByUser = new Map<string, AnnualPrediction2027>();
        allAnnuals.forEach((a) => annualByUser.set(a.userId, a));

        // Suma de puntos evaluados de GPs + Anuales 2027 del usuario actual
        const sumGps = preds.reduce((acc, p) => {
          return (
            acc +
            (typeof p.puntos_totales === "number" ? p.puntos_totales : 0)
          );
        }, 0);
        const myAnnualPts = calcularPuntajeAnual2027(myAnnual, cfg).total;
        setPuntosGps(sumGps + myAnnualPts);

        // Calcular ranking posicional 2027 (GPs + Anuales 2027)
        if (usersSnap && !usersSnap.empty) {
          const userPointsMap = new Map<string, number>();
          usersSnap.docs.forEach((d) => {
            const annualPts = calcularPuntajeAnual2027(
              annualByUser.get(d.id),
              cfg
            ).total;
            userPointsMap.set(d.id, annualPts);
          });

          allPreds.forEach((p) => {
            const uid = p.usuario_id || p.userId;
            if (uid && typeof p.puntos_totales === "number" && p.puntos_totales > 0) {
              const prev = userPointsMap.get(uid) || 0;
              userPointsMap.set(uid, prev + p.puntos_totales);
            }
          });

          const sortedUsers = Array.from(userPointsMap.entries()).sort(
            (a, b) => b[1] - a[1]
          );

          const myIndex = sortedUsers.findIndex(([uid]) => uid === user!.uid);
          setUserRank(myIndex !== -1 ? myIndex + 1 : 1);
        }
      } catch (err) {
        console.warn("Error al calcular estadísticas del dashboard:", err);
      }
    }

    loadStatsAndRanking();

    return () => {
      isMounted = false;
    };
  }, [user?.uid, activeGp?.id]);

  // Puntos totales de la temporada 2027 (GPs + Anuales)
  const totalUserPoints = puntosGps;

  // Bloqueo automático de Predicciones Anuales sincronizado con el inicio de Qualy / Sprint Qualy de Ronda 1
  const round1Gp = useMemo(
    () => calendarGps.find((g) => g.ronda === 1) || calendarGps[0] || null,
    [calendarGps]
  );

  const isAnnualLocked = useMemo(() => {
    if (seasonCfg.annualPredictionsLocked === true) return true;
    if (seasonCfg.annualPredictionsLocked === false) return false;
    if (!round1Gp) return false;
    if (round1Gp.estado === "finalizado" || round1Gp.estado === "cancelado") {
      return true;
    }
    const r1StartMs = new Date(round1Gp.qualyStartTime).getTime();
    if (isNaN(r1StartMs)) return false;
    return Date.now() >= r1StartMs;
  }, [seasonCfg.annualPredictionsLocked, round1Gp]);

  const annualScore = useMemo(
    () => calcularPuntajeAnual2027(annualPred, seasonCfg),
    [annualPred, seasonCfg]
  );

  const chosenChampionDriver = getPiloto(annualPred?.pilotoCampeon);
  const chosenChampionTeam = getEscuderia(annualPred?.escuderiaCampeona);
  const isAnnualComplete = Boolean(
    annualPred?.pilotoCampeon && annualPred?.escuderiaCampeona
  );

  const sortedPilotos = useMemo(
    () => [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [pilotos]
  );

  const handleSaveAnnual = async () => {
    if (!user?.uid || isAnnualLocked) return;
    try {
      setSavingAnnual(true);
      setAnnualSavedMsg(null);
      const saved = await saveAnnualPrediction2027(
        user.uid,
        annualDriver || null,
        annualTeam || null
      );
      setAnnualPred(saved);
      setAnnualSavedMsg("¡Elecciones guardadas!");
      setTimeout(() => setAnnualSavedMsg(null), 3000);
    } catch (err) {
      console.error("Error al guardar predicción anual 2027:", err);
    } finally {
      setSavingAnnual(false);
    }
  };

  // Estado del Gran Premio activo para bloqueo
  const activeGpQualyDate = activeGp ? new Date(activeGp.qualyStartTime) : null;
  const diffMinActive =
    activeGpQualyDate && !isNaN(activeGpQualyDate.getTime())
      ? Math.floor((activeGpQualyDate.getTime() - Date.now()) / (1000 * 60))
      : null;

  const isActiveLocked = Boolean(
    activeGp &&
      (activeGp.estado === "finalizado" ||
        activeGp.estado === "cancelado" ||
        (diffMinActive !== null && diffMinActive < 60))
  );

  const hasPredForActiveGp = Boolean(
    activeGp && userPreds.some((p) => p.grand_prix_id === activeGp.id)
  );

  const formattedQualy =
    activeGpQualyDate && !isNaN(activeGpQualyDate.getTime())
      ? activeGpQualyDate.toLocaleDateString("es-AR", {
          weekday: "short",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : activeGp?.qualyStartTime || "";

  const displayHandle =
    profile?.nombre ||
    user?.displayName ||
    user?.email?.split("@")[0] ||
    "Piloto";

  const teamName = profile?.nombre_escuderia || "Escudería en Formación";

  // Auto-centrar carrusel en el GP activo
  const activeCardRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (activeCardRef.current) {
      const timer = setTimeout(() => {
        activeCardRef.current?.scrollIntoView({
          behavior: "smooth",
          inline: "center",
          block: "nearest",
        });
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [activeGp?.id]);

  // Bloquear scroll del body cuando el modal de pilotos está abierto
  useEffect(() => {
    if (isDriverModalOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") setIsDriverModalOpen(false);
      };
      window.addEventListener("keydown", handleKeyDown);
      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isDriverModalOpen]);

  // =========================================================================
  // BLOQUES REUTILIZABLES (con estética telemetría #141820 / #232A38)
  // =========================================================================

  const renderHeroGpCard = (isMobile: boolean) => {
    if (!activeGp) return null;
    return (
      <section
        aria-label="Gran Premio Actual"
        className="relative overflow-hidden rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 shadow-[0_12px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between h-full"
      >
        {/* Línea de velocidad sutil superior */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#E10600] via-emerald-400/50 to-transparent" />

        {/* Silueta SVG de la pista como marca de agua de fondo (NO cambiar a columna separada) */}
        <div
          aria-hidden="true"
          className="absolute -right-6 -bottom-6 sm:right-2 sm:bottom-0 opacity-[0.08] pointer-events-none w-52 sm:w-64 h-52 sm:h-64 flex items-center justify-center"
        >
          <CircuitTrackSilhouette
            silueta={getCircuitImageUrl(activeGp)}
            size="lg"
            className="w-full h-full"
          />
        </div>

        <div className="relative z-10 space-y-4">
          {/* Top bar: Ronda + Sprint Icon minimalista + Badge dinámico CARGADO/PENDIENTE */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-slate-300 bg-white/[0.04] border border-[#232A38] px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E10600] animate-ping" />
                Ronda {activeGp.ronda} • Próximo GP
              </span>
              {activeGp.isSprint && <SprintBadgeIcon />}
            </div>

            {hasPredForActiveGp ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                CARGADO
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Clock className="w-3 h-3" />
                PENDIENTE
              </span>
            )}
          </div>

          {/* Título compacto del GP + Circuito */}
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl sm:text-2xl shrink-0">{activeGp.bandera}</span>
              <h1 className="text-lg sm:text-2xl font-black text-white leading-tight tracking-tight">
                {activeGp.nombre}
              </h1>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {activeGp.circuito} •{" "}
              <span className="text-slate-300 font-medium capitalize">
                Cierre: {formattedQualy}
              </span>
            </p>
          </div>

          {/* Countdown compacto en una sola línea */}
          {!timeRemaining.isExpired ? (
            <div className="inline-flex flex-wrap items-center gap-2.5 rounded-xl bg-[#0B0D12]/90 border border-[#232A38] px-3.5 py-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <Clock className="w-3.5 h-3.5 text-[#E10600]" />
                Cierra en
              </span>
              <div className="flex items-center gap-1.5 font-mono text-xs sm:text-sm font-black text-white">
                <span>
                  {timeRemaining.days}
                  <span className="text-[10px] text-slate-400 font-sans ml-0.5">d</span>
                </span>
                <span className="text-slate-600">:</span>
                <span>
                  {String(timeRemaining.hours).padStart(2, "0")}
                  <span className="text-[10px] text-slate-400 font-sans ml-0.5">h</span>
                </span>
                <span className="text-slate-600">:</span>
                <span>
                  {String(timeRemaining.minutes).padStart(2, "0")}
                  <span className="text-[10px] text-slate-400 font-sans ml-0.5">m</span>
                </span>
                <span className="text-slate-600">:</span>
                <span className="text-emerald-400">
                  {String(timeRemaining.seconds).padStart(2, "0")}
                  <span className="text-[10px] text-emerald-400/70 font-sans ml-0.5">s</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#E10600]/10 border border-[#E10600]/30 px-3.5 py-2 text-xs font-bold text-red-200">
              <Lock className="w-3.5 h-3.5 text-[#E10600]" />
              <span>Pronósticos cerrados para este GP</span>
            </div>
          )}

          {/* Botón Principal con GlassButton */}
          <div className="pt-1">
            {isActiveLocked ? (
              <GlassButton
                variant="subtle"
                size="lg"
                fullWidth={isMobile}
                onClick={() => openWizard(activeGp)}
              >
                {hasPredForActiveGp ? (
                  <>
                    <Flag className="w-4 h-4 text-emerald-400" />
                    <span>VER MI PRONÓSTICO GUARDADO</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 text-slate-400" />
                    <span>PRONÓSTICO CERRADO</span>
                  </>
                )}
              </GlassButton>
            ) : (
              <GlassButton
                variant="emerald"
                size="lg"
                fullWidth={isMobile}
                onClick={() => openWizard(activeGp)}
              >
                {hasPredForActiveGp ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>VER / EDITAR PRONÓSTICO</span>
                  </>
                ) : (
                  <>
                    <Flag className="w-4 h-4" />
                    <span>CARGAR MI PRONÓSTICO</span>
                  </>
                )}
              </GlassButton>
            )}
          </div>
        </div>
      </section>
    );
  };

  const renderLastGpResultCard = () => {
    const p1 = lastFinishedGp?.resultados_oficiales?.p1
      ? getPiloto(lastFinishedGp.resultados_oficiales.p1)
      : null;
    const p2 = lastFinishedGp?.resultados_oficiales?.p2
      ? getPiloto(lastFinishedGp.resultados_oficiales.p2)
      : null;
    const p3 = lastFinishedGp?.resultados_oficiales?.p3
      ? getPiloto(lastFinishedGp.resultados_oficiales.p3)
      : null;

    return (
      <section
        aria-label="Resultado del Último GP"
        className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 sm:p-5 flex flex-col justify-between gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-xs font-black uppercase tracking-wider text-white">
              Resultado del Último GP
            </h2>
          </div>
          {lastFinishedGp && (
            <span className="text-[10px] font-bold text-slate-400">
              R{lastFinishedGp.ronda} {lastFinishedGp.bandera}
            </span>
          )}
        </div>

        {lastFinishedGp ? (
          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-300 truncate">
              {lastFinishedGp.nombre}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {[
                { pos: "P1", driver: p1, code: lastFinishedGp.resultados_oficiales.p1, accent: "text-[#ffd700] border-[#ffd700]/30 bg-[#ffd700]/5" },
                { pos: "P2", driver: p2, code: lastFinishedGp.resultados_oficiales.p2, accent: "text-slate-200 border-slate-400/30 bg-slate-400/5" },
                { pos: "P3", driver: p3, code: lastFinishedGp.resultados_oficiales.p3, accent: "text-[#cd7f32] border-[#cd7f32]/30 bg-[#cd7f32]/5" },
              ].map((item) => (
                <div
                  key={item.pos}
                  className={`rounded-xl border px-2.5 py-2 text-center ${item.accent}`}
                >
                  <span className="block text-[9px] font-black uppercase tracking-wider opacity-80">
                    {item.pos}
                  </span>
                  <span className="block text-xs font-black font-mono text-white mt-0.5 truncate">
                    {item.driver?.id || item.code || "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-[#0B0D12] border border-[#232A38] p-3.5 text-center space-y-1">
            <p className="text-xs font-bold text-white">
              Temporada 2027 por comenzar
            </p>
            <p className="text-[11px] text-slate-400">
              Aquí verás el podio oficial al finalizar cada fecha.
            </p>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="space-y-5">
      {/* =================================================================== */}
      {/* VISTA MÓVIL (< lg): COMPACT STRIP + HERO + 2x2 + ÚLTIMO GP          */}
      {/* =================================================================== */}
      <div className="lg:hidden space-y-4">
        {/* Compact Strip Superior: Auto + Escudería + @usuario + P1 • X pts + Campeones 2027 */}
        <section
          aria-label="Resumen de Piloto"
          className="rounded-2xl bg-[#141820] border border-[#232A38] px-3.5 py-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-16 h-10 rounded-xl bg-[#0B0D12] border border-[#232A38] p-1 flex items-center justify-center shrink-0 overflow-hidden">
                <CustomF1Car
                  modelo={profile?.modeloAuto}
                  diseno={profile?.disenoAuto}
                  colores={profile?.coloresAuto}
                  className="w-full h-full"
                />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black text-white truncate leading-tight">
                  {teamName}
                </p>
                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                  @{displayHandle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="rounded-xl bg-[#0B0D12] border border-[#232A38] px-2.5 py-1.5 text-right">
                <span className="text-xs font-black font-mono text-emerald-400">
                  P{userRank ?? "—"}
                </span>
                <span className="text-slate-600 mx-1">•</span>
                <span className="text-xs font-black font-mono text-white">
                  {totalUserPoints}{" "}
                  <span className="text-[10px] font-sans font-normal text-slate-400">
                    pts
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => setIsCarModalOpen(true)}
                title="Personalizar Escudería y Auto"
                className="w-8 h-8 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-[#232A38] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
              >
                <Settings className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Chips compactos de elecciones anuales 2027 */}
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#232A38]/80 text-[10px]">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-[#232A38] text-slate-300 truncate max-w-full">
              <span className="text-amber-400 font-bold">🏆 Campeón:</span>
              <span className="font-bold text-white truncate">
                {chosenChampionDriver?.nombre || "Sin elegir"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#0B0D12] border border-[#232A38] text-slate-300 truncate max-w-full">
              <span className="text-[#38BDF8] font-bold">Constructor:</span>
              <span className="font-bold text-white truncate">
                {chosenChampionTeam?.nombre || "Sin elegir"}
              </span>
            </span>
          </div>
        </section>

        {/* Hero Próximo GP (Mobile, w-full GlassButton) */}
        {renderHeroGpCard(true)}

        {/* Grilla 2x2 de Accesos Rápidos (Trivia, Vuelta Rápida X/5, Semáforo, Estadísticas Cian) */}
        <section aria-label="Accesos rápidos" className="grid grid-cols-2 gap-3">
          <GlassButton
            variant="subtle"
            size="md"
            href="/minijuegos/trivia"
            fullWidth
            className="flex-col !py-3.5 !px-3 h-full"
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <Brain className="w-5 h-5 text-amber-400" />
              <span className="text-[11px] font-black text-white">
                Trivia Semanal
              </span>
              <span className="text-[10px] font-semibold normal-case tracking-normal text-slate-400">
                5 preguntas
              </span>
            </div>
          </GlassButton>

          <GlassButton
            variant="subtle"
            size="md"
            href={activeGp ? `/minijuegos/vuelta?gp=${activeGp.id}` : "/minijuegos/vuelta"}
            fullWidth
            className="flex-col !py-3.5 !px-3 h-full"
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <Gauge className="w-5 h-5 text-emerald-400" />
              <span className="text-[11px] font-black text-white">
                Vuelta Rápida
              </span>
              <span className="text-[10px] font-mono font-bold normal-case tracking-normal text-emerald-400">
                {vueltaAttempts}/5 intentos
              </span>
            </div>
          </GlassButton>

          <GlassButton
            variant="subtle"
            size="md"
            href="/minijuegos/semaforo"
            fullWidth
            className="flex-col !py-3.5 !px-3 h-full"
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <Timer className="w-5 h-5 text-[#E10600]" />
              <span className="text-[11px] font-black text-white">
                Semáforo
              </span>
              <span className="text-[10px] font-semibold normal-case tracking-normal text-slate-400">
                Reflejos FIA
              </span>
            </div>
          </GlassButton>

          <GlassButton
            variant="cyan"
            size="md"
            fullWidth
            onClick={() => setIsDriverModalOpen(true)}
            className="flex-col !py-3.5 !px-3 h-full"
          >
            <div className="flex flex-col items-center gap-1.5 text-center">
              <BarChart3 className="w-5 h-5 text-sky-300" />
              <span className="text-[11px] font-black text-white">
                Estadísticas
              </span>
              <span className="text-[10px] font-semibold normal-case tracking-normal text-sky-300">
                {pilotos.length} Pilotos
              </span>
            </div>
          </GlassButton>
        </section>

        {/* Resultado del Último GP */}
        {renderLastGpResultCard()}
      </div>

      {/* =================================================================== */}
      {/* VISTA PC (lg:grid-cols-12): HERO + DRIVER CARD + FILA MEDIA 3 COLS  */}
      {/* =================================================================== */}
      <div className="hidden lg:block space-y-5">
        {/* Fila Superior: Hero (8 cols) + Driver Card (4 cols) */}
        <div className="grid grid-cols-12 gap-5 items-stretch">
          <div className="col-span-8">{renderHeroGpCard(false)}</div>

          {/* Driver Card (Mi Perfil) */}
          <aside
            aria-label="Driver Card"
            className="col-span-4 rounded-2xl bg-[#141820] border border-[#232A38] p-5 shadow-[0_12px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Driver Card • 2027
                </span>
                <h2 className="text-base font-black text-white truncate mt-0.5">
                  {teamName}
                </h2>
                <p className="text-xs text-slate-400 truncate">
                  @{displayHandle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCarModalOpen(true)}
                title="Personalizar Escudería y Auto"
                className="w-9 h-9 rounded-xl bg-white/[0.04] hover:bg-white/10 border border-[#232A38] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>

            {/* Avatar de Auto F1 personalizado */}
            <div className="w-full h-24 rounded-xl bg-[#0B0D12] border border-[#232A38] p-2.5 flex items-center justify-center overflow-hidden">
              <CustomF1Car
                modelo={profile?.modeloAuto}
                diseno={profile?.disenoAuto}
                colores={profile?.coloresAuto}
                className="w-full h-full"
              />
            </div>

            {/* Posición Campeonato + Puntaje 2027 */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-[#0B0D12] border border-[#232A38] p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Posición
                </span>
                <span className="block text-xl font-black font-mono text-emerald-400 mt-0.5">
                  P{userRank ?? "—"}
                </span>
              </div>
              <div className="rounded-xl bg-[#0B0D12] border border-[#232A38] p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Puntos 2027
                </span>
                <span className="block text-xl font-black font-mono text-white mt-0.5">
                  {totalUserPoints}{" "}
                  <span className="text-xs font-sans font-normal text-slate-400">
                    pts
                  </span>
                </span>
              </div>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-[#232A38]/80">
              {favPiloto && (
                <p className="text-[11px] text-slate-400 truncate">
                  Piloto favorito:{" "}
                  <span className="text-slate-200 font-bold">
                    {favPiloto.nombre}
                  </span>
                </p>
              )}
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="rounded-lg bg-[#0B0D12] border border-[#232A38] px-2 py-1.5 min-w-0">
                  <span className="block text-[9px] font-bold text-amber-400 uppercase tracking-wider">
                    🏆 Campeón
                  </span>
                  <span className="block font-bold text-white truncate">
                    {chosenChampionDriver?.nombre || "Sin elegir"}
                  </span>
                </div>
                <div className="rounded-lg bg-[#0B0D12] border border-[#232A38] px-2 py-1.5 min-w-0">
                  <span className="block text-[9px] font-bold text-[#38BDF8] uppercase tracking-wider">
                    Constructor
                  </span>
                  <span className="block font-bold text-white truncate">
                    {chosenChampionTeam?.nombre || "Sin elegir"}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        {/* Fila Media: 3 Columnas */}
        <div className="grid grid-cols-3 gap-5 items-stretch">
          {/* Col 1: Resultado del Último GP */}
          {renderLastGpResultCard()}

          {/* Col 2: Accesos rápidos a Minijuegos (3 GlassButton compactos) */}
          <section
            aria-label="Accesos rápidos a Minijuegos"
            className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 flex flex-col justify-between gap-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-black uppercase tracking-wider text-white">
                Minijuegos Semanales
              </h2>
              <span className="text-[10px] font-bold text-slate-400">
                GP Activo
              </span>
            </div>

            <div className="space-y-2">
              <GlassButton
                variant="subtle"
                size="sm"
                href="/minijuegos/trivia"
                fullWidth
                className="!justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Brain className="w-3.5 h-3.5 text-amber-400" />
                  <span>Trivia Semanal</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 normal-case">
                  5 preg.
                </span>
              </GlassButton>

              <GlassButton
                variant="subtle"
                size="sm"
                href={activeGp ? `/minijuegos/vuelta?gp=${activeGp.id}` : "/minijuegos/vuelta"}
                fullWidth
                className="!justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Vuelta Rápida</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-400">
                  {vueltaAttempts}/5
                </span>
              </GlassButton>

              <GlassButton
                variant="subtle"
                size="sm"
                href="/minijuegos/semaforo"
                fullWidth
                className="!justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <Timer className="w-3.5 h-3.5 text-[#E10600]" />
                  <span>Semáforo de Largada</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              </GlassButton>
            </div>
          </section>

          {/* Col 3: Estadísticas de Pilotos (Muy visible con borde cian #38BDF8) */}
          <section
            aria-label="Estadísticas de Pilotos"
            className="rounded-2xl bg-[#141820] border border-sky-400/45 shadow-[0_0_28px_rgba(56,189,248,0.12)] p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-sky-400">
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Telemetría de Parrilla</span>
              </div>
              <h2 className="text-base font-black text-white leading-tight">
                Estadísticas de Pilotos
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Consultá rendimiento de temporada, duelos H2H de clasificación, rachas y perfil histórico de toda la parrilla.
              </p>
            </div>

            <GlassButton
              variant="cyan"
              size="md"
              fullWidth
              onClick={() => setIsDriverModalOpen(true)}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Ver Estadísticas • {pilotos.length} Pilotos</span>
            </GlassButton>
          </section>
        </div>
      </div>

      {/* =================================================================== */}
      {/* PREDICCIÓN DE TEMPORADA 2027 (CAMPEÓN PILOTOS + CONSTRUCTORES)      */}
      {/* =================================================================== */}
      <section
        aria-label="Predicción de Temporada 2027"
        className="rounded-2xl bg-[#141820] border border-[#232A38] p-4 sm:p-5 shadow-[0_12px_40px_rgba(0,0,0,0.35)] space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
                Predicción de Temporada 2027{" "}
                <span className="text-amber-300 font-mono">(25 pts c/u)</span>
              </h2>
              <p className="text-[11px] text-slate-400">
                Elegí antes de la Qualy de Ronda 1 al Campeón de Pilotos y de Constructores.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
            {isAnnualLocked ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#E10600]/15 text-red-300 border border-[#E10600]/35">
                <Lock className="w-3 h-3 text-[#E10600]" />
                BLOQUEADO
              </span>
            ) : isAnnualComplete ? (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                CARGADO
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                <Clock className="w-3 h-3" />
                PENDIENTE
              </span>
            )}
            {(seasonCfg.pilotoCampeonOficial ||
              seasonCfg.escuderiaCampeonaOficial) && (
              <span className="font-mono text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 tabular-nums">
                +{annualScore.total} pts
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-5 space-y-1">
            <label className="block text-[10px] font-black uppercase tracking-wider text-amber-300">
              🏆 Piloto Campeón 2027 (25 pts)
            </label>
            <select
              disabled={isAnnualLocked}
              value={annualDriver}
              onChange={(e) => setAnnualDriver(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="">-- Seleccionar Piloto --</option>
              {sortedPilotos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.id})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5 space-y-1">
            <label className="block text-[10px] font-black uppercase tracking-wider text-[#38BDF8]">
              Escudería Campeona de Constructores 2027 (25 pts)
            </label>
            <select
              disabled={isAnnualLocked}
              value={annualTeam}
              onChange={(e) => setAnnualTeam(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <option value="">-- Seleccionar Escudería --</option>
              {escuderias.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex flex-col items-stretch gap-1">
            {annualSavedMsg && (
              <span className="text-[10px] font-bold text-emerald-400 text-center">
                {annualSavedMsg}
              </span>
            )}
            <GlassButton
              type="button"
              variant={isAnnualLocked ? "subtle" : "emerald"}
              size="sm"
              fullWidth
              disabled={
                isAnnualLocked ||
                savingAnnual ||
                (!annualDriver && !annualTeam)
              }
              onClick={handleSaveAnnual}
            >
              {savingAnnual ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : isAnnualLocked ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {isAnnualLocked
                  ? "Cerrado"
                  : savingAnnual
                  ? "Guardando..."
                  : "Guardar"}
              </span>
            </GlassButton>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* CALENDARIO OFICIAL 2027 (CARRUSEL HORIZONTAL COMPACTO)              */}
      {/* =================================================================== */}
      <section aria-label="Calendario de Grandes Premios" className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <h2 className="text-xs sm:text-sm font-black text-white tracking-wider uppercase flex items-center gap-2">
            <Flag className="w-3.5 h-3.5 text-[#E10600]" />
            <span>Calendario Oficial 2027</span>
          </h2>
          <span className="text-[11px] text-slate-400">
            {calendarGps.length} Grandes Premios
          </span>
        </div>

        <div className="flex overflow-x-auto snap-x snap-mandatory scrollbar-none gap-3.5 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
          {calendarGps.map((gp) => {
            const isActive = gp.id === activeGp?.id;
            const gpDate = new Date(gp.qualyStartTime);
            const formattedDate = !isNaN(gpDate.getTime())
              ? gpDate.toLocaleDateString("es-AR", {
                  day: "numeric",
                  month: "short",
                })
              : "";

            const isGpLocked =
              gp.estado === "finalizado" || gp.estado === "cancelado";

            const hasUserPrediction = userPreds.some(
              (p) => p.grand_prix_id === gp.id
            );

            return (
              <div
                key={gp.id}
                ref={isActive ? activeCardRef : null}
                className={`w-[245px] sm:w-[265px] shrink-0 snap-center rounded-2xl p-4 flex flex-col justify-between transition-all ${
                  isActive
                    ? "bg-[#141820] border border-emerald-400/60 shadow-[0_0_24px_rgba(16,185,129,0.16)]"
                    : "bg-[#141820]/90 border border-[#232A38] hover:border-white/20"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] font-bold text-slate-400">
                      Ronda {gp.ronda}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {gp.isSprint && <SprintBadgeIcon className="w-5 h-5" />}
                      {isGpLocked ? (
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 bg-white/5 px-2 py-0.5 rounded-full">
                          Finalizado
                        </span>
                      ) : hasUserPrediction ? (
                        <span className="text-[9px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          Cargado
                        </span>
                      ) : (
                        <span className="text-[9px] font-black uppercase tracking-wider text-amber-300 bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 rounded-full">
                          Pendiente
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-2 mb-2.5">
                    <span className="text-lg shrink-0 mt-0.5">{gp.bandera}</span>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-black text-white leading-tight truncate">
                        {gp.nombre}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        {gp.circuito}
                      </p>
                    </div>
                  </div>

                  <div className="h-16 w-full flex items-center justify-center py-1 my-1">
                    <CircuitTrackSilhouette
                      silueta={getCircuitImageUrl(gp)}
                      size="md"
                      className="max-h-full"
                    />
                  </div>
                </div>

                <div className="pt-2.5 border-t border-[#232A38] space-y-2 mt-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span>Cierre Qualy:</span>
                    <span className="font-semibold text-slate-200">
                      {formattedDate}
                    </span>
                  </div>

                  <GlassButton
                    variant={isGpLocked ? "subtle" : isActive ? "emerald" : "subtle"}
                    size="sm"
                    fullWidth
                    onClick={() => openWizard(gp)}
                  >
                    {isGpLocked ? (
                      <>
                        <Lock className="w-3 h-3" />
                        <span>Ver Resumen</span>
                      </>
                    ) : hasUserPrediction ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Editar</span>
                      </>
                    ) : (
                      <>
                        <Flag className="w-3 h-3" />
                        <span>Pronosticar</span>
                      </>
                    )}
                  </GlassButton>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* =================================================================== */}
      {/* MODAL DE PARRILLA Y ESTADÍSTICAS                                    */}
      {/* =================================================================== */}
      {isDriverModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="driver-grid-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setIsDriverModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl bg-[#0B0D12] border border-[#232A38] rounded-t-3xl sm:rounded-2xl max-h-[88vh] flex flex-col shadow-2xl overscroll-contain animate-in slide-in-from-bottom duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#232A38]">
              <div className="flex items-center gap-2.5">
                <BarChart3 className="w-5 h-5 text-sky-400" />
                <div>
                  <h3
                    id="driver-grid-modal-title"
                    className="text-base sm:text-lg font-black text-white"
                  >
                    Estadísticas de Pilotos • F1 2027
                  </h3>
                  <p className="text-xs text-slate-400">
                    {pilotos.length} pilotos oficiales • Tocá un piloto para ver su telemetría
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsDriverModalOpen(false)}
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 border border-[#232A38] flex items-center justify-center text-slate-400 hover:text-white transition-colors cursor-pointer"
                aria-label="Cerrar modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-4 sm:p-6 overscroll-contain flex-1">
              <DriverGrid selectable={false} enableModal={true} />
            </div>
          </div>
        </div>
      )}

      {/* Modal de personalización de Escudería y Auto */}
      <CarCustomizerModal
        isOpen={isCarModalOpen}
        onClose={() => setIsCarModalOpen(false)}
      />
    </div>
  );
}
