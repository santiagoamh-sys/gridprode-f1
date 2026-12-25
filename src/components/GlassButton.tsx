"use client";

import React from "react";
import Link from "next/link";

export type GlassButtonVariant = "emerald" | "cyan" | "subtle" | "danger";
export type GlassButtonSize = "sm" | "md" | "lg";

export interface GlassButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className"> {
  variant?: GlassButtonVariant;
  size?: GlassButtonSize;
  href?: string;
  fullWidth?: boolean;
  className?: string;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<GlassButtonVariant, string> = {
  emerald:
    "bg-gradient-to-r from-emerald-400 via-emerald-500 to-teal-400 text-[#07130E] border border-emerald-300/60 shadow-[0_0_24px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.45)] hover:shadow-[0_0_32px_rgba(16,185,129,0.55),inset_0_1px_0_rgba(255,255,255,0.65)] hover:brightness-105",
  cyan:
    "bg-sky-400/15 text-sky-200 border border-sky-400/45 shadow-[0_0_20px_rgba(56,189,248,0.2),inset_0_1px_0_rgba(186,230,253,0.25)] hover:bg-sky-400/25 hover:border-sky-300/70 hover:text-white hover:shadow-[0_0_28px_rgba(56,189,248,0.35)]",
  subtle:
    "bg-white/[0.04] text-slate-200 border border-[#232A38] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-white/[0.09] hover:border-white/20 hover:text-white",
  danger:
    "bg-[#E10600]/15 text-red-200 border border-[#E10600]/45 shadow-[0_0_18px_rgba(225,6,0,0.2),inset_0_1px_0_rgba(255,255,255,0.12)] hover:bg-[#E10600]/25 hover:border-[#E10600]/70 hover:text-white",
};

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  sm: "px-3 py-2 text-[11px] rounded-xl gap-1.5",
  md: "px-4 py-2.5 text-xs rounded-xl gap-2",
  lg: "px-5 py-3.5 text-xs sm:text-sm rounded-xl gap-2",
};

/**
 * Botón Glassmorphism con efecto de brillo especular, transparencia y respuesta táctil.
 * Soporta renderizado como `<button>` o `<Link href="...">`.
 */
export const GlassButton: React.FC<GlassButtonProps> = ({
  variant = "subtle",
  size = "md",
  href,
  fullWidth = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}) => {
  const baseClasses = [
    "group relative overflow-hidden inline-flex items-center justify-center font-black uppercase tracking-wider backdrop-blur-xl transition-all duration-200 select-none cursor-pointer active:scale-[0.98]",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    fullWidth ? "w-full" : "",
    disabled ? "opacity-50 pointer-events-none cursor-not-allowed" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const shineLayer = (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700 ease-out bg-gradient-to-r from-transparent via-white/25 to-transparent"
    />
  );

  if (href && !disabled) {
    return (
      <Link href={href} className={baseClasses}>
        {shineLayer}
        <span className="relative z-10 inline-flex items-center justify-center gap-2 w-full">
          {children}
        </span>
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled} className={baseClasses} {...rest}>
      {shineLayer}
      <span className="relative z-10 inline-flex items-center justify-center gap-2 w-full">
        {children}
      </span>
    </button>
  );
};

export default GlassButton;
