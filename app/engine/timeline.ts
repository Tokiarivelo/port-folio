/**
 * La croissance, de la noix qui tombe à l'arbre en fleurs. `sceneAt(t)` est pure : passer, figer ou rejouer ne font que changer `t`.
 * Les bornes portent les noms du cahier des charges (§ 3.4).
 */
export const STORY = [
  ['seed-fall', 0], ['seed-impact', 2], ['roots-start', 3], ['sprout-visible', 5], ['trunk-grown', 10], ['branches-grown', 12],
  ['leaves-appeared', 14], ['flowers-bloomed', 16],
] as const;
export type StoryEvent = (typeof STORY)[number][0];
export const STORY_END = 16;

type Keys = readonly (readonly [number, number])[];

/** Courbe monotone par morceaux (Fritsch-Carlson) : passe par chaque clé sans dépasser ni marquer d'arrêt. */
export function curve(keys: Keys, t: number): number {
  const last = keys.length - 1;
  if (t <= keys[0]![0]) return keys[0]![1];
  if (t >= keys[last]![0]) return keys[last]![1];
  let i = 0;
  while (t > keys[i + 1]![0]) i += 1;
  const slope = (k: number): number => (k < 0 || k >= last ? 0 : (keys[k + 1]![1] - keys[k]![1]) / (keys[k + 1]![0] - keys[k]![0]));
  const tangent = (k: number): number => {
    const a = slope(k - 1);
    const b = slope(k);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const [t0, a] = keys[i]!;
  const [t1, b] = keys[i + 1]!;
  const h = t1 - t0;
  const s = (t - t0) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  return a * (2 * s3 - 3 * s2 + 1) + tangent(i) * h * (s3 - 2 * s2 + s) + b * (3 * s2 - 2 * s3) + tangent(i + 1) * h * (s3 - s2);
}

export const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
export const smooth = (x: number): number => clamp01(x) ** 2 * (3 - 2 * clamp01(x));

const GROWTH: Keys = [[2.7, 0], [4, 0.10], [5.5, 0.21], [8, 0.42], [10, 0.58], [12, 0.75], [14.4, 1]];
const DISTANCE: Keys = [[0, 13], [2.6, 10], [5, 10.5], [8, 19], [11, 30], [14, 37.5], [16, 39]];
const EYE_Y: Keys = [[0, 4.2], [2.6, 3.1], [5, 3], [9, 3.4], [16, 2.7]];
const LOOK_Y: Keys = [[0, 5.4], [2.1, 2.9], [5, 2.9], [8, 4.4], [11, 6], [16, 6.6]];
const LOOK_X: Keys = [[4, 0], [10, 0.9], [16, 1.3]];
const TURN: Keys = [[0, 0.42], [3, 0.30], [9, -0.16], [16, 0]];

export interface StoryFrame {
  /** Hauteur de la noix au-dessus de sa place, en mètres. */
  readonly seedLift: number;
  /** Écrasement à l'impact : 0 = au repos. Le volume est conservé par celui qui dessine. */
  readonly squash: number;
  /** Taille de la noix ; elle s'efface dans le tronc qui l'enveloppe. */
  readonly seed: number;
  /** Secondes depuis l'impact, pour la poussière ; négatif avant. */
  readonly dust: number;
  readonly growth: number;
  /** 0 à 1, toutes catégories ; chacune a son retard. */
  readonly bloom: number;
  readonly distance: number;
  readonly eyeY: number;
  readonly lookX: number;
  readonly lookY: number;
  readonly turn: number;
}

export function sceneAt(time: number): StoryFrame {
  const t = Math.min(STORY_END, Math.max(0, time));
  const fall = clamp01(t / 2);
  const after = t - 2;
  return {
    seedLift: 8.5 * (1 - fall * fall),
    squash: after < 0 ? -0.10 * smooth(fall * 2 - 1) : 0.34 * Math.exp(-after * 5) * Math.cos(after * 15),
    seed: 1 - smooth((t - 4.4) / 2.6),
    dust: after,
    growth: curve(GROWTH, t),
    bloom: clamp01((t - 13.3) / (STORY_END - 13.3)),
    distance: curve(DISTANCE, t),
    eyeY: curve(EYE_Y, t),
    lookX: curve(LOOK_X, t),
    lookY: curve(LOOK_Y, t),
    turn: curve(TURN, t),
  };
}

/** Ouverture d'une fleur : les catégories éclosent l'une après l'autre, en se recouvrant. */
export const bloomOf = (bloom: number, order: number): number => smooth((bloom - order * 0.12) / 0.5);

/** Les états du décor. Une transition absente de la table est sans effet. */
export type Phase = 'loading' | 'growing' | 'paused' | 'skipping' | 'exploring';
export type PhaseEvent = 'ready' | 'ready-grown' | 'pause' | 'resume' | 'skip' | 'end' | 'replay';
const NEXT: Readonly<Record<Phase, Partial<Record<PhaseEvent, Phase>>>> = {
  loading: { ready: 'growing', 'ready-grown': 'exploring' },
  growing: { pause: 'paused', skip: 'skipping', end: 'exploring' },
  paused: { resume: 'growing', skip: 'skipping' },
  skipping: { end: 'exploring' },
  exploring: { replay: 'growing' },
};
export const nextPhase = (phase: Phase, event: PhaseEvent): Phase => NEXT[phase][event] ?? phase;
