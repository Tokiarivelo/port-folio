/**
 * Les ruines : une arche brisée, trois fûts, quelques blocs tombés, à demi enfouis. Tout est bâti pierre par pierre puis réuni :
 * un seul appel de dessin (deux avec le reflet). Elles étaient là avant l'arbre, donc elles ne poussent pas avec lui.
 */
import { BufferAttribute, BufferGeometry, Matrix4, Mesh, Quaternion, Vector3, type Material } from 'three';
import { groundHeight, WORLD_SEED } from '../island';
import { fbm } from '../noise';
import { stream, uniform, type Rng } from '../prng';
import { groundMaterial } from './land';
import type { Look } from '../looks';
import type { View } from './view';

/** Centre (x, z), cap en radians, et taille. */
export type RuinSite = readonly [x: number, z: number, turn: number, size: number];

const UP = new Vector3(0, 1, 0);
const ALONG = new Vector3(0, 0, 1);

/** Accumule des pierres : place, normale, et `stone` (creux du joint, teinte de la pierre). */
class Quarry {
  readonly position: number[] = [];
  readonly stone: number[] = [];
  readonly index: number[] = [];

  constructor(private readonly rng: Rng) {}

  private grid(rows: number, columns: number, flip: boolean, at: (u: number, v: number) => readonly [Vector3, number], tint: number): void {
    const base = this.position.length / 3;
    for (let j = 0; j <= rows; j += 1) for (let i = 0; i <= columns; i += 1) {
      const [{ x, y, z }, open] = at(i / columns, j / rows);
      this.position.push(x, y, z);
      this.stone.push(open, tint);
      if (j === rows || i === columns) continue;
      const a = base + j * (columns + 1) + i;
      const [b, c] = flip ? [a + columns + 1, a + 1] : [a + 1, a + columns + 1];
      this.index.push(a, b, c, a + columns + 2, c, b);
    }
  }

  /** Bloc taillé, arêtes usées. `flare` élargit le haut (claveau). */
  block(place: Matrix4, [w, h, d]: readonly [number, number, number], flare = 1): void {
    const tint = this.rng();
    const grain = this.rng() * 40;
    const worn = uniform(this.rng, 0.10, 0.17);
    for (let axis = 0; axis < 3; axis += 1) for (const side of [-1, 1]) {
      this.grid(3, 3, side < 0, (u, v) => {
        // Les rangs se serrent près des arêtes : c'est là que la pierre s'arrondit.
        const edge = (t: number): number => [-1, -0.72, 0.72, 1][Math.round(t * 3)]!;
        const a = edge(u);
        const b = edge(v);
        const p = axis === 0 ? new Vector3(side, a, b) : axis === 1 ? new Vector3(b, side, a) : new Vector3(a, b, side);
        const rim = Math.max(Math.abs(a), Math.abs(b)) > 0.9 ? 1 : 0;
        const corner = Math.abs(a) > 0.9 && Math.abs(b) > 0.9 ? 1 : 0;
        const chip = 0.05 * (fbm(p.x * 1.4 + p.z * 0.9 + grain, p.y * 1.4 - p.z * 0.6 + grain, 81, 3) - 0.5) * 2;
        p.multiplyScalar(1 - worn * (0.42 * rim + 0.38 * corner) + chip);
        p.x *= 1 + (flare - 1) * (p.y * 0.5 + 0.5);
        return [p.set(p.x * w * 0.5, p.y * h * 0.5, p.z * d * 0.5).applyMatrix4(place), 1 - 0.72 * rim];
      }, tint);
    }
  }

