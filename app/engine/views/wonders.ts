/** Ce que le lieu a de merveilleux : îles flottantes et leurs cascades, voile de lumière autour du tronc, cristaux. Quatre appels de dessin. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial,
  Vector3, type Material,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, DITHER_GLSL, HORIZON_GLSL, CALM, MOOD, MOON_DIR, NOISE_GLSL } from '../air';
import { groundHeight, shoreRadius, WORLD_SEED } from '../island';
import { fbm } from '../noise';
import { stream, uniform } from '../prng';
import { NOT_MIRRORED, type View } from './view';

const OUTPUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
/** Cap (0 = droit derrière l'arbre, positif à droite), distance, altitude, rayon. */
const ISLES = [[-0.46, 300, 62, 25], [0.262, 230, 50, 15], [-0.215, 420, 58, 17], [0.375, 330, 38, 16], [1.6, 240, 50, 26], [-1.7, 240, 46, 24]] as const;
const AROUND = 96;
const DOWN = 18;

function isles(): { rock: BufferGeometry; falls: BufferGeometry } {
  const position: number[] = [];
  const look: number[] = []; // hauteur relative, verdure
  const index: number[] = [];
  const fallAt: number[] = [];
  const fallUv: number[] = [];
  const fallIndex: number[] = [];
  const rng = stream(WORLD_SEED, 'iles');
  ISLES.forEach(([turn, distance, altitude, radius], isle) => {
    const cx = Math.sin(turn) * distance;
    const cz = -Math.cos(turn) * distance;
    const ax = Math.cos(turn);
    const az = Math.sin(turn);
    const outline = (a: number): number => radius * (0.72 + 0.62 * fbm(Math.cos(a) * 1.7 + isle * 9 + 20, Math.sin(a) * 1.7 + 20, 71, 4));
    // Dessous : un cône retourné, déchiqueté. Dessus : un dôme de feuillages.
    for (const top of [false, true]) {
      const base = position.length / 3;
      const rows = top ? 12 : DOWN;
      for (let row = 0; row <= rows; row += 1) {
        const s = row / rows;
        for (let k = 0; k <= AROUND; k += 1) {
          const a = (k / AROUND) * Math.PI * 2;
          const rim = outline(a);
          const crag = fbm(Math.cos(a) * 3.4 + s * 2 + isle * 5 + 30, Math.sin(a) * 3.4 + s * 5 + 30, 72, 4);
          const r = top ? rim * 1.05 * Math.cos((s * Math.PI) / 2) : rim * ((1 - s) ** 1.25 * 0.86 + 0.14 * (1 - s)) * (0.62 + 0.80 * crag);
          const x = Math.cos(a) * r;
          const z = Math.sin(a) * r;
          // Des houppiers ronds : les creux du bruit deviennent des plis, jamais des pointes.
          const wood = top ? Math.abs(2 * fbm((x / radius) * 1.9 + 40 + isle * 7, (z / radius) * 1.9 + 40, 73, 2) - 1) ** 0.6 : 0.25;
          const y = top ? radius * (0.02 + (0.10 + 0.78 * wood ** 1.3) * Math.sin((s * Math.PI) / 2) ** 0.5 * (0.70 + 0.30 * Math.cos(a * 2 + isle))) : -radius * (1.25 * s ** 0.85 + 1.5 * (crag - 0.42) * Math.sin(Math.PI * Math.min(1, s * 1.15)) + 0.55 * s * s);
          position.push(cx + x, altitude + y, cz + z);
          look.push(top ? 1 + wood : -s, distance);
          if (row < rows && k < AROUND) {
            const at = base + row * (AROUND + 1) + k;
            if (top) index.push(at, at + AROUND + 1, at + 1, at + 1, at + AROUND + 1, at + AROUND + 2);
            else index.push(at, at + 1, at + AROUND + 1, at + 1, at + AROUND + 2, at + AROUND + 1);
          }
        }
      }
    }
    // Cascades : de fines nappes face au visiteur, du bord jusqu'à la brume du lac.
    for (let k = 0; k < 4; k += 1) {
      const side = uniform(rng, -0.72, 0.72);
      const wide = radius * uniform(rng, 0.035, k === 0 ? 0.20 : 0.09);
      const high = altitude + radius * 0.02;
      const low = k === 0 ? high * 0.12 : high * uniform(rng, 0.35, 0.65);
      const forward = radius * 1.02 * Math.sqrt(1 - side * side);
      const base = fallAt.length / 3;
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const across = side * radius * 0.86 + (u - 0.5) * wide * (1 + (1 - v) * 0.5);
        fallAt.push(cx + ax * across - Math.sin(turn) * forward, low + (high - low) * v, cz + az * across + Math.cos(turn) * forward);
        fallUv.push(u, v, k + isle * 4);
      }
      fallIndex.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    }
  });
  const rock = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('look', new BufferAttribute(new Float32Array(look), 2));
  rock.setIndex(index);
  rock.computeVertexNormals();
  const falls = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(fallAt), 3)).setAttribute('at', new BufferAttribute(new Float32Array(fallUv), 3));
  falls.setIndex(fallIndex);
  return { rock, falls };
}

