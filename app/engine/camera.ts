/**
 * La caméra du visiteur. Tout est pur ou presque : `update(dt)` donne la même trajectoire à 30 et à 120 images/s,
 * car l'amorti est exponentiel exact et une plongée ne dépend que du temps écoulé.
 * Les poses sont en cylindrique autour du tronc : c'est ainsi que le visiteur tourne. Une plongée, elle, tourne autour de ce que l'œil regarde.
 */
import { curve, smooth } from './timeline';

export interface Pose {
  /** Cap autour de l'arbre, en radians ; 0 = face au lac de départ. */
  yaw: number;
  /** Distance horizontale à l'axe. */
  reach: number;
  /** Hauteur de l'œil. */
  height: number;
  lookX: number;
  lookY: number;
  lookZ: number;
}

export const LIMITS = { near: 15, far: 76, low: 1.3, high: 24 } as const;
/** Durée d'une plongée tout droit ; elle s'allonge avec le demi-tour ou le survol à faire, pour que ni le regard ni l'œil ne filent. */
export const FLIGHT_SECONDS = 1.4;
const TURN_SECONDS = 0.45;
/** L'axe autour duquel on tourne : sous la couronne penchée. */
export const AXIS = { x: 1.3, z: 0 } as const;
const EASE = 0.16;

