/**
 * La croissance, de la noix qui tombe à l'arbre en fleurs. `sceneAt(t)` est pure : passer, figer ou rejouer ne font que changer `t`.
 * Les bornes portent les noms du cahier des charges (§ 3.4).
 */
export const STORY = [
  ['seed-fall', 0], ['seed-impact', 2], ['roots-start', 3], ['sprout-visible', 4], ['first-leaves', 6], ['sapling', 9], ['trunk-grown', 13],
  ['branches-grown', 15], ['leaves-appeared', 17.6], ['flowers-bloomed', 20],
] as const;
export type StoryEvent = (typeof STORY)[number][0];
export const STORY_END = 20;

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

/** Âge du bois : la tige de la plantule commence à se lignifier vers 7 s. L'arbre a sa taille quand les dernières fleurs s'ouvrent. */
const GROWTH: Keys = [[6.9, 0], [8.2, 0.03], [9.4, 0.09], [10.8, 0.20], [12.2, 0.37], [14.2, 0.62], [16.2, 0.87], [17.8, 1]];
/** Longueur de la tige de la plantule, en mètres, selon les secondes depuis la fente de la noix. */
const STEM: Keys = [[0, 0], [0.55, 0.95], [1.4, 1.52], [2.6, 1.72], [3.3, 1.98], [4.0, 2.40], [5.0, 2.72], [6.5, 3.10], [9, 3.60]];
const DISTANCE: Keys = [[0, 13], [2.2, 8.6], [3.4, 6.4], [5, 6.7], [7, 9.0], [8.6, 11.2], [10.2, 15.2], [12.5, 24], [15, 32.8], [17.6, 38], [20, 39]];
const EYE_Y: Keys = [[0, 4.2], [2.6, 3.5], [4.4, 4.7], [6, 4.5], [8, 4.0], [10, 3.8], [13, 3.6], [20, 2.7]];
const LOOK_Y: Keys = [[0, 5.4], [2.1, 2.5], [4.2, 2.45], [5.6, 2.6], [7, 3.0], [8.6, 3.5], [10.2, 4.3], [13, 5.6], [16, 6.3], [20, 6.6]];
const LOOK_X: Keys = [[7, 0], [13, 0.9], [20, 1.3]];
const TURN: Keys = [[0, 0.42], [3, 0.32], [7, 0.14], [12, -0.18], [20, 0]];
/** La noix se fend à cet instant ; la plantule compte ses secondes d'ici. */
export const CRACK = 2.9;

export interface StoryFrame {
  /** Hauteur de la noix au-dessus de sa place, en mètres. */
  readonly seedLift: number;
  /** Écrasement à l'impact : 0 = au repos. Le volume est conservé par celui qui dessine. */
  readonly squash: number;
  /** Taille de la noix : la plantule vit sur ses réserves, elle se vide et s'enfonce. */
  readonly seed: number;
  /** De combien la noix s'est enfoncée dans la terre, en mètres. */
  readonly sunk: number;
  /** Ouverture de la fente, de 0 à 1. */
  readonly crack: number;
  /** Secondes depuis la fente, l'âge de la plantule ; négatif avant. */
  readonly sprout: number;
  /** Secondes depuis l'impact, pour la poussière ; négatif avant. */
  readonly dust: number;
  readonly growth: number;
  /** 0 à 1, toutes fleurs ; chacune a son retard. Les premiers boutons sortent sur un arbre encore jeune. */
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
    seed: 1 - 0.45 * smooth((t - 3.8) / 2.8) - 0.55 * smooth((t - 6.2) / 2),
    sunk: 1.05 * smooth((t - 5.1) / 3.0),
    crack: smooth((t - CRACK + 0.5) / 1.4),
    sprout: t - CRACK,
    dust: after,
    growth: curve(GROWTH, t),
    bloom: clamp01((t - 13.2) / (STORY_END - 13.2)),
    distance: curve(DISTANCE, t),
    eyeY: curve(EYE_Y, t),
    lookX: curve(LOOK_X, t),
    lookY: curve(LOOK_Y, t),
    turn: curve(TURN, t),
  };
}

/** Nombre de feuilles d'une plantule : deux cotylédons, puis des paires croisées ; la dernière reste en bourgeon. */
export const SPROUT_PAIRS = 5;
/** Secondes où chaque paire quitte le bourgeon. */
export const PAIR_AT = [1.9, 2.6, 3.3, 4.0, 4.8] as const;

export interface SproutLeaf {
  /** Longueur de tige sous la feuille, en mètres. */
  stem: number;
  /** Longueur du limbe, en mètres. */
  size: number;
  /** 0 : dressée contre la tige ; 1 : étalée. */
  open: number;
  /** 1 : enroulée dans le bourgeon ; 0 : à plat. */
  roll: number;
}

/** La tige à cet âge : longueur, crosse (1 : recourbée, pour percer la terre sans abîmer le bourgeon) et rayon au pied. */
export const stemAt = (age: number): { readonly length: number; readonly hook: number; readonly radius: number } => ({
  length: curve(STEM, age),
  hook: 1 - smooth((age - 1.6) / 1.4),
  radius: (0.052 + 0.030 * smooth((age - 3) / 4)) * (1 - smooth((age - 7.2) / 1.6)),
});

/**
 * Une paire de feuilles à cet âge. L'apex avance et laisse chaque paire derrière lui, à la hauteur qu'il avait quand elle en est sortie.
 * La paire 0 est celle des cotylédons : ronds, épais, ils nourrissent la plantule puis se vident.
 */
export function pairAt(age: number, pair: number, out: SproutLeaf): SproutLeaf {
  const born = PAIR_AT[pair]!;
  const next = PAIR_AT[pair + 1] ?? Infinity;
  const spread = smooth((age - born) / 1.3);
  // Elles tombent une à une, de bas en haut, à mesure que les branches les remplacent.
  const fade = 1 - smooth((age - 5.4 - 0.8 * pair) / 1.1);
  const spent = pair === 0 ? 1 - 0.55 * smooth((age - 3.6) / 2) : 1;
  out.stem = curve(STEM, Math.min(age, next));
  out.size = (pair === 0 ? 0.34 + 0.24 * smooth((age - 1.8) / 1.6) : 0.13 * smooth((age - born + 1.2) / 0.8) + (0.94 - 0.09 * pair) * smooth((age - born + 0.4) / 1.9)) * fade * spent;
  out.open = spread;
  out.roll = 1 - smooth((age - born + 0.2) / 1.2);
  return out;
}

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
