/** Ce qui bouge au-dessus de l'île : herbe, lucioles, brume, et la graine qui attend. Tout le mouvement est dans les shaders. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  PointLight, Points, ShaderMaterial, SphereGeometry, Vector3, type Material,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, MOON_DIR, NOISE_GLSL } from '../air';
import { groundHeight, shoreRadius, WORLD_SEED } from '../island';
import { stream, uniform } from '../prng';
import type { StoryFrame } from '../timeline';
import { NOT_MIRRORED, type View } from './view';

const OUTPUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const SEED_HEIGHT = 1.5;
const GLOW_POWER = 95;
export const SEED_AT = new Vector3(0, groundHeight(0, 0) + SEED_HEIGHT * 0.42, 0);

type Time = { value: number };
type Part = { geometry: BufferGeometry; material: Material };

const disposeAll = (parts: readonly Part[]): void => {
  for (const { geometry, material } of parts) {
    geometry.dispose();
    material.dispose();
  }
};

export interface GrassView extends View {
  /** L'ombre de l'arbre s'étend avec lui. */
  grow(value: number): void;
  /** Secondes depuis l'impact de la graine : l'onde qui couche l'herbe. Négatif = pas d'onde. */
  wave(seconds: number): void;
}

const CLUMP = 0.42;

/** Part de lune qui traverse la couronne jusqu'à ce point. Calculée une fois : l'herbe n'a pas à lire la carte d'ombre. */
function moonThrough(clumps: readonly Vector3[], x: number, y: number, z: number): number {
  // Le long du tronc aussi : 45 cm de rayon jusqu'à la fourche.
  const flat = Math.hypot(MOON_DIR.x, MOON_DIR.z);
  const reach = (x * -MOON_DIR.x + z * -MOON_DIR.z) / flat;
  const aside = Math.abs(x * MOON_DIR.z - z * MOON_DIR.x) / flat;
  let light = reach > 0 && aside < 0.6 && y + (reach / flat) * MOON_DIR.y < 6 ? 0.25 + 0.75 * Math.max(0, (aside - 0.35) / 0.25) : 1;
  for (const clump of clumps) {
    const dx = clump.x - x;
    const dy = clump.y - y;
    const dz = clump.z - z;
    const along = dx * MOON_DIR.x + dy * MOON_DIR.y + dz * MOON_DIR.z;
    if (along < 0) continue;
    const off = dx * dx + dy * dy + dz * dz - along * along;
    if (off < CLUMP * CLUMP) light *= 0.45 + 0.55 * (off / (CLUMP * CLUMP));
    if (light < 0.06) break;
  }
  return light;
}

