/**
 * Rayons de lune : des lames additives, dans la vraie direction de la lune. On ne les pose pas au hasard : on lance des droites à travers
 * la couronne et l'on garde celles qui trouvent un trou entouré de feuilles, là où l'œil attend un rayon. Un appel de dessin.
 */
import { AdditiveBlending, BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { ADDITIVE_OUTPUT_GLSL, MOON_DIR, NOISE_GLSL } from '../air';
import { WORLD_SEED } from '../island';
import type { Rgb } from '../looks';
import { stream, uniform } from '../prng';
import { NOT_MIRRORED, type View } from './view';

/** La lune est basse : un rayon sorti plus haut passerait devant le feuillage au lieu de tomber dessous. */
const LOW = 8.5;

export interface Ray {
  /** Où le rayon quitte la couronne. */
  readonly from: Vector3;
  readonly width: number;
}

const ACROSS = new Vector3(0, 1, 0).cross(MOON_DIR).normalize();
const UPWARD = MOON_DIR.clone().cross(ACROSS);

/** Feuilles sur le chemin (moins de `radius`), et feuilles autour (moins de trois fois plus loin), comptées du côté le moins fourni des quatre. */
function met(leaves: readonly Vector3[], x: number, y: number, z: number, radius: number): readonly [inside: number, around: number, last: number] {
  let inside = 0;
  const sides: [number, number, number, number] = [0, 0, 0, 0];
  let last = -Infinity;
  for (const leaf of leaves) {
    const dx = leaf.x - x;
    const dy = leaf.y - y;
    const dz = leaf.z - z;
    const along = dx * MOON_DIR.x + dy * MOON_DIR.y + dz * MOON_DIR.z;
    const off = dx * dx + dy * dy + dz * dz - along * along;
    if (off < radius * radius) inside += 1;
    if (off < radius * radius * 9) {
      sides[(dx * ACROSS.x + dy * ACROSS.y + dz * ACROSS.z > 0 ? 1 : 0) + (dx * UPWARD.x + dy * UPWARD.y + dz * UPWARD.z > 0 ? 2 : 0)]! += 1;
      last = Math.max(last, -along);
    }
  }
  return [inside, Math.min(...sides) * 4, last];
}

/** Écart entre deux rayons, en travers de leur direction : décalés seulement en longueur, ils se superposeraient en une tache. */
function apart(a: Vector3, b: Vector3): number {
  const gap = a.clone().sub(b);
  return gap.addScaledVector(MOON_DIR, -gap.dot(MOON_DIR)).length();
}

/** Les plus belles trouées de la couronne. Pur, à graine. */
export function raysThrough(leaves: readonly Vector3[], count: number): Ray[] {
  if (!count || !leaves.length) return [];
  const rng = stream(WORLD_SEED, 'rayons');
  const found: { ray: Ray; score: number }[] = [];
  for (let i = 0; i < 700; i += 1) {
    const x = uniform(rng, -8, 8);
    const y = uniform(rng, 3.5, 11);
    const z = uniform(rng, -3, 5);
    const width = uniform(rng, 0.35, 0.95);
    const [inside, around, last] = met(leaves, x, y, z, width * 0.6);
    const from = new Vector3(x, y, z).addScaledVector(MOON_DIR, -last * 0.6);
    if (from.y > LOW) continue;
    if (around < 8) continue; // en plein ciel ou au bord de la couronne, un rayon ne traverse rien
    found.push({ ray: { from, width }, score: inside / around });
  }
  found.sort((a, b) => a.score - b.score);
  const kept: Ray[] = [];
  for (const { ray } of found) {
    if (kept.length >= count) break;
    if (kept.every((one) => apart(one.from, ray.from) > 1.7)) kept.push(ray);
  }
  return kept;
}

export interface RaysView extends View {
  grow(value: number): void;
}

export function createRays(rays: readonly Ray[], tint: Rgb, lake: number): RaysView {
  const time = { value: 0 };
  const growth = { value: 1 };
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, -1, 0, 1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 1, 3, 2]);
  const rng = stream(WORLD_SEED, 'poussiere-de-lune');
  const from = new Float32Array(Math.max(1, rays.length) * 4);
  const look = new Float32Array(Math.max(1, rays.length) * 3); // longueur, phase, force
  rays.forEach(({ from: { x, y, z }, width }, i) => {
    from.set([x, y, z, width], i * 4);
    look.set([Math.min(24, (y - lake) / MOON_DIR.y), rng() * 40, uniform(rng, 0.55, 1)], i * 3);
  });
  geometry.setAttribute('from', new InstancedBufferAttribute(from, 4)).setAttribute('look', new InstancedBufferAttribute(look, 3));
  geometry.instanceCount = rays.length;
  const mesh = new Mesh(geometry, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uGrowth: growth, uMoon: { value: MOON_DIR }, uTint: { value: new Vector3(...tint) } },
    vertexShader: `uniform vec3 uMoon; attribute vec4 from; attribute vec3 look; varying vec2 vUv2; varying vec3 vLook; varying float vFade;
void main() {
  vec3 at = from.xyz - uMoon * position.x * look.x, eye = cameraPosition - at;
  vec3 side = cross(uMoon, eye);
  float flat2 = length(side) / max(length(eye), 1e-3); // un rayon vu dans son axe se réduit à un point : on l'éteint
  at += side / max(length(side), 1e-3) * position.y * from.w * (0.7 + 0.9 * position.x);
  vUv2 = position.xy; vLook = look; vFade = smoothstep(0.10, 0.32, flat2) * smoothstep(3.0, 8.0, length(eye));
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime, uGrowth; uniform vec3 uTint; varying vec2 vUv2; varying vec3 vLook; varying float vFade;
void main() {
  float across = max(1.0 - vUv2.y * vUv2.y, 0.0);
  float dust = 0.45 + 0.75 * wtNoise(vec2(vUv2.x * 3.0 - uTime * 0.05 + vLook.y, vUv2.y * 1.6 + vLook.y));
  float thread = 0.6 + 0.6 * wtNoise(vec2(vUv2.y * 5.0 + vLook.y * 3.0, vUv2.x * 0.7 + uTime * 0.04));
  float body = across * across * dust * thread * smoothstep(0.0, 0.16, vUv2.x) * pow(max(1.0 - vUv2.x, 0.0), 1.4);
  float slow = 0.72 + 0.28 * sin(uTime * 0.23 + vLook.y);
  gl_FragColor = vec4(uTint * body * slow * vLook.z * vFade * smoothstep(0.88, 1.0, uGrowth), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.layers.set(NOT_MIRRORED);
  return {
    object: mesh,
    update: (now) => { time.value = now; },
    grow: (value) => {
      growth.value = value;
      mesh.visible = value > 0.88 && rays.length > 0;
    },
    dispose: () => {
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
