"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase/config";
import { GlassButton } from "@/components/GlassButton";
import {
  X,
  Flag,
  ClipboardCheck,
  Zap,
  Trophy,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
} from "lucide-react";

interface OnboardingGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  userId?: string | null;
  onCompleted?: () => void;
}

const STEPS = [
  {
    icon: Flag,
    accent: "text-[#E10600]",
    bgAccent: "bg-[#E10600]/15 border-[#E10600]/35",
    eyebrow: "Paso 1 de 5 • Temporada 2027",
    title: "¡Bienvenido a GridProde F1 2027!",
    body: "Arranca una nueva temporada con 24 Grandes Premios oficiales, tabla de posiciones desde cero y cierre automático en cada fecha.",
    bullets: [
      "24 Grandes Premios oficiales (incluyendo Portimão, Madrid - Madring y Estambul).",
      "Cierre automático al arrancar la Qualy — o la Sprint Qualy cuando es finde Sprint ⚡.",
      "Personalizá tu escudería y auto desde tu Driver Card en el Inicio.",
    ],
  },
  {
    icon: ClipboardCheck,
    accent: "text-emerald-400",
    bgAccent: "bg-emerald-500/15 border-emerald-500/35",
    eyebrow: "Paso 2 de 5 • Sistema de Puntajes 2027",
    title: "Qué Pronosticás y Cuánto Suma",
    body: "Cada fin de semana suma hasta 28 pts en GP normal o 35 pts en finde Sprint (sin contar Turbo ni el +1 extra de Vuelta Rápida):",
    bullets: [
      "Qualy (11 pts): Top 10 exacto (1 pt c/u) + 1 pt extra por acertar la Pole Position.",
      "Carrera (17 pts): P1 (5), P2 (3), P3 (2), Posición Colapa (2), Cantidad exacta de DNFs (1), Vuelta Rápida (1), Piloto del Día (1), Escudería top (1) y Safety Car Sí/No (1).",
      "Sprint (7 pts): Pole Sprint (1), P1 (3), P2 (2) y P3 (1).",
    ],
  },
  {
    icon: Zap,
    accent: "text-amber-300",
    bgAccent: "bg-amber-400/15 border-amber-400/35",
    eyebrow: "Paso 3 de 5 • Estrategia de Temporada",
    title: "Turbos y Campeones Anuales",
    body: "Sumá puntos clave con tus 3 comodines de temporada y tus predicciones de Campeones 2027:",
    bullets: [
      "3 Turbos al año: usá máx. 1 por finde para duplicar una sola predicción de Carrera (ej. P1 con Turbo = 10 pts).",
      "Predicciones Anuales (+50 pts): elegí antes del cierre de la Ronda 1 al Campeón de Pilotos (25 pts) y de Constructores (25 pts).",
      "Cargá tus Campeones Anuales desde el Inicio (se muestran en tu Driver Card) y revisá tus Turbos (X/3) en Mis Pronósticos.",
    ],
  },
  {
    icon: Trophy,
    accent: "text-amber-300",
    bgAccent: "bg-amber-500/15 border-amber-500/35",
    eyebrow: "Paso 4 de 5 • Puntos y Trofeos",
    title: "Tabla y 16 Copas",
    body: "Seguí tu posición en el Leaderboard 2027 y desbloqueá insignias coleccionables de Bronce, Plata y Oro.",
    bullets: [
      "Las 16 Copas permanecen bloqueadas hasta alcanzar el mínimo de aciertos de Bronce, mostrando tu progreso numérico.",
      "Cada copa es 100% individual por jugador y se recalcula automáticamente al finalizar cada GP.",
      "Consultá el desglose fecha por fecha (Qualy, Carrera, Turbo, Sprint y Extras) en la Tabla General.",
    ],
  },
  {
    icon: Gamepad2,
    accent: "text-sky-400",
    bgAccent: "bg-sky-500/15 border-sky-500/35",
    eyebrow: "Paso 5 de 5 • Zona Arcade",
    title: "Minijuegos Semanales",
    body: "Entre carreras competí en los 3 minijuegos de GridProde que se actualizan automáticamente con cada GP activo:",
    bullets: [
      "Trivia Semanal: 5 preguntas del GP activo + Top 3 anual acumulado.",
      "Vuelta Rápida: 5 intentos por GP y +1 pt extra en la tabla general al mejor puntaje de la fecha.",
      "Semáforo de Largada: poné a prueba tus reflejos en milisegundos.",
    ],
  },
];

