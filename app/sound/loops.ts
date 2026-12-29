/**
 * Les boucles, calculées sur l'appareil du visiteur : aucun fichier à télécharger, aucun droit à vérifier. Une boucle n'a pas de couture
 * parce qu'elle est écrite en rond : ce qui dépasse la fin revient au début.
 */
import { stream, uniform } from '../engine/prng';

/** Échantillons par seconde. La moitié de ce que joue une carte son : rien d'utile ici ne dépasse 10 kHz. */
export const RATE = 24000;
/** L'eau et le bois restent sous 3 kHz : deux fois moins de calcul encore. */
export const LOW_RATE = 12000;
const SEED = 12;
const TAU = Math.PI * 2;

/** Bruit blanc : le vent, les vagues et les feuilles y sont taillés par des filtres. */
export function noise(seconds: number, key: string): Float32Array {
  const rng = stream(SEED, key);
  const loop = new Float32Array(seconds * RATE);
  for (let i = 0; i < loop.length; i += 1) loop[i] = rng() * 2 - 1;
  return loop;
}

/** Le feuillage : mille froissements brefs, là où un souffle uni sonnerait comme de la friture. */
export function rustling(seconds: number, key: string): Float32Array {
  const rng = stream(SEED, key);
  const loop = new Float32Array(seconds * RATE);
  for (let grain = 0; grain < seconds * 55; grain += 1) {
    const first = Math.floor(rng() * loop.length);
    const fade = uniform(rng, 0.003, 0.016) * RATE;
    const dying = Math.exp(-1 / fade);
    let level = uniform(rng, 0.25, 1) ** 2;
    for (let i = 0; i < fade * 6; i += 1) {
      loop[(first + i) % loop.length]! += level * (rng() * 2 - 1) * Math.min(1, i / 24);
      level *= dying;
    }
  }
  return loop;
}

/** Le clapot : des bulles qui éclatent par grappes. Une bulle est une note brève qui monte. */
export function drops(seconds: number, key: string): Float32Array {
  const rng = stream(SEED, key);
  const loop = new Float32Array(seconds * LOW_RATE);
  for (let wave = 0; wave < seconds / 2.2; wave += 1) {
    const start = (wave + uniform(rng, 0, 0.7)) * 2.2;
    for (let left = 3 + Math.floor(rng() * 6), at = start; left > 0; left -= 1, at += uniform(rng, 0.04, 0.24)) {
      const pitch = 380 * 3.2 ** rng();
      const fade = uniform(rng, 0.014, 0.045);
      const rise = pitch * uniform(rng, 1.5, 5);
      const force = uniform(rng, 0.2, 1) * (380 / pitch) ** 0.5;
      const first = Math.round(at * LOW_RATE);
      const dying = Math.exp(-1 / (fade * LOW_RATE));
      const opening = Math.exp(-700 / LOW_RATE);
      let level = force;
      let closed = 1;
      for (let i = 0; i < fade * 7 * LOW_RATE; i += 1) {
        const t = i / LOW_RATE;
        loop[(first + i) % loop.length]! += level * (1 - closed) * Math.sin(TAU * (pitch + rise * t) * t);
        level *= dying;
        closed *= opening;
      }
    }
  }
  return loop;
}

/** Un grillon : des stridulations de quelques battements d'aile, jamais tout à fait régulières. */
export function cricket(chirps: number, every: number, pitch: number, key: string): Float32Array {
  const rng = stream(SEED, key);
  const loop = new Float32Array(Math.round(chirps * every * RATE));
  const beat = 0.017;
  for (let chirp = 0; chirp < chirps; chirp += 1) {
    if (rng() < 0.12) continue; // il se tait un instant
    const at = (chirp + uniform(rng, 0, 0.12)) * every;
    const force = uniform(rng, 0.7, 1);
    const beats = rng() < 0.25 ? 2 : 3;
    for (let i = 0; i < beats; i += 1) {
      const first = Math.round((at + i * 0.026) * RATE);
      for (let k = 0; k < beat * RATE; k += 1) {
        const t = k / RATE;
        loop[(first + k) % loop.length]! += force * (0.7 + 0.15 * i) * Math.sin(Math.PI * t / beat) ** 2 * Math.sin(TAU * pitch * t * (1 - 0.6 * t));
      }
    }
  }
  return loop;
}

/** Le bois qui travaille : des frottements qui accrochent et lâchent, entendus à travers les résonances d'un tronc. */
export function creaks(seconds: number, key: string): Float32Array {
  const rng = stream(SEED, key);
  const knocks = new Float32Array(seconds * LOW_RATE);
  for (let i = 0; i < seconds * 4; i += 1) {
    let at = rng() * seconds;
    let gap = uniform(rng, 0.007, 0.02);
    const bend = uniform(rng, 0.93, 1.06);
    const force = uniform(rng, 0.15, 1) ** 2;
    const count = 5 + Math.floor(rng() * 14);
    for (let k = 0; k < count; k += 1) {
      knocks[Math.floor(at * LOW_RATE) % knocks.length]! += force * Math.sin(Math.PI * (k + 0.5) / count) * uniform(rng, 0.6, 1);
      at += gap;
      gap *= bend;
    }
  }
  const loop = new Float32Array(knocks.length);
  for (const [pitch, fade, force] of [[230, 0.022, 0.9], [540, 0.014, 0.7], [1270, 0.007, 0.5]] as const) {
    const r = Math.exp(-1 / (fade * LOW_RATE));
    const a = 2 * r * Math.cos(TAU * pitch / LOW_RATE);
    const b = -r * r;
    const level = force * Math.sin(TAU * pitch / LOW_RATE);
    let y1 = 0;
    let y2 = 0;
    // Deux tours, on garde le second : la résonance de la fin sonne déjà au début.
    for (let i = 0; i < 2 * loop.length; i += 1) {
      const y = knocks[i % loop.length]! + a * y1 + b * y2;
      y2 = y1;
      y1 = y;
      if (i >= loop.length) loop[i - loop.length]! += level * y;
    }
  }
  return loop;
}
