/** Ce qui bouge au-dessus de l'île : herbe, lucioles, brume, et la lumière d'or du pied. Tout le mouvement est dans les shaders. */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry,
  PointLight, Points, ShaderMaterial, Vector3, Vector4, type Material,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, CALM, MOON_DIR, NOISE, READ_NOISE_GLSL } from '../air';
import { groundHeight, shoreRadius, WORLD_SEED } from '../island';
import { stream, uniform } from '../prng';
import { SEED_AT } from './seed';
import { NOT_MIRRORED, type View } from './view';

const OUTPUT = '#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const GLOW_POWER = 95;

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
  /** Calcule l'ombre de cette couronne sur chaque brin. Sans effet sur l'image tant que l'arbre n'a pas poussé. */
  shelter(clumps: readonly Vector3[]): void;
  /** Secondes depuis l'impact de la graine : l'onde qui couche l'herbe. Négatif = pas d'onde. */
  wave(seconds: number): void;
}

const CLUMP = 0.42;

/**
 * Part de lune qui traverse la couronne jusqu'à un point. Calculée une fois : l'herbe n'a pas à lire la carte d'ombre.
 * Les grappes sont rangées telles que la lune les voit : un brin ne compare qu'à celles de sa case et des voisines, pas aux deux mille.
 */
function moonThrough(clumps: readonly Vector3[]): (x: number, y: number, z: number) => number {
  const flat = Math.hypot(MOON_DIR.x, MOON_DIR.z);
  // Deux axes en travers de la lune : à plat, puis vers le haut.
  const across = new Vector3(MOON_DIR.z / flat, 0, -MOON_DIR.x / flat);
  const above = new Vector3().crossVectors(MOON_DIR, across);
  const cells = new Map<number, Vector3[]>();
  const key = (x: number, y: number, z: number, i: number, j: number): number =>
    (Math.floor((x * across.x + z * across.z) / CLUMP) + i + 4096) * 8192 + Math.floor((x * above.x + y * above.y + z * above.z) / CLUMP) + j + 4096;
  for (const clump of clumps) {
    const at = key(clump.x, clump.y, clump.z, 0, 0);
    const known = cells.get(at);
    if (known) known.push(clump);
    else cells.set(at, [clump]);
  }
  return (x, y, z) => {
    // Le long du tronc aussi : 45 cm de rayon jusqu'à la fourche.
    const reach = (x * -MOON_DIR.x + z * -MOON_DIR.z) / flat;
    const aside = Math.abs(x * MOON_DIR.z - z * MOON_DIR.x) / flat;
    let light = reach > 0 && aside < 0.6 && y + (reach / flat) * MOON_DIR.y < 6 ? 0.25 + 0.75 * Math.max(0, (aside - 0.35) / 0.25) : 1;
    for (let i = -1; i <= 1; i += 1) for (let j = -1; j <= 1; j += 1) for (const clump of cells.get(key(x, y, z, i, j)) ?? []) {
      const dx = clump.x - x;
      const dy = clump.y - y;
      const dz = clump.z - z;
      const along = dx * MOON_DIR.x + dy * MOON_DIR.y + dz * MOON_DIR.z;
      if (along < 0) continue;
      const off = dx * dx + dy * dy + dz * dz - along * along;
      if (off < CLUMP * CLUMP) light *= 0.45 + 0.55 * (off / (CLUMP * CLUMP));
    }
    return Math.max(light, 0.03);
  };
}

/** Un brin = 7 sommets, un seul appel de dessin pour toute l'herbe. */
export function createGrass(count: number): GrassView {
  const time: Time = { value: 0 };
  const growth = { value: 0 };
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
    kept += 1;
  }
  geometry.instanceCount = kept;
  geometry.setAttribute('root', new InstancedBufferAttribute(root, 3));
  geometry.setAttribute('look', new InstancedBufferAttribute(look, 4));
  const shades = new InstancedBufferAttribute(shade, 1);
  geometry.setAttribute('shade', shades);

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
  return {
    object: mesh,
    update: (now) => { time.value = now; },
    grow: (value) => { growth.value = value; },
    shelter: (clumps) => {
      const through = moonThrough(clumps);
      for (let i = 0; i < kept; i += 1) shade[i] = through(root[i * 3]!, root[i * 3 + 1]! + 0.02, root[i * 3 + 2]!);
      shades.needsUpdate = true;
    },
    wave: (seconds) => { wave.value = seconds; },
    dispose: () => disposeAll([mesh]),
  };
}

