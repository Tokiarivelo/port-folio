/**
 * L'air de la nuit : UN seul ciel pour tout. Il est calculé une fois dans une cubemap, puis le fond, les reflets du lac,
 * la brume des collines et la lumière ambiante la relisent : un pixel de ciel coûte une lecture de texture, pas un shader.
 * Adapté de Melodiscape (`xr/lighting/air.ts`, MIT). Couleurs linéaires.
 */
import {
  BackSide, CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, RepeatWrapping,
  RGBAFormat, RGBFormat, Scene, ShaderMaterial, SphereGeometry, UnsignedInt101111Type, Vector2, Vector3, WebGLCubeRenderTarget, DataTexture,
  type CubeTexture, type Texture, type WebGLRenderer,
} from 'three';
import { WORLD_SEED } from './island';
import { loadTexture } from './pixels';
import { stream } from './prng';

/** Vers la lune : derrière la couronne, au bord gauche de la couronne, pour l'éclairer à contre-jour et poser sa route sur le lac. */
export const MOON_DIR = new Vector3(-0.345, 0.285, -1).normalize();
export const MOON_COLOR = [0.62, 0.78, 1] as const;

export const NOISE_GLSL = /* glsl */ `
float wtHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float wtNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wtHash(i), wtHash(i + vec2(1, 0)), f.x), mix(wtHash(i + vec2(0, 1)), wtHash(i + vec2(1, 1)), f.x), f.y); }
float wtFbm(vec2 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * wtNoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
/** Pente exacte (xy) et hauteur (z) : un relief tiré de dFdx/dFdy se verrait en blocs de 2 x 2 pixels. */
vec3 wtSlope(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
  float a = wtHash(i), b = wtHash(i + vec2(1, 0)), c = wtHash(i + vec2(0, 1)), d = wtHash(i + vec2(1, 1));
  return vec3(du * (vec2(b - a, c - a) + (a - b - c + d) * u.yx), a + (b - a) * u.x + (c - a) * u.y + (a - b - c + d) * u.x * u.y - 0.5);
}
`;

/** Côté de la grille de hasard de `NOISE` : au-delà, le motif se répète. */
const GRID = 256;

/** Les quatre coins de chaque case de la grille, rangés dans un même texel. */
function noiseGrid(): DataTexture {
  const rng = stream(WORLD_SEED, 'grain');
  const draw = Uint8Array.from({ length: GRID * GRID }, () => rng() * 256);
  const data = new Uint8Array(GRID * GRID * 4);
  for (let y = 0; y < GRID; y += 1) for (let x = 0; x < GRID; x += 1) {
    const [right, up] = [(x + 1) % GRID, ((y + 1) % GRID) * GRID];
    data.set([draw[y * GRID + x]!, draw[y * GRID + right]!, draw[up + x]!, draw[up + right]!], (y * GRID + x) * 4);
  }
  const grid = new DataTexture(data, GRID, GRID);
  grid.needsUpdate = true;
  return grid;
}
export const NOISE = { value: noiseGrid() };

/** Le même bruit, lu au lieu d'être calculé : une lecture remplace quatre hachages. Pour ce qui en demande des dizaines par pixel ; exige `uNoise`. */
export const READ_NOISE_GLSL = `uniform highp sampler2D uNoise;\n${NOISE_GLSL}`
  .replace(/float wtNoise\(vec2 p\) \{[\s\S]*?f\.y\); \}/, `vec4 wtCorners(vec2 i) { return texelFetch(uNoise, ivec2(i) & ${GRID - 1}, 0); }
float wtNoise(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); vec4 q = wtCorners(i); q.xy = mix(q.xz, q.yw, f.x); return mix(q.x, q.y, f.y); }`)
  .replace(/float a = wtHash\(i\), b = [^;]*;/, 'vec4 q = wtCorners(i); float a = q.x, b = q.y, c = q.z, d = q.w;');

/** L'humeur du ciel, partagée par tout ce qui se fond dans l'horizon : 0 nuit de cosmos, 1 crépuscule lavande (voir `Look.mood`). */
export const MOOD = { value: 0 };
/** 1 : la nuit calme de `Look.calm`. */
export const CALM = { value: 0 };

/** La lumière du ciel, floue, pour ce qui s'éclaire au sommet (views/foliage.ts) ; puis sa force, et le niveau où elle est la plus douce. */
export const SKYLIGHT: { value: Texture | null } = { value: null };
export const AMBIENT = { value: new Vector2(3.0, 0) };

