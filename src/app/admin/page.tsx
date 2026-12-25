"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar, isEmailInInitialAdmins } from "@/components/Navbar";
import { AdminSeedCard } from "@/components/AdminSeedCard";
import { AdminDriverStatsTab } from "@/components/AdminDriverStatsTab";
import { AdminManualPredictionTab } from "@/components/AdminManualPredictionTab";
import { GlassButton } from "@/components/GlassButton";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { useAuth } from "@/context/AuthContext";
import { useF1Data } from "@/context/F1DataContext";
import { GrandPrix, ResultadosOficiales } from "@/types/f1";
import {
  getSeason2027Config,
  guardarResultadosYCalcularPuntajes,
  recalcularCampeonesAnualesYGlobales2027,
  saveSeason2027Config,
} from "@/lib/firebase/f1Service";
import {
  processRaceBadgesBatch,
  ProcessBadgesResult,
} from "@/lib/firebase/badgeService";
import { OfficialRaceResults } from "@/utils/badgeEvaluator";
import {
  fetchOfficialResultsFromF1Api,
  F1ApiSyncedResults,
} from "@/lib/f1ApiService";
import {
  normalizeDriverList,
  normalizeDnfCount,
  normalizeSafetyCar,
} from "@/lib/scoringEngine";
import {
  ShieldAlert,
  Lock,
  Unlock,
  CheckCircle2,
  Loader2,
  CloudDownload,
  ArrowLeft,
  AlertCircle,
  Trophy,
  Award,
  Flame,
  Users,
  Flag,
  Car,
  X,
  Layers,
  Calendar,
  Timer,
  ChevronDown,
  ChevronUp,
  Save,
} from "lucide-react";

export default function AdminPage() {
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-[#D0D0D2] flex flex-col">
        <Navbar />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-10 space-y-6">
          <AdminGuardAndContent />
        </main>
      </div>
    </ProtectedRoute>
  );
}

function AdminGuardAndContent() {
  const { user, profile, refreshProfile } = useAuth();
  const isAuthorizedAdmin =
    isEmailInInitialAdmins(user?.email) || profile?.role === "Administrador";

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-xl mx-auto my-16 rounded-2xl bg-[#141820] border border-[#E10600]/40 p-8 text-center space-y-4 shadow-2xl">
        <div className="w-14 h-14 rounded-2xl bg-[#E10600]/15 border border-[#E10600]/30 flex items-center justify-center text-[#E10600] mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black text-white">
          Acceso Restringido al Panel de Administrador
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
          Tu cuenta actual (<span className="text-white">{user?.email}</span>)
          no figura en la lista de administradores autorizados.
        </p>
        <div className="pt-2 flex justify-center">
          <GlassButton href="/inicio" variant="subtle" size="sm">
            <ArrowLeft className="w-4 h-4" />
            <span>Volver al Inicio</span>
          </GlassButton>
        </div>
      </div>
    );
  }

  return <AdminPanelContent onScoresUpdated={refreshProfile} />;
}

interface ToastState {
  show: boolean;
  type: "success" | "error" | "info";
  title: string;
  message: string;
}

interface OperationSummary {
  prediccionesEvaluadas: number;
  usuariosActualizados: number;
  badgesUsersCount: number;
  usersBadgesSummary: ProcessBadgesResult["usersSummary"];
}