/** Un brin = 7 sommets, un seul appel de dessin pour toute l'herbe. */
export function createGrass(count: number, trees: readonly Vector3[] | null): GrassView {
  const time: Time = { value: 0 };
  const growth = { value: trees ? 1 : 0 };
  const wave = { value: -1 };
  const blade: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < 3; i += 1) blade.push(-1 + i * 0.28, i / 3, 0, 1 - i * 0.28, i / 3, 0);
  blade.push(0, 1, 0);
  for (let i = 0; i < 2; i += 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  index.push(4, 5, 6);
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(blade), 3));
  geometry.setIndex(index);

  const rng = stream(WORLD_SEED, 'herbe');
  const root = new Float32Array(count * 3);
  const look = new Float32Array(count * 4); // angle, hauteur, teinte, penchant
  const shade = new Float32Array(count).fill(1);
  let kept = 0;
  for (let tries = 0; kept < count && tries < count * 6; tries += 1) {
    const angle = rng() * Math.PI * 2;
    const r = Math.sqrt(rng()) * shoreRadius(angle);
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = groundHeight(x, z);
    if (y < 0.16 || r < 0.75) continue;
    // Des touffes, pas un gazon : la densité suit un bruit lent.
    const tuft = 0.5 + 0.5 * Math.sin(x * 1.7 + 1.3 * Math.sin(z * 1.1)) * Math.cos(z * 1.9 + Math.sin(x * 0.7));
    if (rng() > 0.38 + tuft) continue;
    root.set([x, y - 0.02, z], kept * 3);
    look.set([rng() * 6.28, uniform(rng, 0.16, 0.44) * (0.5 + 1.1 * tuft), rng(), uniform(rng, 0.1, 0.55)], kept * 4);
    if (trees) shade[kept] = moonThrough(trees, x, y, z);
    kept += 1;
  }
  geometry.instanceCount = kept;
  geometry.setAttribute('root', new InstancedBufferAttribute(root, 3));
  geometry.setAttribute('look', new InstancedBufferAttribute(look, 4));
  geometry.setAttribute('shade', new InstancedBufferAttribute(shade, 1));

  const material = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { uTime: time, uMoon: { value: MOON_DIR }, uGlow: { value: SEED_AT }, uGrowth: growth, uWave: wave },
    vertexShader: `uniform float uTime, uGrowth, uWave; uniform vec3 uGlow; attribute vec3 root; attribute vec4 look; attribute float shade; varying vec3 vAt; varying vec3 vLook; varying float vShade;
void main() {
  float up = position.y, bow = up * up;
  vec2 way = vec2(cos(look.x), sin(look.x));
  float wind = sin(uTime * 1.1 + root.x * 0.55 + root.z * 0.3) * 0.5 + sin(uTime * 2.3 + root.z * 1.3 + look.z * 6.0) * 0.22;
  // Jamais plus fin qu'un pixel ou presque : un brin trop mince clignote et laisse voir la terre.
  float thick = max(0.012, distance(root, cameraPosition) * 0.00062);
  vec3 at = root + vec3(way.x, 0.0, way.y) * position.x * thick;
  at.xz += (vec2(-way.y, way.x) * look.w + vec2(0.55, 0.2) * wind * 0.4) * bow * look.y;
  if (uWave > 0.0) { // l'onde de l'impact : un anneau qui s'élargit et s'éteint
    float r = length(root.xz), ring = exp(-pow((r - uWave * 5.5) / 0.75, 2.0)) * exp(-uWave * 0.9);
    at.xz += root.xz / max(r, 0.1) * ring * bow * look.y * 1.5;
    at.y -= ring * bow * look.y * 0.55;
  }
  at.y += up * look.y * (1.0 - 0.18 * look.w);
  vShade = mix(1.0, shade, uGrowth); vAt = at; vLook = vec3(up, look.z, distance(at, uGlow));
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`,
    fragmentShader: `uniform vec3 uMoon, uGlow; varying vec3 vAt; varying vec3 vLook; varying float vShade;
void main() {
  vec3 green = mix(vec3(0.020, 0.050, 0.020), vec3(0.075, 0.120, 0.032), vLook.y) * (0.25 + 0.95 * vLook.x);
  vec3 view = normalize(cameraPosition - vAt);
  float through = pow(max(dot(-view, uMoon), 0.0), 3.0); // lumière qui traverse le brin
  vec3 light = vec3(0.10, 0.16, 0.25) * (0.45 + 0.55 * vShade) + vec3(0.62, 0.78, 1.0) * (0.35 + 1.9 * through * vLook.x) * vShade;
  light += vec3(1.0, 0.56, 0.20) * 9.0 / (1.0 + 2.4 * vLook.z * vLook.z);
  gl_FragColor = vec4(green * light, 1.0);
  ${OUTPUT}
}`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.layers.set(NOT_MIRRORED);
  return { object: mesh, update: (now) => { time.value = now; }, grow: (value) => { growth.value = value; }, wave: (seconds) => { wave.value = seconds; }, dispose: () => disposeAll([mesh]) };
}

