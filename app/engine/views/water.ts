/**
 * Le lac : un miroir cassé par des vagues de vent, avec la route de la lune. Vagues de Melodiscape (`water-material.ts`, MIT) :
 * une vague plus fine qu'un pixel n'est pas dessinée mais comptée comme rugosité, donc le lointain ne scintille pas.
 * `mirror` > 0 : reflet planaire (l'île, la graine, plus tard l'arbre) ; 0 : le ciel précalculé seulement.
 * Près de la rive, l'eau laisse voir le fond (`shallows.ts`) : pierres et racines immergées, là où on regarde de haut.
 */
import { CircleGeometry, Matrix4, Mesh, ShaderMaterial, Vector2, Vector3, type CubeTexture, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { HORIZON_GLSL, CALM, MOOD, MOON_COLOR, MOON_DIR, NOISE, READ_NOISE_GLSL } from '../air';
import type { TierSettings } from '../quality';
import { FLOOR_REACH, floorMap, RIPPLE } from '../shallows';
import { MIRROR_ONLY, NOT_MIRRORED, type View } from './view';

const vertexShader = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vMirror; varying vec3 vAt;
void main() { vMirror = textureMatrix * vec4(position, 1.0); vec4 at = modelMatrix * vec4(position, 1.0); vAt = at.xyz; gl_Position = projectionMatrix * viewMatrix * at; }`;

const fragment = (octaves: number, planar: boolean): string => /* glsl */ `
${READ_NOISE_GLSL}
uniform samplerCube uSky; uniform sampler2D tDiffuse, uFloor; uniform vec3 uMoon, uMoonColor, uGlow, color; uniform float uTime;
varying vec4 vMirror; varying vec3 vAt;
${HORIZON_GLSL}
vec3 waves(vec2 at, float t) { // pente, puis pentes trop fines pour être dessinées
  vec3 o = vec3(0.0); float size = 9.0, slope = 0.024, turn = 0.5;
  float gust = 0.35 + 1.1 * wtNoise(at / 34.0 + t * 0.03);
  for (int k = 0; k < ${octaves}; k++) {
    float s = sin(turn), c = cos(turn); mat2 m = mat2(c, s, -s, c);
    vec2 q = m * at / size * vec2(1.0, 0.45); q.x += t * 0.32 / sqrt(size);
    float w = length(fwidth(q)), seen = 1.0 - smoothstep(0.3, 0.9, w), k2 = slope * (k > 1 ? gust : 1.0);
    vec3 n = wtSlope(q);
    o.xy += (n.xy * vec2(1.0, 0.45)) * m * k2 * seen; o.z += k2 * k2 * (1.0 - seen) * 1.4;
    size *= 0.46; slope *= 1.05; turn += 1.13;
  }
  return o;
}
void main() {
  vec3 view = normalize(vAt - cameraPosition);
  float away = distance(vAt, cameraPosition);
  vec3 w = waves(vAt.xz, uTime);
  vec3 n = normalize(vec3(-w.x, 1.0, -w.y));
  float graze = max(dot(n, -view), 0.02);
  float fresnel = 0.03 + 0.97 * pow(1.0 - graze, 5.0) / (1.0 + 6.0 * w.z);
  vec3 bounce = reflect(view, n); bounce.y = abs(bounce.y) + w.z * 0.9;
${planar ? `
  vec2 uv = vMirror.xy / vMirror.w, bend = w.xy * vec2(0.55, 1.5) / (1.0 + away * 0.012);
  float draw = 0.004 + 0.02 * smoothstep(20.0, 160.0, away); // le reflet s'étire vers le bas avec la distance
  vec3 mirror = texture2D(tDiffuse, uv + bend).rgb * 0.5
    + texture2D(tDiffuse, uv + bend * 1.6 + vec2(0.0, draw)).rgb * 0.3 + texture2D(tDiffuse, uv + bend * 0.5 - vec2(0.0, draw)).rgb * 0.2;` : `
  vec3 mirror = textureLod(uSky, normalize(bounce), 1.0 + w.z * 40.0).rgb;`}
  vec3 deep = mix(vec3(0.0018, 0.0062, 0.0088), vec3(0.0030, 0.0120, 0.0135), clamp(0.5 + w.x * 9.0, 0.0, 1.0));
  deep *= 1.0 + 1.2 * uCalm; // rien d'autre n'éclaire ce lac-là : ni lune, ni aurores
  float shine = clamp(fresnel, 0.0, 1.0);
  // Ce que le fond garde du pixel ; le reste, reflet et eau profonde, passe par-dessus.
  // Vue en biais, l'eau est plus longue à traverser : le fond s'éteint avant l'horizon.
  float slant = max(normalize(cameraPosition - vAt).y, 0.03);
  float clear = pow(max(texture2D(uFloor, vAt.xz / ${(FLOOR_REACH * 2).toFixed(1)} + 0.5).r, 1e-4), max(0.55 / slant, 0.8)) * (1.0 - shine);
  vec3 c = (mirror * shine + deep * (1.0 - shine - clear)) / max(1.0 - clear, 0.05);
  // La route de la lune : combien de petits miroirs la regardent.
  vec3 h = normalize(uMoon - view);
  vec2 lean = h.xz / h.y - vec2(-w.x, -w.y);
  float spread = 0.0032 + w.z * 1.6;
  float glint = exp(-dot(lean, lean) / spread) / spread * 0.0075;
  float spark = wtNoise(vAt.xz * vec2(2.2, 7.0) + vec2(uTime * 0.6, -uTime * 0.9));
  glint *= mix(0.25 + 1.5 * smoothstep(0.35, 0.85, spark), 1.0, smoothstep(30.0, 90.0, away));
  c += uMoonColor * min(glint, 1.9) * (0.12 + fresnel);
${planar ? '' : `
  // Sans reflet planaire, la graine pose quand même sa traînée d'or.
  vec3 g = normalize(normalize(uGlow - vAt) - view);
  vec2 lean2 = g.xz / g.y - vec2(-w.x, -w.y);
  c += vec3(1.0, 0.52, 0.16) * exp(-dot(lean2, lean2) / 0.004) * 0.5 / (1.0 + 0.02 * dot(uGlow - vAt, uGlow - vAt));`}
  c = mix(c, wtHorizon(view, 0.05), (1.0 - exp(-pow(away / 420.0, 1.6))) * 0.9);
  gl_FragColor = vec4(c, 1.0 - clear);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface WaterView extends View {
  resize(width: number, height: number): void;
  /** Où se dessine le reflet : les shaders qui s'y voient se compilent aussi pour cette sortie. */
  readonly mirror: WebGLRenderTarget | null;
}

export function createWater(sky: CubeTexture, glowAt: Vector3, tier: TierSettings, renderer: WebGLRenderer, level: number, moon: number): WaterView {
  const planar = tier.mirror > 0;
  const time = { value: 0 };
  const floor = floorMap(level);
  const geometry = new CircleGeometry(900, 64);
  const shader = {
    name: `wt-lac-${tier.waveOctaves}-${planar}`,
    uniforms: { tDiffuse: { value: null }, color: { value: null }, textureMatrix: { value: null } },
    vertexShader,
    fragmentShader: fragment(tier.waveOctaves, planar),
  };
  const mesh = planar
    ? new Reflector(geometry, { shader, textureWidth: 512, textureHeight: 512, multisample: 0, clipBias: 0.002 })
    : new Mesh(geometry, new ShaderMaterial(shader));
  const material = mesh.material as ShaderMaterial;
  if (!planar) material.uniforms.textureMatrix!.value = new Matrix4();
  Object.assign(material.uniforms, {
    uNoise: NOISE, uFloor: { value: floor }, uSky: { value: sky }, uMoon: { value: MOON_DIR }, uMood: MOOD, uCalm: CALM, uMoonColor: { value: new Vector3(...MOON_COLOR).multiplyScalar(moon) }, uGlow: { value: glowAt }, uTime: time,
  });
  material.transparent = true;
  material.depthWrite = true;
  mesh.renderOrder = -10; // avant tout ce qui est transparent : lucioles, brume, halos
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = level;
  mesh.frustumCulled = false;
  if (mesh instanceof Reflector) {
    const cameraOf = mesh.getReflectionCamera.bind(mesh);
    mesh.getReflectionCamera = (camera) => {
      const mirrored = cameraOf(camera);
      mirrored.layers.disable(NOT_MIRRORED);
      mirrored.layers.enable(MIRROR_ONLY);
      return mirrored;
    };
  }
  const size = new Vector2();
  return {
    object: mesh,
    mirror: mesh instanceof Reflector ? mesh.getRenderTarget() : null,
    update: (now) => { time.value = RIPPLE.value = now; },
    resize: () => {
      if (!(mesh instanceof Reflector)) return;
      renderer.getDrawingBufferSize(size).multiplyScalar(tier.mirror).floor();
      mesh.getRenderTarget().setSize(Math.max(1, size.x), Math.max(1, size.y));
    },
    dispose: () => {
      if (mesh instanceof Reflector) mesh.dispose();
      else material.dispose();
      geometry.dispose();
      floor.dispose();
    },
  };
}