  /** Tambour de colonne, cannelé. `broken` : le haut est cassé en biais. */
  drum(place: Matrix4, radius: number, height: number, broken = 0): void {
    const tint = this.rng();
    const grain = this.rng() * 40;
    const around = 24;
    const ring = (a: number, y: number, r: number): Vector3 => {
      const flute = 1 - 0.055 * (0.5 + 0.5 * Math.cos(a * 12)) ** 2;
      const chip = 1 + 0.10 * (fbm(Math.cos(a) * 1.6 + grain, Math.sin(a) * 1.6 + y * 1.8 + grain, 82, 3) - 0.5);
      const cut = broken * (0.5 + 0.5 * Math.cos(a - grain) + 0.7 * (fbm(Math.cos(a) * 2 + grain, Math.sin(a) * 2 + grain, 83, 3) - 0.5));
      const top = height * 0.5 - (y > 0 ? cut * y * 2 : 0);
      return new Vector3(Math.cos(a) * radius * r * flute * chip, y > 0 ? y * 2 * top : y * height, Math.sin(a) * radius * r * flute * chip);
    };
    const levels = [[-0.5, 0.95, 0.25], [-0.44, 1, 0.8], [0, 0.985, 1], [0.44, 1, 0.9], [0.5, 0.95, 0.4]] as const;
    this.grid(levels.length - 1, around, true, (u, v) => {
      const [y, r, open] = levels[Math.round(v * (levels.length - 1))]!;
      return [ring(u * Math.PI * 2, y, r).applyMatrix4(place), open];
    }, tint);
    this.grid(1, around, true, (u, v) => {
      const p = ring(u * Math.PI * 2, 0.5, 0.95);
      if (v > 0.5) p.set(0, height * 0.5 - broken * 0.5, 0);
      return [p.applyMatrix4(place), v > 0.5 ? 0.9 : 0.5];
    }, tint);
  }

  geometry(): BufferGeometry {
    const geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3))
      .setAttribute('stone', new BufferAttribute(new Float32Array(this.stone), 2));
    geometry.setIndex(this.index);
    geometry.computeVertexNormals();
    return geometry;
  }
}

/** Demi-ouverture de l'arche, hauteur de naissance de l'arc, épaisseur du mur. */
const SPAN = 2.15;
const SPRING = 3.3;
const DEPTH = 1.15;
const COURSE = 0.66;
const VOUSSOIRS = 13;
/** Claveaux encore en place, comptés depuis le pied gauche : la clef manque, et ce qui la suivait est tombé. */
const STANDING = (i: number): boolean => i < 8 || i > 10;

