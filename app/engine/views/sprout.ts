/**
 * La plantule. Elle sort de la noix en crosse, se redresse, ouvre ses deux cotylédons, puis déroule ses feuilles paire après paire
 * depuis le bourgeon. Sa forme à chaque instant vient de `timeline.ts` ; ici, on la dessine.
 * Ensuite, sa tige suit la ligne du tronc (`growth.ts`) : c'est elle qui se lignifie, et l'arbre s'ouvre dans son bourgeon.
 */
import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, Vector3,
} from 'three';
import { groundHeight } from '../island';
import { pairAt, smooth, SPROUT_PAIRS, stemAt, type SproutLeaf, type StoryFrame } from '../timeline';
import type { View } from './view';

export interface SproutView extends View {
  /** Pose la plantule pour cet instant du récit. `spine` : la ligne du tronc (x, y, z par point), dès que le bois existe. */
  tell(frame: StoryFrame, spine: Float32Array | null): void;
  /** Un point de la tige à cet instant, `down` mètres sous le bourgeon. */
  stem(down: number, out: Vector3): void;
}

/** La noix brûle à un mètre : sans frein, la plantule serait jaune et brûlée au lieu d'être verte. */
const SHADE_GLSL = '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vec3(0.30, 0.52, 0.62); reflectedLight.directSpecular *= 0.35;';
/** Longueur de tige prise dans la crosse, en mètres. */
const HOOK = 0.56;
const RINGS = 40;
const SIDES = 10;
const FOOT = groundHeight(0, 0) - 0.12;
/** Fin de l'histoire de la plantule, en secondes depuis la fente. */
const GONE = 9.5;
/** Secondes où la tige rejoint la ligne du tronc. À la première, les deux ont la même longueur. */
const JOIN = [4.0, 5.2] as const;

/** Grille d'une feuille : u en travers (-1 à 1), v de l'attache au bout (0 à 1). Le shader lui donne son contour et sa courbure. */
function leafGeometry(): BufferGeometry {
  const [across, along] = [6, 12];
  const position: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= along; j += 1) for (let i = 0; i <= across; i += 1) position.push((i / across) * 2 - 1, j / along, 0);
  for (let j = 0; j < along; j += 1) for (let i = 0; i < across; i += 1) {
    const a = j * (across + 1) + i;
    index.push(a, a + 1, a + across + 1, a + 1, a + across + 2, a + across + 1);
  }
  const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  geometry.setIndex(index);
  return geometry;
}

/** `state` : enroulement, étalement, cotylédon (1) ou feuille (0), ton. La feuille s'allonge selon +Y, sa face regarde +Z. */
const LEAF_GLSL = /* glsl */ `
attribute vec4 state; varying vec4 vState; varying vec2 vLeafAt;
uniform float uTime;
vec3 wtLeaf(vec2 q) {
  float v = q.y;
  // Contour : pétiole fin, limbe ovale en pointe ; le cotylédon est une spatule ronde.
  float blade = mix(smoothstep(0.10, 0.42, v) * pow(max(1.0 - v, 0.0), 0.62) * 0.52, pow(max(sin(3.1416 * pow(v, 1.45)), 0.0), 0.62) * 0.34, state.z);
  float wide = max(blade, 0.018 * step(v, 0.98));
  // Dans le bourgeon, le limbe s'enroule autour de sa nervure ; étalé, il garde un léger creux.
  float curl = mix(mix(0.38, 2.9, state.x), mix(0.30, 1.75, state.x), state.z); // fermés, les deux cotylédons font une fève
  float a = q.x * curl;
  vec3 p = vec3(sin(a) / curl * wide, v, (1.0 - cos(a)) / curl * wide);
  p.z += 0.016 * (1.0 - state.x) * sin(v * 19.0 + q.x * 2.0) * abs(q.x) * (1.0 - state.z); // bord à peine ondulé
  // La nervure s'arque : le bout retombe quand la feuille est étalée et vole un peu au vent.
  float bend = mix(0.10, 0.95, state.y) * (1.0 - 0.5 * state.z) + 0.05 * sin(uTime * 1.3 + state.w * 6.28);
  bend = mix(bend, -0.85, state.z * state.x); // bombés, face contre face
  bend = (bend < 0.0 ? -1.0 : 1.0) * max(abs(bend), 0.02);
  float t = bend * v;
  float c = cos(t), s = sin(t);
  float arc = 1.0 / bend;
  return vec3(p.x, arc * s + p.z * s, -arc * (1.0 - c) + p.z * c);
}
`;

