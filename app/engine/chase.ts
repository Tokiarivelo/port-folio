/**
 * La caméra du film d'ouverture : un seul trajet, sans coupe. Elle talonne le bout qui pousse, passe devant la fleur qui s'ouvre, puis rejoint la
 * branche suivante. Chaque instant est un mélange de trois places (la vue large, derrière la branche, devant la fleur) dont les poids
 * glissent : la position et la vitesse sont continues, quel que soit l'instant où l'on arrive.
 * Pur : ni scène, ni horloge.
 */
import { Vector3 } from 'three';
import { clamp01, curve, faceAt, headAt, joinAt, leaveAt, smooth, stopAt } from './timeline';

/** Points d'une route : assez pour qu'un rameau de quatre mètres n'ait pas d'angle. */
export const ROAD = 48;
/** Longueur de branche laissée au rameau qui porte une fleur du récit, en mètres adultes. */
const PERCH = 3.4;

export interface Road {
  /** x, y, z et rayon du bois, à pas égal du départ (0) à la fleur (`ROAD` - 1). */
  readonly points: Float32Array;
  /** Départ et cap du rameau, puis la fleur. */
  readonly from: Vector3;
  readonly heading: Vector3;
  readonly to: Vector3;
  /** Longueur à cet âge, en mètres. */
  length: number;
  /** Part de la route faite de bois : après, c'est le rameau. */
  split: number;
}

export const createRoad = (): Road => ({ points: new Float32Array(ROAD * 4), from: new Vector3(), heading: new Vector3(), to: new Vector3(), length: 1, split: 0 });

const point = new Vector3();
const soft = new Float32Array(ROAD * 3);

/** Le rameau : de la branche à la fleur, en quittant l'une et en rejoignant l'autre dans leur sens. Même courbe que `wtRoad` (views/sprig.ts). */
export function sprigPoint({ from, heading, to }: Road, facing: Vector3, s: number, out: Vector3): Vector3 {
  const far = from.distanceTo(to);
  return out.lerpVectors(from, to, 3 * s ** 2 - 2 * s ** 3).addScaledVector(heading, far * (s ** 3 - 2 * s ** 2 + s)).addScaledVector(facing, far * (s ** 3 - s ** 2));
}

/** Relie les nœuds d'une branche (`nodes` : x, y, z, rayon ; `rest` : leur place adulte) puis son rameau, à pas égal en mètres adultes. `out.to` est déjà la fleur. */
export function roadThrough(nodes: Float32Array, road: readonly number[], rest: Float32Array, long: number, facing: Vector3, out: Road): void {
  const step = (n: number): number => {
    const [a, b] = [road[n - 1]! * 3, road[n]! * 3];
    return Math.sqrt((rest[a]! - rest[b]!) ** 2 + (rest[a + 1]! - rest[b + 1]!) ** 2 + (rest[a + 2]! - rest[b + 2]!) ** 2);
  };
  // Le rameau part du dernier nœud assez loin de la fleur.
  let perch = road.length - 1;
  let left = 0;
  while (perch > 1 && left < PERCH) left += step(perch--);
  out.from.fromArray(nodes, perch * 4);
  out.heading.copy(out.from).sub(point.fromArray(nodes, Math.max(0, perch - 1) * 4)).normalize();
  out.split = clamp01((long - left) / long);
  const { points } = out;
  let n = 1;
  let walked = 0;
  for (let j = 0; j < ROAD; j += 1) {
    const s = j / (ROAD - 1);
    if (s < out.split && perch > 0) {
      const at = s * long;
      while (n < perch && walked + step(n) < at) walked += step(n++);
      const e = clamp01((at - walked) / Math.max(1e-4, step(n)));
      for (let k = 0; k < 4; k += 1) points[j * 4 + k] = nodes[n * 4 - 4 + k]! + (nodes[n * 4 + k]! - nodes[n * 4 - 4 + k]!) * e;
    } else {
      const e = (s - out.split) / Math.max(1e-4, 1 - out.split);
      sprigPoint(out, facing, e, point).toArray(points, j * 4);
      points[j * 4 + 3] = 0.075 - 0.055 * e;
    }
  }
  // La branche a des coudes ; ni l'œil ni la lumière ne doivent les prendre à angle droit.
  for (let pass = 0; pass < 4; pass += 1) {
    for (let j = 1; j < ROAD - 1; j += 1) for (let k = 0; k < 3; k += 1) soft[j * 3 + k] = (points[j * 4 - 4 + k]! + 2 * points[j * 4 + k]! + points[j * 4 + 4 + k]!) / 4;
    for (let j = 1; j < ROAD - 1; j += 1) for (let k = 0; k < 3; k += 1) points[j * 4 + k] = soft[j * 3 + k]!;
  }
  out.length = 0;
  for (let j = 1; j < ROAD; j += 1) out.length += Math.hypot(points[j * 4]! - points[j * 4 - 4]!, points[j * 4 + 1]! - points[j * 4 - 3]!, points[j * 4 + 2]! - points[j * 4 - 2]!);
}

