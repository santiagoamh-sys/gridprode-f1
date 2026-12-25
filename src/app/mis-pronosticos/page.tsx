"use client";

import React, { useEffect, useState, useMemo } from "react";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { GlassButton } from "@/components/GlassButton";
import { CircuitTrackSilhouette } from "@/components/CircuitTrackSilhouette";
import { getCircuitImageUrl } from "@/data/f1InitialData";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { useF1Data } from "@/context/F1DataContext";
import {
  getAnnualPrediction2027,
  getPrediccionesPorUsuario,
  getSeason2027Config,
  saveAnnualPrediction2027,
} from "@/lib/firebase/f1Service";
import {
  AnnualPrediction2027,
  DesglosePuntos,
  MAX_TURBOS_PER_SEASON,
  Prediccion,
  Season2027Config,
  TURBO_FIELD_LABELS,
} from "@/types/f1";
import {
  calcularPuntajeAnual2027,
  countUsedTurbos2027,
  normalizeDnfCount,
  normalizeDriverList,
  normalizeSafetyCar,
} from "@/lib/scoringEngine";
import {
  Ticket,
  Loader2,
  Trophy,
  Zap,
  Calendar,
  Shield,
  Flame,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  Save,
  Car,
  Timer,
} from "lucide-react";

export default function MisPronosticosPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-slate-200 flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
          <MisPronosticosContent />
        </main>
      </div>
    </ProtectedRoute>
  );
}