const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
const turnTo = (from: number, to: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
const quint = (s: number): number => s ** 3 * (s * (s * 6 - 15) + 10);

/** Une pose vue de ce qu'elle regarde : cap, hauteur en radians, recul en mètres. */
interface Aim { yaw: number; pitch: number; far: number }
const [start, stop]: [Aim, Aim] = [{ yaw: 0, pitch: 0, far: 1 }, { yaw: 0, pitch: 0, far: 1 }];

function aimOf({ yaw, reach, height, lookX, lookY, lookZ }: Readonly<Pose>, out: Aim): Aim {
  const x = AXIS.x + Math.sin(yaw) * reach - lookX;
  const y = height - lookY;
  const z = AXIS.z + Math.cos(yaw) * reach - lookZ;
  const flat = Math.hypot(x, z);
  out.yaw = Math.atan2(x, z);
  out.pitch = Math.atan2(y, flat);
  out.far = Math.max(0.1, Math.hypot(flat, y));
  return out;
}

/** Par où passer : l'angle que fait l'œil autour du sujet, puis ce qu'il prend de recul (en logarithme) et de hauteur à mi-chemin. */
export interface Route { readonly turn: number; readonly away: number; readonly rise: number }

/**
 * Entre deux poses. Le point regardé glisse d'un sujet à l'autre, et l'œil tourne autour de lui : il ne dépasse jamais la fleur pour se
 * retourner ensuite, même quand sa place est tout près du tronc.
 */
export function blend(a: Readonly<Pose>, b: Readonly<Pose>, { turn, away, rise }: Route, s: number, out: Pose): Pose {
  const e = quint(clamp(s, 0, 1));
  const from = aimOf(a, start);
  const to = aimOf(b, stop);
  const half = Math.sin(Math.PI * e);
  const far = Math.exp(Math.log(from.far) + (Math.log(to.far) - Math.log(from.far)) * e + away * half);
  const yaw = from.yaw + turn * e;
  const pitch = from.pitch + (to.pitch - from.pitch) * e + rise * half;
  out.lookX = a.lookX + (b.lookX - a.lookX) * e;
  out.lookY = a.lookY + (b.lookY - a.lookY) * e;
  out.lookZ = a.lookZ + (b.lookZ - a.lookZ) * e;
  const x = out.lookX + Math.sin(yaw) * Math.cos(pitch) * far - AXIS.x;
  const z = out.lookZ + Math.cos(yaw) * Math.cos(pitch) * far - AXIS.z;
  out.yaw = Math.atan2(x, z);
  out.reach = Math.hypot(x, z);
  out.height = Math.max(LIMITS.low, out.lookY + Math.sin(pitch) * far);
  return out;
}

/** Places de l'œil vérifiées le long d'un trajet. */
const CHECKS = 26;

/**
 * Choisit le trajet : le plus court, sauf si du bois ou une fleur (`solid`) est sur le chemin de l'œil. Il recule alors davantage, monte, ou passe de l'autre côté.
 */
export function routeBetween(a: Readonly<Pose>, b: Readonly<Pose>, solid: readonly Blocker[] = []): Route {
  const from = aimOf(a, start);
  const short = turnTo(from.yaw, aimOf(b, stop).yaw) - from.yaw;
  const middle = Math.sqrt(from.far * stop.far);
  const travel = Math.hypot(b.lookX - a.lookX, b.lookY - a.lookY, b.lookZ - a.lookZ);
  const need = Math.min(1, Math.abs(short) / 1.6 + travel / 14);
  const at: Pose = { ...a };
  let best: Route = { turn: short, away: 0, rise: 0 };
  let least = Infinity;
  for (const turn of Math.abs(short) > 1.7 ? [short, short - Math.sign(short) * Math.PI * 2] : [short]) {
    for (const wide of [9, 12, 15, 19, 24]) for (const rise of [0, 0.3, -0.2, 0.6]) {
      const route: Route = { turn, away: Math.max(0, Math.log(wide / middle)) * need, rise: rise * need };
      let cost = 0.5 * (Math.abs(turn) - Math.abs(short)) + 0.03 * Math.abs(wide - 13) + 0.5 * Math.abs(rise);
      for (let i = 1; i < CHECKS && cost < least; i += 1) {
        // À pas égal de chemin, pas de temps : les bouts, que `quint` ralentit, seraient vérifiés dix fois.
        blend(a, b, route, 0.12 + (0.76 * i) / CHECKS, at);
        const x = AXIS.x + Math.sin(at.yaw) * at.reach;
        const z = AXIS.z + Math.cos(at.yaw) * at.reach;
        // Plus près de la fleur qu'à l'arrivée : il faudrait ensuite reculer.
        cost += 0.5 * Math.max(0, 1 - Math.hypot(b.lookX - x, b.lookY - at.height, b.lookZ - z) / (0.95 * stop.far));
        let gap = 1;
        for (const [bx, by, bz, radius] of solid) {
          const d = ((bx - x) ** 2 + (by - at.height) ** 2 + (bz - z) ** 2) / (radius + 0.5) ** 2;
          if (d < gap) gap = d;
        }
        cost += 1.6 * (1 - gap);
      }
      if (cost < least) [least, best] = [cost, route];
    }
  }
  return best;
}

export class CameraRig {
  readonly pose: Pose;
  private readonly from: Pose;
  private readonly target: Pose;
  /** D'où l'on est parti : c'est là que ramène « Retour à l'accueil ». */
  private readonly kept: Pose;
  private route: Route = { turn: 0, away: 0, rise: 0 };
  private lasts = FLIGHT_SECONDS;
  private elapsed = FLIGHT_SECONDS;
  focused = false;

  constructor(home: Readonly<Pose>) {
    this.pose = { ...home };
    this.from = { ...home };
    this.target = { ...home };
    this.kept = { ...home };
  }

  get flying(): boolean {
    return this.elapsed < this.lasts;
  }

  /** Avancée de la plongée, de 0 à 1, avec la même douceur qu'elle. */
  get progress(): number {
    return quint(clamp(this.elapsed / this.lasts, 0, 1));
  }

  /** Fait tourner, monter ou approcher. Prend la main à tout moment, même en pleine plongée. */
  orbit(yaw: number, height: number, zoom = 1): void {
    if (this.focused) return;
    if (this.flying) {
      Object.assign(this.target, this.pose);
      this.elapsed = this.lasts;
    }
    this.target.yaw += yaw;
    this.target.reach = clamp(this.target.reach * zoom, LIMITS.near, LIMITS.far);
    this.target.height = clamp(this.target.height + height, LIMITS.low, LIMITS.high);
  }

  /** `solid` : ce que l'œil doit contourner en chemin. */
  flyTo(pose: Readonly<Pose>, solid?: readonly Blocker[]): void {
    if (!this.focused && !this.flying) Object.assign(this.kept, this.target);
    this.focused = true;
    this.depart(pose, solid);
  }

  flyBack(solid?: readonly Blocker[]): void {
    if (!this.focused) return;
    this.focused = false;
    this.depart(this.kept, solid);
  }

  /** L'écran a changé de format devant une fleur : l'œil avance ou recule sur sa ligne de vue, sans changer de côté. */
  standOff(factor: number): void {
    if (!this.focused || Math.abs(factor - 1) < 1e-4) return;
    for (const pose of this.flying ? [this.target] : [this.target, this.pose]) {
      const x = pose.lookX + (AXIS.x + Math.sin(pose.yaw) * pose.reach - pose.lookX) * factor - AXIS.x;
      const z = pose.lookZ + (AXIS.z + Math.cos(pose.yaw) * pose.reach - pose.lookZ) * factor - AXIS.z;
      pose.yaw = turnTo(pose.yaw, Math.atan2(x, z));
      pose.reach = Math.hypot(x, z);
      pose.height = Math.max(LIMITS.low, pose.lookY + (pose.height - pose.lookY) * factor);
    }
  }

  private depart(pose: Readonly<Pose>, solid?: readonly Blocker[]): void {
    Object.assign(this.from, this.pose);
    Object.assign(this.target, pose);
    this.route = routeBetween(this.from, this.target, solid);
    this.lasts = FLIGHT_SECONDS + TURN_SECONDS * Math.max(0, Math.abs(this.route.turn) + this.route.rise - 0.6);
    this.elapsed = 0;
  }

  /** Oublie tout ce que le visiteur a tourné, monté ou ouvert : la caméra est ici, au repos. */
  rest(pose: Readonly<Pose>): void {
    for (const place of [this.target, this.kept]) Object.assign(place, pose);
    this.focused = false;
    this.settle();
  }

  /** Sans mouvement : la pose d'arrivée tout de suite (mouvement réduit, arrivée directe, images de contrôle). */
  settle(): void {
    this.elapsed = this.lasts;
    Object.assign(this.pose, this.target);
  }

  update(dt: number): void {
    if (this.flying) {
      this.elapsed = Math.min(this.lasts, this.elapsed + dt);
      // Arrivée : la pose voulue, au cap près. Un tour d'écart entre les deux, et l'amorti qui suit ferait refaire à l'œil le tour de l'arbre.
      if (this.flying) blend(this.from, this.target, this.route, this.elapsed / this.lasts, this.pose);
      else Object.assign(this.pose, this.target);
      return;
    }
    const k = 1 - Math.exp(-dt / EASE);
    for (const key of ['yaw', 'reach', 'height', 'lookX', 'lookY', 'lookZ'] as const) this.pose[key] += (this.target[key] - this.pose[key]) * k;
  }
}

type Point = readonly [number, number, number];
/** Ce qui peut cacher : un centre, puis son rayon. */
export type Blocker = readonly [number, number, number, number];

/**
 * Où se mettre pour voir une fleur : de face si possible, sinon la direction la plus dégagée parmi une trentaine.
 * `blockers` : grappes, bois, autres fleurs ; un rayon qui passe à moins de leur rayon est gêné. Les grappes comptent peu : elles s'effacent
 * devant la fleur choisie (`SIGHT_GLSL`).
 * `frontal` : ce que coûte de ne pas voir l'intérieur de la corolle ; une fleur tournée vers le ciel se regarde alors d'un peu plus haut.
 * `sway` : l'œil tournera un peu devant elle, de tant de radians de part et d'autre ; l'arc entier doit être libre.
 */
export function viewOf(flower: Point, out: Point, blockers: readonly Blocker[], distance: number, frontal = 0, sway = 0): Pose {
  const [x, y, z] = flower;
  const base = Math.atan2(out[0], out[2]);
  const near = blockers.filter(([a, b, c, radius]) => Math.hypot(a - x, b - y, c - z) < distance + radius);
  let best = { cost: Infinity, ex: 0, ey: 0, ez: 0 };
  for (const side of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.9, -1.9, 2.5, -2.5, 3.1]) {
    for (const rise of sway ? [0.08, 0.32, -0.16, 0.5, 0.72] : [0.08, 0.32, -0.16, 0.5, 0.72, 0.95, -0.4]) {
      const dx = Math.sin(base + side) * Math.cos(rise);
      const dy = Math.sin(rise);
      const dz = Math.cos(base + side) * Math.cos(rise);
      const ey = y + dy * distance;
      if (ey < LIMITS.low + 0.4) continue;
      let blocked = 0;
      for (const [a, b, c, radius] of near) {
        const along = (a - x) * dx + (b - y) * dy + (c - z) * dz;
        if (along < 0.55 || along > distance + radius * 0.7) continue;
        const off = Math.hypot(a - x - dx * along, b - y - dy * along, c - z - dz * along);
        // Près de l'œil, un rameau barre l'image ; près de la fleur, il l'accompagne.
        const berth = radius + sway * along;
        if (off < berth) blocked += (1 - smooth(off / berth) + 0.2) * (sway ? 0.4 + 2.4 * clamp(along / distance, 0, 1) ** 2 : radius === LEAF_RADIUS ? 0.1 : 1);
      }
      const cost = blocked * 1.4 + Math.abs(side) * (sway ? 0.8 : 0.4) + Math.abs(rise - 0.08) * (sway ? 0.5 : 0.8) + frontal * Math.max(0, (sway ? 1 : FACED) - dx * out[0] - dy * out[1] - dz * out[2]);
      if (cost < best.cost) best = { cost, ex: x + dx * distance, ey, ez: z + dz * distance };
    }
  }
  return {
    yaw: Math.atan2(best.ex - AXIS.x, best.ez - AXIS.z), reach: Math.hypot(best.ex - AXIS.x, best.ez - AXIS.z), height: best.ey, lookX: x, lookY: y, lookZ: z,
  };
}