/** Un point de la route, `s` de 0 à 1 ; rend le rayon du bois à cet endroit. */
export function along({ points }: Road, s: number, out: Vector3): number {
  const at = clamp01(s) * (ROAD - 1);
  const j = Math.min(ROAD - 2, Math.floor(at)) * 4;
  const e = at - j / 4;
  out.set(points[j]! + (points[j + 4]! - points[j]!) * e, points[j + 1]! + (points[j + 5]! - points[j + 1]!) * e, points[j + 2]! + (points[j + 6]! - points[j + 2]!) * e);
  return points[j + 3]! + (points[j + 7]! - points[j + 3]!) * e;
}

/** Une place de caméra, vue de ce qu'elle regarde : cap et hauteur en radians, recul en mètres. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  far: number;
}
export const createSpot = (): Spot => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, far: 1 });

/** Ce que la caméra fait de chaque branche. Les caps se suivent sans jamais sauter un tour. */
export interface Plan {
  /** Derrière le bout qui pousse : cap, hauteur, recul adulte. */
  readonly chaseYaw: number;
  readonly chasePitch: number;
  readonly chaseFar: number;
  /** Devant la fleur. */
  readonly faceYaw: number;
  readonly facePitch: number;
  readonly faceFar: number;
  /** De quel côté va la légende : 1 à droite, -1 à gauche. */
  readonly side: number;
}

/** Une étape au moment dessiné : où est le bout qui pousse, où est la fleur, et l'échelle de l'arbre. */
export interface Station {
  readonly head: Vector3;
  readonly flower: Vector3;
  scale: number;
  plan: Plan;
}

export interface Take extends Spot {
  /** Côté laissé à la légende, de -1 à 1 : 0 quand on suit la branche. */
  side: number;
  /** 1 : la caméra est au film ; 0 : à la vue large. */
  film: number;
  /** Inclinaison dans les virages, en radians. */
  roll: number;
}
export const createTake = (): Take => ({ ...createSpot(), side: 0, film: 0, roll: 0 });

function toward(out: Spot, e: number, x: number, y: number, z: number, yaw: number, pitch: number, far: number): void {
  out.x += (x - out.x) * e;
  out.y += (y - out.y) * e;
  out.z += (z - out.z) * e;
  out.yaw += (yaw - out.yaw) * e;
  out.pitch += (pitch - out.pitch) * e;
  out.far = Math.exp(Math.log(out.far) + (Math.log(far) - Math.log(out.far)) * e);
}

/** Devant la fleur, on ne s'arrête jamais tout à fait : une lente dérive, et l'on s'approche. */
const DRIFT = 0.07;
const PULL = [[2, 1.12], [4.6, 1], [9, 0.9]] as const;
/** En allant d'une fleur à la branche suivante, on recule un peu : l'œil voit d'où il part et où il va. */
const BREATH = 0.30;
/** Un virage penche l'image, comme un oiseau. */
const BANK = 0.055;