/** Un ruban qui s'enroule autour du tronc penché et se perd dans la couronne. */
function ribbon(calm: boolean): BufferGeometry {
  // Nuit calme : de grands voiles derrière les branches basses, jusqu'à l'eau, au lieu du ruban qui s'enroule.
  const paths = calm ? [
    [[-9.4, 1.4, -1.2], [-7.6, 2.6, -1.6], [-5.6, 4.6, -1.8], [-3.6, 6.6, -1.6], [-1.6, 7.6, -1.8], [0.6, 8.2, -2.0]],
    [[-3.4, 1.5, -2.2], [-2.4, 3.4, -2.4], [-1.4, 5.6, -2.2], [0.6, 7.4, -2.2], [3.2, 9.0, -2.0]],
    [[4.6, 1.5, -1.8], [5.4, 3.6, -2.2], [7.4, 5.4, -2.0], [9.6, 6.4, -1.6], [11.6, 7.6, -1.2]],
  ] : [
    [[-3.6, 2.3, 2.2], [-1.2, 2.6, 2.6], [1.6, 3.4, 2.4], [3.4, 4.4, 0.6], [2.6, 5.2, -1.8], [0.4, 5.9, -0.8], [0.6, 6.6, 1.9], [3.6, 7.3, 1.8], [5.2, 8.1, -0.6], [3.4, 9.4, -2.0], [-0.6, 10.2, -0.4], [-4.6, 10.0, 2.2], [-8.6, 11.4, 1.6]],
    [[3.8, 5.9, 2.2], [6.0, 5.6, 3.0], [8.6, 6.6, 2.2], [10.2, 8.4, 0.2], [8.0, 9.9, -1.8], [5.0, 10.6, 0.4], [5.6, 12.6, 2.4], [9.4, 14.4, 1.4]],
  ];
  const steps = 170;
  const rows = 5;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const point = new Vector3();
  paths.forEach((path, which) => {
    const curve = new CatmullRomCurve3(path.map(([x, y, z]) => new Vector3(x, y, z)));
    const base = position.length / 3;
    for (let i = 0; i <= steps; i += 1) {
      const s = i / steps;
      curve.getPointAt(s, point);
      const lean = s * 7 + which * 2;
      const wide = (calm ? 3.4 : 1.35) * Math.sin(Math.PI * s) ** 0.8 * (0.65 + 0.35 * Math.sin(s * 17 + which));
      for (let k = 0; k <= rows; k += 1) {
        const across = (k / rows - 0.5) * wide;
        position.push(point.x + across * 0.35 * Math.sin(lean), point.y + across * (0.7 + 0.3 * Math.cos(lean)), point.z + across * 0.6 * Math.cos(lean));
        uv.push(s, k / rows, which);
        if (i < steps && k < rows) {
          const at = base + i * (rows + 1) + k;
          index.push(at, at + 1, at + rows + 1, at + 1, at + rows + 2, at + rows + 1);
        }
      }
    }
  });
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('at', new BufferAttribute(new Float32Array(uv), 3));
  geometry.setIndex(index);
  return geometry;
}

