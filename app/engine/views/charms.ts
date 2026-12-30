/** Les compagnons d'un arbre : grands éventails lumineux, filets de lumière sous la couronne, papillons. Un appel de dessin chacun. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, NOISE_GLSL } from '../air';
import { WORLD_SEED } from '../island';
import { LIFE_GLSL, SIGHT_GLSL, type LifeUniforms, type SightUniforms } from '../life.glsl';
import type { Look } from '../looks';
import { stream, uniform } from '../prng';
import type { TreeModel } from './tree';
import { NOT_MIRRORED } from './view';

/** Place voulue et rayon ; l'éventail se pose sur le bois le plus proche. Les plus grands sont devant, au cœur de la fourche. */
const FANS = [
  [0.7, 7.3, 2.6, 2.25], [-2.8, 6.5, 2.9, 1.75], [4.2, 6.7, 2.6, 1.85], [-5.7, 6.4, 2.0, 2.0], [7.0, 7.0, 1.6, 1.7],
  [-7.9, 6.0, 0.2, 1.5], [2.4, 6.2, -2.6, 1.7], [-3.4, 6.8, -2.6, 1.7], [9.0, 7.2, -0.6, 1.35], [-0.9, 8.2, 1.4, 1.5],
] as const;

const instanced = (source: BufferGeometry, count: number, attributes: Record<string, [Float32Array, number]>): InstancedBufferGeometry => {
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(source.getIndex());
  geometry.setAttribute('position', source.getAttribute('position'));
  for (const [name, [data, width]] of Object.entries(attributes)) geometry.setAttribute(name, new InstancedBufferAttribute(data, width));
  geometry.instanceCount = count;
  return geometry;
};

