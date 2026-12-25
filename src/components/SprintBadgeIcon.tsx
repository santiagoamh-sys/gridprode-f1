"use client";

import React from "react";
import { Zap } from "lucide-react";

interface SprintBadgeIconProps {
  className?: string;
}

/**
 * Indicador minimalista de Sprint Weekend: únicamente un círculo con el rayito amarillo,
 * sin texto "SPRINT" al lado, con tooltip "Sprint Weekend" al pasar el mouse.
 */
export const SprintBadgeIcon: React.FC<SprintBadgeIconProps> = ({
  className = "",
}) => (
  <span
    title="Sprint Weekend"
    aria-label="Sprint Weekend"
    className={`w-6 h-6 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 ${className}`}
  >
    <Zap className="w-3.5 h-3.5 fill-amber-300" />
  </span>
);

export default SprintBadgeIcon;