/** Points animés par le GPU ; aucune vraie lumière par luciole. */
/** `calm` : une seule couleur, et l'essaim monte jusqu'à la couronne. */
export function createFireflies(count: number, calm: boolean, lake: number): View {
  const time: Time = { value: 0 };
  const rng = stream(WORLD_SEED, 'lucioles');
  const position = new Float32Array(count * 3);
  const look = new Float32Array(count * 3); // phase, taille, teinte
  for (let i = 0; i < count; i += 1) {
    const angle = rng() * Math.PI * 2;
    const r = 2 + (calm ? 17 : 21) * rng() ** 0.8;
    position.set([Math.cos(angle) * r, lake + 0.45 + (calm ? 13 : 6.5) * rng() ** (calm ? 1.1 : 1.9), Math.sin(angle) * r], i * 3);
    look.set([rng() * 100, uniform(rng, 0.55, 1.35), rng()], i * 3);
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3)).setAttribute('look', new BufferAttribute(look, 3));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uTime: time, uScale: { value: 1 }, uCool: { value: calm ? 0 : 1 }, uLake: { value: lake } },
    vertexShader: `uniform float uTime, uScale, uCool, uLake; attribute vec3 look; varying vec3 vColor;
void main() {
  float t = uTime * 0.22 + look.x;
  vec3 at = position + vec3(sin(t * 1.3) + 0.5 * sin(t * 2.9), 0.45 * sin(t * 1.9 + 1.0), cos(t * 1.1) + 0.5 * cos(t * 2.3)) * 1.1;
  at.y = max(at.y, uLake + 0.2);
  float pulse = smoothstep(-0.35, 0.9, sin(uTime * 0.9 + look.x * 7.0));
  vColor = mix(vec3(1.0, 0.62, 0.20), vec3(0.45, 0.95, 0.90), step(0.82, look.z) * uCool) * pulse;
  vec4 view = modelViewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uScale * 0.30 * look.y / -view.z, 2.0, 46.0);
}`,
    fragmentShader: `varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float body = smoothstep(0.17, 0.05, r) * 3.2 + pow(max(1.0 - r, 0.0), 3.0) * 0.42;
  gl_FragColor = vec4(vColor * body, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.onBeforeRender = (renderer, _scene, camera) => {
    const height = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
    material.uniforms.uScale!.value = height * camera.projectionMatrix.elements[5]! * 0.5;
    material.uniformsNeedUpdate = true;
  };
  return { object: points, update: (now) => { time.value = now; }, dispose: () => disposeAll([points]) };
}

/** Quelques nappes basses et larges : la brume du lac, sans volume calculé. */
export function createMist(count: number): View {
  const time: Time = { value: 0 };
  const rng = stream(WORLD_SEED, 'brume');
  const geometry = new PlaneGeometry(1, 1);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vAt; varying vec3 vWorld; void main() { vAt = uv; vec4 at = modelMatrix * vec4(position, 1.0); vWorld = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `${NOISE_GLSL} uniform float uTime; varying vec2 vAt; varying vec3 vWorld;
void main() {
  float edge = smoothstep(0.0, 0.32, vAt.x) * smoothstep(1.0, 0.68, vAt.x) * smoothstep(0.0, 0.22, vAt.y) * smoothstep(1.0, 0.25, vAt.y);
  float body = wtFbm(vec2(vWorld.x * 0.055 + uTime * 0.035, vWorld.y * 0.42 + vWorld.z)) * wtFbm(vec2(vWorld.x * 0.13 - uTime * 0.02, vWorld.y * 0.7 - vWorld.z));
  gl_FragColor = vec4(vec3(0.085, 0.140, 0.195), edge * smoothstep(0.10, 0.42, body) * 0.50);
  ${OUTPUT}
}`,
  });
  const object = new Group();
  for (let i = 0; i < count; i += 1) {
    const sheet = new Mesh(geometry, material);
    const width = uniform(rng, 60, 110);
    sheet.scale.set(width, uniform(rng, 3.5, 7), 1);
    sheet.position.set(uniform(rng, -34, 34), sheet.scale.y * 0.42 - 0.6, -18 - i * uniform(rng, 9, 13));
    sheet.layers.set(NOT_MIRRORED);
    object.add(sheet);
  }
  return { object, update: (now) => { time.value = now; }, dispose: () => disposeAll([{ geometry, material }]) };
}

export interface SeedView extends View {
  /** Place la noix et sa poussière pour cet instant du récit. */
  tell(frame: StoryFrame): void;
}

const DUST = 170;
const DUST_SECONDS = 3.2;

/** La graine gravée (references/graine/graine-gravee-or.jpeg) : elle tombe, s'écrase à peine, puis disparaît dans le tronc. */
export function createSeed(): SeedView {
  const time: Time = { value: 0 };
  const geometry = new SphereGeometry(1, 64, 48);
  const position = geometry.getAttribute('position') as BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const y = position.getY(i);
    const slim = 0.66 * (1 - 0.17 * y - 0.05 * y * y);
    position.setXYZ(i, position.getX(i) * slim, y, position.getZ(i) * slim);
  }
  geometry.computeVertexNormals();
  const opening = { value: 0 };
  const material = new ShaderMaterial({
    uniforms: { uTime: time, uMoon: { value: MOON_DIR }, uCrack: opening },
    vertexShader: `uniform float uCrack; varying vec3 vAt, vN, vWorld;
