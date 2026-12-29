import type { Tier } from './quality';

/** Images par seconde visées sur un vrai appareil (.claude/rules/performance.md). */
export const TARGET_FPS: Readonly<Record<Tier, number>> = { high: 60, balanced: 45, performance: 30 };

export interface Pace {
  /** Images dessinées par seconde écoulée : la seule valeur qu'une suite d'images groupées puis d'un arrêt ne trompe pas. */
  readonly fps: number;
  /** Cadence de l'image du milieu : ce qu'on a le plus souvent. */
  readonly usual: number;
  /** Cadence des images les plus lentes, une sur vingt : ce qu'on ressent comme un à-coup. */
  readonly low: number;
}

export function paceOf(deltas: readonly number[]): Pace {
  const sorted = deltas.filter((ms) => ms > 0).sort((a, b) => a - b);
  const at = (share: number): number => 1000 / (sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? Infinity);
  const total = sorted.reduce((sum, ms) => sum + ms, 0);
  return { fps: total ? (1000 * sorted.length) / total : 0, usual: at(0.5), low: at(0.95) };
}

/** Un écran à 60 Hz donne 59,9 : une cible se juge à 5 % près. */
export const holds = (tier: Tier, fps: number): boolean => fps >= TARGET_FPS[tier] * 0.95;

export type Bottleneck = 'calcul' | 'pixels' | 'sommets';

/**
 * Ce qui retient les images. `quarter` : la cadence avec quatre fois moins de pixels, seul essai qui sépare le remplissage du reste
 * sans rien demander au pilote ; `workMs` : notre calcul par image.
 */
export function bottleneck(fps: number, quarter: number, workMs: number): Bottleneck {
  if (workMs > (1000 / fps) * 0.7) return 'calcul';
  return quarter > fps * 1.25 ? 'pixels' : 'sommets';
}