/** Le bas du ciel dans une direction, sans nuages : ce dans quoi fondent les collines et l'eau lointaine. Exige `uMoon`, `uMood` et `uCalm`. */
export const HORIZON_GLSL = /* glsl */ `
uniform float uMood, uCalm;
vec3 wtHorizon(vec3 d, float h) {
  float side = dot(normalize(d.xz + 1e-5), normalize(uMoon.xz)) * 0.5 + 0.5;
  // Un crépuscule qui ne finit pas : rose et or derrière l'arbre, violet autour, indigo au zénith.
  float dawn = max(dot(normalize(d.xz + 1e-5), vec2(0.035, -0.9994)), 0.0);
  vec3 low = mix(vec3(0.036, 0.036, 0.104), vec3(0.046, 0.034, 0.104), smoothstep(0.1, 0.9, side));
  low = mix(low, mix(vec3(0.050, 0.062, 0.240), vec3(0.205, 0.125, 0.370), smoothstep(0.25, 1.0, side)), uMood);
  vec3 high = mix(vec3(0.0058, 0.0084, 0.0340), vec3(0.0045, 0.0140, 0.0950), uMood);
  vec3 c = mix(low, high, 1.0 - exp(-h * mix(3.6, 2.9, uMood)))
    + (vec3(0.520, 0.215, 0.150) * exp(-h * 15.0) + vec3(0.130, 0.055, 0.130) * exp(-h * 6.0)) * pow(dawn, mix(26.0, 9.0, uMood));
  // Nuit calme : une lueur sarcelle posée sur l'eau derrière l'arbre, puis un bleu profond, jamais noir.
  vec3 teal = mix(vec3(0.0120, 0.0580, 0.0780), vec3(0.0190, 0.1000, 0.1280), pow(dawn, 5.0)) * exp(-h * 5.2) + vec3(0.0026, 0.0088, 0.0165);
  return mix(c, teal, uCalm);
}
`;

/**
 * Sortie des matériaux additifs. Le rendu direct additionne en sRGB, le post-traitement en linéaire : la pente de la courbe
 * près du noir corrige le premier, et la valeur y est tassée sans blanchir, donc un halo garde sa couleur et sa taille sur tous les paliers.
 */
export const ADDITIVE_OUTPUT_GLSL = /* glsl */ `
gl_FragColor.rgb *= (linearToOutputTexel(vec4(0.061)).r - linearToOutputTexel(vec4(0.059)).r) / 0.002;
#ifdef TONE_MAPPING
// Rendu direct : la carte graphique coupe à 1, canal par canal, et une braise devient blanche. On tasse la valeur, la teinte reste.
float wtPeak = max(max(gl_FragColor.r, gl_FragColor.g), max(gl_FragColor.b, 1e-4));
gl_FragColor.rgb *= (1.0 - exp(-wtPeak)) / wtPeak;
#endif
`;

