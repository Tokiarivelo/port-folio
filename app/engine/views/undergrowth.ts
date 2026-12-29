/**
 * Au ras du sol : fougères au pied du tronc, fleurs sauvages en touffes de plus en plus rares, roseaux flous devant l'œil.
 * Trois appels de dessin ; le vent et la pousse sont dans les shaders.
 */
import {
  BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { CALM, HORIZON_GLSL, MOOD, MOON_DIR, NOISE_GLSL } from '../air';
import { AXIS } from '../camera';
import { groundHeight, shoreRadius, WORLD_SEED } from '../island';
import type { Look } from '../looks';
import { stream, uniform } from '../prng';
import type { TierSettings } from '../quality';
import { NOT_MIRRORED, type View } from './view';

const OUTPUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';

/** Une fougère : neuf frondes en couronne, chacune arquée, ses folioles de plus en plus courtes. `leaf` : le long de la fronde, vers le bord. */
function fernGeometry(): BufferGeometry {
  const rng = stream(WORLD_SEED, 'fronde');
  const position: number[] = [];
  const leaf: number[] = [];
  const FRONDS = 9;
  const PAIRS = 11;
  for (let f = 0; f < FRONDS; f += 1) {
    const turn = (f / FRONDS) * Math.PI * 2 + uniform(rng, -0.25, 0.25);
    const long = uniform(rng, 0.75, 1.1);
    const rise = uniform(rng, 0.75, 1.15);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    /** Point de la fronde : `s` le long du rachis, `w` en travers. */
    const at = (s: number, w: number): void => {
      const out = long * (0.18 * s + 0.82 * s * s * 0.9);
      const up = rise * 0.78 * Math.sin(Math.min(1, s * 0.86) * Math.PI * 0.72) - 0.10 * Math.abs(w) / 0.2;
      position.push(cos * out - sin * w, up, sin * out + cos * w);
    };
    for (let k = 0; k < PAIRS; k += 1) {
      const s = 0.14 + (0.86 * k) / PAIRS;
      const wide = 0.25 * Math.sin(Math.PI * (0.10 + 0.90 * s) ** 0.75) * long;
      for (const side of [-1, 1]) {
        at(s, 0); at(s + 0.080, 0); at(s + 0.105, side * wide);
        leaf.push(s, 0, s, 0, s, 1);
      }
    }
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('leaf', new BufferAttribute(new Float32Array(leaf), 2));
}

/** Une touffe : cinq tiges fines, chacune finie par une petite étoile à cinq pétales. `leaf.y` > 1 : la fleur. */
function wildflowerGeometry(): BufferGeometry {
  const rng = stream(WORLD_SEED, 'fleurette');
  const position: number[] = [];
  const leaf: number[] = [];
  for (let k = 0; k < 5; k += 1) {
    const turn = (k / 5) * Math.PI * 2 + uniform(rng, -0.5, 0.5);
    const high = uniform(rng, 0.55, 1);
    const x = Math.cos(turn) * uniform(rng, 0.08, 0.30);
    const z = Math.sin(turn) * uniform(rng, 0.08, 0.30);
    position.push(x * 0.3 - 0.014, 0, z * 0.3, x * 0.3 + 0.014, 0, z * 0.3, x, high, z);
    leaf.push(0, 0, 0, 0, 1, 0);
    const size = uniform(rng, 0.10, 0.15);
    for (let petal = 0; petal < 5; petal += 1) {
      const a = (petal / 5) * Math.PI * 2 + k;
      const point = (angle: number, r: number, up: number): void => { position.push(x + Math.cos(angle) * r, high + up, z + Math.sin(angle) * r); };
      point(a, 0, 0); point(a - 0.42, size * 0.72, 0.035); point(a, size, 0.05);
      point(a, 0, 0); point(a, size, 0.05); point(a + 0.42, size * 0.72, 0.035);
      leaf.push(1, 1, 1, 2, 1, 2, 1, 1, 1, 2, 1, 2);
    }
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('leaf', new BufferAttribute(new Float32Array(leaf), 2));
}

interface Patch {
  readonly count: number;
  readonly key: string;
  /** Distance au tronc, en mètres : la plus proche, puis celle où il n'y en a presque plus. */
  readonly near: number;
  readonly far: number;
  readonly size: readonly [number, number];
}

/** Sème sans chevauchement (distance minimale), dense près du tronc, éparse ensuite. */
function sow(base: BufferGeometry, { count, key, near, far, size }: Patch, lake: number): InstancedBufferGeometry {
  const rng = stream(WORLD_SEED, key);
  const geometry = new InstancedBufferGeometry();
  for (const name of ['position', 'leaf']) geometry.setAttribute(name, base.getAttribute(name));
  const root = new Float32Array(count * 4); // place, taille
  const look = new Float32Array(count * 2); // cap, teinte
  let placed = 0;
  for (let tries = 0; placed < count && tries < count * 40; tries += 1) {
    const angle = rng() * Math.PI * 2;
    const r = near + (far - near) * rng() ** 1.5;
    const x = AXIS.x * 0.3 + Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = groundHeight(x, z);
    if (r > shoreRadius(angle) * 0.96 || y < lake + 0.10) continue;
    const scale = uniform(rng, size[0], size[1]) * (1.12 - 0.4 * (r / far));
    let free = true;
    for (let i = 0; i < placed && free; i += 1) free = Math.hypot(root[i * 4]! - x, root[i * 4 + 2]! - z) > scale * 0.85;
    if (!free) continue;
    root.set([x, y - 0.03, z, scale], placed * 4);
    look.set([rng() * 6.28, rng()], placed * 2);
    placed += 1;
  }
  geometry.instanceCount = placed;
  geometry.setAttribute('root', new InstancedBufferAttribute(root, 4)).setAttribute('look', new InstancedBufferAttribute(look, 2));
  return geometry;
}

export interface UndergrowthView extends View {
  /** Les plantes sortent quand l'arbre leur fait un abri, de proche en proche. */
  grow(value: number): void;
  /** Distance de la vue d'ensemble et format de l'image : les roseaux se tiennent juste devant l'œil. */
  frame(reach: number, upright: boolean): void;
}

export function createUndergrowth(tier: TierSettings, look: Look): UndergrowthView {
  const lake = look.lake ?? 0;
  const share = look.wild ?? 1;
  const time = { value: 0 };
  const growth = { value: 1 };
  const from = { value: new Vector3(...(look.flower?.[0] ?? look.petals[0])) };
  const to = { value: new Vector3(...(look.flower?.[0] ?? look.petals[1])) };
  const vertexShader = `uniform float uTime, uGrowth; attribute vec2 leaf, look; attribute vec4 root; varying vec3 vAt, vN; varying vec2 vLeaf; varying float vTint;
void main() {
  float born = smoothstep(0.0, 0.16, uGrowth - 0.42 - 0.038 * length(root.xz));
  float c = cos(look.x), s = sin(look.x);
  vec3 p = position * root.w * born;
  p = vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
  float sway = sin(uTime * 0.9 + root.x * 0.7 + look.x) * 0.5 + sin(uTime * 2.1 + root.z + look.y * 6.0) * 0.2;
  p.xz += vec2(0.06, 0.025) * sway * leaf.x * leaf.x * root.w;
  vec4 at = vec4(root.xyz + p, 1.0);
  vAt = at.xyz; vLeaf = leaf; vTint = look.y; vN = normalize(vec3(p.x * 0.7, 0.55, p.z * 0.7));
  gl_Position = projectionMatrix * viewMatrix * at;
}`;
  const light = `
  vec3 view = normalize(cameraPosition - vAt);
  float through = pow(max(dot(-view, uMoon), 0.0), 3.0);
  vec3 cool = mix(vec3(0.10, 0.16, 0.25) + vec3(0.62, 0.78, 1.0) * (0.22 + 1.5 * through + 0.4 * max(dot(vN, uMoon), 0.0)), vec3(0.05, 0.16, 0.20), uCalm);
  float away = length(vAt - vec3(1.4, 3.2, 3.5));
  vec3 warm = vec3(1.0, 0.54, 0.20) * 7.0 / (1.0 + 0.62 * away * away);`;
  const plant = (geometry: BufferGeometry, fragment: string): Mesh<BufferGeometry, ShaderMaterial> => {
    const mesh = new Mesh(geometry, new ShaderMaterial({
      side: DoubleSide,
      uniforms: { uTime: time, uGrowth: growth, uMoon: { value: MOON_DIR }, uCalm: CALM, uFrom: from, uTo: to },
      vertexShader,
      fragmentShader: `uniform vec3 uMoon, uFrom, uTo; uniform float uCalm, uTime; varying vec3 vAt, vN; varying vec2 vLeaf; varying float vTint;\nvoid main() {${light}\n${fragment}\n  ${OUTPUT}\n}`,
    }));
    mesh.frustumCulled = false;
    mesh.layers.set(NOT_MIRRORED);
    return mesh;
  };
  const ferns = plant(sow(fernGeometry(), { count: Math.round(tier.ferns * share), key: 'fougeres', near: 1.9, far: 8.5, size: [0.62, 1.12] }, lake), `
  // Sombre au cœur de la touffe, tendre au bout des frondes.
  vec3 green = mix(vec3(0.010, 0.034, 0.024), mix(vec3(0.050, 0.125, 0.050), vec3(0.030, 0.105, 0.085), vTint), vLeaf.x) * (0.75 + 0.45 * vLeaf.y);
  green = mix(green, green * vec3(0.55, 0.80, 1.25), uCalm);
  gl_FragColor = vec4(green * (cool + warm), 1.0);`);
  const flowers = plant(sow(wildflowerGeometry(), { count: Math.round(tier.wildflowers * share), key: 'sauvages', near: 2.4, far: 13.5, size: [0.34, 0.62] }, lake), `
  vec3 stem = vec3(0.022, 0.060, 0.030) * (cool + warm);
  // La lumière vient du cœur de la fleur, comme pour les grandes, mais dix fois plus bas : elles accompagnent, elles n'appellent pas.
  vec3 petal = mix(uFrom, uTo, step(0.55, vTint)) * (0.30 + 0.55 * cool + 0.10 * warm) * (1.25 - 0.35 * (vLeaf.y - 1.0)) + vec3(0.10, 0.075, 0.03) * max(2.0 - vLeaf.y, 0.0);
  gl_FragColor = vec4(mix(stem, petal, step(0.5, vLeaf.y)), 1.0);`);

  // Roseaux : un bouquet = onze rubans à bord doux. Le flou est dans le dégradé du bord, pas dans une passe d'écran.
  const ring = { value: 32 };
  const reed = new InstancedBufferGeometry();
  const strips: number[] = []; // le long, en travers, numéro
  const index: number[] = [];
  const BLADES = 11;
  const STEPS = 7;
  for (let k = 0; k < BLADES; k += 1) for (let i = 0; i <= STEPS; i += 1) {
    const base = strips.length / 3;
    strips.push(i / STEPS, -1, k, i / STEPS, 1, k);
    if (i < STEPS) index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
  }
  reed.setAttribute('position', new BufferAttribute(new Float32Array(strips), 3));
  reed.setIndex(index);
  const rng = stream(WORLD_SEED, 'roseaux');
  const clumps = new Float32Array(Math.max(1, tier.reeds) * 4); // cap, écart au cercle, taille, graine
  // Les deux premiers encadrent la vue de départ ; les autres attendent qu'on tourne.
  for (let i = 0; i < tier.reeds; i += 1) clumps.set(i === 0 ? [0.085, 0.2, 1, 0.31] : i === 1 ? [-0.150, -0.6, 0.9, 0.77] : [0.42 + ((i - 2) / (tier.reeds - 2)) * 5.4 + uniform(rng, -0.1, 0.1), uniform(rng, -1.6, 1), uniform(rng, 0.75, 1.1), rng()], i * 4);
  reed.setAttribute('clump', new InstancedBufferAttribute(clumps, 4));
  reed.instanceCount = tier.reeds;
  const reeds = new Mesh(reed, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { uTime: time, uGrowth: growth, uRing: ring, uTall: { value: 2.35 - lake * 0.55 }, uLake: { value: lake }, uAxis: { value: new Vector2(AXIS.x, AXIS.z) }, uMoon: { value: MOON_DIR }, uMood: MOOD, uCalm: CALM },
    vertexShader: `${NOISE_GLSL} uniform float uTime, uRing, uTall, uLake; uniform vec2 uAxis; attribute vec4 clump; varying vec3 vWay; varying vec4 vBlade;
void main() {
  float up = position.x, k = position.z, r1 = wtHash(vec2(k, clump.w * 91.0)), r2 = wtHash(vec2(k + 31.0, clump.w * 57.0)), r3 = wtHash(vec2(k + 67.0, clump.w * 23.0));
  vec2 way = vec2(sin(clump.x), cos(clump.x)), side = vec2(way.y, -way.x);
  vec3 root = vec3(uAxis + way * (uRing + clump.y + (r2 - 0.5) * 0.9) + side * (r1 - 0.5) * 1.5, uLake).xzy;
  float cat = step(8.5, k); // trois massettes par bouquet
  float high = uTall * clump.z * mix(0.55 + 0.6 * r3, 1.05 + 0.15 * r3, cat);
  float lean = (r1 - 0.5) * mix(1.0, 0.25, cat), wind = 0.05 * sin(uTime * 0.7 + clump.x * 5.0 + r2 * 3.0) + 0.02 * sin(uTime * 1.9 + k);
  vec3 at = root + vec3(side.x, 0.0, side.y) * (lean * up * up * 0.75 + wind * up * up) * high + vec3(0.0, up * high * (1.0 - 0.22 * lean * lean * up), 0.0);
  float wide = mix(0.034 * (1.0 - 0.75 * up), 0.012 + 0.040 * smoothstep(0.74, 0.77, up) * smoothstep(0.96, 0.93, up), cat);
  float away = distance(at, cameraPosition);
  // Plus c'est près, plus c'est flou : le bord s'élargit et l'encre se dilue d'autant.
  float blur = 0.020 + 0.035 * smoothstep(9.0, 3.0, away);
  at += vec3(side.x, 0.0, side.y) * position.y * (wide + blur);
  vBlade = vec4(position.y, wide / (wide + blur), up, smoothstep(1.4, 3.4, away) * smoothstep(17.0, 11.0, away));
  vWay = at - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`,
    fragmentShader: `uniform vec3 uMoon; varying vec3 vWay; varying vec4 vBlade;
${HORIZON_GLSL}
void main() {
  float ink = 1.0 - smoothstep(max(2.0 * vBlade.y - 1.0, 0.0), 1.0, abs(vBlade.x));
  vec3 d = normalize(vWay), air = wtHorizon(d, 0.02);
  float moon = pow(max(dot(d, uMoon), 0.0), 6.0) * (1.0 - uCalm);
  vec3 c = vec3(0.004, 0.010, 0.012) + air * 0.10 + vec3(0.05, 0.07, 0.08) * moon * abs(vBlade.x);
  gl_FragColor = vec4(c, ink * vBlade.w * smoothstep(0.0, 0.10, vBlade.z) * min(1.0, 0.35 + 1.3 * vBlade.y) * 0.92);
  ${OUTPUT}
}`,
  }));
  reeds.frustumCulled = false;
  reeds.renderOrder = 8;
  reeds.layers.set(NOT_MIRRORED);

  return {
    object: new Group().add(ferns, flowers, reeds),
    update: (now) => { time.value = now; },
    grow: (value) => {
      growth.value = value;
      ferns.visible = flowers.visible = value > 0.4;
    },
    frame: (reach, upright) => {
      reeds.visible = tier.reeds > 0 && !upright; // en portrait, le bas de l'image est au texte
      ring.value = reach - 6.4;
    },
    dispose: () => {
      for (const { geometry, material } of [ferns, flowers, reeds]) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