/** Diamètre d'une fleur grande ouverte, en part de sa taille. */
const SPAN = 2.4;
/** Diamètre voulu, en part du plus petit côté de la partie libre : fiche à côté, puis fiche dessous. */
const SHARE = [0.36, 0.62] as const;
/** Angle vertical de l'objectif : une image debout voit plus large. */
export const fovOf = (aspect: number): number => (aspect < 0.9 ? 50 : 38);
/** Ce que coûte de ne pas voir la corolle : sans lui, une fleur entourée de feuilles se présentait par la tranche. */
const FACING = 5;
/** Assez de face (32° de biais) : au-delà, mieux vaut garder l'horizon que plonger vers l'herbe. */
const FACED = 0.85;
/** Rayon qui cache, en mètres : une grappe de feuilles, un point du bois. */
export const LEAF_RADIUS = 0.85;
export const WOOD_RADIUS = 0.55;

interface Bloom { readonly at: { readonly x: number; readonly y: number; readonly z: number }; readonly out: { readonly x: number; readonly y: number; readonly z: number }; readonly size: number }

/** Largeur d'une fiche à côté du décor, `--edge` + `--sheet` (main.css). */
const sheetOf = (width: number): number => clamp(width * 0.05, 16, 88) + Math.min(528, width * 0.54);