function MisPronosticosContent() {
  const { user } = useAuth();
  const { allGrandPrixList, pilotos, escuderias, getPiloto, getEscuderia } =
    useF1Data();
  const [predicciones, setPredicciones] = useState<Prediccion[]>([]);
  const [loading, setLoading] = useState(true);

  // Predicción Anual 2027
  const [seasonCfg, setSeasonCfg] = useState<Season2027Config>({});
  const [annualPred, setAnnualPred] = useState<AnnualPrediction2027 | null>(null);
  const [annualDriver, setAnnualDriver] = useState<string>("");
  const [annualTeam, setAnnualTeam] = useState<string>("");
  const [savingAnnual, setSavingAnnual] = useState(false);
  const [annualSavedMsg, setAnnualSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      try {
        setLoading(true);
        const [list, annual, cfg] = await Promise.all([
          getPrediccionesPorUsuario(user.uid),
          getAnnualPrediction2027(user.uid),
          getSeason2027Config(),
        ]);
        setPredicciones(list.filter((p) => p.grand_prix_id?.endsWith("-2027")));
        setAnnualPred(annual);
        setSeasonCfg(cfg);
        setAnnualDriver(annual?.pilotoCampeon || "");
        setAnnualTeam(annual?.escuderiaCampeona || "");
      } catch (err) {
        console.error("Error al cargar mis pronósticos:", err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  const turbosUsed = useMemo(
    () => countUsedTurbos2027(predicciones),
    [predicciones]
  );
  const turbosRemaining = Math.max(0, MAX_TURBOS_PER_SEASON - turbosUsed);

  // Bloqueo de Predicciones Anuales: cerrado si Ronda 1 ya cerró (qualyStartTime - 60m) o toggle manual en Admin
  const round1Gp = useMemo(
    () =>
      allGrandPrixList.find((g) => g.ronda === 1) || allGrandPrixList[0] || null,
    [allGrandPrixList]
  );

  const isAnnualLocked = useMemo(() => {
    if (typeof seasonCfg.annualPredictionsLocked === "boolean") {
      return seasonCfg.annualPredictionsLocked;
    }
    if (!round1Gp) return false;
    if (round1Gp.estado === "finalizado") return true;
    const r1Ms = new Date(round1Gp.qualyStartTime).getTime();
    if (isNaN(r1Ms)) return false;
    return Date.now() >= r1Ms - 60 * 60 * 1000;
  }, [seasonCfg.annualPredictionsLocked, round1Gp]);

  const annualScore = useMemo(
    () => calcularPuntajeAnual2027(annualPred, seasonCfg),
    [annualPred, seasonCfg]
  );

  const handleSaveAnnual = async () => {
    if (!user || isAnnualLocked) return;
    try {
      setSavingAnnual(true);
      setAnnualSavedMsg(null);
      const saved = await saveAnnualPrediction2027(
        user.uid,
        annualDriver || null,
        annualTeam || null
      );
      setAnnualPred(saved);
      setAnnualSavedMsg("¡Predicción Anual 2027 guardada!");
      setTimeout(() => setAnnualSavedMsg(null), 3500);
    } catch (err) {
      console.error("Error al guardar predicción anual:", err);
    } finally {
      setSavingAnnual(false);
    }
  };

  const sortedPilotos = useMemo(
    () => [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [pilotos]
  );

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#141820] border border-[#232A38] rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
            <Ticket className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                Mis Pronósticos
              </h1>
              <span className="text-[10px] font-black uppercase bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 px-2 py-0.5 rounded-full">
                Temporada 2027
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-amber-400/15 border border-amber-400/35 text-amber-300 px-2.5 py-0.5 rounded-full tabular-nums">
                <Zap className="w-3 h-3 fill-current" />
                Turbos: {turbosRemaining}/{MAX_TURBOS_PER_SEASON}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Tickets guardados, Turbos 2027 y predicciones de Campeones del Año.
            </p>
          </div>
        </div>

        <GlassButton variant="subtle" size="sm" href="/inicio">
          <ArrowLeft className="w-3.5 h-3.5 text-slate-300" />
          <span>Ir al Inicio</span>
        </GlassButton>
      </div>

      {/* ==================== PREDICCIÓN DE TEMPORADA 2027 (+50 PTS) ==================== */}
      <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232A38] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-white">
                Predicción de Temporada 2027 (25 pts c/u = 50 pts)
              </h2>
              <p className="text-xs text-slate-400">
                Elegí antes del cierre de la Ronda 1 quién ganará el Mundial de Pilotos y el de Constructores.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAnnualLocked ? (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase px-3 py-1 rounded-full bg-[#0B0D12] border border-[#232A38] text-slate-400">
                <Lock className="w-3.5 h-3.5 text-[#E10600]" />
                Cerrado
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                Abierto hasta R1
              </span>
            )}
            {(seasonCfg.pilotoCampeonOficial || seasonCfg.escuderiaCampeonaOficial) && (
              <span className="font-mono text-xs font-black px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/35 text-amber-300 tabular-nums">
                +{annualScore.total} pts
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#38BDF8]">
              Piloto Campeón 2027 (25 pts)
            </label>
            <select
              disabled={isAnnualLocked}
              value={annualDriver}
              onChange={(e) => setAnnualDriver(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
            >
              <option value="">-- Seleccionar Piloto Campeón --</option>
              {sortedPilotos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre} ({p.id})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[11px] font-black uppercase tracking-wider text-[#38BDF8]">
              Escudería Campeona de Constructores 2027 (25 pts)
            </label>
            <select
              disabled={isAnnualLocked}
              value={annualTeam}
              onChange={(e) => setAnnualTeam(e.target.value)}
              className="w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3.5 py-2.5 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8] disabled:opacity-60"
            >
              <option value="">-- Seleccionar Escudería Campeona --</option>
              {escuderias.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!isAnnualLocked && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs font-bold text-emerald-400">
              {annualSavedMsg || ""}
            </span>
            <GlassButton
              type="button"
              variant="emerald"
              size="sm"
              disabled={savingAnnual || (!annualDriver && !annualTeam)}
              onClick={handleSaveAnnual}
            >
              {savingAnnual ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>
                {savingAnnual ? "Guardando..." : "Guardar Predicción Anual"}
              </span>
            </GlassButton>
          </div>
        )}
      </div>

      {/* ==================== LISTADO DE TICKETS POR GP ==================== */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
          <p className="text-xs font-semibold">
            Consultando tus tickets 2027 en Firestore...
          </p>
        </div>
      ) : predicciones.length === 0 ? (
        <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#0B0D12] border border-[#232A38] flex items-center justify-center text-amber-400 mx-auto">
            <Calendar className="w-5 h-5" />
          </div>
          <h3 className="text-base font-black text-white">
            Aún no tenés pronósticos de GP registrados en 2027
          </h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Entrá al Inicio para elegir el próximo Gran Premio y completar tu tarjeta antes del cierre.
          </p>
          <GlassButton variant="emerald" size="md" href="/inicio">
            <span>Cargar Mi Pronóstico</span>
          </GlassButton>
        </div>
      ) : (
        <div className="space-y-5">
          {predicciones.map((pred) => {
            const gp = allGrandPrixList.find((g) => g.id === pred.grand_prix_id);
            const r = pred.respuestas || {};
            const q3List = normalizeDriverList(r.q3).slice(0, 10);
            const dnfCount = normalizeDnfCount(r.dnfCount ?? r.dnf);
            const scVal = normalizeSafetyCar(r.safetyCar);
            const escuderiaTop = getEscuderia(r.escuderia);
            const pilotoDotd = getPiloto(r.piloto_del_dia);
            const pilotoVr = getPiloto(r.vuelta_rapida);
            const desglose = pred.desglose_puntos as DesglosePuntos | undefined;
            const tienePuntaje = typeof pred.puntos_totales === "number";

            return (
              <div
                key={pred.id}
                className="rounded-2xl bg-[#141820] border border-[#232A38] overflow-hidden shadow-xl"
              >
                {/* Encabezado con marca de agua SVG */}
                <div className="relative overflow-hidden bg-[#0B0D12]/80 border-b border-[#232A38] px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {gp && (
                    <div
                      aria-hidden="true"
                      className="absolute right-2 -bottom-4 opacity-[0.07] pointer-events-none w-36 h-36 flex items-center justify-center"
                    >
                      <CircuitTrackSilhouette
                        silueta={getCircuitImageUrl(gp)}
                        size="lg"
                        className="w-full h-full"
                      />
                    </div>
                  )}
                  <div className="relative z-10 flex items-center gap-3">
                    <span className="text-2xl">{gp?.bandera || "🏁"}</span>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-base sm:text-lg font-black text-white">
                          {gp?.nombre || pred.grand_prix_id}
                        </h2>
                        {gp?.isSprint && <SprintBadgeIcon />}
                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                          CARGADO
                        </span>
                        {r.turboField && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase bg-amber-400/15 text-amber-300 border border-amber-400/35 px-2 py-0.5 rounded-full">
                            <Zap className="w-3 h-3 fill-current" />
                            Turbo: {TURBO_FIELD_LABELS[r.turboField]}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {gp?.circuito || ""}
                      </p>
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center gap-3 self-start sm:self-auto">
                    {tienePuntaje ? (
                      <div className="flex items-center gap-2.5 bg-amber-400/10 border border-amber-400/35 px-4 py-2 rounded-xl">
                        <Trophy className="w-4 h-4 text-amber-400" />
                        <div>
                          <p className="text-[10px] uppercase font-bold text-amber-300/80">
                            Puntaje GP
                          </p>
                          <p className="text-lg font-black font-mono tabular-nums text-amber-300 leading-none">
                            {pred.puntos_totales} pts
                          </p>
                        </div>
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl bg-[#141820] border border-[#232A38] text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Pendiente de Resultados
                      </span>
                    )}
                  </div>
                </div>

                {/* Desglose 2027 si ya fue evaluado */}
                {desglose && (
                  <div className="bg-[#0B0D12]/60 border-b border-[#232A38] px-5 py-3 flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
                    <span className="font-black text-[#38BDF8] uppercase tracking-wider text-[10px]">
                      Desglose 2027:
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#141820] border border-[#232A38]">
                      Qualy: <strong className="text-white">{desglose.qualy_total ?? 0}</strong>
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#141820] border border-[#232A38]">
                      Carrera: <strong className="text-white">{desglose.carrera_base_total ?? 0}</strong>
                    </span>
                    {desglose.turbo_field && (
                      <span className="px-2.5 py-1 rounded-lg bg-amber-400/10 border border-amber-400/35 text-amber-300">
                        ⚡ Turbo: <strong>+{desglose.turbo_bonus ?? 0}</strong>
                      </span>
                    )}
                    {gp?.isSprint && (
                      <span className="px-2.5 py-1 rounded-lg bg-[#141820] border border-amber-400/30 text-amber-300">
                        Sprint: <strong className="text-white">{desglose.sprint_total ?? 0}</strong>
                      </span>
                    )}
                    {(pred.bonus_vuelta_rapida ?? 0) > 0 && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        Extras VR: <strong>+{pred.bonus_vuelta_rapida}</strong>
                      </span>
                    )}
                  </div>
                )}

                {/* Resumen de elecciones */}
                <div className="p-5 sm:p-6 space-y-5">
                  {/* Qualy Top 10 */}
                  <div>
                    <h3 className="text-[11px] font-black uppercase tracking-wider text-[#38BDF8] mb-2">
                      Qualy Top 10 (1 pt c/u + 1 pt Pole)
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                      {q3List.map((id, idx) => {
                        const p = getPiloto(id);
                        return (
                          <div
                            key={`${id}-${idx}`}
                            className="px-2.5 py-2 rounded-xl bg-[#0B0D12] border border-[#232A38] flex items-center justify-between text-xs"
                          >
                            <span
                              className={`font-mono font-black ${
                                idx === 0 ? "text-amber-400" : "text-[#38BDF8]"
                              }`}
                            >
                              {idx === 0 ? "POLE" : `P${idx + 1}`}
                            </span>
                            <span className="font-bold text-white truncate ml-2">
                              {p?.id || id}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Carrera */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-[#0B0D12] border border-[#232A38]">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Podio (5 / 3 / 2)
                      </span>
                      <p className="font-black text-white font-mono mt-1">
                        {r.p1 || "—"} / {r.p2 || "—"} / {r.p3 || "—"}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0D12] border border-[#232A38]">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Colapa (2) &bull; DNFs (1)
                      </span>
                      <p className="font-black text-white font-mono mt-1">
                        {r.posicion_colapinto === 0
                          ? "DNF"
                          : r.posicion_colapinto
                          ? `P${r.posicion_colapinto}`
                          : "—"}{" "}
                        &bull; {dnfCount !== null ? `${dnfCount} DNF` : "—"}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0D12] border border-[#232A38]">
                      <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <Timer className="w-3 h-3 text-purple-400" />
                        VR &bull; <Flame className="w-3 h-3 text-amber-400" /> DOTD
                      </span>
                      <p className="font-black text-white font-mono mt-1">
                        {pilotoVr?.id || "—"} &bull; {pilotoDotd?.id || "—"}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-[#0B0D12] border border-[#232A38]">
                      <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1">
                        <Shield className="w-3 h-3 text-[#38BDF8]" />
                        Team &bull; <Car className="w-3 h-3 text-amber-400" /> SC
                      </span>
                      <p className="font-black text-white font-mono mt-1 truncate">
                        {escuderiaTop?.id || "—"} &bull;{" "}
                        {scVal === true ? "SC: Sí" : scVal === false ? "SC: No" : "—"}
                      </p>
                    </div>
                  </div>

                  {/* Sprint si aplica */}
                  {gp?.isSprint && (
                    <div className="p-3 rounded-xl bg-amber-400/5 border border-amber-400/25 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black uppercase text-amber-300 flex items-center gap-1.5">
                        <SprintBadgeIcon />
                        Sprint (1 / 3 / 2 / 1)
                      </span>
                      <span className="font-mono font-bold text-white">
                        Pole: {r.sprintPole || "—"} &bull; Podio: {r.sprintP1 || "—"} /{" "}
                        {r.sprintP2 || "—"} / {r.sprintP3 || "—"}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