/** La caméra à cet instant. `wide` : la vue large au même instant. */
export function takeAt(time: number, wide: Readonly<Spot>, stations: readonly Station[], out: Take): Take {
  Object.assign(out, wide);
  out.side = 0;
  out.film = 0;
  out.roll = 0;
  const now = Math.floor((time - stopAt(0)) / (stopAt(1) - stopAt(0)));
  for (let k = Math.max(0, now - 1); k < stations.length && k <= Math.max(0, now + 1); k += 1) {
    const { head, flower, scale, plan } = stations[k]!;
    const join = joinAt(k, time);
    if (join <= 0) break;
    const into = time - stopAt(k);
    const bank = plan.chaseYaw - out.yaw;
    toward(out, join, head.x, head.y, head.z, plan.chaseYaw, plan.chasePitch, plan.chaseFar * scale);
    if (k) out.far *= 1 + BREATH * Math.sin(Math.PI * join) ** 2;
    out.side *= 1 - join;
    out.film += (1 - out.film) * join;
    const face = faceAt(k, time);
    const lean = (turn: number, e: number): number => -BANK * Math.max(-1, Math.min(1, turn)) * 16 * (e * (1 - e)) ** 2;
    out.roll = lean(bank, k ? join : 0) + lean(plan.faceYaw - plan.chaseYaw, face);
    if (face <= 0) continue;
    toward(out, face, flower.x, flower.y, flower.z, plan.faceYaw + plan.side * DRIFT * (5.7 - into), plan.facePitch, plan.faceFar * scale * curve(PULL, into));
    out.side += (plan.side - out.side) * face;
  }
  const leave = leaveAt(time);
  if (leave > 0) {
    const yaw = out.yaw + Math.atan2(Math.sin(wide.yaw - out.yaw), Math.cos(wide.yaw - out.yaw));
    toward(out, leave, wide.x, wide.y, wide.z, yaw, wide.pitch, wide.far);
    out.side *= 1 - leave;
    out.film *= 1 - leave;
  }
  return out;
}

export function eyeOf({ x, y, z, yaw, pitch, far }: Readonly<Spot>, out: Vector3): Vector3 {
  return out.set(x + Math.sin(yaw) * Math.cos(pitch) * far, y + Math.sin(pitch) * far, z + Math.cos(yaw) * Math.cos(pitch) * far);
}

/** Ce que suit la caméra en poursuite : un peu en deçà du bout, pour qu'il ait de l'air devant lui. */
export const chasePoint = (road: Road, head: number, out: Vector3): Vector3 => { along(road, clamp01(head) * 0.97 + 0.02, out); return out; };