void main() {
  vAt = position; vN = normalize(mat3(modelMatrix) * normal);
  // La coque se fend du haut : les deux moitiés s'écartent en charnière sur leur base, et la couture tendue montre l'or du dedans.
  float hinge = smoothstep(-0.7, 1.0, position.y) * uCrack;
  vec4 at = modelMatrix * vec4(position + vec3(sign(position.x) * step(0.001, abs(position.x)) * 0.30 * hinge, -0.10 * hinge * smoothstep(0.2, 0.0, abs(position.x)), 0.0), 1.0); vWorld = at.xyz; gl_Position = projectionMatrix * viewMatrix * at;
}`,
    fragmentShader: `${NOISE_GLSL} uniform float uTime; uniform vec3 uMoon; varying vec3 vAt, vN, vWorld;
void main() {
  vec3 view = normalize(cameraPosition - vWorld), n = normalize(vN);
  float a = atan(vAt.x, vAt.z), side = abs(a);
  float w = fwidth(vAt.y) + 0.004;
  // La fente centrale, et des nervures qui en partent comme dans une feuille.
  float crack = exp(-side * 17.0 / (0.35 + 0.65 * smoothstep(1.0, -0.2, vAt.y)));
  float vein = abs(fract((vAt.y * 1.0 - side * 0.62) * 3.6) - 0.5);
  float line = smoothstep(0.060 + w, 0.020, vein) * smoothstep(1.75, 0.15, side) * smoothstep(0.98, 0.55, abs(vAt.y));
  float grain = wtFbm(vec2(a * 5.0, vAt.y * 9.0)), beat = 0.86 + 0.14 * sin(uTime * 1.25);
  vec3 shell = mix(vec3(0.115, 0.062, 0.022), vec3(0.40, 0.235, 0.085), grain) * (1.0 - 0.55 * line);
  float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
  vec3 c = shell * (0.16 + vec3(0.62, 0.78, 1.0) * max(dot(n, uMoon), 0.0) * 1.2) + shell * vec3(1.0, 0.62, 0.26) * (0.7 + 0.5 * grain) * smoothstep(0.7, -1.0, vAt.y) * 1.7;
  c += rim * vec3(0.40, 0.55, 0.80) * 0.30;
  c += (vec3(1.0, 0.66, 0.24) * crack * 4.6 + vec3(1.0, 0.48, 0.12) * line * (0.35 + 1.1 * exp(-side * 1.7))) * beat;
  gl_FragColor = vec4(c, 1.0);
  ${OUTPUT}
}`,
  });
  const seed = new Mesh(geometry, material);
  seed.scale.setScalar(SEED_HEIGHT * 0.5);
  seed.position.copy(SEED_AT);
  seed.rotation.set(0.06, 0.24, -0.07);

  // Halo additif : le même éclat sur tous les paliers, le bloom de « high » ne fait que l'adoucir.
  const halo = new Mesh(new PlaneGeometry(9, 9), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    uniforms: { uTime: time },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: `uniform float uTime; varying vec2 vAt;
