/**
 * Les rayons du récit : trois filets de lumière qui tournent autour de la branche qui pousse, derrière une étincelle de tête, et la poussière
 * d'or qu'ils laissent. Une traînée suit la branche qu'on regarde, l'autre celle qui sort au ralenti. Un seul appel de dessin pour tout.
 */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Mesh, ShaderMaterial, Vector2, Vector4, type Camera, type WebGLRenderer } from 'three';
import { ADDITIVE_OUTPUT_GLSL } from '../air';
import { WORLD_SEED } from '../island';
import { stream } from '../prng';
import { NOT_MIRRORED, type View } from './view';

/** Traînées à la fois, et points de chacune, de la tête à la queue. */
export const TRAILS = 2;
export const TRAIL = 24;
const STRANDS = 3;
const ROWS = 72;
const DUST = 34;

export interface TrailView extends View {
  /** Les points d'une traînée, de la tête à la queue : x, y, z, et le rayon du bois autour duquel tourner. À remplir avant `light`. */
  readonly points: readonly Vector4[];
  /** Éclat d'une traînée (0 : éteinte) et taille de l'arbre. */
  light(trail: number, power: number, scale: number): void;
}

export function createTrail(): TrailView {
  const rng = stream(WORLD_SEED, 'rayons');
  const position: number[] = []; // filet : place sur la traînée, côté, tour ; poussière : coin (x, y), tirage
  const kind: number[] = []; // traînée, 0 filet, 1 poussière, 2 tête ; tirage
  const index: number[] = [];
  for (let trail = 0; trail < TRAILS; trail += 1) {
    for (let strand = 0; strand < STRANDS; strand += 1) {
      const base = position.length / 3;
      for (let i = 0; i <= ROWS; i += 1) {
        for (const side of [-1, 1]) {
          position.push((i / ROWS) ** 1.25, side, strand / STRANDS);
          kind.push(trail, 0, 0);
        }
        if (i < ROWS) index.push(base + i * 2, base + i * 2 + 1, base + i * 2 + 2, base + i * 2 + 1, base + i * 2 + 3, base + i * 2 + 2);
      }
    }
    for (let grain = 0; grain <= DUST; grain += 1) {
      const base = position.length / 3;
      const draw = rng();
      for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        position.push(x, y, grain / DUST);
        kind.push(trail, grain === DUST ? 2 : 1, draw);
      }
      index.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const points = Array.from({ length: TRAILS * TRAIL }, () => new Vector4());
  const uniforms = { uTime: { value: 0 }, uTrail: { value: points }, uPower: { value: new Vector2() }, uScale: { value: new Vector2(1, 1) }, uPixel: { value: 0.001 } };
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3)).setAttribute('kind', new BufferAttribute(new Float32Array(kind), 3));
  geometry.setIndex(index);
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: 2,
    uniforms,
    vertexShader: `uniform float uTime, uPixel; uniform vec2 uPower, uScale; uniform vec4 uTrail[${TRAILS * TRAIL}]; attribute vec3 kind; varying vec3 vColor; varying vec3 vPlace;
vec4 wtTrail(float q) {
  float at = clamp(q, 0.0, 1.0) * ${(TRAIL - 1).toFixed(1)}; int i = min(int(at), ${TRAIL - 2}) + int(kind.x) * ${TRAIL};
  return mix(uTrail[i], uTrail[i + 1], at - floor(min(at, ${(TRAIL - 2).toFixed(1)})));
}
/** Un point qui tourne autour de la branche : serré à la tête, plus large et plus lent vers la queue. */
vec3 wtTurn(float q, float turn, float wide) {
  vec4 at = wtTrail(q); vec3 go = wtTrail(q - 0.06).xyz - wtTrail(q + 0.06).xyz + vec3(0.0, 1e-4, 0.0);
  vec3 u = normalize(cross(go, vec3(0.31, 0.12, 0.94))), v = normalize(cross(u, go));
  float a = turn * 6.2832 + q * 15.0 - uTime * 2.6;
  return at.xyz + (u * cos(a) + v * sin(a)) * (at.w * 1.25 + wide * sqrt(q));
}
void main() {
  float power = kind.x < 0.5 ? uPower.x : uPower.y, scale = kind.x < 0.5 ? uScale.x : uScale.y;
  vec3 gold = vec3(1.0, 0.70, 0.26), pale = vec3(1.0, 0.93, 0.74), cool = vec3(0.34, 0.80, 0.86);
  if (power <= 0.001) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  if (kind.y < 0.5) {
    float q = position.x, wide = (0.10 + 0.17 * position.z) * scale;
    vec3 at = wtTurn(q, position.z, wide), go = wtTurn(q - 0.012, position.z, wide) - wtTurn(q + 0.012, position.z, wide);
    vec3 side = cross(go, cameraPosition - at); side /= max(length(side), 1e-5);
    float want = 0.052 * scale * (1.0 - 0.6 * q) * smoothstep(-0.01, 0.05, q), least = 2.2 * uPixel * distance(at, cameraPosition), width = max(want, least);
    // Un battement qui remonte vers la tête : la lumière circule, elle ne traîne pas seulement.
    float flow = 0.62 + 0.38 * sin(q * 26.0 + uTime * 5.0 + position.z * 6.28);
    vColor = mix(mix(pale, gold, smoothstep(0.0, 0.25, q)), cool, 0.55 * smoothstep(0.45, 1.0, q)) * pow(max(1.0 - q, 0.0), 1.4) * flow * power * min(1.0, want / width * 1.4);
    vPlace = vec3(position.y, 0.0, 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.y * width, 1.0);
    return;
  }
  vec3 at; float size;
  if (kind.y > 1.5) { // la tête
    at = wtTrail(0.0).xyz; size = 0.40 * scale;
    vColor = pale * power * (0.85 + 0.15 * sin(uTime * 7.0)); vPlace = vec3(position.xy, 2.0);
  } else { // la poussière : laissée sur place par la tête, elle s'écarte, tombe un peu et s'éteint
    float life = fract(uTime * (0.30 + 0.25 * kind.z) + position.z * 7.31), q = life * 0.95;
    at = wtTurn(q, kind.z * 3.0, (0.16 + 0.55 * kind.z) * scale); at.y -= 0.35 * life * life * scale;
    size = max((0.022 + 0.030 * kind.z) * scale, 1.6 * uPixel * distance(at, cameraPosition));
    vColor = mix(gold, pale, kind.z) * power * pow(1.0 - life, 1.5) * smoothstep(0.0, 0.08, life) * (0.55 + 0.45 * sin(uTime * 9.0 + kind.z * 40.0)); vPlace = vec3(position.xy, 1.0);
  }
  vec4 view = viewMatrix * vec4(at, 1.0);
  view.xy += position.xy * size; view.z += 0.12 * scale;
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `varying vec3 vColor; varying vec3 vPlace;
void main() {
  float body;
  if (vPlace.z < 0.5) { float r = abs(vPlace.x); body = 1.5 * exp(-r * r * 16.0) + 0.34 * (1.0 - r) * (1.0 - r); }
  else { float r = length(vPlace.xy), edge = max(1.0 - r, 0.0); body = vPlace.z > 1.5 ? 2.0 * exp(-r * r * 60.0) + 0.55 * edge * edge * edge : 1.6 * exp(-r * r * 7.0) * edge; }
  gl_FragColor = vec4(vColor * body, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  });
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  object.renderOrder = 4;
  object.layers.set(NOT_MIRRORED);
  const { value: power } = uniforms.uPower;
  const { value: size } = uniforms.uScale;
  object.onBeforeRender = (renderer: WebGLRenderer, _scene, camera: Camera) => {
    uniforms.uPixel.value = 2 / ((renderer.getRenderTarget()?.height ?? renderer.domElement.height) * camera.projectionMatrix.elements[5]!);
    material.uniformsNeedUpdate = true;
  };
  return {
    object,
    points,
    update: (time) => { uniforms.uTime.value = time; },
    light: (trail, amount, scale) => {
      power.setComponent(trail, amount);
      size.setComponent(trail, scale);
      object.visible = power.x + power.y > 0.001;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