/** Géométrie en mètres, déjà posée dans le monde. Pur, à graine. */
export function ruinsGeometry([x, z, turn, size]: RuinSite, lake: number): BufferGeometry {
  const rng = stream(WORLD_SEED, 'ruines');
  const quarry = new Quarry(rng);
  const site = new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromAxisAngle(UP, turn), new Vector3(size, size, size));
  const spot = new Vector3();
  /** Le sol à cet endroit, en mètres de la ruine ; au large, le pied reste sous l'eau d'une hauteur fixe. */
  const floor = (u: number, w: number): number => {
    spot.set(u, 0, w).applyMatrix4(site);
    return Math.max(groundHeight(spot.x, spot.z), lake - 1.1) / size;
  };
  const local = new Matrix4();
  const spin = new Quaternion();
  const tip = new Quaternion();
  const one = new Vector3(1, 1, 1);
  const put = (u: number, v: number, w: number, roll = 0, yaw = 0, axis = ALONG): Matrix4 => {
    local.compose(new Vector3(u, v, w), spin.setFromAxisAngle(axis, roll).multiply(tip.setFromAxisAngle(UP, yaw)), one);
    return new Matrix4().multiplyMatrices(site, local);
  };
  const shake = (amount: number): number => uniform(rng, -amount, amount);

  // L'arche s'est un peu enfoncée : ses pieds partent sous le sol.
  const ground = Math.min(floor(-SPAN, 0), floor(SPAN, 0)) - 0.35;
  for (const side of [-1, 1]) {
    const middle = side * (SPAN + 0.62);
    for (let k = 0; k * COURSE < SPRING; k += 1) {
      const y = ground + (k + 0.5) * COURSE;
      // Un rang sur deux est fait de deux pierres : l'appareil se croise.
      if (k % 2) quarry.block(put(middle + shake(0.03), y, shake(0.03), shake(0.012), shake(0.03)), [1.24, COURSE, DEPTH]);
      else for (const half of [-1, 1]) quarry.block(put(middle + half * 0.315 + shake(0.02), y, shake(0.04), shake(0.012), shake(0.04)), [0.62, COURSE, DEPTH * uniform(rng, 0.94, 1.04)]);
    }
    quarry.block(put(middle, ground + SPRING + 0.12, 0, shake(0.01)), [1.55, 0.26, DEPTH + 0.28]);
  }
  const crown = ground + SPRING + 0.25;
  const radius = SPAN + 0.52;
  for (let i = 0; i < VOUSSOIRS; i += 1) {
    if (!STANDING(i)) continue;
    const a = Math.PI * (1 - (i + 0.5) / VOUSSOIRS);
    const slip = i === 7 ? 0.10 : 0; // la dernière a glissé, prête à tomber
    quarry.block(put(Math.cos(a) * (radius - slip) + shake(0.015), crown + Math.sin(a) * (radius - slip), shake(0.05), a - Math.PI / 2 - slip * 1.3), [0.60, 1.02, DEPTH * 0.96], 1.32);
  }
  // Ce qui reste du mur au-dessus, en escalier : c'est la silhouette qu'on lit de loin.
  for (const [u, v, w] of [[-3.25, 0.55, 1.0], [-3.40, 1.22, 0.85], [-3.02, 1.90, 1.15], [-3.35, 2.56, 0.75], [-2.35, 2.52, 0.95], [-2.95, 3.20, 0.8]] as const) {
    quarry.block(put(u, crown + v, shake(0.06), shake(0.02), shake(0.05)), [w, 0.64, DEPTH * 0.84]);
  }
  quarry.block(put(3.30, crown + 0.55, 0, 0.03, 0.06), [0.9, 0.62, DEPTH * 0.84]);

  // Trois fûts en file : entier avec son chapiteau, brisé à mi-hauteur, souche penchée.
  for (const [u, w, drums, lean] of [[5.6, 1.1, 5, 0.035], [8.2, 0.2, 3, -0.06], [-5.6, 1.6, 2, 0.13]] as const) {
    const foot = floor(u, w) - 0.3;
    quarry.block(put(u, foot + 0.16, w, lean), [1.35, 0.34, 1.35]);
    for (let k = 0; k < drums; k += 1) {
      const y = 0.34 + (k + 0.5) * 0.92;
      const last = k === drums - 1 && drums < 5;
      quarry.drum(put(u - Math.sin(lean) * y + shake(0.02), foot + Math.cos(lean) * y, w + shake(0.02), lean, rng() * 6), 0.47 - 0.016 * k, 0.92, last ? 0.5 : 0);
    }
    if (drums === 5) {
      const y = 0.34 + drums * 0.92;
      quarry.block(put(u - Math.sin(lean) * (y + 0.16), foot + y + 0.14, w, lean, 0.03), [1.12, 0.32, 1.12], 1.22);
    }
  }
  // Tombés : claveaux sous la brèche, un tambour couché.
  for (const [u, w, s] of [[1.35, 1.5, 0.9], [2.45, 2.3, 1], [0.3, 2.5, 0.7], [3.7, 2.7, 0.65], [-1.1, 1.9, 0.5]] as const) {
    quarry.block(put(u, floor(u, w) + 0.16 * s, w, shake(0.7), rng() * 6), [0.72 * s, 0.86 * s, DEPTH * 0.8 * s], 1.2);
  }
  quarry.drum(put(6.9, floor(6.9, 2.7) + 0.26, 2.7, Math.PI / 2 - 0.12, 0.4), 0.45, 0.95);
  return quarry.geometry();
}

export function createRuins({ ruins, lake = 0, haze }: Look): View {
  const mesh = new Mesh(ruinsGeometry(ruins, lake), groundMaterial('ruine', false, haze));
  mesh.receiveShadow = true;
  return {
    object: mesh,
    dispose: () => {
      mesh.geometry.dispose();
      (mesh.material as Material).dispose();
    },
  };
}