function AdminPanelContent({
  onScoresUpdated,
}: {
  onScoresUpdated: () => Promise<void>;
}) {
  const { grandPrixList, pilotos, escuderias, getEscuderia, refreshData } =
    useF1Data();

  const [toast, setToast] = useState<ToastState>({
    show: false,
    type: "success",
    title: "",
    message: "",
  });

  useEffect(() => {
    if (!toast.show) return;
    const timer = setTimeout(() => {
      setToast((prev) => ({ ...prev, show: false }));
    }, 6000);
    return () => clearTimeout(timer);
  }, [toast.show]);

  const [selectedGpId, setSelectedGpId] = useState<string>(
    grandPrixList[0]?.id || "gp-bahrein-2027"
  );

  const selectedGp: GrandPrix | undefined =
    grandPrixList.find((g) => g.id === selectedGpId) || grandPrixList[0];

  const [activeAdminTab, setActiveAdminTab] = useState<
    "resultados" | "estadisticas_pilotos" | "carga_manual"
  >("resultados");

  // =========================================================================
  // FORMULARIO DE RESULTADOS OFICIALES 2027 (Sin Q1/Q2)
  // =========================================================================
  const [q3Slots, setQ3Slots] = useState<string[]>(Array(10).fill(""));
  const [p1, setP1] = useState<string>("");
  const [p2, setP2] = useState<string>("");
  const [p3, setP3] = useState<string>("");
  const [posicionColapinto, setPosicionColapinto] = useState<number>(10);
  const [dnfCount, setDnfCount] = useState<number>(0);
  const [vueltaRapida, setVueltaRapida] = useState<string>("");
  const [pilotoDelDia, setPilotoDelDia] = useState<string>("");
  const [escuderiaGanadora, setEscuderiaGanadora] = useState<string>("");
  const [safetyCar, setSafetyCar] = useState<boolean>(false);

  // Bloque Sprint Condicional
  const [sprintPole, setSprintPole] = useState<string>("");
  const [sprintP1, setSprintP1] = useState<string>("");
  const [sprintP2, setSprintP2] = useState<string>("");
  const [sprintP3, setSprintP3] = useState<string>("");

  // Campeones Anuales 2027 (+25 / +50 pts) y bloqueo manual
  const [annualLocked, setAnnualLocked] = useState<boolean>(false);
  const [pilotoCampeonOficial, setPilotoCampeonOficial] = useState<string>("");
  const [escuderiaCampeonaOficial, setEscuderiaCampeonaOficial] =
    useState<string>("");
  const [savingAnnual, setSavingAnnual] = useState<boolean>(false);

  // Estados de proceso y feedback
  const [syncingApi, setSyncingApi] = useState(false);
  const [apiPreviewMeta, setApiPreviewMeta] =
    useState<F1ApiSyncedResults | null>(null);
  const [isSavingAndCalculating, setIsSavingAndCalculating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [operationSummary, setOperationSummary] =
    useState<OperationSummary | null>(null);
  const [showSeedCard, setShowSeedCard] = useState(false);

  const sortedPilotos = useMemo(
    () => [...pilotos].sort((a, b) => a.nombre.localeCompare(b.nombre)),
    [pilotos]
  );

  // Cargar configuración anual 2027
  useEffect(() => {
    getSeason2027Config()
      .then((cfg) => {
        setAnnualLocked(Boolean(cfg.annualPredictionsLocked));
        setPilotoCampeonOficial(cfg.pilotoCampeonOficial || "");
        setEscuderiaCampeonaOficial(cfg.escuderiaCampeonaOficial || "");
      })
      .catch(() => {});
  }, []);

  // Sincronizar formulario cuando cambia el GP seleccionado
  useEffect(() => {
    if (!selectedGp) return;
    const res = selectedGp.resultados_oficiales || ({} as ResultadosOficiales);
    const rawQ3 = normalizeDriverList(res.q3).slice(0, 10);
    setQ3Slots(Array(10).fill("").map((_, i) => rawQ3[i] || ""));

    setP1(res.p1 || "");
    setP2(res.p2 || "");
    setP3(res.p3 || "");
    setPosicionColapinto(
      res.posicion_colapinto !== null && res.posicion_colapinto !== undefined
        ? Number(res.posicion_colapinto)
        : 10
    );
    setDnfCount(normalizeDnfCount(res.dnfCount ?? res.dnf) ?? 0);
    setVueltaRapida(res.vuelta_rapida || "");
    setPilotoDelDia(res.piloto_del_dia || "");
    setEscuderiaGanadora(res.escuderia || "");
    setSafetyCar(normalizeSafetyCar(res.safetyCar) ?? false);

    setSprintPole(res.sprintPole || "");
    setSprintP1(res.sprintP1 || "");
    setSprintP2(res.sprintP2 || "");
    setSprintP3(res.sprintP3 || "");

    setApiPreviewMeta(null);
    setErrorMsg(null);
    setOperationSummary(null);
  }, [selectedGpId, selectedGp]);

  const handleQ3SlotChange = (posIndex: number, driverId: string) => {
    setQ3Slots((prev) => {
      const next = [...prev];
      if (driverId) {
        for (let i = 0; i < 10; i++) {
          if (next[i] === driverId) next[i] = "";
        }
      }
      next[posIndex] = driverId;
      return next;
    });
  };

  const handleSyncApi = async () => {
    if (!selectedGp) return;
    try {
      setSyncingApi(true);
      setErrorMsg(null);
      const synced = await fetchOfficialResultsFromF1Api(selectedGp);
      setApiPreviewMeta(synced);

      if (synced.q3Grid.length > 0) {
        setQ3Slots(Array(10).fill("").map((_, i) => synced.q3Grid[i] || ""));
      }
      if (synced.p1) setP1(synced.p1);
      if (synced.p2) setP2(synced.p2);
      if (synced.p3) setP3(synced.p3);
      if (synced.pilotoDelDiaSuggested) setPilotoDelDia(synced.pilotoDelDiaSuggested);
      if (synced.escuderiaGanadora) setEscuderiaGanadora(synced.escuderiaGanadora);
      if (typeof synced.dnfCount === "number") setDnfCount(synced.dnfCount);
      if (
        synced.posicionColapinto !== null &&
        synced.posicionColapinto !== undefined
      ) {
        setPosicionColapinto(synced.posicionColapinto);
      }
      if (selectedGp.isSprint) {
        if (synced.sprintPole) setSprintPole(synced.sprintPole);
        if (synced.sprintP1) setSprintP1(synced.sprintP1);
        if (synced.sprintP2) setSprintP2(synced.sprintP2);
        if (synced.sprintP3) setSprintP3(synced.sprintP3);
      }

      setToast({
        show: true,
        type: "info",
        title: "Datos precargados desde API F1",
        message:
          "Verificá Piloto del Día, Safety Car y Cantidad de DNFs antes de guardar.",
      });
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo consultar la API de F1.");
    } finally {
      setSyncingApi(false);
    }
  };

  const handleSaveResults = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGp) return;
    setErrorMsg(null);

    const q3Clean = q3Slots.filter(Boolean);
    if (q3Clean.length !== 10) {
      setErrorMsg("Debés completar los 10 puestos de la Clasificación (P1 a P10).");
      return;
    }
    if (!p1 || !p2 || !p3) {
      setErrorMsg("Debés seleccionar el Podio completo de Carrera (P1, P2 y P3).");
      return;
    }
    if (new Set([p1, p2, p3]).size !== 3) {
      setErrorMsg("Los 3 pilotos del podio principal (P1, P2 y P3) deben ser distintos.");
      return;
    }
    if (!vueltaRapida || !pilotoDelDia || !escuderiaGanadora) {
      setErrorMsg(
        "Debés completar Vuelta Rápida, Piloto del Día y Escudería que más suma."
      );
      return;
    }
    if (
      selectedGp.isSprint &&
      (!sprintPole || !sprintP1 || !sprintP2 || !sprintP3)
    ) {
      setErrorMsg("Este GP es Sprint: completá Pole, P1, P2 y P3 de la Sprint.");
      return;
    }

    const intDnf = Math.max(0, Math.min(22, Math.floor(Number(dnfCount) || 0)));

    const oficiales: ResultadosOficiales = {
      q3: q3Clean,
      pole: q3Clean[0],
      p1,
      p2,
      p3,
      posicion_colapinto: posicionColapinto,
      dnfCount: intDnf,
      dnf: intDnf,
      vuelta_rapida: vueltaRapida,
      piloto_del_dia: pilotoDelDia,
      escuderia: escuderiaGanadora,
      safetyCar,
      ...(selectedGp.isSprint
        ? {
            sprintPole,
            sprintP1,
            sprintP2,
            sprintP3,
          }
        : {}),
    };

    try {
      setIsSavingAndCalculating(true);
      const scoreRes = await guardarResultadosYCalcularPuntajes(
        selectedGp,
        oficiales
      );

      const officialForBadges: OfficialRaceResults = {
        ...oficiales,
        isSprint: Boolean(selectedGp.isSprint),
      };
      const badgesRes = await processRaceBadgesBatch(
        selectedGp.id,
        officialForBadges
      );

      setOperationSummary({
        prediccionesEvaluadas: scoreRes.prediccionesEvaluadas,
        usuariosActualizados: scoreRes.usuariosActualizados,
        badgesUsersCount: badgesRes.updatedUsersCount,
        usersBadgesSummary: badgesRes.usersSummary,
      });

      await Promise.all([refreshData(), onScoresUpdated()]);

      setToast({
        show: true,
        type: "success",
        title: `¡Resultados 2027 de ${selectedGp.nombre} Guardados!`,
        message: `${scoreRes.prediccionesEvaluadas} predicciones recalculadas y ${scoreRes.usuariosActualizados} usuarios actualizados de forma idempotente.`,
      });
    } catch (err: any) {
      console.error("Error al guardar resultados:", err);
      setErrorMsg(err?.message || "Error al guardar resultados y calcular puntajes.");
    } finally {
      setIsSavingAndCalculating(false);
    }
  };

  const handleToggleAnnualLock = async () => {
    const nextVal = !annualLocked;
    try {
      setSavingAnnual(true);
      await saveSeason2027Config({ annualPredictionsLocked: nextVal });
      setAnnualLocked(nextVal);
      setToast({
        show: true,
        type: "info",
        title: nextVal
          ? "Predicciones Anuales Bloqueadas"
          : "Predicciones Anuales Habilitadas",
        message: nextVal
          ? "Los usuarios ya no pueden modificar sus Campeones 2027."
          : "Los usuarios pueden editar sus Campeones 2027 desde /mis-pronosticos.",
      });
    } catch (err: any) {
      setToast({
        show: true,
        type: "error",
        title: "Error al actualizar bloqueo",
        message: err?.message || "No se pudo guardar la configuración.",
      });
    } finally {
      setSavingAnnual(false);
    }
  };

  const handleSaveAnnualChampions = async () => {
    try {
      setSavingAnnual(true);
      const res = await recalcularCampeonesAnualesYGlobales2027(
        pilotoCampeonOficial || null,
        escuderiaCampeonaOficial || null,
        annualLocked
      );
      await onScoresUpdated();
      setToast({
        show: true,
        type: "success",
        title: "¡Campeones Anuales 2027 Actualizados!",
        message: `Se recalcularon +25 / +50 pts de forma idempotente en ${res.usuariosActualizados} usuarios.`,
      });
    } catch (err: any) {
      setToast({
        show: true,
        type: "error",
        title: "Error al recalcular campeones",
        message: err?.message || "Ocurrió un error al guardar los campeones.",
      });
    } finally {
      setSavingAnnual(false);
    }
  };

  const selectCls =
    "w-full bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2 text-xs font-bold text-white focus:outline-none focus:border-[#38BDF8]";

  return (
    <div className="space-y-6">
      {/* Toast flotante */}
      {toast.show && (
        <div
          className={`fixed bottom-20 md:bottom-6 right-4 z-50 max-w-md rounded-2xl border p-4 shadow-2xl flex items-start gap-3 animate-in fade-in ${
            toast.type === "success"
              ? "bg-[#141820] border-emerald-500/50 text-emerald-200"
              : toast.type === "error"
              ? "bg-[#141820] border-[#E10600]/60 text-red-200"
              : "bg-[#141820] border-[#38BDF8]/50 text-sky-200"
          }`}
        >
          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
          <div className="flex-1 text-xs">
            <p className="font-black text-white">{toast.title}</p>
            <p className="mt-0.5 opacity-90">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast((p) => ({ ...p, show: false }))}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Cabecera Admin */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#141820] border border-[#232A38] rounded-2xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#E10600]/15 border border-[#E10600]/35 flex items-center justify-center text-[#E10600] shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
              Panel de Administración • Temporada 2027
            </h1>
            <p className="text-xs text-slate-400">
              Resultados oficiales, motor idempotente 2027, Turbos, Campeones Anuales y estadísticas de pilotos.
            </p>
          </div>
        </div>

        {/* Selector de GP */}
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#38BDF8] shrink-0" />
          <select
            value={selectedGpId}
            onChange={(e) => setSelectedGpId(e.target.value)}
            className="bg-[#0B0D12] border border-[#232A38] rounded-xl px-3 py-2 text-xs font-black text-white focus:outline-none focus:border-[#38BDF8]"
          >
            {grandPrixList.map((gp) => (
              <option key={gp.id} value={gp.id}>
                R{gp.ronda} • {gp.bandera} {gp.nombre}
                {gp.isSprint ? " ⚡" : ""} ({gp.estado})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Subpestañas */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveAdminTab("resultados")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
            activeAdminTab === "resultados"
              ? "bg-emerald-500/15 border-emerald-400/50 text-emerald-300"
              : "bg-[#141820] border-[#232A38] text-slate-400 hover:text-white"
          }`}
        >
          🏁 Resultados Oficiales 2027
        </button>
        <button
          type="button"
          onClick={() => setActiveAdminTab("estadisticas_pilotos")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
            activeAdminTab === "estadisticas_pilotos"
              ? "bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#38BDF8]"
              : "bg-[#141820] border-[#232A38] text-slate-400 hover:text-white"
          }`}
        >
          📊 Estadísticas F1 (Pilotos)
        </button>
        <button
          type="button"
          onClick={() => setActiveAdminTab("carga_manual")}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider border transition-all cursor-pointer ${
            activeAdminTab === "carga_manual"
              ? "bg-amber-400/15 border-amber-400/50 text-amber-300"
              : "bg-[#141820] border-[#232A38] text-slate-400 hover:text-white"
          }`}
        >
          📥 Carga Manual de Pronósticos
        </button>
      </div>

      {activeAdminTab === "estadisticas_pilotos" ? (
        <AdminDriverStatsTab
          selectedGp={selectedGp}
          pilotos={pilotos}
          escuderias={escuderias}
          getEscuderia={getEscuderia}
          onStatsUpdated={async () => {
            await refreshData();
          }}
        />
      ) : activeAdminTab === "carga_manual" ? (
        <AdminManualPredictionTab
          grandPrixList={grandPrixList}
          pilotos={pilotos}
          escuderias={escuderias}
          onNotify={(type, title, message) =>
            setToast({ show: true, type, title, message })
          }
        />
      ) : (
        <div className="space-y-6">
          {/* FORMULARIO PRINCIPAL DE RESULTADOS OFICIALES 2027 */}
          {selectedGp && (
            <form
              onSubmit={handleSaveResults}
              className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 shadow-xl space-y-6"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232A38] pb-4">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">{selectedGp.bandera}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base sm:text-lg font-black text-white">
                        {selectedGp.nombre}
                      </h2>
                      {selectedGp.isSprint && <SprintBadgeIcon />}
                    </div>
                    <p className="text-xs text-slate-400">
                      Motor 2027: Qualy Top 10 (11 pts) + Carrera (17 pts + Turbo)
                      {selectedGp.isSprint ? " + Sprint (7 pts)" : ""}
                    </p>
                  </div>
                </div>

                <GlassButton
                  type="button"
                  variant="cyan"
                  size="sm"
                  disabled={syncingApi}
                  onClick={handleSyncApi}
                >
                  {syncingApi ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudDownload className="w-4 h-4" />
                  )}
                  <span>
                    {syncingApi ? "Consultando API..." : "Precargar desde API F1"}
                  </span>
                </GlassButton>
              </div>

              {apiPreviewMeta && (
                <div className="rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-4 py-2.5 text-xs text-sky-200">
                  API sincronizada ({apiPreviewMeta.sourceLabel}). Completá manualmente Vuelta Rápida, Piloto del Día y Safety Car si corresponde.
                </div>
              )}

              {errorMsg && (
                <div className="rounded-xl bg-[#E10600]/15 border border-[#E10600]/40 px-4 py-3 flex items-center gap-2 text-xs text-red-200 font-bold">
                  <AlertCircle className="w-4 h-4 text-[#E10600] shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* 1. QUALY TOP 10 (P1 a P10) */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Flag className="w-4 h-4 text-[#38BDF8]" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-[#38BDF8]">
                    1. Clasificación • Top 10 Exacto (1 pt c/u + 1 pt Pole)
                  </h3>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {q3Slots.map((val, idx) => (
                    <div key={idx} className="space-y-1">
                      <label className="block text-[10px] font-black uppercase font-mono text-slate-400">
                        {idx === 0 ? "P1 • POLE (+2)" : `P${idx + 1} (+1)`}
                      </label>
                      <select
                        value={val}
                        onChange={(e) => handleQ3SlotChange(idx, e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- Elegir --</option>
                        {sortedPilotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.id} - {p.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. CARRERA PRINCIPAL */}
              <div className="space-y-4 pt-4 border-t border-[#232A38]">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  <h3 className="text-xs font-black uppercase tracking-wider text-emerald-400">
                    2. Carrera Principal (17 pts base + Turbo 2x)
                  </h3>
                </div>

                {/* Podio P1 / P2 / P3 */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-amber-300 mb-1">
                      🥇 P1 Ganador (5 pts)
                    </label>
                    <select
                      value={p1}
                      onChange={(e) => setP1(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Piloto P1 --</option>
                      {sortedPilotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-300 mb-1">
                      🥈 P2 Segundo (3 pts)
                    </label>
                    <select
                      value={p2}
                      onChange={(e) => setP2(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Piloto P2 --</option>
                      {sortedPilotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black uppercase text-amber-600 mb-1">
                      🥉 P3 Tercero (2 pts)
                    </label>
                    <select
                      value={p3}
                      onChange={(e) => setP3(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Piloto P3 --</option>
                      {sortedPilotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Colapa, DNF Count (entero), VR, DOTD, Escudería, Safety Car */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[10px] font-black uppercase text-[#38BDF8] mb-1">
                      🇦🇷 Posición Colapa (2 pts)
                    </label>
                    <select
                      value={posicionColapinto}
                      onChange={(e) => setPosicionColapinto(Number(e.target.value))}
                      className={selectCls}
                    >
                      {Array.from({ length: 22 }, (_, i) => i + 1).map((pos) => (
                        <option key={pos} value={pos}>
                          P{pos}
                        </option>
                      ))}
                      <option value={0}>DNF (Abandono)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-amber-400 mb-1">
                      Cantidad exacta de DNFs (entero, 1 pt)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={22}
                      step={1}
                      value={dnfCount}
                      onChange={(e) =>
                        setDnfCount(
                          Math.max(0, Math.min(22, Math.floor(Number(e.target.value) || 0)))
                        )
                      }
                      className={`${selectCls} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-purple-300 mb-1 flex items-center gap-1">
                      <Timer className="w-3 h-3" /> Vuelta Rápida (1 pt)
                    </label>
                    <select
                      value={vueltaRapida}
                      onChange={(e) => setVueltaRapida(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Piloto VR --</option>
                      {sortedPilotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-amber-300 mb-1 flex items-center gap-1">
                      <Flame className="w-3 h-3" /> Piloto del Día • DOTD (1 pt)
                    </label>
                    <select
                      value={pilotoDelDia}
                      onChange={(e) => setPilotoDelDia(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Piloto DOTD --</option>
                      {sortedPilotos.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre} ({p.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-slate-300 mb-1">
                      Escudería que más suma (1 pt)
                    </label>
                    <select
                      value={escuderiaGanadora}
                      onChange={(e) => setEscuderiaGanadora(e.target.value)}
                      className={selectCls}
                    >
                      <option value="">-- Escudería Top --</option>
                      {escuderias.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.nombre} ({e.id})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase text-amber-300 mb-1 flex items-center gap-1">
                      <Car className="w-3 h-3" /> Safety Car en Carrera (1 pt)
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setSafetyCar(true)}
                        className={`py-2 rounded-xl text-xs font-black uppercase border cursor-pointer ${
                          safetyCar
                            ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                            : "bg-[#0B0D12] text-slate-400 border-[#232A38]"
                        }`}
                      >
                        Sí
                      </button>
                      <button
                        type="button"
                        onClick={() => setSafetyCar(false)}
                        className={`py-2 rounded-xl text-xs font-black uppercase border cursor-pointer ${
                          !safetyCar
                            ? "bg-emerald-500 text-[#0B0D12] border-emerald-300"
                            : "bg-[#0B0D12] text-slate-400 border-[#232A38]"
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. SPRINT (SOLO SI isSprint === true) */}
              {selectedGp.isSprint && (
                <div className="space-y-3 pt-4 border-t border-[#232A38]">
                  <div className="flex items-center gap-2">
                    <SprintBadgeIcon />
                    <h3 className="text-xs font-black uppercase tracking-wider text-amber-300">
                      3. Carrera Sprint (7 pts)
                    </h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[10px] font-black uppercase text-amber-300 mb-1">
                        Pole Sprint (1 pt)
                      </label>
                      <select
                        value={sprintPole}
                        onChange={(e) => setSprintPole(e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- Pole --</option>
                        {sortedPilotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-amber-300 mb-1">
                        P1 Sprint (3 pts)
                      </label>
                      <select
                        value={sprintP1}
                        onChange={(e) => setSprintP1(e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- P1 --</option>
                        {sortedPilotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-slate-300 mb-1">
                        P2 Sprint (2 pts)
                      </label>
                      <select
                        value={sprintP2}
                        onChange={(e) => setSprintP2(e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- P2 --</option>
                        {sortedPilotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-black uppercase text-amber-600 mb-1">
                        P3 Sprint (1 pt)
                      </label>
                      <select
                        value={sprintP3}
                        onChange={(e) => setSprintP3(e.target.value)}
                        className={selectCls}
                      >
                        <option value="">-- P3 --</option>
                        {sortedPilotos.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.nombre} ({p.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Botón Guardar y Recalcular */}
              <div className="pt-4 border-t border-[#232A38] flex flex-wrap items-center justify-between gap-4">
                <p className="text-[11px] text-slate-400">
                  Recálculo 100% idempotente: podés editar y volver a guardar sin duplicar puntos ni copas.
                </p>
                <GlassButton
                  type="submit"
                  variant="emerald"
                  size="md"
                  disabled={isSavingAndCalculating}
                >
                  {isSavingAndCalculating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>
                    {isSavingAndCalculating
                      ? "Calculando..."
                      : "Guardar Resultados y Recalcular"}
                  </span>
                </GlassButton>
              </div>

              {operationSummary && (
                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4 flex flex-wrap items-center gap-4 text-xs text-emerald-200">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Users className="w-4 h-4 text-emerald-400" />
                    Predicciones evaluadas:{" "}
                    <strong className="text-white">
                      {operationSummary.prediccionesEvaluadas}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Award className="w-4 h-4 text-amber-400" />
                    Usuarios actualizados (puntos + 16 copas):{" "}
                    <strong className="text-white">
                      {operationSummary.usuariosActualizados}
                    </strong>
                  </span>
                </div>
              )}
            </form>
          )}

          {/* CAMPEONES ANUALES 2027 (+25 / +50 PTS) */}
          <div className="rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#232A38] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-black text-white">
                    Campeones Anuales 2027 (+25 / +50 pts)
                  </h2>
                  <p className="text-xs text-slate-400">
                    Bloqueá/desbloqueá la edición anual de los jugadores y cargá los campeones oficiales al final del año.
                  </p>
                </div>
              </div>

              <GlassButton
                type="button"
                variant="subtle"
                size="sm"
                disabled={savingAnnual}
                onClick={handleToggleAnnualLock}
              >
                {annualLocked ? (
                  <Lock className="w-3.5 h-3.5 text-[#E10600]" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>
                  {annualLocked
                    ? "Anuales Bloqueadas (Desbloquear)"
                    : "Anuales Abiertas (Bloquear)"}
                </span>
              </GlassButton>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-black uppercase text-[#38BDF8] mb-1">
                  Piloto Campeón Oficial 2027 (+25 pts)
                </label>
                <select
                  value={pilotoCampeonOficial}
                  onChange={(e) => setPilotoCampeonOficial(e.target.value)}
                  className={selectCls}
                >
                  <option value="">-- Aún sin definir --</option>
                  {sortedPilotos.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre} ({p.id})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-black uppercase text-[#38BDF8] mb-1">
                  Escudería Campeona Oficial 2027 (+25 pts)
                </label>
                <select
                  value={escuderiaCampeonaOficial}
                  onChange={(e) => setEscuderiaCampeonaOficial(e.target.value)}
                  className={selectCls}
                >
                  <option value="">-- Aún sin definir --</option>
                  {escuderias.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre} ({e.id})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <GlassButton
                type="button"
                variant="emerald"
                size="sm"
                disabled={savingAnnual}
                onClick={handleSaveAnnualChampions}
              >
                {savingAnnual ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trophy className="w-4 h-4" />
                )}
                <span>Guardar Campeones y Recalcular (+25 / +50 pts)</span>
              </GlassButton>
            </div>
          </div>

          {/* PANEL COLAPSABLE DE SEED / RESET TEMPORADA 2027 */}
          <div className="rounded-2xl bg-[#141820] border border-[#232A38] overflow-hidden">
            <button
              type="button"
              onClick={() => setShowSeedCard((v) => !v)}
              className="w-full px-5 py-4 flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-300 hover:text-white cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#38BDF8]" />
                Herramientas de Base de Datos / Reinicio Temporada 2027
              </span>
              {showSeedCard ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
            {showSeedCard && (
              <div className="p-5 pt-0">
                <AdminSeedCard />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
