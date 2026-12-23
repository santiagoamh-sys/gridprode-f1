import { GrandPrix } from "@/types/f1";
import { INITIAL_GRAND_PRIX } from "@/data/f1InitialData";

/**
 * Determina si un Gran Premio corresponde a la Temporada 2027.
 */
function is2027Gp(gp: GrandPrix): boolean {
  if (gp.id && gp.id.endsWith("-2027")) return true;
  if (gp.qualyStartTime) {
    const year = new Date(gp.qualyStartTime).getFullYear();
    if (year === 2027) return true;
  }
  return false;
}

/**
 * Helper reutilizable para Minijuegos (Trivia Semanal y Vuelta Rápida):
 * Ordena los Grandes Premios de 2027 por `ronda` ascendente (1..24) y devuelve
 * el primer GP cuyo estado NO sea `"finalizado"`.
 * Si todos los GPs de 2027 están finalizados, devuelve el último GP (Ronda 24).
 */
export function getActiveMinigameGp(
  grandPrixList?: GrandPrix[] | null
): GrandPrix | null {
  const source =
    grandPrixList && grandPrixList.length > 0
      ? grandPrixList
      : INITIAL_GRAND_PRIX;

  const only2027 = source.filter(is2027Gp);
  const candidates = only2027.length > 0 ? only2027 : source;

  const sorted = [...candidates].sort(
    (a, b) =>
      (a.ronda ?? 999) - (b.ronda ?? 999) ||
      new Date(a.qualyStartTime || 0).getTime() -
        new Date(b.qualyStartTime || 0).getTime()
  );

  if (sorted.length === 0) return null;

  const nextActive = sorted.find((gp) => gp.estado !== "finalizado");
  return nextActive || sorted[sorted.length - 1];
}
