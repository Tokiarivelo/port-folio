/**
 * Le récit : la noix tombe, la plantule devient un jeune arbre, puis la caméra suit une branche après l'autre, de la plus ancienne à la plus
 * récente ; au bout de chacune, une fleur s'ouvre. À la fin, le feuillage se referme et l'arbre entier se découvre.
 * `sceneAt(t)` est pure : passer, figer ou rejouer ne font que changer `t`.
 */
/** Branches suivies : autant que d'entrées dans `journey` (app/data/portfolio.ts), un test le vérifie. */
export const STOPS = 8;
/** La première branche, puis le temps passé sur chacune : pousser, fleurir, laisser lire. */
export const FILM_AT = 10.2;
export const STOP_SECONDS = 5.2;
/** Dernière coupe : la couronne se ferme, la caméra recule. */
export const FINALE_AT = FILM_AT + STOPS * STOP_SECONDS;
export const STORY_END = FINALE_AT + 6;
export const STORY = [
  ['seed-fall', 0], ['seed-impact', 2], ['roots-start', 3], ['sprout-visible', 4], ['first-leaves', 6], ['sapling', 9], ['branches-followed', FILM_AT],
  ['crown-closes', FINALE_AT], ['flowers-bloomed', STORY_END - 0.4], ['world-revealed', STORY_END],
] as const;
export type StoryEvent = (typeof STORY)[number][0];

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
const GROWTH: Keys = [[6.9, 0], [8.1, 0.04], [9.2, 0.16], [FILM_AT, 0.33], [FILM_AT + 1.5, 0.42], [FINALE_AT, 0.90], [FINALE_AT + 3, 1]];
/** Part du feuillage laissée aux branches : clairsemé tant qu'on les suit, il se referme d'un coup à la fin. */
const LEAFAGE: Keys = [[FILM_AT - 0.1, 1], [FILM_AT, 0.24], [FINALE_AT, 0.12], [FINALE_AT + 2.6, 1]];
/** Longueur de la tige de la plantule, en mètres, selon les secondes depuis la fente de la noix. */
const STEM: Keys = [[0, 0], [0.55, 0.95], [1.4, 1.52], [2.6, 1.72], [3.3, 1.98], [4.0, 2.40], [5.0, 2.72], [6.5, 3.10], [9, 3.60]];
// Les plans larges : la graine et la plantule, puis le recul final. Entre les deux coupes, la caméra est sur les branches (`shotAt`).
const DISTANCE: Keys = [[0, 13], [2.2, 8.6], [3.4, 6.4], [5, 6.7], [7, 9.0], [8.6, 11.8], [FILM_AT, 17], [FINALE_AT, 17], [STORY_END, 39]];
const EYE_Y: Keys = [[0, 4.2], [2.6, 3.5], [4.4, 4.7], [6, 4.5], [8, 4.0], [FILM_AT, 3.8], [FINALE_AT, 6.4], [STORY_END, 2.7]];
const LOOK_Y: Keys = [[0, 5.4], [2.1, 2.5], [4.2, 2.45], [5.6, 2.6], [7, 3.0], [8.6, 3.5], [FILM_AT, 4.5], [FINALE_AT, 8.6], [STORY_END, 6.6]];
const LOOK_X: Keys = [[7, 0], [FINALE_AT, 0.4], [STORY_END, 1.3]];
const TURN: Keys = [[0, 0.42], [3, 0.32], [7, 0.14], [FILM_AT, -0.06], [FINALE_AT, 0.55], [STORY_END, 0]];
/** Le texte de la page s'efface pour le film et revient pendant le recul : 1, l'image est à la branche ; 0, elle fait place au texte. */
const ASIDE: Keys = [[FINALE_AT + 1.6, 1], [STORY_END - 0.6, 0]];
/** Un plan se fond dans le suivant, le temps de deux battements. */
const DISSOLVE = 0.75;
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
  /** Part du feuillage laissée aux branches. */
  readonly leafage: number;
  /** Branche suivie, ou -1 : plan large. */
  readonly stop: number;
  /** Secondes depuis le début du plan. */
  readonly into: number;
  /** Ce qu'il reste du plan d'avant, de 1 à 0. */
  readonly fade: number;
  /** 1 : l'image entière est au film ; 0 : elle laisse sa place au texte de la page. */
  readonly aside: number;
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
  const plan = t < FILM_AT ? -1 : Math.min(STOPS, Math.floor((t - FILM_AT) / STOP_SECONDS + 1e-9));
  const into = plan < 0 ? t : t - FILM_AT - plan * STOP_SECONDS;
  return {
    seedLift: 8.5 * (1 - fall * fall),
    squash: after < 0 ? -0.10 * smooth(fall * 2 - 1) : 0.34 * Math.exp(-after * 5) * Math.cos(after * 15),
    seed: 1 - 0.45 * smooth((t - 3.8) / 2.8) - 0.55 * smooth((t - 6.2) / 2),
    sunk: 1.05 * smooth((t - 5.1) / 3.0),
    crack: smooth((t - CRACK + 0.5) / 1.4),
    sprout: t - CRACK,
    dust: after,
    growth: curve(GROWTH, t),
    leafage: curve(LEAFAGE, t),
    stop: plan < STOPS ? plan : -1,
    into,
    fade: plan < 0 ? 0 : 1 - smooth(into / DISSOLVE),
    aside: plan < 0 ? 0 : curve(ASIDE, t),
    distance: curve(DISTANCE, t),
    eyeY: curve(EYE_Y, t),
    lookX: curve(LOOK_X, t),
    lookY: curve(LOOK_Y, t),
    turn: curve(TURN, t),
  };
}