const near = (from: number, to: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
const [eye, aim, way, tail, front] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** Secondes d'une étape où l'on vérifie le chemin de l'œil. */
const CHECKS = Array.from({ length: 24 }, (_, i) => -0.5 + i * 0.26);

/**
 * Choisit d'où suivre la branche `stop` : derrière elle, d'un côté ou de l'autre, plus ou moins haut, puis par où passer devant la fleur.
 * On garde le chemin qui passe le plus loin du bois et le voit le moins passer devant l'œil. `stations[stop].plan` porte la place devant la
 * fleur (`viewOf`) ; `reach` traduit l'avancée du bout en part de la route.
 */
export function* choosePlan(stop: number, stations: readonly Station[], road: Road, wide: (time: number) => Readonly<Spot>, reach: (head: number) => number, timber: readonly (readonly [number, number, number, number])[], floor: (x: number, z: number) => number): Generator<void, Plan> {
  const station = stations[stop]!;
  const { plan: base, scale } = station;
  const seen = new Vector3();
  const before = stop ? stations[stop - 1]!.plan.faceYaw : wide(stopAt(0) - 2).yaw;
  along(road, reach(0), aim);
  way.copy(road.to).sub(aim);
  const back = near(before, Math.atan2(-way.x, -way.z));
  const take = createTake();
  const middle = road.to.clone().add(aim).multiplyScalar(0.5);
  const close = timber.filter(([x, y, z, wide]) => wide > 0.018 * scale && Math.hypot(x - middle.x, y - middle.y, z - middle.z) < 14 * scale + 3); // le reste est hors du chemin
  const tries: { readonly plan: Plan; cost: number; readonly path: Float32Array }[] = [];
  // D'abord ce qui se calcule vite : le mouvement, le sol, les fleurs.
  for (const off of [0.35, -0.35, 0.65, -0.65, 1, -1, 1.4, -1.4, 1.9, -1.9]) for (const chasePitch of [0.08, 0.28, 0.52, -0.16]) for (const nearer of [1, 0.72]) {
    const chaseYaw = near(before, back + off);
    const straight = near(chaseYaw, base.faceYaw);
    for (const faceYaw of Math.abs(straight - chaseYaw) > 1.9 ? [straight, straight - Math.sign(straight - chaseYaw) * Math.PI * 2] : [straight]) {
      const plan = station.plan = { ...base, chaseYaw, chasePitch, chaseFar: base.chaseFar * nearer, faceYaw };
      const path = new Float32Array(CHECKS.length * 7); // l'œil, son regard, son recul
      let cost = 0.2 * Math.abs(chaseYaw - before) + 0.2 * Math.abs(faceYaw - chaseYaw) + 0.9 * Math.abs(chasePitch - 0.15) + 0.6 * Math.abs(Math.abs(off) - 0.5) + 0.8 * (1 - nearer);
      CHECKS.forEach((into, i) => {
        const time = stopAt(stop) + into;
        const tip = reach(headAt(stop, time));
        chasePoint(road, tip, station.head);
        takeAt(time, wide(time), stations, take);
        eyeOf(take, eye);
        way.set(take.x, take.y, take.z).sub(eye);
        const far = way.length();
        way.divideScalar(far);
        // On suit la branche par-derrière : la voir venir vers soi casse l'élan.
        if (into > 0.5 && into < 2.5) {
          along(road, tip - 0.25, tail);
          along(road, tip, front);
          cost += 2.4 * Math.max(0, 0.3 - front.sub(tail).normalize().dot(way));
        }
        // Trop vite, l'œil décroche : le regard tourne d'un radian par seconde, guère plus.
        if (i) cost += 5 * Math.max(0, way.angleTo(seen) / (into - CHECKS[i - 1]!) - 0.9) ** 2;
        seen.copy(way);
        cost += 2 * smooth((floor(eye.x, eye.z) + 0.9 - eye.y) / 0.8);
        // Une fleur ouverte se contourne : à la traverser, elle remplit l'image.
        for (let j = 0; j < stop; j += 1) cost += 1.1 * (1 - smooth((eye.distanceTo(stations[j]!.flower) / scale - 1.5) / 1.6));
        path.set([eye.x, eye.y, eye.z, way.x, way.y, way.z, far], i * 7);
      });
      tries.push({ plan, cost, path });
    }
  }
  yield;
  // Puis le bois, bien plus long, du chemin le plus doux au moins doux : on s'arrête dès qu'aucun autre ne peut faire mieux.
  tries.sort((a, b) => a.cost - b.cost);
  let best = base;
  let least = Infinity;
  for (const { plan, cost: smoothness, path } of tries) {
    if (smoothness >= least) break;
    let cost = smoothness;
    for (let i = 0; i < path.length && cost < least; i += 7) {
      const [ex, ey, ez, gx, gy, gz, far] = [path[i]!, path[i + 1]!, path[i + 2]!, path[i + 3]!, path[i + 4]!, path[i + 5]!, path[i + 6]!];
      for (const [x, y, z, wide] of close) {
        const [dx, dy, dz] = [x - ex, y - ey, z - ez];
        const deep = dx * gx + dy * gy + dz * gz;
        if (deep < -1.6 || deep > far + 1.6) continue;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        // Frôler une branche floue fait beau ; la traverser casse tout.
        if (d < wide + 1.1) cost += 1.6 * (1 - smooth((d - wide - 0.25) / 0.85)) + (d < wide + 0.6 ? 2 : 0);
        if (deep < 0.3 || deep > far - 0.5 * scale) continue;
        const miss = Math.sqrt(Math.max(0, d * d - deep * deep)) - wide;
        if (miss < 0.25) cost += 0.16 * Math.min(1, 6 * wide / deep) * (1 - smooth(miss / 0.25));
      }
    }
    if (cost < least) [least, best] = [cost, plan];
    yield;
  }
  station.plan = best;
  return best;
}