export function getOnboardingStorageKey(uid: string): string {
  return `gridprode_onboarding_seen_2027_${uid}`;
}

export const OnboardingGuideModal: React.FC<OnboardingGuideModalProps> = ({
  isOpen,
  onClose,
  userId,
  onCompleted,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    setStepIndex(0);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleFinish();
    };
    window.addEventListener("keydown", handleKey);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const persistSeen = async () => {
    if (!userId) return;
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(getOnboardingStorageKey(userId), "true");
      }
      if (db) {
        await setDoc(
          doc(db, "users", userId),
          {
            hasSeenOnboarding: true,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        );
      }
    } catch (err) {
      console.warn("No se pudo guardar hasSeenOnboarding:", err);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    await persistSeen();
    setSaving(false);
    if (onCompleted) onCompleted();
    onClose();
  };

  if (!mounted || !isOpen) return null;

  const step = STEPS[stepIndex];
  const Icon = step.icon;
  const isLast = stepIndex === STEPS.length - 1;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      onClick={handleFinish}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-[#141820] border border-[#232A38] p-6 sm:p-7 shadow-[0_24px_64px_rgba(0,0,0,0.8)] space-y-5"
      >
        {/* Línea de velocidad superior */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-gradient-to-r from-[#E10600] via-sky-400 to-emerald-400" />

        {/* Botón cerrar */}
        <button
          type="button"
          onClick={handleFinish}
          aria-label="Cerrar guía"
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-white/5 hover:bg-white/10 border border-[#232A38] text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Encabezado del paso */}
        <div className="space-y-3 pr-8">
          <div className="inline-flex items-center gap-2">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center ${step.bgAccent} ${step.accent}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {step.eyebrow}
            </span>
          </div>

          <h2
            id="onboarding-guide-title"
            className="text-lg sm:text-xl font-black text-white tracking-tight leading-snug"
          >
            {step.title}
          </h2>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {step.body}
          </p>
        </div>

        {/* Lista de puntos clave */}
        <ul className="space-y-2.5 rounded-xl bg-[#0B0D12] border border-[#232A38] p-4">
          {step.bullets.map((line, i) => (
            <li
              key={i}
              className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed"
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${step.accent}`} />
              <span>{line}</span>
            </li>
          ))}
        </ul>

        {/* Indicadores de paso */}
        <div className="flex items-center justify-center gap-2 pt-1">
          {STEPS.map((_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`Ir al paso ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIndex
                  ? "w-7 bg-emerald-400"
                  : "w-2 bg-[#232A38] hover:bg-slate-600"
              }`}
            />
          ))}
        </div>

        {/* Navegación del carrusel */}
        <div className="flex items-center justify-between gap-3 pt-2 border-t border-[#232A38]">
          {stepIndex > 0 ? (
            <GlassButton
              variant="subtle"
              size="sm"
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Anterior</span>
            </GlassButton>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-semibold text-slate-400 hover:text-white transition-colors px-2 py-1 cursor-pointer"
            >
              Omitir guía
            </button>
          )}

          {isLast ? (
            <GlassButton
              variant="emerald"
              size="md"
              disabled={saving}
              onClick={handleFinish}
            >
              <span>¡Arrancar!</span>
            </GlassButton>
          ) : (
            <GlassButton
              variant="cyan"
              size="sm"
              onClick={() =>
                setStepIndex((prev) => Math.min(STEPS.length - 1, prev + 1))
              }
            >
              <span>Siguiente</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </GlassButton>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

export default OnboardingGuideModal;