function leafMaterial(time: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.52, side: DoubleSide, envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `${LEAF_GLSL}\n${shader.vertexShader}`
      .replace('#include <beginnormal_vertex>', `
vec3 wtHere = wtLeaf(position.xy);
vec2 wtIn = vec2(position.x > 0.9 ? -0.05 : 0.05, position.y > 0.95 ? -0.04 : 0.04);
vec3 objectNormal = normalize(cross((wtLeaf(position.xy + vec2(wtIn.x, 0.0)) - wtHere) * sign(wtIn.x) + vec3(1e-5, 0.0, 0.0), (wtLeaf(position.xy + vec2(0.0, wtIn.y)) - wtHere) * sign(wtIn.y)) + vec3(0.0, 0.0, 1e-6));`)
      .replace('#include <begin_vertex>', 'vec3 transformed = wtHere; vState = state; vLeafAt = position.xy;');
    shader.fragmentShader = `varying vec4 vState; varying vec2 vLeafAt;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', `
float wtMid = abs(vLeafAt.x), wtUp = vLeafAt.y;
// Nervures : la principale, et des secondaires qui montent vers le bord. Leur largeur ne descend jamais sous le pixel.
float wtSoft = fwidth(wtUp) * 7.0 + 0.06, wtRib = abs(fract((wtUp - wtMid * 0.30) * 7.0) - 0.5);
float wtVein = max(smoothstep(0.07 + fwidth(vLeafAt.x), 0.02, wtMid), 0.55 * smoothstep(wtSoft + 0.05, 0.02, wtRib) * smoothstep(1.0, 0.6, wtMid)) * (1.0 - 0.75 * vState.z);
vec3 wtOld = mix(vec3(0.020, 0.110, 0.040), vec3(0.014, 0.085, 0.052), vState.w), wtNew = vec3(0.052, 0.170, 0.036);
vec3 wtSkin = mix(wtOld, wtNew, max(vState.x, 0.55 * vState.z)); // jaune-vert au sortir du bourgeon
diffuseColor.rgb = mix(wtSkin * (0.80 + 0.35 * wtUp), wtSkin * 1.5 + 0.02, wtVein * 0.75) * mix(0.72, 1.0, smoothstep(0.0, 0.25, wtUp));
if (!gl_FrontFacing) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.4))), 0.30) * 1.15; // le dessous est plus pâle`)
      .replace('#include <lights_fragment_end>', SHADE_GLSL)
      // La lumière d'or passe à travers le limbe : c'est elle qui rend une jeune feuille vivante.
      .replace('#include <emissivemap_fragment>', `
totalEmissiveRadiance += diffuseColor.rgb * vec3(0.75, 1.10, 0.60) * (0.55 + 0.22 * vState.x) * (1.0 - 0.45 * wtVein);`);
  };
  material.customProgramCacheKey = () => 'wt-plantule-feuille';
  return material;
}

function stemMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ roughness: 0.55, envMapIntensity: 0.7 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `varying float vRise;\nattribute float rise;\n${shader.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = rise;');
    // Rougeâtre au collet, vert pâle vers le bourgeon, comme un jeune chêne.
    shader.fragmentShader = `varying float vRise;\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', 'diffuseColor.rgb = mix(vec3(0.062, 0.050, 0.030), vec3(0.042, 0.125, 0.040), smoothstep(0.10, 0.80, vRise));')
      .replace('#include <lights_fragment_end>', SHADE_GLSL)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(0.75, 1.0, 0.5) * 0.35;');
  };
  material.customProgramCacheKey = () => 'wt-plantule-tige';
  return material;
}

/** Rapproche une ligne d'une autre (`toward`, x, y, z par point), à égale part de leurs longueurs. */
function follow(line: Float32Array, toward: Float32Array, amount: number): void {
  const last = toward.length / 3 - 1;
  const leg = (k: number): number => Math.hypot(toward[k * 3 + 3]! - toward[k * 3]!, toward[k * 3 + 4]! - toward[k * 3 + 1]!, toward[k * 3 + 5]! - toward[k * 3 + 2]!);
  let total = 0;
  for (let k = 0; k < last; k += 1) total += leg(k);
  let k = 0;
  let passed = 0;
  for (let j = 0; j < RINGS; j += 1) {
    const want = (total * j) / (RINGS - 1);
    while (k < last - 1 && passed + leg(k) < want) { passed += leg(k); k += 1; }
    const part = Math.min(1, (want - passed) / Math.max(leg(k), 1e-6));
    for (let c = 0; c < 3; c += 1) {
      const there = toward[k * 3 + c]! + (toward[k * 3 + 3 + c]! - toward[k * 3 + c]!) * part;
      line[j * 3 + c]! += (there - line[j * 3 + c]!) * amount;
    }
  }
}