export interface FirefliesView extends View {
  /** Ce qui les attire, et de combien (0 à 1). */
  lure(at: Vector3, amount: number): void;
}

/** Lucioles que chaque fleur survolée attire, quel que soit le palier. */
const SWARM = 26;

/** Points animés par le GPU ; aucune vraie lumière par luciole. */
/** `calm` : une seule couleur, et l'essaim monte jusqu'à la couronne. */
export function createFireflies(count: number, calm: boolean, lake: number): FirefliesView {
  const time: Time = { value: 0 };
  const lure = { value: new Vector4(0, 0, 0, 0) };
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
    uniforms: { uTime: time, uLure: lure, uShare: { value: SWARM / count }, uScale: { value: 1 }, uCool: { value: calm ? 0 : 1 }, uLake: { value: lake } },
    vertexShader: `uniform float uTime, uScale, uCool, uLake; uniform float uShare; uniform vec4 uLure; attribute vec3 look; varying vec3 vColor;
void main() {
  float t = uTime * 0.22 + look.x;
  vec3 at = position + vec3(sin(t * 1.3) + 0.5 * sin(t * 2.9), 0.45 * sin(t * 1.9 + 1.0), cos(t * 1.1) + 0.5 * cos(t * 2.3)) * 1.1;
  at.y = max(at.y, uLake + 0.2);
  // Quelques-unes quittent leur ronde et viennent tourner autour de la fleur, chacune à son heure ; les autres n'ont rien vu.
  // De loin, la ronde s'élargit et chaque lueur grossit : sinon l'essaim tient dans le halo de la fleur, et personne ne le voit.
  float far = smoothstep(13.0, 26.0, distance(cameraPosition, uLure.xyz));
  float a = uTime * (0.5 + 0.5 * look.z) + look.x * 7.0, r = (0.85 + 0.75 * fract(look.x * 3.7)) * (1.0 + 0.6 * far);
  vec3 round = uLure.xyz + r * vec3(cos(a) * 0.95, 0.55 * sin(a * 1.3 + look.x) + 0.1, sin(a));
  float drawn = step(fract(look.x * 13.7), uShare) * smoothstep(0.6 * fract(look.x * 1.9), 1.0, uLure.w);
  at = mix(at, round, drawn);
  float pulse = smoothstep(-0.35, 0.9, sin(uTime * 0.9 + look.x * 7.0));
  pulse = mix(pulse, 0.55 + 0.45 * pulse, drawn);
  vColor = mix(vec3(1.0, 0.62, 0.20), vec3(0.45, 0.95, 0.90), step(0.82, look.z) * uCool) * pulse;
  vec4 view = modelViewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(uScale * 0.30 * look.y * (1.0 + drawn * mix(0.7, 2.2, far)) / -view.z, 2.0, 46.0);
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
  return {
    object: points,
    update: (now) => { time.value = now; },
    lure: ({ x, y, z }, amount) => { lure.value.set(x, y, z, amount); },
    dispose: () => disposeAll([points]),
  };
}

export interface MistView extends View {
  /** L'arbre pousse, la brume se lève : d'abord une nappe épaisse au ras de l'eau, puis des bancs clairs. */
  grow(value: number): void;
}

/** Quelques nappes basses et larges : la brume du lac, sans volume calculé. */
export function createMist(count: number, lake: number): MistView {
  const time: Time = { value: 0 };
  const growth = { value: 1 };
  const rng = stream(WORLD_SEED, 'brume');
  const geometry = new PlaneGeometry(1, 1);
  /** `strength` : opacité, une expression de `uGrowth`. Au ras de l'eau la nappe s'efface, sinon le lac la coupe d'un trait. */
  const sheets = (strength: string): ShaderMaterial => new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uNoise: NOISE, uTime: time, uGrowth: growth, uLake: { value: lake }, uCalm: CALM },
    vertexShader: 'uniform float uGrowth, uLake; varying vec2 vAt; varying vec3 vWorld; void main() { vAt = uv; vec4 at = modelMatrix * vec4(position, 1.0); at.y = uLake + (at.y - uLake) * mix(0.55, 1.0, uGrowth); vWorld = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }',
    fragmentShader: `${READ_NOISE_GLSL} uniform float uTime, uGrowth, uLake, uCalm; varying vec2 vAt; varying vec3 vWorld;
void main() {
  float edge = smoothstep(0.0, 0.32, vAt.x) * smoothstep(1.0, 0.68, vAt.x) * smoothstep(0.0, 0.22, vAt.y) * smoothstep(1.0, 0.25, vAt.y) * smoothstep(0.0, 0.7, vWorld.y - uLake);
  float body = wtFbm(vec2(vWorld.x * 0.055 + uTime * 0.035, vWorld.y * 0.42 + vWorld.z)) * wtFbm(vec2(vWorld.x * 0.13 - uTime * 0.02, vWorld.y * 0.7 - vWorld.z));
  gl_FragColor = vec4(mix(vec3(0.085, 0.140, 0.195), vec3(0.030, 0.155, 0.175), uCalm), edge * smoothstep(0.10 * uGrowth, 0.42, body) * ${strength});
  ${OUTPUT}
}`,
  });
  const material = sheets('mix(0.88, 0.50, uGrowth)');
  const object = new Group();
  for (let i = 0; i < count; i += 1) {
    const sheet = new Mesh(geometry, material);
    const width = uniform(rng, 60, 110);
    sheet.scale.set(width, uniform(rng, 3.5, 7), 1);
    sheet.position.set(uniform(rng, -34, 34), lake + sheet.scale.y * 0.42 - 0.6, -18 - i * uniform(rng, 9, 13));
    sheet.layers.set(NOT_MIRRORED);
    object.add(sheet);
  }
  // Celles-ci n'existent qu'au début : elles cachent le large derrière la noix, et se dissipent.
  const veil = sheets('0.95 * smoothstep(0.75, 0.0, uGrowth)');
  const low = [-6.5, -11].map((z, i) => {
    const sheet = new Mesh(geometry, veil);
    sheet.scale.set(46, 3.4 + i, 1);
    sheet.position.set(i ? 5 : -4, lake + 1.6, z);
    sheet.layers.set(NOT_MIRRORED);
    object.add(sheet);
    return sheet;
  });
  return {
    object,
    update: (now) => { time.value = now; },
    grow: (value) => {
      growth.value = value;
      for (const sheet of low) sheet.visible = value < 0.75;
    },
    dispose: () => {
      disposeAll([{ geometry, material }]);
      veil.dispose();
    },
  };
}

export interface GlowView extends View {
  /** Hauteur de la noix qui tombe, puis croissance : la lumière quitte la graine pour éclairer le tronc. */
  follow(lift: number, growth: number, seed: number): void;
  /** Pendant le film (`share` : 0 à 1), elle accompagne le bout de la branche, entre lui et l'œil : la sève éclaire le bois et les feuilles qu'elle fait sortir. */
  escort(at: Vector3, eye: Vector3, share: number): void;
}

/** La lumière d'or au pied : celle de la graine, puis celle que l'arbre garde d'elle. Une vue à part, car elle survit à la graine. */
export function createGlow(): GlowView {
  const light = new PointLight(0xffb066, GLOW_POWER, 24, 1.7);
  let power = GLOW_POWER;
  let shown = GLOW_POWER;
  const home = new Vector3();
  return {
    object: light,
    update: (now) => { light.intensity = shown * (0.86 + 0.14 * Math.sin(now * 1.25)); },
    follow: (lift, growth, seed) => {
      const grown = Math.min(1, growth * 1.6);
      const spent = 1 - seed; // la noix se vide : sa lumière baisse et s'écarte de la tige, puis l'arbre la reprend
      home.set(1.4 * grown, SEED_AT.y + 0.35 + 1.95 * grown + lift, 0.9 + 1.5 * spent + 3 * grown);
      power = GLOW_POWER * (1 - 0.2 * grown) * (1 - 0.5 * spent * (1 - grown));
      light.position.copy(home);
      shown = power;
    },
    escort: (at, eye, share) => {
      light.position.lerpVectors(at, eye, 0.34).y -= 0.35; // près de la fleur : plus loin, elle brûlerait la branche qui passe devant l'œil
      light.position.lerp(home, 1 - share);
      shown = power + (GLOW_POWER * 0.12 - power) * Math.sqrt(share); // elle baisse avant d'arriver sur le bois
    },
    dispose: () => light.dispose(),
  };
}