/**
 * Recul face à une fleur, en mètres : elle occupe la même part de la place libre sur un téléphone et sur un grand écran, et garde de l'air
 * autour d'elle. Une grande fleur paraît un peu plus grande qu'une petite.
 */
export function standBack(width: number, height: number, size = 0.75): number {
  const beside = besideText(width, height);
  // Fiche à mi-hauteur sur téléphone : la fleur est à 16 % du haut (`subjectShift`), elle a donc le double pour elle.
  const free = beside ? Math.min(width - sheetOf(width), height) : Math.min(width, 0.32 * height);
  const wanted = free * SHARE[beside ? 0 : 1];
  const fit = (SPAN * 0.75 * height) / (2 * Math.tan((fovOf(width / height) * Math.PI) / 360) * wanted);
  return clamp(fit, 5, 13) * (0.6 + 0.533 * size);
}

/** La place devant une fleur ouverte, parmi les autres, à `far` mètres d'elle (`standBack`). */
export function portrait(flower: Bloom, flowers: readonly Bloom[], blockers: readonly Blocker[], far: number): Pose {
  const others = flowers.filter((one) => one !== flower).map(({ at, out, size }): Blocker => [at.x + out.x * size * 0.4, at.y + out.y * size * 0.4, at.z + out.z * size * 0.4, size]);
  const { at, out } = flower;
  return viewOf([at.x, at.y, at.z], [out.x, out.y, out.z], [...blockers, ...others], far, FACING);
}