/** Galaxies : cap et hauteur en radians, taille, inclinaison, sens. Placées pour encadrer la couronne sans la toucher. */
const GALAXIES = [
  [-2.20, 0.335, 0.115, 0.66, 1], [-1.255, 0.375, 0.060, 0.55, -1], [-1.99, 0.155, 0.040, 0.42, -1], [-1.235, 0.175, 0.036, 0.40, 1], [0.60, 0.5, 0.2, 0.6, 1], [2.1, 0.45, 0.17, 0.7, -1],
] as const;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uMoon;
${NOISE_GLSL}
${HORIZON_GLSL}
/** Bruit qui fait le tour de l'horizon. Ses deux bouts se fondent derrière l'arbre : sans cela, une ligne verticale y coupe le ciel. */
float wtAround(vec3 d, float wide, vec2 at) {
  float az = atan(d.x, -d.z), other = az - sign(az) * 6.2831853;
  return mix(wtFbm(vec2(az * wide, 0.0) + at), wtFbm(vec2(other * wide, 0.0) + at), 0.5 * smoothstep(2.0, 3.1415, abs(az)));
}
/** Aurore : des voiles obliques qui partent de derrière l'arbre et s'ouvrent en éventail. rgb = lumière. */
vec3 wtAurora(vec3 d) {
  float az = atan(d.x, -d.z), up = asin(clamp(d.y, 0.0, 1.0));
  vec2 p = vec2(az * 0.86, up + 0.10);
  float r = length(p), a = atan(p.x, p.y);
  float bend = wtFbm(vec2(a * 1.4 + 3.0, r * 1.7)) - 0.5;
  float flow = a * 2.1 + 1.25 * log(r + 0.12) * p.x / (abs(p.x) + 0.10) + bend * 2.1; // les voiles s'enroulent autour du foyer : c'est l'inclinaison
  float wide = wtFbm(vec2(flow * 1.9 + 3.3, r * 0.9 + 7.0));
  float silk = 1.0 - abs(2.0 * wtNoise(vec2(flow * 4.6 + 11.0, r * 1.3)) - 1.0);
  float thread = 1.0 - abs(2.0 * wtNoise(vec2(flow * 17.0, r * 2.0 + 5.0)) - 1.0);
  float body = smoothstep(0.40, 0.74, wide) * (0.12 + 0.88 * silk * silk) * (0.72 + 0.28 * thread) + 0.42 * pow(silk, 7.0) * (0.3 + 0.7 * thread) * smoothstep(0.25, 0.55, wide);
  float tone = wtNoise(vec2(flow * 0.9 + 2.0, r * 1.2 + 20.0));
  vec3 c = mix(vec3(0.020, 0.360, 0.330), vec3(0.260, 0.050, 0.420), smoothstep(0.35, 0.72, tone));
  c = mix(c, vec3(0.300, 0.420, 0.150), smoothstep(0.80, 1.0, silk) * smoothstep(0.50, 0.25, tone) * 0.8);
  c = mix(c, vec3(0.420, 0.170, 0.240), smoothstep(0.34, 0.06, r) * 0.7);
  return c * body * smoothstep(0.03, 0.22, up) * mix(1.0, 0.32, smoothstep(0.55, 1.25, up)) * smoothstep(3.1, 1.5, abs(az));
}
/** Spirale à deux bras vue de biais : cœur chaud, bras cyan et rose, poussière d'étoiles. */
vec3 wtGalaxy(vec3 d, vec2 at, float size, float tilt, float way) {
  vec3 n = vec3(cos(at.x) * cos(at.y), sin(at.y), sin(at.x) * cos(at.y));
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), n)), up = cross(n, side);
  if (dot(d, n) < 0.8) return vec3(0.0);
  vec2 p = vec2(dot(d, side), dot(d, up)) / size;
  float lean = way * 0.55; p = mat2(cos(lean), sin(lean), -sin(lean), cos(lean)) * p; p.y /= tilt;
  float r = length(p); if (r > 1.4) return vec3(0.0);
  float a = atan(p.y, p.x) * way;
  float arm = 0.5 + 0.5 * cos(2.0 * a - 5.2 * log(r + 0.05) + 1.6 * (wtFbm(p * 3.0 + at) - 0.5));
  float dust = wtFbm(p * 6.0 + at * 9.0), grain = pow(wtNoise(p * 46.0), 6.0);
  float disc = exp(-r * 2.6) * smoothstep(1.35, 0.5, r);
  vec3 c = mix(vec3(0.10, 0.42, 0.52), vec3(0.52, 0.20, 0.50), smoothstep(0.35, 0.65, wtNoise(p * 2.2 + 5.0)));
  c = mix(c, vec3(0.85, 0.58, 0.36), exp(-r * 4.5));
  return c * disc * (0.10 + 1.5 * arm * arm * (0.35 + dust)) * 1.15 + vec3(1.0, 0.80, 0.55) * exp(-r * r * 90.0) * 1.1 + c * grain * disc * 1.6;
}
uniform sampler2D uClouds;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0), mu = max(dot(d, uMoon), 0.0);
  vec3 c = wtHorizon(d, h);
  // Nébuleuse violette et poussière de Voie lactée, en biais elles aussi.
  float belt = dot(d, normalize(vec3(0.55, 0.62, 0.35)));
  float gas = wtAround(d, 2.2, vec2(d.y * 3.0, d.y * 4.0 + 9.0));
  c += (vec3(0.110, 0.036, 0.170) * smoothstep(0.42, 0.85, gas) + vec3(0.020, 0.055, 0.105) * exp(-belt * belt * 16.0) * (0.3 + gas)) * smoothstep(0.02, 0.4, d.y) * 0.75 * (1.0 - 0.62 * uMood) * (1.0 - uCalm);
