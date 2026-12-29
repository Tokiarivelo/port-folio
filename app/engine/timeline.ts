/**
 * Le récit, en un seul plan : la noix tombe, la plantule devient un jeune arbre, la caméra passe derrière son bourgeon et suit une branche après
 * l'autre, de la plus ancienne à la plus récente ; au bout de chacune, une fleur s'ouvre. À la fin, le feuillage se referme et l'œil recule.
 * `sceneAt(t)` est pure : passer, figer ou rejouer ne font que changer `t`.
 */
/** Branches suivies : autant que d'entrées dans `journey` (app/data/portfolio.ts), un test le vérifie. */
export const STOPS = 8;
/** La première branche, puis le temps passé sur chacune : la rejoindre, la suivre, passer devant sa fleur, laisser lire. */
export const FILM_AT = 10.2;
export const STOP_SECONDS = 7.4;
/** La couronne se ferme, la caméra recule. */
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
/** Part du feuillage laissée aux branches : clairsemé tant qu'on les suit, il se referme à la fin. */
const LEAFAGE: Keys = [[7.6, 1], [FILM_AT + 0.4, 0.42], [FINALE_AT, 0.28], [FINALE_AT + 2.6, 1]];
/** Longueur de la tige de la plantule, en mètres, selon les secondes depuis la fente de la noix. */
const STEM: Keys = [[0, 0], [0.55, 0.95], [1.4, 1.52], [2.6, 1.72], [3.3, 1.98], [4.0, 2.40], [5.0, 2.72], [6.5, 3.10], [9, 3.60]];
// La vue large : la graine et la plantule, puis le recul final. Entre les deux, la caméra est sur les branches (`chase.ts`).
const DISTANCE: Keys = [[0, 13], [2.2, 8.6], [3.4, 6.4], [5, 6.7], [7, 9.0], [8.6, 11.8], [FILM_AT, 17], [FINALE_AT, 17], [STORY_END, 39]];
const EYE_Y: Keys = [[0, 4.2], [2.6, 3.5], [4.4, 4.7], [6, 4.5], [8, 4.0], [FILM_AT, 3.8], [FINALE_AT, 6.4], [STORY_END, 2.7]];
const LOOK_Y: Keys = [[0, 5.4], [2.1, 2.5], [4.2, 2.45], [5.6, 2.6], [7, 3.0], [8.6, 3.5], [FILM_AT, 4.5], [FINALE_AT, 8.6], [STORY_END, 6.6]];
const LOOK_X: Keys = [[7, 0], [FINALE_AT, 0.4], [STORY_END, 1.3]];
const TURN: Keys = [[0, 0.42], [3, 0.32], [7, 0.14], [FILM_AT, -0.06], [FINALE_AT, 0.55], [STORY_END, 0]];
/** Le texte de la page s'efface pour le film et revient pendant le recul : 1, l'image est à la branche ; 0, elle fait place au texte. */
const ASIDE: Keys = [[FINALE_AT + 1.6, 1], [STORY_END - 0.6, 0]];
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
  /** Branche suivie, ou -1 : vue large. */
  readonly stop: number;
  /** Secondes depuis que cette branche a la parole ; négatif quand on s'approche de la première. */
  readonly into: number;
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
  const stop = t < FILM_AT + JOIN_FIRST[0] || t >= FINALE_AT - 1e-9 ? -1 : Math.max(0, Math.floor((t - FILM_AT) / STOP_SECONDS + 1e-9));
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
    stop,
    into: stop < 0 ? 0 : t - stopAt(stop),
    aside: joinAt(0, t) * curve(ASIDE, t),
    distance: curve(DISTANCE, t),
    eyeY: curve(EYE_Y, t),
    lookX: curve(LOOK_X, t),
    lookY: curve(LOOK_Y, t),
    turn: curve(TURN, t),
  };
}

export const stopAt = (stop: number): number => FILM_AT + stop * STOP_SECONDS;
/** Départ et arrivée sans à-coup de vitesse ni d'élan : le mouvement d'une grue. */
export const glide = (x: number): number => clamp01(x) ** 3 * (clamp01(x) * (clamp01(x) * 6 - 15) + 10);

