/**
 * Les hauts-fonds : ce que devient une surface une fois sous l'eau. Terre, pierres, racines et ruines partagent ce morceau de shader,
 * donc la même eau les teinte et le même filet de lumière court sur elles.
 */
import { DataTexture, DataUtils, HalfFloatType, LinearFilter, RedFormat } from 'three';
import { groundHeight, shoreRadius } from './island';

/** Niveau du lac, heure et force des caustiques (0 : coupées par le palier). Partagés par référence, comme `MOOD`. */
export const LAKE = { value: 0 };
export const RIPPLE = { value: 0 };
export const CAUSTICS = { value: 0 };

/** Exige `wtNoise` et le varying `vAt` (mètres). */
export const SHALLOWS_GLSL = /* glsl */ `
uniform float uLake, uRipple, uCaustics; uniform float uCalm;
/** Lumière concentrée par les vagues : des crêtes de bruit qui se croisent. 0 dès que le motif serait plus fin que trois pixels. */
vec3 wtCaustics(vec3 at, float up) {
  float deep = uLake - at.y;
  if (uCaustics <= 0.0 || deep <= 0.0) return vec3(0.0);
  vec2 p = at.xz * 1.15;
  float seen = 1.0 - smoothstep(0.10, 0.34, length(fwidth(p)));
  p += 0.42 * vec2(wtNoise(p * 1.3 + uRipple * 0.31), wtNoise(p * 1.3 + 9.0 - uRipple * 0.27));
  float a = 1.0 - abs(2.0 * wtNoise(p * 1.55 + vec2(uRipple * 0.20, 3.0)) - 1.0), b = 1.0 - abs(2.0 * wtNoise(p * 2.10 - vec2(4.0, uRipple * 0.17)) - 1.0);
  float web = pow(a, 9.0) + 0.6 * pow(b, 9.0) + 1.1 * pow(a * b, 5.0);
  // Le motif est net à mi-profondeur, puis l'eau l'efface.
  float reach = smoothstep(0.02, 0.22, deep) * exp(-deep * 0.85) * max(up, 0.0);
  vec3 light = mix(vec3(0.62, 0.78, 1.0), vec3(0.26, 0.92, 1.0), uCalm) + vec3(1.0, 0.50, 0.16) * 2.4 / (1.0 + 0.035 * dot(at.xz, at.xz));
  return light * mix(0.05, web, seen) * reach * uCaustics;
}
/** L'eau boit le rouge d'abord : la terre immergée tourne au sarcelle. */
vec3 wtDrown(vec3 at) { return exp(-max(uLake - at.y, 0.0) * vec3(1.15, 0.38, 0.32)); }
`;

export const SHALLOWS_UNIFORMS = { uLake: LAKE, uRipple: RIPPLE, uCaustics: CAUSTICS };

/** Côté de la carte des fonds, et demi-largeur couverte, en mètres. */
const SIDE = 160;
export const FLOOR_REACH = 30;

/** Ce qu'on voit à travers l'eau à cet endroit : 1 sur la rive, 0 au large, où il n'y a plus de fond dessiné. Pur. */
export function clarityAt(x: number, z: number, lake: number): number {
  const reach = Math.hypot(x, z) / shoreRadius(Math.atan2(z, x));
  const deep = Math.max(0, lake - groundHeight(x, z));
  const edge = Math.min(1, Math.max(0, (1.32 - reach) / 0.3));
  return Math.exp(-deep * (lake > 0 ? 1.0 : 1.5)) * edge * edge * (3 - 2 * edge);
}

export function floorMap(lake: number): DataTexture {
  const data = new Uint16Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j += 1) for (let i = 0; i < SIDE; i += 1) {
    const at = (k: number): number => (((k + 0.5) / SIDE) * 2 - 1) * FLOOR_REACH;
    data[j * SIDE + i] = DataUtils.toHalfFloat(clarityAt(at(i), at(j), lake));
  }
  const map = new DataTexture(data, SIDE, SIDE, RedFormat, HalfFloatType);
  map.minFilter = map.magFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