${GALAXIES.map(([az, up, size, tilt, way]) => `  c += wtGalaxy(d, vec2(${az.toFixed(2)}, ${up.toFixed(2)}), ${size.toFixed(3)}, ${tilt.toFixed(2)}, ${way.toFixed(1)}) * 0.7 * (1.0 - 0.75 * uMood) * (1.0 - uCalm);`).join('\n')}
  c += wtAurora(d) * mix(1.15, 0.16, uMood) * (1.0 - uCalm);
  c += vec3(0.36, 0.40, 0.58) * (0.10 * pow(mu, 10.0) + 0.30 * pow(mu, 90.0) + 0.55 * pow(mu, 900.0)) * (1.0 - uCalm);
  // Des bancs de brume sarcelle, sans contour.
  c += uCalm * vec3(0.0100, 0.0600, 0.0780) * smoothstep(0.38, 0.80, wtAround(d, 2.6, vec2(4.0, d.y * 5.0 + 2.0))) * exp(-h * 7.0) * (0.15 + 0.85 * dot(normalize(d.xz + 1e-5), vec2(-0.35, -0.94)));
  // Nuages précalculés : rouge = lumière de la lune, vert = lumière du ciel, bleu = ce qu'ils cachent.
  float a = atan(d.z, d.x) - atan(uMoon.z, uMoon.x);
  vec3 t = texture2D(uClouds, vec2(a / 6.2831853 - 0.25, pow(clamp(d.y, 0.0008, 0.9995), 0.6))).rgb;
  // Les nuages ne tiennent plus que l'horizon, roses du côté de la lune ; plus haut, la place est aux aurores.
  float rosy = pow(dot(normalize(d.xz + 1e-5), normalize(uMoon.xz)) * 0.5 + 0.5, 4.0);
  vec3 cloud = mix(vec3(0.120, 0.090, 0.230), vec3(0.420, 0.190, 0.260), rosy) * t.r * t.r * 1.7 + vec3(0.020, 0.014, 0.050) * t.g;
  // Au crépuscule : de grands cumulus, crème et rose dessus, lavande dessous.
  float puff = t.r * t.r;
  vec3 warm = mix(vec3(0.150, 0.110, 0.360), mix(vec3(0.620, 0.290, 0.440), vec3(1.000, 0.700, 0.480), smoothstep(0.25, 0.8, puff) * exp(-h * 3.0)), smoothstep(0.02, 0.45, puff) * (0.35 + 0.65 * rosy)) * (0.45 + 0.75 * t.r + 0.25 * t.g);
  cloud = mix(cloud, warm, uMood);
  cloud = mix(cloud, vec3(0.0020, 0.0100, 0.0140) * (0.2 + t.r), uCalm);
  c = mix(c, mix(cloud, c, exp(-h * 14.0) * 0.6 * (1.0 - 0.6 * uMood)), t.b * smoothstep(0.0, 0.04, d.y) * mix(mix(0.72, 0.96, uMood), mix(0.10, 0.08, uMood), smoothstep(mix(0.10, 0.16, uMood), mix(0.34, 0.42, uMood), d.y)));
  gl_FragColor = vec4(c, 1.0);
}`;

export function loadClouds(url: string): Promise<Texture> {
  return loadTexture(url).then((texture) => {
    texture.colorSpace = LinearSRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
    return texture;
  }).catch(() => {
    // Sans le fichier, le ciel est clair : jamais une page noire pour un détail.
    const clear = new DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    clear.needsUpdate = true;
    return clear;
  });
}

export interface BakedSky {
  readonly texture: CubeTexture;
  dispose(): void;
}

/** Couleurs au-delà de 1 sur quatre octets au lieu de huit, là où la carte graphique sait y dessiner. Le tramage cache l'écart. */
export const brightFormat = (renderer: WebGLRenderer) => (renderer.extensions.has('EXT_color_buffer_float') ? { format: RGBFormat, type: UnsignedInt101111Type } as const : { format: RGBAFormat, type: HalfFloatType } as const);

export function bakeSky(renderer: WebGLRenderer, clouds: Texture, size: number): BakedSky {
  const target = new WebGLCubeRenderTarget(size, { ...brightFormat(renderer), depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const geometry = new SphereGeometry(10, 32, 16);
  const material = new ShaderMaterial({
    side: BackSide,
    depthTest: false,
    uniforms: { uMoon: { value: MOON_DIR }, uMood: MOOD, uCalm: CALM, uClouds: { value: clouds } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: SKY_FRAGMENT,
  });
  const scene = new Scene();
  scene.add(new Mesh(geometry, material));
  new CubeCamera(0.1, 100, target).update(renderer, scene);
  geometry.dispose();
  material.dispose();
  return { texture: target.texture as unknown as CubeTexture, dispose: () => target.dispose() };
}