// La caméra ne coupe jamais : trois élans par branche, qui se chevauchent. En secondes depuis que la branche a la parole.
/** Quitter la fleur d'avant et se placer derrière le bout qui pousse. */
const JOIN = [-0.7, 2.3] as const;
/** Le même, depuis la vue large : on passe derrière le bourgeon de la plantule. */
const JOIN_FIRST = [-3, 0.6] as const;
/** Passer devant la fleur pendant qu'elle s'ouvre. */
const FACE = [2.3, 5.0] as const;
/** Quitter la dernière fleur pour l'arbre entier, en secondes depuis `FINALE_AT`. */
const LEAVE = [-0.4, 4.4] as const;
export const joinAt = (stop: number, time: number): number => { const [from, to] = stop ? JOIN : JOIN_FIRST; return glide((time - stopAt(stop) - from) / (to - from)); };
export const faceAt = (stop: number, time: number): number => glide((time - stopAt(stop) - FACE[0]) / (FACE[1] - FACE[0]));
export const leaveAt = (time: number): number => glide((time - FINALE_AT - LEAVE[0]) / (LEAVE[1] - LEAVE[0]));

/** La lumière quitte la fleur ouverte et saute jusqu'à la branche suivante : c'est elle qu'on suit des yeux. */
const LEAP = [-3.1, -1.7] as const;
/** La branche sort alors au ralenti, tant qu'on lit la fleur d'avant ; elle file dès que la caméra est derrière elle. */
const HEAD: Keys = [[-1.7, 0], [0.7, 0.16], [2.2, 0.68], [3.4, 1], [7, 2]];
/** La première part du bourgeon de la plantule. */
const HEAD_FIRST: Keys = [[-2.3, 0], [-0.4, 0.20], [2.0, 0.74], [3.4, 1], [7, 2]];
/** Avancée du bout d'une branche suivie : de 0 (son départ) à 1 (la fleur). De -1 à 0, ce qui la porte finit de sortir ; de 1 à 2, elle forcit. */
export const headAt = (stop: number, time: number): number => {
  if (time >= STORY_END) return 2;
  const into = time - stopAt(stop);
  if (stop && into < LEAP[1]) return smooth((into + 6.5) / (LEAP[1] + 6.5)) - 1;
  return curve(stop ? HEAD : HEAD_FIRST, into);
};
/** Saut de la lumière d'une fleur à la branche suivante, de 0 à 1. */
export const leapAt = (stop: number, time: number): number => smooth((time - stopAt(stop) - LEAP[0]) / (LEAP[1] - LEAP[0]));
/** Éclat des rayons autour d'une branche : ils naissent dans la fleur d'avant et se fondent dans celle qui s'ouvre. */
export const raysAt = (stop: number, time: number): number => {
  const into = time - stopAt(stop);
  const born = stop ? smooth((into - LEAP[0]) / 0.5) : smooth((time - CRACK - 1.5) / 1.2);
  return born * (1 - smooth((into - 3.5) / 1.3));
};
/** Épaisseur des rameaux : la couronne refermée les remplace. */
export const sprigsAt = (time: number): number => 1 - smooth((time - FINALE_AT - 0.6) / 1.8);
/** Le bouton se forme quand la branche ralentit, puis s'ouvre en `OPENING` secondes. */
export const OPENING = 1.7;
export const bloomAt = (stop: number): number => stopAt(stop) + 3.0;
/** Les fleurs qu'on n'a pas suivies s'ouvrent pendant le recul, l'une après l'autre ; `rank` de 0 à 1. */
export const lateBloomAt = (rank: number): number => FINALE_AT + 0.9 + 2.9 * rank;

/** Légende à l'écran : la fleur s'ouvre, puis on a le temps de lire. */
const CAPTION = [4.1, STOP_SECONDS - 0.1] as const;
export const captioned = ({ stop, into }: StoryFrame): boolean => stop >= 0 && into >= CAPTION[0] && into < CAPTION[1];

/** Pendant que la caméra se tient devant la fleur, le récit ralentit : rien ne s'arrête, et l'on a le temps de lire. */
const LINGER = [4.8, 6.6] as const;
/** Allure du récit à cet instant, pour que la légende reste `reading` secondes. */
export function paceAt({ stop, into }: StoryFrame, reading: number): number {
  if (stop < 0 || into < LINGER[0] || into >= LINGER[1]) return 1;
  const slow = LINGER[1] - LINGER[0];
  return Math.min(1, slow / Math.max(slow, reading - (CAPTION[1] - CAPTION[0] - slow)));
}
/** L'allure change en douceur, quel que soit le nombre d'images par seconde. */
export const easePace = (pace: number, wanted: number, dt: number): number => pace + (wanted - pace) * (1 - Math.exp(-dt / 0.3));

/** Fleurs ouvertes en grand tant que le film dure, mi-closes ensuite : ce qui s'ouvre au survol doit avoir de quoi s'ouvrir. */
export const restAt = (time: number): number => smooth((time - FINALE_AT - 2.5) / 3.3);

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