/** Prisme à six pans, taillé en pointe ; facettes franches. */
function crystalGeometry(): BufferGeometry {
  const rings = [[0, 0.8], [0.72, 1], [1, 0]] as const;
  const corner = (ring: number, k: number): number[] => {
    const [y, r] = rings[ring]!;
    const a = (k / 6) * Math.PI * 2;
    return [Math.cos(a) * r * 0.17 * (k % 2 ? 0.86 : 1), y, Math.sin(a) * r * 0.17];
  };
  const position: number[] = [];
  for (let k = 0; k < 6; k += 1) {
    const [a, b, c, d, tip] = [corner(0, k), corner(0, k + 1), corner(1, k), corner(1, k + 1), corner(2, 0)] as [number[], number[], number[], number[], number[]];
    position.push(...a, ...c, ...b, ...b, ...c, ...d, ...c, ...tip, ...d);
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function crystals(time: { value: number }): InstancedMesh<BufferGeometry, ShaderMaterial> {
  const rng = stream(WORLD_SEED, 'cristaux');
  const places: Matrix4[] = [];
  const up = new Vector3(0, 1, 0);
  for (let bunch = 0; bunch < 11; bunch += 1) {
    // Les premiers bouquets sont du côté du visiteur.
    const angle = bunch < 6 ? uniform(rng, 0.25, Math.PI - 0.25) : rng() * Math.PI * 2;
    const away = shoreRadius(angle) * uniform(rng, 0.70, 0.93);
    const x = Math.cos(angle) * away;
    const z = Math.sin(angle) * away;
    const count = 4 + Math.floor(rng() * 4);
    for (let k = 0; k < count; k += 1) {
      const lean = new Vector3(uniform(rng, -0.75, 0.75), 1, uniform(rng, -0.75, 0.75)).normalize();
      const size = uniform(rng, 0.40, 0.72) * (k === 0 ? 1.9 : 1);
      const px = x + lean.x * 0.35;
      const pz = z + lean.z * 0.35;
      places.push(new Matrix4().compose(new Vector3(px, groundHeight(px, pz) - 0.08, pz), new Quaternion().setFromUnitVectors(up, lean), new Vector3(size, size, size)));
    }
  }
  const mesh = new InstancedMesh(crystalGeometry(), new ShaderMaterial({
    uniforms: { uTime: time, uMoon: { value: MOON_DIR } },
    vertexShader: `varying vec3 vN, vAt; varying float vUp, vKind;
void main() { vec4 at = instanceMatrix * vec4(position, 1.0); vN = normalize(mat3(instanceMatrix) * normal); vAt = at.xyz; vUp = position.y;
  vKind = fract(sin(dot(floor(instanceMatrix[3].xz * 0.6), vec2(12.9898, 78.233))) * 43758.5453);
  gl_Position = projectionMatrix * modelViewMatrix * at; }`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; uniform vec3 uMoon; varying vec3 vN, vAt; varying float vUp, vKind;
void main() {
  vec3 n = normalize(vN), view = normalize(cameraPosition - vAt);
  vec3 tint = mix(vec3(0.05, 0.55, 0.75), vec3(0.42, 0.12, 0.78), step(0.5, vKind));
  float rim = pow(max(1.0 - abs(dot(n, view)), 0.0), 2.5), veil = wtFbm(vAt.xy * 5.0 + vAt.z * 3.0);
  float beat = 0.8 + 0.2 * sin(uTime * 0.8 + vKind * 40.0);
  float facet = 0.35 + 0.65 * max(dot(n, normalize(vec3(-0.5, 0.5, 0.7))), 0.0);
  vec3 c = tint * facet * (0.05 + 0.60 * exp(-vUp * 3.4) * beat + 0.16 * veil * veil) + mix(tint, vec3(0.7, 0.9, 1.0), 0.6) * (rim * 0.30 + 0.35 * smoothstep(0.72, 1.0, vUp));
  c += vec3(0.7, 0.8, 1.0) * pow(max(dot(reflect(-view, n), uMoon), 0.0), 24.0) * 1.2;
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT}
}`,
  }), places.length);
  places.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.frustumCulled = false;
  return mesh;
}

export interface WondersView extends View {
  /** Le voile ne se lève que lorsque l'arbre est grand. */
  grow(value: number): void;
}

export function createWonders(planted: boolean, calm: boolean): WondersView {
  const time = { value: 0 };
  const growth = { value: planted ? 1 : 0 };
  const { rock, falls } = isles();
  const land = new Mesh(rock, new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uMoon: { value: MOON_DIR }, uMood: MOOD, uCalm: CALM },
    vertexShader: 'attribute vec2 look; varying vec2 vLook; varying vec3 vAt, vN; void main() { vLook = look; vAt = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${NOISE_GLSL}${DITHER_GLSL}
uniform vec3 uMoon; varying vec2 vLook; varying vec3 vAt, vN;
${HORIZON_GLSL}
void main() {
  vec3 d = normalize(vAt), n = normalize(vN);
  float grain = wtFbm(vec2(atan(d.x, -d.z) * vLook.y * 0.9, vAt.y * 0.34 + 2.0 * wtNoise(vAt.xz * 0.2))), green = step(0.5, vLook.x);
  vec3 stone = mix(vec3(0.010, 0.012, 0.034), vec3(0.050, 0.046, 0.105), grain * grain * 1.6) * (1.0 - 0.55 * max(-vLook.x, 0.0));
  vec3 leaves = mix(vec3(0.010, 0.038, 0.048), vec3(0.075, 0.165, 0.110), smoothstep(1.25, 1.75, vLook.x) * (0.4 + grain));
  vec3 c = mix(stone, leaves, green);
  c += vec3(0.34, 0.30, 0.46) * pow(max(dot(n, normalize(uMoon + vec3(0.0, 0.8, 0.0))), 0.0), 2.0) * mix(0.16, 0.30, green) * (0.4 + grain);
  c += vec3(0.02, 0.20, 0.28) * smoothstep(-0.05, -0.75, vLook.x) * 0.35 * grain; // la lueur des cascades sur la roche
  float haze = 1.0 - exp(-vLook.y / 520.0);
  gl_FragColor = vec4(wtDither(mix(c, wtHorizon(d, max(d.y, 0.0)) * 1.15, clamp(haze + 0.35 * exp(-vAt.y / 9.0), 0.0, 0.95))), 1.0);
  ${OUTPUT}
}`,
  }));
  land.renderOrder = -6;

  const water = new Mesh(falls, new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTime: time },
    vertexShader: 'attribute vec3 at; varying vec3 vAt; void main() { vAt = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${NOISE_GLSL} uniform float uTime; varying vec3 vAt;
void main() {
  float edge = smoothstep(0.0, 0.3, vAt.x) * smoothstep(1.0, 0.7, vAt.x);
  float run = wtFbm(vec2(vAt.x * 7.0 + vAt.z * 5.0, vAt.y * 5.0 + uTime * 0.42)), thread = wtNoise(vec2(vAt.x * 22.0 + vAt.z, vAt.y * 2.0 + uTime * 0.6));
  float body = edge * (0.25 + 0.9 * run + 0.5 * thread * thread) * smoothstep(0.0, 0.55, vAt.y) * smoothstep(1.0, 0.985, vAt.y);
  gl_FragColor = vec4(mix(vec3(0.05, 0.30, 0.52), vec3(0.22, 0.62, 0.80), vAt.y * vAt.y) * body * 0.62, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  water.renderOrder = -5;

  const veil = new Mesh(ribbon(calm), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uGrowth: growth, uCalm: CALM },
    vertexShader: `uniform float uTime; attribute vec3 at; varying vec3 vAt;
void main() { vAt = at; vec3 p = position;
  p += vec3(0.25 * sin(uTime * 0.45 + at.x * 9.0), 0.32 * sin(uTime * 0.6 + at.x * 7.0 + at.z), 0.30 * cos(uTime * 0.38 + at.x * 8.0)) * sin(3.1416 * at.x);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime, uGrowth, uCalm; varying vec3 vAt;
void main() {
  float across = abs(vAt.y * 2.0 - 1.0);
  float silk = wtNoise(vec2(vAt.x * 6.0 - uTime * 0.12, vAt.y * 9.0 + 2.0 * sin(vAt.x * 9.0) + vAt.z * 7.0));
  float drift = 4.0 * wtNoise(vec2(vAt.x * 5.0 - uTime * 0.06, vAt.z * 9.0));
  float thread = pow(1.0 - abs(2.0 * wtNoise(vec2(vAt.x * 7.0 - uTime * 0.09, vAt.y * 5.0 + drift)) - 1.0), 4.0);
  float sparkle = pow(wtNoise(vec2(vAt.x * 260.0 - uTime * 0.6, vAt.y * 22.0)), 14.0);
  float ends = smoothstep(0.0, 0.16, vAt.x) * smoothstep(1.0, 0.80, vAt.x) * smoothstep(0.93 + 0.05 * vAt.x, 0.95 + 0.05 * vAt.x, uGrowth);
  float body = (0.05 + 0.30 * silk * silk + 0.34 * thread + 2.6 * sparkle) * pow(max(1.0 - across * across, 0.0), 0.7) * ends + 0.16 * smoothstep(0.86, 0.97, vAt.y) * smoothstep(1.0, 0.97, vAt.y) * ends;
  // Nuit calme : une étoffe douce, un seul bord lumineux, de la poussière qui monte.
  float cloth = wtFbm(vec2(vAt.x * 5.0 - uTime * 0.05 + vAt.z * 3.0, vAt.y * 2.2 + 1.2 * sin(vAt.x * 6.0)));
  float hem = smoothstep(0.50, 0.90, vAt.y + 0.22 * (cloth - 0.5)) * smoothstep(1.0, 0.91, vAt.y);
  body = mix(body, (0.16 * cloth + 0.55 * hem * cloth * cloth + 1.1 * sparkle) * pow(max(1.0 - across * across, 0.0), 0.8) * ends, uCalm);
  vec3 c = mix(vec3(0.06, 0.52, 0.66), vec3(0.34, 0.30, 0.86), smoothstep(0.3, 0.95, vAt.x));
  c = mix(c, vec3(0.07, 0.50, 0.62), uCalm); // nuit calme : une seule couleur froide
  gl_FragColor = vec4(c * body * mix(0.55, 0.85, uCalm), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  veil.renderOrder = 4;
  const gems = crystals(time);
  for (const mesh of [land, water, gems]) mesh.visible = !calm;
  for (const mesh of [land, water]) mesh.frustumCulled = false;
  gems.layers.set(NOT_MIRRORED);
  return {
    object: new Group().add(land, water, veil, gems),
    update: (now) => { time.value = now; },
    grow: (value) => { growth.value = value; },
    dispose: () => {
      for (const { geometry, material } of [land, water, veil, gems] as { geometry: BufferGeometry; material: Material }[]) {
        geometry.dispose();
        material.dispose();
      }
      gems.dispose();
    },
  };
}