export function createSprout(): SproutView {
  const time = { value: 0 };
  const position = new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(DynamicDrawUsage) as BufferAttribute;
  const normal = new BufferAttribute(new Float32Array(RINGS * SIDES * 3), 3).setUsage(DynamicDrawUsage) as BufferAttribute;
  const rise = new Float32Array(RINGS * SIDES).map((_, i) => Math.floor(i / SIDES) / (RINGS - 1));
  const index: number[] = [];
  for (let j = 0; j < RINGS - 1; j += 1) for (let i = 0; i < SIDES; i += 1) {
    const a = j * SIDES + i;
    const b = j * SIDES + ((i + 1) % SIDES);
    index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
  }
  const tube = new BufferGeometry().setAttribute('position', position).setAttribute('normal', normal).setAttribute('rise', new BufferAttribute(rise, 1));
  tube.setIndex(index);
  const stem = new Mesh(tube, stemMaterial());
  const leaves = new InstancedMesh(leafGeometry(), leafMaterial(time), SPROUT_PAIRS * 2);
  const state = new InstancedBufferAttribute(new Float32Array(SPROUT_PAIRS * 8), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  leaves.geometry.setAttribute('state', state);
  leaves.instanceMatrix.setUsage(DynamicDrawUsage);
  for (const mesh of [stem, leaves]) mesh.frustumCulled = false;
  const object = new Group().add(stem, leaves);

  // Rien n'est créé pendant le récit : tout se réécrit dans ces objets.
  const line = new Float32Array(RINGS * 3);
  const angles = new Float32Array(RINGS);
  const leaf: SproutLeaf = { stem: 0, size: 0, open: 0, roll: 0 };
  const matrix = new Matrix4();
  const at = new Vector3();
  const size = new Vector3();
  const tilt = new Quaternion();
  const turn = new Quaternion();
  const Z = new Vector3(0, 0, 1);
  const Y = new Vector3(0, 1, 0);
  const X = new Vector3(1, 0, 0);

  return {
    object,
    update: (now) => { time.value = now; },
    tell: ({ sprout: age }, spine) => {
      object.visible = age > 0.05 && age < GONE;
      if (!object.visible) return;
      const { length, hook, radius } = stemAt(age);
      const step = length / (RINGS - 1);
      let x = 0;
      let y = 0;
      for (let j = 0; j < RINGS; j += 1) {
        const s = j / (RINGS - 1);
        // La crosse occupe le dernier demi-mètre, serrée : elle tient entre les valves. La tige s'écarte un peu pour qu'elle passe au milieu. Ailleurs, la tige ondule à peine : rien de vivant n'est tout droit.
        const back = Math.max(0, 1 - ((1 - s) * length) / HOOK);
        const angle = hook * (3.0 * back * back * (3 - 2 * back) - 0.20 * (1 - back)) + 0.07 * Math.sin(s * 4.2 + 0.4) * (1 - hook);
        if (j) {
          x += Math.sin(angle) * step;
          y += Math.cos(angle) * step;
        }
        line[j * 3] = x;
        line[j * 3 + 1] = FOOT + y;
        line[j * 3 + 2] = 0;
      }
      if (spine) follow(line, spine, smooth((age - JOIN[0]) / (JOIN[1] - JOIN[0])));
      for (let j = 0; j < RINGS; j += 1) {
        const [low, high] = [Math.max(0, j - 1) * 3, Math.min(RINGS - 1, j + 1) * 3];
        const angle = Math.atan2(line[high]! - line[low]!, line[high + 1]! - line[low + 1]!);
        angles[j] = angle;
        const thick = radius * (1 - (0.30 + 0.28 * (1 - hook)) * (j / (RINGS - 1))) * (j === RINGS - 1 ? 0.2 : 1);
        for (let i = 0; i < SIDES; i += 1) {
          const a = (i / SIDES) * Math.PI * 2;
          const nx = Math.cos(angle) * Math.cos(a);
          const ny = -Math.sin(angle) * Math.cos(a);
          const nz = Math.sin(a);
          position.setXYZ(j * SIDES + i, line[j * 3]! + nx * thick, line[j * 3 + 1]! + ny * thick, line[j * 3 + 2]! + nz * thick);
          normal.setXYZ(j * SIDES + i, nx, ny, nz);
        }
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
      for (let pair = 0; pair < SPROUT_PAIRS; pair += 1) {
        pairAt(age, pair, leaf);
        const j = Math.min(RINGS - 1, Math.round((leaf.stem / Math.max(length, 1e-4)) * (RINGS - 1)));
        for (let side = 0; side < 2; side += 1) {
          const slot = pair * 2 + side;
          const around = pair * 1.63 + side * Math.PI + 0.35;
          const wide = pair === 0 ? 1.15 : 0.92 + 0.08 * side - 0.05 * pair;
          at.set(line[j * 3]!, line[j * 3 + 1]!, line[j * 3 + 2]!);
          // Dans le repère de la tige : autour d'elle, puis écartée d'elle.
          turn.setFromAxisAngle(Z, -angles[j]!).multiply(tilt.setFromAxisAngle(Y, around)).multiply(tilt.setFromAxisAngle(X, -((pair === 0 ? 0.30 * leaf.roll : 0.06) + leaf.open * wide)));
          size.setScalar(Math.max(leaf.size * (1 - 0.07 * side), 1e-4));
          leaves.setMatrixAt(slot, matrix.compose(at, turn, size));
          state.setXYZW(slot, leaf.roll, leaf.open, pair === 0 ? 1 : 0, (pair * 0.37 + side * 0.21) % 1);
        }
      }
      leaves.instanceMatrix.needsUpdate = true;
      state.needsUpdate = true;
    },
    stem: (down, out) => {
      let left = down;
      let j = RINGS - 1;
      out.fromArray(line, j * 3);
      while (j > 0 && left > 0) {
        at.fromArray(line, (j - 1) * 3);
        const step = out.distanceTo(at);
        out.lerp(at, Math.min(1, left / Math.max(step, 1e-5)));
        left -= step;
        j -= 1;
      }
    },
    dispose: () => {
      for (const mesh of [stem, leaves]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      leaves.dispose();
    },
  };
}
