/**
 * L'air de la nuit : UN seul ciel pour tout. Il est calculé une fois dans une cubemap, puis le fond, les reflets du lac,
 * la brume des collines et la lumière ambiante la relisent : un pixel de ciel coûte une lecture de texture, pas un shader.
 * Adapté de Melodiscape (`xr/lighting/air.ts`, MIT). Couleurs linéaires.
 */
import {
  BackSide, CubeCamera, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, LinearSRGBColorSpace, Mesh, RepeatWrapping,
  Scene, ShaderMaterial, SphereGeometry, TextureLoader, Vector3, WebGLCubeRenderTarget, DataTexture,
  type CubeTexture, type Texture, type WebGLRenderer,
} from 'three';

/** Vers la lune : derrière la future couronne, un peu à droite, pour l'éclairer à contre-jour et poser sa route sur le lac. */
export const MOON_DIR = new Vector3(0.13, 0.31, -1).normalize();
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

/** Un demi-pas de bruit avant la quantification : sans lui, un dégradé de nuit montre des bandes. */
export const DITHER_GLSL = /* glsl */ `
vec3 wtDither(vec3 c) { return c + (wtHash(gl_FragCoord.xy) - 0.5) * 0.009 * pow(max(c, vec3(0.0015)), vec3(0.58)); }
`;

/** Le bas du ciel dans une direction, sans nuages : ce dans quoi fondent les collines et l'eau lointaine. Exige `uMoon`. */
export const HORIZON_GLSL = /* glsl */ `
vec3 wtHorizon(vec3 d, float h) {
  float side = dot(normalize(d.xz + 1e-5), normalize(uMoon.xz)) * 0.5 + 0.5;
  vec3 low = mix(vec3(0.030, 0.026, 0.066), vec3(0.030, 0.076, 0.128), smoothstep(0.1, 0.9, side));
  return mix(low, vec3(0.0030, 0.0072, 0.0210), 1.0 - exp(-h * 3.1)) + vec3(0.055, 0.105, 0.150) * pow(side, 5.0) * exp(-h * 6.0);
}
`;

/**
 * Sortie des matériaux additifs. Le rendu direct additionne en sRGB, le post-traitement en linéaire : la pente de la courbe
 * près du noir corrige le premier, donc un halo garde sa couleur et sa taille sur tous les paliers.
 */
export const ADDITIVE_OUTPUT_GLSL = /* glsl */ `
gl_FragColor.rgb *= (linearToOutputTexel(vec4(0.061)).r - linearToOutputTexel(vec4(0.059)).r) / 0.002;
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 uMoon;
${HORIZON_GLSL}
uniform sampler2D uClouds;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = max(d.y, 0.0), mu = max(dot(d, uMoon), 0.0);
  vec3 c = wtHorizon(d, h);
  c += vec3(0.30, 0.42, 0.58) * (0.10 * pow(mu, 10.0) + 0.30 * pow(mu, 70.0) + 0.55 * pow(mu, 700.0));
  // Nuages précalculés : rouge = lumière de la lune, vert = lumière du ciel, bleu = ce qu'ils cachent.
  float a = atan(d.z, d.x) - atan(uMoon.z, uMoon.x);
  vec3 t = texture2D(uClouds, vec2(a / 6.2831853 - 0.25, pow(clamp(d.y, 0.0008, 0.9995), 0.6))).rgb;
  vec3 cloud = vec3(0.150, 0.200, 0.290) * t.r * t.r * 2.5 + vec3(0.013, 0.021, 0.042) * t.g;
  cloud += vec3(0.20, 0.27, 0.36) * pow(mu, 24.0) * t.r;
  c = mix(c, mix(cloud, c, exp(-h * 11.0) * 0.8), t.b * smoothstep(0.0, 0.04, d.y));
  gl_FragColor = vec4(c, 1.0);
}`;

export function loadClouds(url: string): Promise<Texture> {
  return new TextureLoader().loadAsync(url).then((texture) => {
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

export function bakeSky(renderer: WebGLRenderer, clouds: Texture, size: number): BakedSky {
  const target = new WebGLCubeRenderTarget(size, { type: HalfFloatType, generateMipmaps: true, minFilter: LinearMipmapLinearFilter });
  const geometry = new SphereGeometry(10, 32, 16);
  const material = new ShaderMaterial({
    side: BackSide,
    depthTest: false,
    uniforms: { uMoon: { value: MOON_DIR }, uClouds: { value: clouds } },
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
