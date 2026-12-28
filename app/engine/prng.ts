/** Hasard à graine : même graine, même monde. Porté de Melodiscape (`engine/prng.ts`, MIT). */
export type Rng = () => number;

/** 32 bits d'une chaîne (FNV-1a) : donne à chaque élément son propre flux, quel que soit l'ordre des appels. */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 0x01000193);
  return hash >>> 0;
}

/** mulberry32 : petit, rapide, période complète. */
export function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const stream = (seed: number, key: string): Rng => mulberry32(hashString(key) ^ Math.imul(seed, 0x9e3779b9));

export const uniform = (rng: Rng, min: number, max: number): number => min + (max - min) * rng();
