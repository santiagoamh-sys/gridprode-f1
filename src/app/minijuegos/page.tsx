"use client";

import React, { useMemo, useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Navbar } from "@/components/Navbar";
import { GlassButton } from "@/components/GlassButton";
import { SprintBadgeIcon } from "@/components/SprintBadgeIcon";
import { useF1Data } from "@/context/F1DataContext";
import { getActiveMinigameGp } from "@/utils/minigameSchedule";
import { CircuitTrackSilhouette } from "@/components/CircuitTrackSilhouette";
import { getCircuitImageUrl } from "@/data/f1InitialData";
import { GrandPrix } from "@/types/f1";
import {
  Timer,
  Brain,
  Gamepad2,
  Play,
  Sparkles,
  Zap,
  HelpCircle,
  Gauge,
  Flag,
} from "lucide-react";

export default function MinijuegosHubPage() {
  const { user } = useAuth();
  const { grandPrixList, allGrandPrixList } = useF1Data();
  const [vueltaAttempts, setVueltaAttempts] = useState<number>(0);

  // Carrera Activa de Minijuegos: primer GP de 2027 ordenado por ronda cuyo estado no sea "finalizado"
  const carreraActiva: GrandPrix | null = useMemo(() => {
    const source =
      allGrandPrixList && allGrandPrixList.length > 0
        ? allGrandPrixList
        : grandPrixList;
    return getActiveMinigameGp(source);
  }, [grandPrixList, allGrandPrixList]);

  useEffect(() => {
    if (!db || !user?.uid || !carreraActiva?.id) return;
    let active = true;
    getDoc(doc(db, "users", user.uid, "intentosVuelta", carreraActiva.id))
      .then((snap) => {
        if (!active) return;
        if (snap.exists()) {
          const data = snap.data();
          const count = Number(data?.intentosUsados ?? data?.intentos ?? 0);
          setVueltaAttempts(Number.isFinite(count) ? count : 0);
        } else {
          setVueltaAttempts(0);
        }
      })
      .catch(() => {
        if (active) setVueltaAttempts(0);
      });
    return () => {
      active = false;
    };
  }, [user?.uid, carreraActiva?.id]);

  const games = useMemo(
    () => [
      {
        id: "semaforo",
        title: "Semáforo de Largada",
        subtitle: "Test de Reflejos FIA F1",
        description:
          "Pon a prueba tu tiempo de reacción frente a las 5 luces rojas oficiales. Espera a que se enciendan una por una y lánzate apenas se apaguen sin cometer Jump Start.",
        href: "/minijuegos/semaforo",
        icon: Timer,
        badgeIcon: Zap,
        badgeText: "Reflejos en ms",
        accentColor: "#E10600",
        buttonVariant: "subtle" as const,
      },
      {
        id: "trivia",
        title: "Trivia Semanal",
        subtitle: `${carreraActiva?.nombre || "Temporada 2027"}`,
        description:
          "Responde 5 preguntas de opción múltiple del GP activo con 15 segundos por pregunta y suma aciertos para el Top 3 anual 2027.",
        href: "/minijuegos/trivia",
        icon: Brain,
        badgeIcon: HelpCircle,
        badgeText: "5 preguntas • 15s",
        accentColor: "#10B981",
        buttonVariant: "emerald" as const,
      },
      {
        id: "vuelta",
        title: "Vuelta Rápida",
        subtitle: `${carreraActiva?.nombre || "Próximo GP"}`,
        description: `Domina los 8 APEX de ${carreraActiva?.circuito || "el circuito activo"} en una vuelta lanzada de 10 segundos. El mejor de la fecha suma +1 pt extra.`,
        href: carreraActiva
          ? `/minijuegos/vuelta?gp=${carreraActiva.id}`
          : "/minijuegos/vuelta",
        icon: Gauge,
        badgeIcon: Flag,
        badgeText: `${Math.min(vueltaAttempts, 5)}/5 intentos`,
        accentColor: "#38BDF8",
        buttonVariant: "cyan" as const,
      },
    ],
    [carreraActiva, vueltaAttempts]
  );

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-[#0B0D12] text-[#D0D0D2] flex flex-col">
        <Navbar />

        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-10 space-y-6">
          {/* Encabezado del Hub */}
          <div className="relative overflow-hidden rounded-2xl bg-[#141820] border border-[#232A38] p-5 sm:p-7 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#E10600]/10 border border-[#E10600]/30 text-[#E10600] text-[10px] font-black uppercase tracking-wider">
                  <Gamepad2 className="w-3.5 h-3.5" />
                  <span>Zona Arcade • Temporada 2027</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  Hub de Minijuegos
                </h1>
                <p className="text-xs sm:text-sm text-[#8E96A4] leading-relaxed">
                  Entrena tus reflejos de largada, sumá aciertos en la Trivia Semanal y peleá por el +1 pt extra en Vuelta Rápida.
                </p>
              </div>

              {carreraActiva && (
                <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-[#0B0D12] border border-[#232A38] shrink-0">
                  <span className="text-2xl leading-none">{carreraActiva.bandera}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[10px] font-black text-[#38BDF8] uppercase tracking-wider">
                        GP Activo • R{carreraActiva.ronda}
                      </p>
                      {carreraActiva.isSprint && <SprintBadgeIcon />}
                    </div>
                    <p className="text-xs font-black text-white truncate">
                      {carreraActiva.nombre}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Grilla de 3 Tarjetas de Juegos */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {games.map((game) => {
              const Icon = game.icon;
              const BadgeIcon = game.badgeIcon;
              return (
                <div
                  key={game.id}
                  className="group relative rounded-2xl bg-[#141820] border border-[#232A38] hover:border-[#323C50] p-5 sm:p-6 flex flex-col justify-between transition-all shadow-lg overflow-hidden"
                >
                  <div className="space-y-4 relative z-10">
                    {/* Fila superior: Ícono principal + Badge */}
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: `${game.accentColor}15`,
                          borderColor: `${game.accentColor}40`,
                          color: game.accentColor,
                        }}
                      >
                        <Icon className="w-6 h-6" />
                      </div>

                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B0D12] border border-[#232A38] text-[11px] font-bold text-[#D0D0D2] tabular-nums">
                        <BadgeIcon
                          className="w-3.5 h-3.5"
                          style={{ color: game.accentColor }}
                        />
                        {game.badgeText}
                      </span>
                    </div>

                    {/* Textos del juego */}
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <p
                          className="text-[11px] font-black uppercase tracking-wider truncate"
                          style={{ color: game.accentColor }}
                        >
                          {game.subtitle}
                        </p>
                        {game.id !== "semaforo" && carreraActiva?.isSprint && (
                          <SprintBadgeIcon />
                        )}
                      </div>
                      <h2 className="text-xl font-black text-white tracking-tight">
                        {game.title}
                      </h2>
                      <p className="text-xs text-[#8E96A4] leading-relaxed">
                        {game.description}
                      </p>
                    </div>

                    {/* Trazado / Silueta Oficial del Circuito Activo para Vuelta Rápida */}
                    {game.id === "vuelta" && carreraActiva && (
                      <div className="p-3 rounded-xl bg-[#0B0D12] border border-[#232A38] flex flex-col items-center justify-center relative overflow-hidden">
                        <div className="w-full flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm">{carreraActiva.bandera}</span>
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#8E96A4]">
                              Circuito Activo
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-[#38BDF8] font-bold bg-[#38BDF8]/10 border border-[#38BDF8]/25 px-2 py-0.5 rounded-full">
                            R{carreraActiva.ronda}
                          </span>
                        </div>

                        <div className="h-20 w-full flex items-center justify-center py-1">
                          <CircuitTrackSilhouette
                            silueta={getCircuitImageUrl(carreraActiva)}
                            titulo={carreraActiva.nombre}
                            bandera={carreraActiva.bandera}
                            size="md"
                            className="max-h-full opacity-90"
                          />
                        </div>

                        <span className="text-[11px] font-bold text-white/90 truncate max-w-full text-center mt-1">
                          {carreraActiva.circuito || carreraActiva.nombre}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Botón de Acción con GlassButton */}
                  <div className="pt-4 mt-5 border-t border-[#232A38] relative z-10">
                    <GlassButton
                      href={game.href}
                      variant={game.buttonVariant}
                      size="md"
                      fullWidth
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Jugar</span>
                    </GlassButton>
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}
