/** Porte le squelette de `growth.ts` jusqu'aux shaders : un numéro de nœud par sommet, et la place de chaque nœud dans une texture. */
import { BufferAttribute, DataTexture, FloatType, InstancedBufferAttribute, NearestFilter, RGBAFormat, Vector2, type BufferGeometry, type Vector3 } from 'three';
import { AXIS_WIDTH, carriers, createPose, leavesAt, poseAt, skeletonSteps, type Pose, type Skeleton } from '../growth';
import { groundHeight } from '../island';
import { atOnce, spread } from '../pace';
import { BONES_WIDE, type BoneUniforms } from '../life.glsl';
import type { TreeModel } from './tree';

/** Des instances de feuillage : leur géométrie, et le numéro de chacune dans `model.leaves`. */
export interface Carried {
  readonly geometry: BufferGeometry;
  readonly picked: readonly number[];
}

interface Rig {
  readonly skeleton: Skeleton;
  /** Nœud de chaque grappe du modèle. */
  readonly leaves: Uint32Array;
  /** Nœud de chaque ancrage de fleur. */
  readonly sockets: readonly number[];
}

/** `_GROW.y` est la longueur depuis le pied, divisée par ce nombre (build_tree.py). */
const ALONG = 40;
/** Un squelette par arbre chargé : changer de palier ne le recalcule pas. */
const rigs = new WeakMap<TreeModel, Rig>();

const rigOf = (model: TreeModel): Rig => rigs.get(model) ?? atOnce(rigSteps(model));

export const bonesReady = (model: TreeModel): boolean => rigs.has(model);

/** Calcule le squelette d'avance, sans figer la page : à faire avant de raconter la croissance. */
export const prepareBones = async (model: TreeModel): Promise<void> => { if (!rigs.has(model)) await spread(rigSteps(model)); };

function* rigSteps(model: TreeModel): Generator<void, Rig> {
  const parts = [model.wood, model.twigs].map((geometry) => ['position', 'spread', 'grow', 'flow'].map((key) => geometry.getAttribute(key) as BufferAttribute));
  const total = parts.reduce((sum, [position]) => sum + position!.count, 0);
  const points = new Float32Array(total * AXIS_WIDTH);
  let slot = 0;
  for (const [position, spread, grow, flow] of parts) {
    for (let i = 0; i < position!.count; i += 1, slot += AXIS_WIDTH) {
      if (i % 2048 === 2047) yield;
      points[slot] = (position!.getX(i) - spread!.getX(i)) * model.scale;
      points[slot + 1] = (position!.getY(i) - spread!.getY(i)) * model.scale;
      points[slot + 2] = (position!.getZ(i) - spread!.getZ(i)) * model.scale;
      points[slot + 3] = grow!.getX(i);
      points[slot + 4] = grow!.getY(i) * ALONG;
      points[slot + 5] = flow!.getX(i);
      points[slot + 6] = flow!.getY(i);
      points[slot + 7] = flow!.getZ(i);
    }
  }
  const skeleton = yield* skeletonSteps(points, groundHeight(0, 0));
  yield;
  const carrier = carriers(skeleton);
  const nodes = Float32Array.from(skeleton.nodeOf);
  const onWood = new BufferAttribute(nodes.slice(0, model.wood.getAttribute('position').count), 1);
  model.wood.setAttribute('bone', onWood);
  model.woodLow.setAttribute('bone', onWood); // mêmes sommets, moins de triangles
  model.twigs.setAttribute('bone', new BufferAttribute(nodes.slice(onWood.count), 1));
  yield;
  const at = model.leaves.getAttribute('position');
  const born = model.leaves.getAttribute('grow');
  const leaves = Uint32Array.from({ length: at.count }, (_, i) => carrier(at.getX(i) * model.scale, at.getY(i) * model.scale, at.getZ(i) * model.scale, born.getX(i)));
  const sockets = model.sockets.map(({ position, grow }) => carrier(position.x, position.y, position.z, grow));
  const rig = { skeleton, leaves, sockets };
  rigs.set(model, rig);
  return rig;
}

export interface Bones {
  readonly uniforms: BoneUniforms;
  /** Les instances que les rameaux emportent en s'allongeant. */
  carry(parts: readonly Carried[]): void;
  /** Place le squelette pour cet âge (0 à 1). À 1, le shader lit le modèle tel quel. */
  pose(age: number): void;
  /** La ligne du tronc à l'âge posé : x, y, z par point, du pied à la fourche. Le même tableau à chaque appel. */
  spine(): Float32Array | null;
  /** Où est un ancrage de fleur à l'âge posé : son rameau l'emporte. */
  socket(index: number, out: Vector3): void;
  dispose(): void;
}

/** Rien n'est calculé tant que l'arbre est adulte : seul le récit de la croissance paie. */
export function createBones(model: TreeModel): Bones {
  const uniforms: BoneUniforms = { uBones: { value: null }, uLeaf: { value: new Vector2(1, 1) } };
  let carried: readonly Carried[] = [];
  let pose: Pose | null = null;
  let texture: DataTexture | null = null;
  let spine: Float32Array | null = null;

  function prepare(): void {
    const { skeleton, leaves } = rigOf(model);
    const rows = Math.ceil(skeleton.count / BONES_WIDE);
    pose = createPose(skeleton, rows * BONES_WIDE);
    texture = new DataTexture(pose.data, BONES_WIDE, rows * 2, RGBAFormat, FloatType);
    texture.minFilter = texture.magFilter = NearestFilter;
    uniforms.uBones.value = texture;
    for (const { geometry, picked } of carried) geometry.setAttribute('bone', new InstancedBufferAttribute(Float32Array.from(picked, (i) => leaves[i]!), 1));
  }

  return {
    uniforms,
    carry: (parts) => { carried = parts; },
    pose: (age) => {
      const { share, size } = leavesAt(age);
      uniforms.uLeaf.value.set(share, size);
      if (age >= 1) return;
      if (!pose) prepare();
      poseAt(rigOf(model).skeleton, age, pose!);
      texture!.needsUpdate = true;
    },
    spine: () => {
      if (!pose) return null;
      const { leader } = rigOf(model).skeleton;
      spine ??= new Float32Array(leader.length * 3);
      for (let i = 0; i < leader.length; i += 1) for (let k = 0; k < 3; k += 1) spine[i * 3 + k] = pose.at[leader[i]! * 4 + k]!;
      return spine;
    },
    socket: (index, out) => {
      out.copy(model.sockets[index]!.position);
      if (!pose) return;
      const node = rigOf(model).sockets[index]! * 4;
      const { at, rest } = pose;
      const long = rest[node + 3]!;
      out.set(at[node]! + (out.x - rest[node]!) * long, at[node + 1]! + (out.y - rest[node + 1]!) * long, at[node + 2]! + (out.z - rest[node + 2]!) * long);
    },
    dispose: () => texture?.dispose(),
  };
}