const stopAt = (stop: number): number => FILM_AT + stop * STOP_SECONDS;
/** Elle a commencé pendant le plan d'avant : à la coupe, la branche file déjà. */
const SHOOT: Keys = [[-1.8, 0], [0, 0.42], [1.0, 0.82], [2.1, 1]];
/** Pousse d'une branche suivie, de 0 (dans son bourgeon) à 1 (le bout est là). */
export const shootAt = (stop: number, time: number): number => (time >= STORY_END ? 1 : curve(SHOOT, time - stopAt(stop)));
/** Son rameau, celui qui porte la fleur, part quand la branche est presque là : c'est lui qu'on voit avancer. */
export const sprigAt = (stop: number, time: number): number => smooth((time - stopAt(stop) + 0.35) / 2.1) ** 0.8;
/** Épaisseur des rameaux : la couronne refermée les remplace. */
export const sprigsAt = (time: number): number => 1 - smooth((time - FINALE_AT - 0.6) / 1.8);
/** Le bouton s'ouvre quand la branche ralentit, en `OPENING` secondes. */
export const OPENING = 1.7;
export const bloomAt = (stop: number): number => stopAt(stop) + 1.25;
/** Les fleurs qu'on n'a pas suivies s'ouvrent pendant le recul, l'une après l'autre ; `rank` de 0 à 1. */
export const lateBloomAt = (rank: number): number => FINALE_AT + 0.9 + 2.9 * rank;

/** Légende à l'écran : la fleur s'ouvre, puis on a le temps de lire. */
const CAPTION = [1.75, STOP_SECONDS - 0.2] as const;
export const captioned = ({ stop, into }: StoryFrame): boolean => stop >= 0 && into >= CAPTION[0] && into < CAPTION[1];

/** Le travelling le long d'une branche : cap et hauteur autour du plan d'arrivée (radians), recul (part de la distance). Jamais d'arrêt. */
const SWING: Keys = [[0, 0.62], [2.2, 0.14], [STOP_SECONDS, -0.12]];
const RISE: Keys = [[0, -0.20], [2.2, 0.0], [STOP_SECONDS, 0.05]];
const PULL: Keys = [[0, 0.86], [2.4, 1.04], [STOP_SECONDS, 0.92]];
export const shotAt = (into: number): { readonly swing: number; readonly rise: number; readonly pull: number } => ({ swing: curve(SWING, into), rise: curve(RISE, into), pull: curve(PULL, into) });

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
