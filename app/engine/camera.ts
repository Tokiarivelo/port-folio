/**
 * La caméra du visiteur. Tout est pur ou presque : `update(dt)` donne la même trajectoire à 30 et à 120 images/s,
 * car l'amorti est exponentiel exact et une plongée ne dépend que du temps écoulé.
 * Les poses sont en cylindrique autour du tronc : aller d'une fleur à l'autre contourne l'arbre au lieu de le traverser.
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
export const FLIGHT_SECONDS = 1.4;
/** L'axe autour duquel on tourne : sous la couronne penchée. */
export const AXIS = { x: 1.3, z: 0 } as const;
const EASE = 0.16;

const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
const turnTo = (from: number, to: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
const quint = (s: number): number => s ** 3 * (s * (s * 6 - 15) + 10);

export function blend(a: Readonly<Pose>, b: Readonly<Pose>, s: number, out: Pose): Pose {
  const e = quint(clamp(s, 0, 1));
  const to = turnTo(a.yaw, b.yaw);
  // Plus le détour est grand, plus la caméra s'écarte à mi-chemin : elle passe autour de la couronne.
  const detour = Math.min(1, Math.abs(to - a.yaw) / 1.6) * Math.max(0, 19 - Math.min(a.reach, b.reach));
  out.yaw = a.yaw + (to - a.yaw) * e;
  out.reach = a.reach + (b.reach - a.reach) * e + detour * Math.sin(Math.PI * e);
  out.height = a.height + (b.height - a.height) * e;
  out.lookX = a.lookX + (b.lookX - a.lookX) * e;
  out.lookY = a.lookY + (b.lookY - a.lookY) * e;
  out.lookZ = a.lookZ + (b.lookZ - a.lookZ) * e;
  return out;
}

export class CameraRig {
  readonly pose: Pose;
  private readonly from: Pose;
  private readonly target: Pose;
  /** D'où l'on est parti : c'est là que ramène « Retour à l'arbre ». */
  private readonly kept: Pose;
  private elapsed = FLIGHT_SECONDS;
  focused = false;

  constructor(home: Readonly<Pose>) {
    this.pose = { ...home };
    this.from = { ...home };
    this.target = { ...home };
    this.kept = { ...home };
  }

  get flying(): boolean {
    return this.elapsed < FLIGHT_SECONDS;
  }

  /** Fait tourner, monter ou approcher. Prend la main à tout moment, même en pleine plongée. */
  orbit(yaw: number, height: number, zoom = 1): void {
    if (this.focused) return;
    if (this.flying) {
      Object.assign(this.target, this.pose);
      this.elapsed = FLIGHT_SECONDS;
    }
    this.target.yaw += yaw;
    this.target.reach = clamp(this.target.reach * zoom, LIMITS.near, LIMITS.far);
    this.target.height = clamp(this.target.height + height, LIMITS.low, LIMITS.high);
  }

  flyTo(pose: Readonly<Pose>): void {
    if (!this.focused && !this.flying) Object.assign(this.kept, this.target);
    this.focused = true;
    this.depart(pose);
  }

  flyBack(): void {
    if (!this.focused) return;
    this.focused = false;
    this.depart(this.kept);
  }

  private depart(pose: Readonly<Pose>): void {
    Object.assign(this.from, this.pose);
    Object.assign(this.target, pose);
    this.elapsed = 0;
  }

  /** Sans mouvement : la pose d'arrivée tout de suite (mouvement réduit, arrivée directe, images de contrôle). */
  settle(): void {
    this.elapsed = FLIGHT_SECONDS;
    Object.assign(this.pose, this.target);
  }

  update(dt: number): void {
    if (this.flying) {
      this.elapsed = Math.min(FLIGHT_SECONDS, this.elapsed + dt);
      blend(this.from, this.target, this.elapsed / FLIGHT_SECONDS, this.pose);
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
 * `blockers` : grappes, bois, autres fleurs ; un rayon qui passe à moins de leur rayon est gêné.
 * `frontal` : ce que coûte de ne pas voir l'intérieur de la corolle ; une fleur tournée vers le ciel se regarde alors d'un peu plus haut.
 * `sway` : l'œil tournera un peu devant elle, de tant de radians de part et d'autre ; l'arc entier doit être libre.
 */
export function viewOf(flower: Point, out: Point, blockers: readonly Blocker[], distance: number, frontal = 0, sway = 0): Pose {
  const [x, y, z] = flower;
  const base = Math.atan2(out[0], out[2]);
  const near = blockers.filter(([a, b, c, radius]) => Math.hypot(a - x, b - y, c - z) < distance + radius);
  let best = { cost: Infinity, ex: 0, ey: 0, ez: 0 };
  for (const side of [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35, 1.9, -1.9, 2.5, -2.5, 3.1]) {
    for (const rise of frontal ? [0.08, 0.32, -0.16, 0.5, 0.72] : [0.08, 0.32, -0.16, 0.62]) {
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
        if (off < berth) blocked += (1 - smooth(off / berth) + 0.2) * (sway ? 0.4 + 2.4 * clamp(along / distance, 0, 1) ** 2 : 1);
      }
      const cost = blocked * 1.4 + Math.abs(side) * 0.8 + Math.abs(rise - 0.08) * 0.5 + frontal * (1 - dx * out[0] - dy * out[1] - dz * out[2]);
      if (cost < best.cost) best = { cost, ex: x + dx * distance, ey, ez: z + dz * distance };
    }
  }
  return {
    yaw: Math.atan2(best.ex - AXIS.x, best.ez - AXIS.z), reach: Math.hypot(best.ex - AXIS.x, best.ez - AXIS.z), height: best.ey, lookX: x, lookY: y, lookZ: z,
  };
}

/** Texte à gauche du décor, ou dessous ? Le même critère que la mise en page : `(max-aspect-ratio: 23/20), (max-width: 34.99rem)`. */
export const besideText = (width: number, height: number): boolean => width / height > 1.15 && width >= 560;

/**
 * De combien décaler le sujet, en part de l'image, pour le centrer dans la partie sans texte (`near` : 0 vue d'ensemble, 1 devant une fleur).
 * Devant une fleur, la fiche couvre `--edge` + `--sheet` (main.css) : la fleur se place au milieu du reste.
 */
export function subjectShift(width: number, height: number, near: number): readonly [x: number, y: number] {
  if (!besideText(width, height)) return [0, 0.16 + 0.18 * near];
  const sheet = clamp(width * 0.05, 16, 88) + Math.min(528, width * 0.54);
  return [-0.17 + (0.17 - sheet / width / 2) * near, 0.02 - 0.02 * near];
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
