/**
 * Ce qui s'entend, et quand. Tout est une fonction de l'instant du récit : passer, figer ou rejouer ne font que changer `t`,
 * comme pour l'image (`sceneAt`).
 */
import type { Category } from '../data/portfolio';
import { bloomAt, clamp01, CRACK, FINALE_AT, headAt, lateBloomAt, PAIR_AT, raysAt, sceneAt, smooth, STOPS } from '../engine/timeline';

/** Les bruits qui durent pendant la croissance, de 0 à 1. Tous sont à 0 au début et à la fin : un saut n'y laisse rien traîner. */
export interface Bed {
  /** L'air que fend la noix. */
  readonly air: number;
  /** Le bois qui travaille : autant que l'arbre, ou la branche suivie, grandit à cet instant. */
  readonly wood: number;
  /** Le feuillage qui se déplie. */
  readonly leaves: number;
  /** Une note tenue, sous tout le reste : la voix des rayons qui accompagnent la branche. */
  readonly hum: number;
  /** Hauteur du bois : une tige craque plus haut qu'un tronc. */
  readonly pitch: number;
}

const STEP = 0.05;
/** Pousse la plus rapide de l'arbre entier, puis d'une branche suivie, en part de chacun par seconde. */
const FASTEST = 0.17;
const FASTEST_BRANCH = 0.4;
const stops = Array.from({ length: STOPS }, (_, stop) => stop);
/** Longueur de toutes les branches suivies, en branches. Celle qui forcit après sa fleur ne craque plus. */
const shot = (t: number): number => stops.reduce((sum, stop) => sum + clamp01(headAt(stop, t)), 0);

export function bedAt(t: number): Bed {
  const { growth } = sceneAt(t);
  const rate = clamp01((sceneAt(t + STEP).growth - sceneAt(t - STEP).growth) / (2 * STEP) / FASTEST);
  const shooting = clamp01((shot(t + STEP) - shot(t - STEP)) / (2 * STEP) / FASTEST_BRANCH);
  const rays = stops.reduce((most, stop) => Math.max(most, raysAt(stop, t)), 0);
  const sprouting = smooth((t - CRACK - 0.4) / 1.2) * (1 - smooth((t - 8) / 3));
  return {
    air: t <= 0 ? 0 : t < 2 ? (t / 2) ** 2 : Math.max(0, 1 - (t - 2) / 0.25),
    wood: Math.max(rate, 0.6 * shooting, 0.22 * sprouting),
    leaves: Math.max(0.25 * sprouting, rate * smooth((t - 7.5) / 4), 0.5 * shooting),
    hum: smooth((t - 3) / 8) * (1 - smooth((t - FINALE_AT - 1) / 4)) * (0.45 + 0.55 * rays),
    pitch: 1.7 - 0.9 * growth,
  };
}

export type Cue =
  | { readonly at: number; readonly kind: 'impact' }
  | { readonly at: number; readonly kind: 'crack' | 'leaf'; readonly force: number }
  | { readonly at: number; readonly kind: 'flower'; readonly category: Category };

/** Catégorie de chaque fleur suivie, dans l'ordre de `journey` ; un test compare les deux. */
const FOLLOWED: readonly Category[] = ['parcours', 'parcours', 'experience', 'experience', 'projet', 'experience', 'projet', 'projet'];
/** Pendant le recul, les autres s'ouvrent toutes ensemble : quelques notes suffisent à le dire. */
const LATE: readonly Category[] = ['parcours', 'projet', 'competence', 'creation', 'experience', 'projet'];

/** Les bruits brefs, chacun à l'instant où l'image le montre. */
export const CUES: readonly Cue[] = [
  { at: 2, kind: 'impact' },
  ...([[2.5, 0.5], [2.68, 0.7], [CRACK, 1], [3.02, 0.6], [3.3, 0.4]] as const).map(([at, force]) => ({ at, kind: 'crack', force }) as const),
  ...PAIR_AT.map((age, pair) => ({ at: CRACK + age, kind: 'leaf', force: 0.6 + 0.1 * pair }) as const),
  ...FOLLOWED.map((category, stop) => ({ at: bloomAt(stop) + 0.4, kind: 'flower', category }) as const),
  ...LATE.map((category, i) => ({ at: lateBloomAt(i / (LATE.length - 1)), kind: 'flower', category }) as const),
];

/** Au-delà, le récit n'a pas avancé : il a sauté, et ce qu'il a sauté ne s'entend pas. */
const JUMP = 0.5;
export const cuesBetween = (from: number, to: number): readonly Cue[] => (to - from > JUMP ? [] : CUES.filter(({ at }) => at > from && at <= to));

/** Une note par catégorie, dans un même accord (ré, mi, fa dièse, la, si) : deux fleurs ouvertes de suite sonnent toujours juste. */
export const NOTES: Readonly<Record<Category, number>> = { parcours: 587.33, competence: 659.26, experience: 739.99, projet: 880, creation: 987.77 };
