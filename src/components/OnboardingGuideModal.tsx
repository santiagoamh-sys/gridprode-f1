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
    eyebrow: "Paso 1 de 4 • Temporada 2027",
    title: "Bienvenido a GridProde F1 2027",
    body: "Arranca una nueva temporada con 24 Grandes Premios oficiales, tabla de posiciones desde cero y pelea mano a mano por el campeonato de pronósticos.",
    bullets: [
      "Calendario completo 2027 incluyendo Portimão, Madrid (Madring) y Estambul.",
      "Personalizá tu escudería, auto y piloto favorito desde tu Driver Card.",
      "Seguí el cierre de cada fecha en vivo desde el Inicio.",
    ],
  },
  {
    icon: ClipboardCheck,
    accent: "text-emerald-400",
    bgAccent: "bg-emerald-500/15 border-emerald-500/35",
    eyebrow: "Paso 2 de 4 • Pronósticos",
    title: "Cómo Pronosticar cada GP",
    body: "Desde el botón principal del Inicio cargás tu tarjeta del fin de semana: eliminados de Q1/Q2, grilla Q3 (Pole incluida), Podio, Piloto del Día, Escudería, DNFs y posición de Colapinto.",
    bullets: [
      "El countdown marca el cierre exacto en hora Argentina (60 min antes de Qualy / Qualy Sprint).",
      "El badge te indica en todo momento si tu pronóstico está PENDIENTE (ámbar) o CARGADO (verde).",
      "Podés editar tus elecciones las veces que quieras antes del cierre.",
    ],
  },
  {
    icon: Trophy,
    accent: "text-amber-300",
    bgAccent: "bg-amber-500/15 border-amber-500/35",
    eyebrow: "Paso 3 de 4 • Puntos y Trofeos",
    title: "Tabla General y 16 Copas",
    body: "Al finalizar cada Gran Premio se calculan tus puntos de la fecha y se actualiza tu posición en la Tabla General 2027.",
    bullets: [
      "16 Copas coleccionables con niveles Bronce, Plata y Oro.",
      "Las copas permanecen bloqueadas hasta alcanzar el mínimo de aciertos de Bronce, mostrando tu progreso numérico.",
      "Revisá tu evolución y desglose fecha por fecha en Tabla y Copas.",
    ],
  },
  {
    icon: Gamepad2,
    accent: "text-sky-400",
    bgAccent: "bg-sky-500/15 border-sky-500/35",
    eyebrow: "Paso 4 de 4 • Zona Arcade",
    title: "Minijuegos Semanales",
    body: "Entre carreras competí en los 3 minijuegos de GridProde que se actualizan automáticamente con cada GP activo:",
    bullets: [
      "Semáforo de Largada: poné a prueba tus reflejos en milisegundos.",
      "Trivia Semanal: 5 preguntas del GP activo + podio Top 3 anual acumulado.",
      "Vuelta Rápida: 5 intentos por GP y +1 punto extra en la tabla general al mejor puntaje de la fecha.",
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