/** Texte à gauche du décor, ou dessous ? Le même critère que la mise en page : `(max-aspect-ratio: 23/20), (max-width: 34.99rem)`. */
export const besideText = (width: number, height: number): boolean => width / height > 1.15 && width >= 560;

/** Image debout : part de la hauteur que le texte de l'accueil laisse à l'arbre. Le même calcul que `--tree` (main.css) : les deux changent ensemble. */
export function treeShare(width: number, height: number): number {
  const rem = (width >= 640 && width / height <= 0.65 ? width * 0.0436 : clamp(width * 0.022, 17, 24)) / height;
  return Math.max(0.2, Math.min(0.4, 1 - 24 * rem), 1 - 29.3 * rem);
}

/**
 * De combien décaler le sujet, en part de l'image, pour le centrer dans la partie sans texte (`near` : 0 vue d'ensemble, 1 devant une fleur).
 * Devant une fleur, la fiche couvre `--edge` + `--sheet` (main.css) : la fleur se place au milieu du reste.
 * `bare` : 1 quand la page a effacé ses textes. L'arbre est au centre, et une fleur laisse seulement la place de sa légende.
 */
export function subjectShift(width: number, height: number, near: number, bare = 0): readonly [x: number, y: number] {
  const [x, y] = textShift(width, height, near);
  const [alone, up] = besideText(width, height) ? [0.15 * near, 0.02] : [0, 0.03 + 0.17 * near];
  return [x + (alone - x) * bare, y + (up - y) * bare];
}

function textShift(width: number, height: number, near: number): readonly [x: number, y: number] {
  if (!besideText(width, height)) {
    const rest = clamp(0.16 + 0.7 * (0.42 - treeShare(width, height)), 0.06, 0.28); // l'île se pose juste au-dessus du nom
    return [0, rest + (0.34 - rest) * near];
  }
  return [-0.17 + (0.17 - sheetOf(width) / width / 2) * near, 0.02 - 0.02 * near];
}

/**
 * Pendant le film, l'image entière est à la branche : la fleur se tient d'un côté, sa légende de l'autre (`side` : 1, légende à droite ; -1, à gauche).
 * Texte dessous : la fleur monte et la légende passe sous elle. La page pose la légende avec la même fonction.
 */
export function filmShift(width: number, height: number, side: number): readonly [x: number, y: number] {
  return besideText(width, height) ? [0.15 * side, 0] : [0, side ? 0.13 : 0.02];
}

/** Recul de la vue d'ensemble selon le format : une image étroite recule pour garder toute la couronne. */
export const overviewReach = (aspect: number): number => curve([[0.45, 64], [0.8, 54], [1.25, 41], [1.7, 39]], aspect);
