"use client";

import React, { useState } from "react";
import { GrandPrix } from "@/types/f1";
import { usePredictionWizard } from "@/context/PredictionWizardContext";
import { normalizeDriverList, normalizeDnfCount } from "@/lib/scoringEngine";
import { getCircuitImageUrl } from "@/data/f1InitialData";
import { CircuitTrackSilhouette } from "@/components/CircuitTrackSilhouette";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { GlassButton } from "@/components/GlassButton";
import {
  Clock,
  Zap,
  ChevronDown,
  ChevronUp,
  Flag,
  Lock,
} from "lucide-react";

interface GrandPrixCardProps {
  gp: GrandPrix;
}

export const GrandPrixCard: React.FC<GrandPrixCardProps> = ({ gp }) => {
  const { openWizard } = usePredictionWizard();
  const [showResults, setShowResults] = useState(false);
  const circuitImgUrl = getCircuitImageUrl(gp);

  // Formato de fecha para qualyStartTime
  const qualyDate = new Date(gp.qualyStartTime);
  const formattedQualy = isNaN(qualyDate.getTime())
    ? gp.qualyStartTime
    : qualyDate.toLocaleDateString("es-ES", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

  // Verificar si faltan menos de 60 minutos para qualyStartTime
  const diffMin = !isNaN(qualyDate.getTime())
    ? Math.floor((qualyDate.getTime() - Date.now()) / (1000 * 60))
    : null;
  const isLocked =
    gp.estado === "finalizado" ||
    gp.estado === "cancelado" ||
    (diffMin !== null && diffMin < 60);

  const res = gp.resultados_oficiales;
  const q3Arr = normalizeDriverList(res.q3);
  const dnfVal = normalizeDnfCount(res.dnfCount ?? res.dnf);

  return (
    <div className="relative overflow-hidden rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-6 flex flex-col justify-between hover:border-emerald-500/35 transition-all shadow-xl">
      {/* Marca de agua SVG de la pista de fondo */}
      <div
        aria-hidden="true"
        className="absolute -right-4 -bottom-4 opacity-[0.07] pointer-events-none w-44 h-44 flex items-center justify-center"
      >
        <CircuitTrackSilhouette
          silueta={circuitImgUrl}
          size="lg"
          className="w-full h-full"
        />
      </div>

      <div className="relative z-10">
        {/* Encabezado de la Carrera */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              {gp.bandera && <span className="text-xl shrink-0">{gp.bandera}</span>}
              <h3 className="font-black text-white text-base sm:text-lg leading-tight tracking-tight truncate">
                {gp.nombre}
              </h3>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              {gp.ronda ? `Ronda ${gp.ronda} • ` : ""}
              {gp.circuito || gp.pais}
            </p>
          </div>

          {/* Badges de Estado y Sprint */}
          <div className="flex items-center gap-1.5 shrink-0">
            {gp.isSprint && <SprintBadgeIcon />}
            <span
              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full border ${
                gp.estado === "finalizado"
                  ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  : "bg-amber-500/15 text-amber-300 border-amber-500/30"
              }`}
            >
              {gp.estado}
            </span>
          </div>
        </div>

        {/* Fecha Límite / Qualy Start Time */}
        <div className="bg-[#0B0D12] border border-[#232A38] rounded-xl p-3 mb-4 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#E10600]" />
              Cierre (60m antes Qualy):
            </span>
            <span className="font-semibold text-white capitalize">
              {formattedQualy}
            </span>
          </div>
        </div>

        {/* Desplegable de Resultados Oficiales */}
        <div className="mb-4">
          <button
            type="button"
            onClick={() => setShowResults(!showResults)}
            className="w-full flex items-center justify-between text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 py-1.5 px-2.5 rounded-lg bg-[#15151E] border border-[#2D2D38] transition-colors"
          >
            <span>Ver Resultados Oficiales Cargados</span>
            {showResults ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showResults && (
            <div className="mt-2 p-3 rounded-xl bg-[#15151E] border border-[#2D2D38] text-[11px] space-y-2 text-zinc-300">
              <div className="space-y-1">
                <div>
                  <span className="text-[#8E8E93]">Qualy Top 10:</span>{" "}
                  <span className="font-mono text-white">
                    {q3Arr.length > 0 ? q3Arr.slice(0, 3).join(", ") + "..." : "—"}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1 pt-1">
                  <div>
                    <span className="text-[#8E8E93]">Podio Carrera:</span>{" "}
                    <span className="font-mono text-white">
                      {res.p1 || "—"} / {res.p2 || "—"} / {res.p3 || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8E8E93]">Vuelta Rápida:</span>{" "}
                    <span className="font-mono text-white">
                      {res.vuelta_rapida || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8E8E93]">Piloto del Día:</span>{" "}
                    <span className="font-mono text-white">
                      {res.piloto_del_dia || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8E8E93]">Cantidad DNF:</span>{" "}
                    <span className="font-mono text-white">
                      {dnfVal !== null ? `${dnfVal} DNF` : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8E8E93]">Escudería Top:</span>{" "}
                    <span className="font-mono text-white">
                      {res.escuderia || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#8E8E93]">Safety Car:</span>{" "}
                    <span className="font-mono text-white">
                      {res.safetyCar === true ? "Sí" : res.safetyCar === false ? "No" : "—"}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-amber-400">🇦🇷 Pos. Colapinto:</span>{" "}
                    <span className="font-mono text-white">
                      {res.posicion_colapinto === 0
                        ? "DNF"
                        : res.posicion_colapinto
                        ? `P${res.posicion_colapinto}`
                        : "—"}
                    </span>
                  </div>
                </div>
              </div>

              {gp.isSprint && (
                <div className="pt-2 border-t border-[#2D2D38] text-amber-200/90">
                  <span className="font-bold block mb-1">
                    Resultados Sprint:
                  </span>
                  <div className="grid grid-cols-2 gap-1 text-[10px]">
                    <div>
                      Sprint Pole:{" "}
                      <span className="font-mono">{res.sprintPole || "—"}</span>
                    </div>
                    <div>
                      Podio Sprint:{" "}
                      <span className="font-mono">
                        {res.sprintP1 || "—"} / {res.sprintP2 || "—"} /{" "}
                        {res.sprintP3 || "—"}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Botón Acción para abrir el Wizard Paso a Paso */}
      <GlassButton
        type="button"
        onClick={() => openWizard(gp)}
        variant={isLocked ? "subtle" : "emerald"}
        size="sm"
        fullWidth
      >
        {isLocked ? (
          <>
            <Lock className="w-3.5 h-3.5 text-[#E10600]" />
            <span>Pronóstico Cerrado (Ver Estado)</span>
          </>
        ) : (
          <>
            <Flag className="w-3.5 h-3.5" />
            <span>CARGAR MI PRONÓSTICO</span>
          </>
        )}
      </GlassButton>
    </div>
  );
};
