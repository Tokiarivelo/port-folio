/**
 * Les rameaux du récit : celui que la caméra poursuit, un par fleur racontée. Il part de la branche, avance sous l'œil, déroule ses jeunes
 * feuilles et porte la fleur. Dans la couronne adulte, les fleurs sont posées juste au-dessus des feuilles, sans bois visible : une fois le
 * feuillage refermé, il s'efface.
 */
import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardMaterial, type Vector3 } from 'three';
import { LIFE_GLSL, type LifeUniforms } from '../life.glsl';
import type { Rgb } from '../looks';
import type { View } from './view';

const ROWS = 26;
const SIDES = 7;
/** Place des feuilles le long du rameau, une à gauche, une à droite. */
const LEAVES = [0.14, 0.24, 0.34, 0.43, 0.52, 0.60, 0.68, 0.75, 0.82, 0.88];

export interface SprigsView extends View {
  /** Le rameau `k` : départ et cap sur la branche, arrivée et cap de la fleur ; `reach` : part déjà sortie ; `size` : échelle, 0 pour l'effacer. */
  lay(k: number, from: Vector3, heading: Vector3, to: Vector3, facing: Vector3, reach: number, size: number): void;
}

/** Le bout du rameau, là où vise la caméra. Même courbe que `wtRoad`, plus bas. */
export function tipAt(from: Vector3, heading: Vector3, to: Vector3, facing: Vector3, reach: number, out: Vector3): Vector3 {
  const s = reach;
  const far = from.distanceTo(to);
  const enter = far * (s ** 3 - 2 * s ** 2 + s);
  const leave = far * (s ** 3 - s ** 2);
  return out.lerpVectors(from, to, 3 * s ** 2 - 2 * s ** 3).addScaledVector(heading, enter).addScaledVector(facing, leave);
}

function sprigGeometry(): InstancedBufferGeometry {
  const position: number[] = []; // bois : x, z sur le tour, y le long ; feuille : x en travers, y le long
  const blade: number[] = []; // place sur le rameau, cap autour ; place -1 : du bois
  const index: number[] = [];
  for (let i = 0; i <= ROWS; i += 1) {
    for (let k = 0; k <= SIDES; k += 1) {
      const a = (k / SIDES) * Math.PI * 2;
      position.push(Math.cos(a), i / ROWS, Math.sin(a));
      blade.push(-1, 0);
      const at = i * (SIDES + 1) + k;
      if (i < ROWS && k < SIDES) index.push(at, at + SIDES + 1, at + 1, at + 1, at + SIDES + 1, at + SIDES + 2);
    }
  }
  LEAVES.forEach((place, n) => {
    const base = position.length / 3;
    for (let i = 0; i <= 5; i += 1) {
      const wide = 0.24 * Math.sin(Math.PI * (i / 5) ** 0.75);
      for (const side of [-1, 0, 1]) {
        position.push(side * wide, i / 5, Math.abs(side));
        blade.push(place, n * 2.4);
        const at = base + i * 3 + side + 1;
        if (i < 5 && side < 1) index.push(at, at + 1, at + 3, at + 1, at + 4, at + 3);
      }
    }
  });
  const geometry = new InstancedBufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  geometry.setAttribute('blade', new BufferAttribute(new Float32Array(blade), 2));
  geometry.setIndex(index);
  return geometry;
}

export function createSprigs(count: number, [red, green, blue]: Rgb): SprigsView {
  const life: LifeUniforms = { uGrowth: { value: 1 }, uTime: { value: 0 } };
  const geometry = sprigGeometry();
  geometry.instanceCount = count;
  // Départ et part sortie, cap, arrivée et échelle, cap de la fleur.
  const road = new InstancedBufferAttribute(new Float32Array(count * 16), 16).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  geometry.setAttribute('road', road);
  const material = new MeshStandardMaterial({ roughness: 0.75, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life);
    shader.vertexShader = `${LIFE_GLSL}attribute mat4 road; attribute vec2 blade; varying vec3 vSprig;
vec3 wtRoad(float s) {
  float s2 = s * s, s3 = s2 * s, far = distance(road[0].xyz, road[2].xyz);
  return road[0].xyz * (2.0 * s3 - 3.0 * s2 + 1.0) + road[1].xyz * far * (s3 - 2.0 * s2 + s) + road[2].xyz * (3.0 * s2 - 2.0 * s3) + road[3].xyz * far * (s3 - s2);
}
${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', `
float wtReach = road[0].w, wtSize = road[2].w, wtS = (blade.x < 0.0 ? position.y : blade.x) * (blade.x < 0.0 ? wtReach : 1.0);
vec3 wtAt = wtRoad(wtS), wtGo = normalize(wtRoad(wtS + 0.02) - wtRoad(wtS - 0.02) + 1e-5), wtU = normalize(cross(wtGo, vec3(0.31, 0.12, 0.94))), wtV = cross(wtU, wtGo);
vec3 objectNormal, wtOff; float wtLeft = wtReach - wtS;
if (blade.x < 0.0) {
  objectNormal = wtU * position.x + wtV * position.z;
  wtOff = objectNormal * mix(0.075, 0.020, wtS) * sqrt(clamp(wtLeft / 0.10, 0.0, 1.0)) * step(0.001, wtReach);
  vSprig = vec3(smoothstep(0.35, 0.0, wtLeft), 0.0, 0.0);
} else {
  float wtOpen = smoothstep(0.0, 0.30, wtLeft); // la feuille se déplie une fois la pointe passée
  vec3 wtDir = normalize(wtU * cos(blade.y) + wtV * sin(blade.y) + vec3(0.0, 0.25, 0.0) + wtGo * mix(3.0, 0.65, wtOpen)), wtSide = normalize(cross(wtDir, wtGo));
  objectNormal = cross(wtSide, wtDir);
  wtOff = (wtDir * position.y + wtSide * position.x * mix(0.35, 1.0, wtOpen) + objectNormal * (0.10 * position.z - 0.16 * position.y * position.y)) * mix(0.52, 0.34, blade.x) * wtOpen;
  vSprig = vec3(0.0, 1.0, position.y * 0.6 + 0.4 * (1.0 - position.z));
}`)
      .replace('#include <begin_vertex>', 'vec3 transformed = wtAt + wtOff * wtSize + wtWind(road[2].xyz, 0.999) * 1.15 * wtS * wtS;');
    shader.fragmentShader = `varying vec3 vSprig;\n${shader.fragmentShader}`.replace('#include <color_fragment>', `
// Vert tendre : la seule couleur de l'image qui dise « ça pousse », au milieu d'un feuillage bleu.
vec3 wtYoung = mix(vec3(0.016, 0.105, 0.070), vec3(0.075, 0.290, 0.130), vSprig.z);
diffuseColor.rgb = mix(mix(vec3(${[red * 0.17, green * 0.12, blue * 0.09].map((c) => c.toFixed(3)).join()}), vec3(0.06, 0.20, 0.09), vSprig.x), wtYoung, vSprig.y);`);
  };
  material.customProgramCacheKey = () => `wt-rameau-${red}`;
  const object = new Mesh(geometry, material);
  object.frustumCulled = false;
  object.visible = false;
  return {
    object,
    update: (time) => { life.uTime.value = time; },
    lay: (k, from, heading, to, facing, reach, size) => {
      const at = k * 16;
      from.toArray(road.array, at);
      heading.toArray(road.array, at + 4);
      to.toArray(road.array, at + 8);
      facing.toArray(road.array, at + 12);
      road.array[at + 3] = reach;
      road.array[at + 11] = size;
      road.needsUpdate = true;
      object.visible = size > 0;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
