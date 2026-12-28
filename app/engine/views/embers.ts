/** Les braises de la couronne et les pétales qui s'en détachent. Un appel de dessin chacun ; tout le mouvement est dans les shaders. */
import {
  AdditiveBlending, BufferAttribute, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points,
  ShaderMaterial, Vector3, type BufferGeometry, type Camera, type WebGLRenderer,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL } from '../air';
import { WORLD_SEED } from '../island';
import { LIFE_GLSL, SIGHT_GLSL, type LifeUniforms, type SightUniforms } from '../life.glsl';
import type { Look } from '../looks';
import { stream, uniform } from '../prng';
import type { TreeModel } from './tree';

const PETALS = 150;
/** Contour ovale, plus large vers le bout, creusé en cuillère. */
const PETAL = Array.from({ length: 11 }, (_, i) => {
  const a = (i / 11) * Math.PI * 2 - Math.PI / 2;
  return [Math.cos(a) * (0.52 + 0.14 * Math.sin(a)), Math.sin(a), 0.22 * Math.cos(a) ** 2];
}).flat();

function embers(model: TreeModel, look: Look, life: LifeUniforms, sight: SightUniforms): Points<BufferGeometry, ShaderMaterial> {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...life, ...sight, uScale: { value: 1 }, uWarm: { value: look.embers }, uFine: { value: look.calm ? 1 : 0 } },
    vertexShader: `${LIFE_GLSL}${SIGHT_GLSL}uniform float uScale, uWarm, uFine; attribute vec4 grow; varying vec3 vColor;
void main() {
  // L'échelle du nœud porte sur la position ; le vent, lui, est en mètres.
  vec4 at = modelMatrix * vec4(position, 1.0);
  at.xyz += wtWind(at.xyz, grow.x);
  float beat = 0.72 + 0.28 * sin(uTime * (0.7 + grow.z) + grow.z * 40.0);
  float lit = smoothstep(0.0, 0.06, uGrowth - 0.92 - 0.02 * grow.z);
  vColor = mix(vec3(1.0, 0.42, 0.13), vec3(1.0, 0.72, 0.36), grow.z) * beat * lit * (0.65 + 0.7 * grow.y) * uWarm * wtSight(at.xyz, 0.7, 1.2);
  vec4 view = viewMatrix * at;
  gl_Position = projectionMatrix * view;
  // Essaim : un point passe devant les feuilles à moins d'un mètre de lui, comme s'il voletait autour du bouquet.
  vec4 ahead = projectionMatrix * (view + vec4(0.0, 0.0, min(1.1, -view.z * 0.2), 0.0));
  if (uFine > 0.5) gl_Position.z = ahead.z * gl_Position.w / ahead.w;
  gl_PointSize = clamp(uScale * mix(0.34 + 0.52 * grow.y, 0.24 + 1.00 * grow.y, uFine) / -view.z, 2.5, 90.0);
}`,
    fragmentShader: `uniform float uFine; varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float body = smoothstep(mix(0.16, 0.27, uFine), mix(0.05, 0.06, uFine), r) * mix(3.4, 1.35, uFine) + pow(max(1.0 - r, 0.0), 3.0) * mix(0.46, 0.62, uFine);
  gl_FragColor = vec4(vColor * body, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  });
  const points = new Points(model.lights, material);
  points.scale.setScalar(model.scale);
  points.frustumCulled = false;
  points.onBeforeRender = (renderer: WebGLRenderer, _scene, camera: Camera) => {
    const height = renderer.getRenderTarget()?.height ?? renderer.domElement.height;
    material.uniforms.uScale!.value = height * camera.projectionMatrix.elements[5]! * 0.5;
    material.uniformsNeedUpdate = true;
  };
  return points;
}

/** Chaque pétale recommence sa chute sans fin ; sa place ne dépend que de l'heure. */
function petals(model: TreeModel, look: Look, life: LifeUniforms): Mesh<InstancedBufferGeometry, ShaderMaterial> {
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(PETAL), 3));
  geometry.setIndex(Array.from({ length: PETAL.length / 3 - 2 }, (_, i) => [0, i + 1, i + 2]).flat());
  const rng = stream(WORLD_SEED, 'petales');
  const at = model.leaves.getAttribute('position');
  const root = new Float32Array(PETALS * 3);
  const fall = new Float32Array(PETALS * 4); // départ, durée, taille, teinte
  for (let i = 0; i < PETALS; i += 1) {
    const from = Math.floor(rng() * at.count);
    root.set([at.getX(from) * model.scale, at.getY(from) * model.scale, at.getZ(from) * model.scale], i * 3);
    fall.set([rng() * 40, uniform(rng, 14, 26), uniform(rng, 0.055, 0.12), rng()], i * 4);
  }
  geometry.setAttribute('root', new InstancedBufferAttribute(root, 3)).setAttribute('look', new InstancedBufferAttribute(fall, 4));
  geometry.instanceCount = PETALS;
  const mesh = new Mesh(geometry, new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...life, uFrom: { value: new Vector3(...look.petals[0]) }, uTo: { value: new Vector3(...look.petals[1]) } },
    vertexShader: `uniform float uTime, uGrowth; uniform vec3 uFrom, uTo; attribute vec3 root; attribute vec4 look; varying vec3 vColor;
void main() {
  float s = fract((uTime + look.x) / look.y), t = s * look.y;
  vec3 at = root + vec3(0.42 * t + sin(t * 0.9 + look.x) * 0.7, 0.0, 0.10 * t + cos(t * 0.7 + look.x) * 0.6);
  at.y = mix(root.y, ${((look.lake ?? 0) + 0.04).toFixed(2)}, s);
  float a = t * 1.7 + look.x, b = t * 1.1 + look.w * 6.0;
  vec3 p = position * look.z * smoothstep(0.0, 0.06, s) * smoothstep(1.0, 0.96, s) * smoothstep(0.96, 1.0, uGrowth);
  p = vec3(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a), p.z);
  p = vec3(p.x, p.y * cos(b) - p.z * sin(b), p.y * sin(b) + p.z * cos(b));
  vColor = mix(uFrom, uTo, look.w) * (0.35 + 0.4 * abs(sin(b)));
  gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0);
}`,
    fragmentShader: `varying vec3 vColor; void main() { gl_FragColor = vec4(vColor, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

export function createEmbers(model: TreeModel, look: Look, life: LifeUniforms, sight: SightUniforms): { object: Group; dispose(): void } {
  const lights = embers(model, look, life, sight);
  const fall = petals(model, look, life);
  return {
    object: new Group().add(lights, fall),
    dispose: () => {
      for (const { geometry, material } of [lights, fall]) {
        geometry.dispose();
        material.dispose();
      }
    },
  };
}