/** `x` de -1 à 1 en travers, `y` de 0 à 1 du pied au bord : le shader en fait une coquille. */
function grid(columns: number, rows: number): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j += 1) {
    for (let i = 0; i <= columns; i += 1) {
      position.push((i / columns) * 2 - 1, j / rows, 0);
      if (i < columns && j < rows) {
        const at = j * (columns + 1) + i;
        index.push(at, at + 1, at + columns + 1, at + 1, at + columns + 2, at + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setIndex(index);
  return geometry;
}

function fans(model: TreeModel, count: number, life: LifeUniforms & SightUniforms): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const rng = stream(WORLD_SEED, 'eventails');
  const wood = model.woodLow.getAttribute('position');
  const root = new Float32Array(count * 4);
  const face = new Float32Array(count * 4); // sens du regard, puis phase
  const want = new Vector3();
  const way = new Vector3();
  FANS.slice(0, count).forEach(([x, y, z, size], i) => {
    want.set(x, y, z);
    let best = Infinity;
    let at = 0;
    for (let k = 0; k < wood.count; k += 3) {
      const gap = (wood.getX(k) * model.scale - x) ** 2 + (wood.getY(k) * model.scale - y) ** 2 + (wood.getZ(k) * model.scale - z) ** 2;
      if (gap < best) [best, at] = [gap, k];
    }
    root.set([wood.getX(at) * model.scale, wood.getY(at) * model.scale, wood.getZ(at) * model.scale, size], i * 4);
    way.set(x * 0.13 + uniform(rng, -0.2, 0.2), 0.10, z > 0 ? 1 : -1).normalize();
    face.set([way.x, way.y, way.z, rng() * 6.28], i * 4);
  });
  const mesh = new Mesh(instanced(grid(42, 6), count, { root: [root, 4], face: [face, 4] }), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...life },
    vertexShader: `${LIFE_GLSL}${SIGHT_GLSL}attribute vec4 root, face; varying vec3 vAt, vN, vWorld; varying float vPhase, vOpen;
void main() {
  float u = position.x, v = position.y, open = smoothstep(0.86, 1.0, uGrowth);
  float breath = 0.03 * sin(uTime * 0.5 + face.w);
  float a = u * mix(0.35, 1.72, open) * (1.0 + breath);
  vec3 f = normalize(face.xyz), side = normalize(cross(vec3(0.0, 1.0, 0.0), f)), up = cross(f, side);
  // Le bord festonné ondule ; le milieu avance puis se renverse, comme une feuille de lotus dressée.
  float lobes = 0.5 + 0.5 * cos(u * 15.0 + face.w), rim = 1.0 - 0.10 * v * v * (1.0 - lobes) * (1.0 - lobes) - 0.10 * u * u - 0.42 * pow(abs(u), 7.0);
  float ruffle = 0.09 * v * v * sin(u * 15.0 + face.w + 0.9 + uTime * 0.35);
  float reach = v * rim * mix(0.4, 1.0, open);
  float cup = 0.62 * v * v * (1.0 - 0.45 * v) - 0.34 * u * u * v + ruffle;
  vec3 at = root.xyz + root.w * ((side * sin(a) + up * (cos(a) * 0.92)) * reach + f * cup);
  at += wtWind(root.xyz, 0.7) + f * 0.05 * v * sin(uTime * 0.9 + face.w);
  vN = normalize(f + side * u * 0.7 - up * (v - 0.4) * 0.6); vWorld = at; vAt = vec3(u, v, lobes); vPhase = face.w; vOpen = open * wtSight(at, 1.3, 2.0); // devant la fleur choisie, il s'efface
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; varying vec3 vAt, vN, vWorld; varying float vPhase, vOpen;
/** Nervures : elles partent du pied et se dédoublent deux fois avant le bord. */
float veins(float u, float v, float n) {
  float x = u * n + 0.22 * (wtNoise(vec2(u * 5.0 + vPhase, v * 5.0)) - 0.5) * v;
  return pow(1.0 - abs(2.0 * fract(x) - 1.0), 9.0 + 14.0 * v);
}
void main() {
  float u = vAt.x, v = vAt.y;
  float net = veins(u, v, 5.5) * smoothstep(0.02, 0.15, v) + 0.75 * veins(u + 0.045, v, 11.0) * smoothstep(0.28, 0.55, v) + 0.45 * veins(u + 0.02, v, 22.0) * smoothstep(0.60, 0.82, v);
  float heart = exp(-v * 2.7) * (1.0 - 0.35 * u * u), rim = smoothstep(0.90, 0.985, v) * (0.35 + 0.65 * vAt.z);
  float silk = 0.6 + 0.6 * wtFbm(vec2(u * 6.0 + vPhase, v * 3.0 - uTime * 0.04));
  float beat = 0.90 + 0.10 * sin(uTime * 0.8 + vPhase - v * 2.4);
  float edge = pow(1.0 - abs(dot(normalize(vN), normalize(cameraPosition - vWorld))), 2.0);
  vec3 c = mix(vec3(0.010, 0.260, 0.700), vec3(0.004, 0.170, 0.560), smoothstep(0.1, 0.9, v)) * silk;
  c += vec3(0.30, 0.86, 1.00) * (net * (0.95 - 0.50 * v) + rim * 0.50 + edge * 0.08) + vec3(0.62, 0.97, 1.0) * heart * 1.5;
  float body = clamp(0.58 + 0.42 * heart + 0.4 * net + 0.35 * rim, 0.0, 0.94);
  gl_FragColor = vec4(c * beat, body * vOpen);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.renderOrder = 2;
  return mesh;
}

/** Filets tendus vers le lac : une goutte de lumière y descend sans fin. */
function strands(model: TreeModel, count: number, life: LifeUniforms & SightUniforms): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const rng = stream(WORLD_SEED, 'filets');
  const leaves = model.leaves.getAttribute('position');
  const low = Array.from({ length: leaves.count }, (_, i) => i).sort((a, b) => leaves.getY(a) - leaves.getY(b)).slice(0, Math.floor(leaves.count * 0.45));
  const root = new Float32Array(count * 4);
  for (let i = 0; i < count; i += 1) {
    const at = low[Math.floor(rng() * low.length)]!;
    const y = leaves.getY(at) * model.scale - 0.2;
    root.set([leaves.getX(at) * model.scale, y, leaves.getZ(at) * model.scale, Math.min(uniform(rng, 0.8, 4.4) * (rng() < 0.3 ? 1.4 : 1), y - 1.6)], i * 4);
  }
  const mesh = new Mesh(instanced(grid(1, 1), count, { root: [root, 4] }), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    uniforms: { ...life },
    vertexShader: `${LIFE_GLSL}${SIGHT_GLSL}attribute vec4 root; varying vec3 vAt;
void main() {
  // Devant la fleur choisie, le filet entier s'amincit : il se juge à la hauteur de la fleur.
  float shown = wtSight(vec3(root.x, clamp(uSpot.y, root.y - root.w, root.y), root.z), 1.3, 1.8);
  vec3 at = root.xyz - vec3(0.0, position.y * root.w * smoothstep(0.94, 1.0, uGrowth), 0.0);
  at += wtWind(root.xyz, 0.99) + vec3(0.10 * sin(uTime * 0.6 + root.x) * position.y * position.y, 0.0, 0.0);
  vec4 view = viewMatrix * vec4(at, 1.0);
  view.x += position.x * max(0.045, -view.z * 0.0011) * shown;
  vAt = vec3(position.xy, root.x * 3.7 + root.z); gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `uniform float uTime; varying vec3 vAt;
void main() {
  float s = vAt.y, thin = pow(1.0 - abs(vAt.x), 3.0);
  float drop = fract(uTime * 0.11 + fract(vAt.z)), tail = s < drop ? exp((s - drop) * 9.0) : exp((drop - s) * 70.0);
  vec3 c = mix(vec3(0.42, 0.34, 0.90), vec3(0.20, 0.78, 1.0), fract(vAt.z * 1.7));
  gl_FragColor = vec4(c * thin * ((0.20 + 0.10 * sin(vAt.z)) * (1.0 - s) + tail * 0.75 * smoothstep(1.0, 0.8, drop)), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  mesh.renderOrder = 3;
  return mesh;
}

/** Quatre ailes en éventails de triangles ; `z` dit le côté et l'aile (haute ou basse). */
function butterflies(count: number, life: LifeUniforms): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const position: number[] = [];
  const index: number[] = [];
  for (const side of [-1, 1]) {
    for (const [from, to, long] of [[0.12, 1.25, 1], [-1.20, 0.10, 0.72]] as const) {
      const base = position.length / 3;
      position.push(0, 0, side);
      for (let i = 0; i <= 9; i += 1) {
        const s = i / 9;
        const a = from + (to - from) * s;
        const r = long * (0.55 + 0.45 * Math.sin(Math.PI * s) ** 0.7) * (1 + 0.05 * Math.sin(s * 19));
        position.push(Math.cos(a) * r, Math.sin(a) * r, side);
        if (i) index.push(base, base + i, base + i + 1);
      }
    }
  }
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  shape.setIndex(index);
  const rng = stream(WORLD_SEED, 'papillons');
  const path = new Float32Array(count * 4); // rayon, hauteur, phase, taille
  for (let i = 0; i < count; i += 1) path.set([uniform(rng, 5.5, 12.5), uniform(rng, 3.2, 9.5), (i / count) * 6.28 + rng(), uniform(rng, 0.26, 0.48)], i * 4);
  const mesh = new Mesh(instanced(shape, count, { path: [path, 4] }), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { ...life },
    vertexShader: `${LIFE_GLSL}attribute vec4 path; varying vec3 vAt;
vec3 way(float t) { return vec3(1.2 + cos(t) * path.x + 0.9 * sin(t * 3.1 + path.z), path.y + 0.9 * sin(t * 2.3 + path.z * 2.0) + 0.25 * sin(t * 9.0), sin(t) * path.x * 0.85 + 1.5 + 0.8 * cos(t * 2.7)); }
void main() {
  float t = uTime * 0.075 * (path.z > 3.1 ? 1.0 : -1.0) + path.z;
  vec3 at = way(t), f = normalize(way(t + (path.z > 3.1 ? 0.02 : -0.02)) - at);
  f = normalize(vec3(f.x, f.y * 0.4 + 0.45, f.z)); // le corps se redresse
  vec3 side = normalize(cross(f, vec3(0.0, 1.0, 0.0))), up = cross(side, f);
  float beat = 0.35 + 0.95 * (0.5 + 0.5 * sin(uTime * (7.0 + path.w * 4.0) + path.z * 5.0)) * (0.45 + 0.55 * step(0.25, fract(uTime * 0.13 + path.z)));
  vec3 p = side * position.x * position.z * cos(beat) + up * position.x * sin(beat) + f * position.y;
  vAt = vec3(position.xy, length(position.xy));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + p * path.w * smoothstep(0.97, 1.0, uGrowth), 1.0);
}`,
    fragmentShader: `varying vec3 vAt;
void main() {
  float a = atan(vAt.y, max(vAt.x, 0.001)), vein = pow(abs(sin(a * 6.0)), 14.0), rim = smoothstep(0.62, 0.95, vAt.z);
  vec3 c = mix(vec3(0.25, 0.85, 1.0), vec3(0.03, 0.30, 0.75), smoothstep(0.1, 0.8, vAt.z)) + vec3(0.5, 0.9, 1.0) * (vein * 0.35 + rim * 0.30);
  gl_FragColor = vec4(c, 0.92);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.renderOrder = 4;
  mesh.layers.set(NOT_MIRRORED);
  return mesh;
}

export function createCharms(model: TreeModel, look: Look, life: LifeUniforms & SightUniforms): { object: Group; dispose(): void } {
  const meshes = [
    ...(look.fans ? [fans(model, look.fans, life)] : []),
    ...(look.strands ? [strands(model, look.strands, life)] : []),
    ...(look.butterflies ? [butterflies(look.butterflies, life)] : []),
  ];
  const object = new Group();
  for (const mesh of meshes) {
    mesh.frustumCulled = false;
    object.add(mesh);
  }
  return {
    object,
    dispose: () => {
      for (const { geometry, material } of meshes) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