void main() {
  float r = length(vAt), edge = max(1.0 - r, 0.0);
  float g = exp(-r * 7.5) * 0.62 + edge * edge * 0.055;
  gl_FragColor = vec4(vec3(1.0, 0.55, 0.18) * g * edge * (0.86 + 0.14 * sin(uTime * 1.25)), 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  halo.position.copy(SEED_AT);
  halo.renderOrder = 5;

  // Poussière d'or de l'impact : sa place se calcule depuis l'instant, rien ne s'accumule.
  const rng = stream(WORLD_SEED, 'poussiere');
  const throwing = new Float32Array(DUST * 3); // cap, élan, taille
  for (let i = 0; i < DUST; i += 1) throwing.set([rng() * 6.2832, rng() ** 1.4, uniform(rng, 0.5, 1.4)], i * 3);
  const since = { value: -1 };
  const dust = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(throwing, 3)), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uSince: since, uFrom: { value: SEED_AT }, uScale: { value: 1 } },
    vertexShader: `uniform float uSince, uScale; uniform vec3 uFrom; varying float vFade;
void main() {
  float t = max(uSince, 0.0), reach = (0.5 + 3.6 * position.y) * (1.0 - exp(-t * 2.6));
  float lift = (0.35 + 1.5 * (1.0 - position.y) * position.z) * (1.0 - exp(-t * 2.2)) - 0.10 * t * t;
  float swirl = position.x + 0.35 * t * (1.0 - position.y);
  vec4 view = viewMatrix * vec4(uFrom + vec3(cos(swirl) * reach, max(lift, 0.0) - 0.45, sin(swirl) * reach), 1.0);
  vFade = (1.0 - t / ${DUST_SECONDS.toFixed(1)}) * smoothstep(0.0, 0.12, t);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uScale * 0.16 * position.z / -view.z, 1.5, 40.0);
}`,
    fragmentShader: `varying float vFade;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  gl_FragColor = vec4(vec3(1.0, 0.60, 0.24) * pow(max(1.0 - r, 0.0), 2.0) * max(vFade, 0.0) * 0.75, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }));
  dust.frustumCulled = false;
  dust.visible = false;
  dust.layers.set(NOT_MIRRORED);
  dust.onBeforeRender = (renderer, _scene, camera) => {
    dust.material.uniforms.uScale!.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) * camera.projectionMatrix.elements[5]! * 0.5;
    dust.material.uniformsNeedUpdate = true;
  };

  return {
    object: new Group().add(seed, halo, dust),
    update: (now) => { time.value = now; },
    tell: ({ seedLift, squash, seed: size, sunk, crack, dust: seconds }) => {
      opening.value = crack;
      const shown = size > 0.01;
      seed.visible = shown;
      halo.visible = shown;
      const wide = 1 / Math.sqrt(1 - squash); // le volume ne change pas
      seed.scale.set(wide, 1 - squash, wide).multiplyScalar(SEED_HEIGHT * 0.5 * Math.max(size, 0.01));
      seed.position.copy(SEED_AT);
      // Le bas de la noix reste posé pendant qu'elle s'écrase.
      seed.position.y += seedLift - sunk - (squash > 0 ? squash * SEED_HEIGHT * 0.5 : 0);
      halo.position.copy(seed.position);
      halo.scale.setScalar(Math.max(size, 0.01));
      since.value = seconds;
      dust.visible = seconds > 0 && seconds < DUST_SECONDS;
    },
    dispose: () => disposeAll([seed, halo, dust]),
  };
}

export interface GlowView extends View {
  /** Hauteur de la noix qui tombe, puis croissance : la lumière quitte la graine pour éclairer le tronc. */
  follow(lift: number, growth: number, seed: number): void;
}

/** La lumière d'or au pied : celle de la graine, puis celle que l'arbre garde d'elle. Une vue à part, car elle survit à la graine. */
export function createGlow(): GlowView {
  const light = new PointLight(0xffb066, GLOW_POWER, 24, 1.7);
  let power = GLOW_POWER;
  return {
    object: light,
    update: (now) => { light.intensity = power * (0.86 + 0.14 * Math.sin(now * 1.25)); },
    follow: (lift, growth, seed) => {
      const grown = Math.min(1, growth * 1.6);
      const spent = 1 - seed; // la noix se vide : sa lumière baisse et s'écarte de la tige, puis l'arbre la reprend
      light.position.set(1.4 * grown, SEED_AT.y + 0.35 + 1.95 * grown + lift, 0.9 + 1.5 * spent + 3 * grown);
      power = GLOW_POWER * (1 - 0.2 * grown) * (1 - 0.5 * spent * (1 - grown));
    },
    dispose: () => light.dispose(),
  };
}
