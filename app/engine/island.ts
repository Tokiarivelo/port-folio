/** La forme de l'île, en mètres. Tout ce qui se pose dessus (graine, herbe, rochers, arbre) interroge `groundHeight`. Pur. */
import { fbm } from './noise';

export const WORLD_SEED = 20260;

/** Rayon de la rive dans une direction : jamais un cercle. */
export function shoreRadius(angle: number): number {
  return 13.5 + 7 * (fbm(Math.cos(angle) * 1.6 + 5, Math.sin(angle) * 1.6 + 5, WORLD_SEED, 3) - 0.35);
}

/** Hauteur du sol ; l'eau est à 0, le fond du lac à -1,6. */
export function groundHeight(x: number, z: number): number {
  const reach = Math.hypot(x, z) / shoreRadius(Math.atan2(z, x));
  const mound = reach < 1 ? 1.75 * (1 - reach * reach) ** 0.8 : -1.6 * Math.min(1, (reach - 1) * 2.6);
  const rough = (fbm(x * 0.32 + 40, z * 0.32 + 40, WORLD_SEED + 7) - 0.5) * 0.9 * Math.min(1, Math.max(0, 1.15 - reach) * 3);
  return mound + rough * Math.min(1, Math.hypot(x, z) / 4);
}
