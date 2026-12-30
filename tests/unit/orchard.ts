import { readFileSync } from 'node:fs';
import { NodeIO, type Mesh } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Line3, Quaternion, Ray, Triangle, Vector3 } from 'three';
import { LEAF_RADIUS, WOOD_RADIUS, type Blocker } from '../../app/engine/camera';
import type { Socket, TreeModel } from '../../app/engine/views/tree';

/** L'arbre tel que le site le reçoit, sans le dessiner. */
export async function loadTree(file: string): Promise<TreeModel> {
  await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const root = (await io.readBinary(readFileSync(`public/models/${file}`))).getRoot();
  const part = (name: string): BufferGeometry => {
    const primitive = (root.listMeshes().find((mesh) => mesh.getName() === name) as Mesh).listPrimitives()[0]!;
    const geometry = new BufferGeometry();
    for (const key of primitive.listSemantics()) {
      const accessor = primitive.getAttribute(key)!;
      const values = Array.from({ length: accessor.getCount() }, (_, i) => accessor.getElement(i, [])).flat();
      geometry.setAttribute(key.toLowerCase().replace(/^_/, ''), new BufferAttribute(new Float32Array(values), accessor.getElementSize()));
    }
    const corners = primitive.getIndices()?.getArray();
    if (corners) geometry.setIndex(new BufferAttribute(Uint32Array.from(corners), 1));
    return geometry;
  };
  const wood = part('WT_Tree_Wood');
  const nodes = root.listNodes();
  return {
    wood, woodLow: wood, twigs: part('WT_Tree_Twigs'), leaves: part('WT_Tree_Leaves'), lights: new BufferGeometry(),
    scale: nodes.find((node) => node.getName() === 'WT_Tree_Wood')!.getScale()[0]!,
    sockets: nodes.filter((node) => node.getName().startsWith('WT_Tree_FlowerSocket_')).map((node) => ({ position: new Vector3(...node.getTranslation()), turn: new Quaternion(...node.getRotation()), ...(node.getExtras() as Pick<Socket, 'grow' | 'place'>) })),
  };
}

/** Ce que la caméra évite dans un arbre : le bois, puis tout ce qui peut cacher une fleur. Comme `survey` (host.ts). */
export function obstacles({ wood, leaves, scale }: TreeModel): { timber: Blocker[]; blockers: Blocker[] } {
  const points = (geometry: BufferGeometry, every: number, radius: number): Blocker[] => {
    const at = geometry.getAttribute('position');
    return Array.from({ length: Math.ceil(at.count / every) }, (_, i): Blocker => [at.getX(i * every) * scale, at.getY(i * every) * scale, at.getZ(i * every) * scale, radius]);
  };
  const timber = points(wood, 9, WOOD_RADIUS);
  return { timber, blockers: [...points(leaves, 1, LEAF_RADIUS), ...timber.filter(([, y]) => y > 4)] };
}

/** Le bois, triangle par triangle, à l'échelle du site : ce qui peut passer devant une fleur ouverte. */
export function timberOf({ wood, scale }: TreeModel): Triangle[] {
  const at = wood.getAttribute('position');
  const corners = wood.getIndex()!;
  const corner = (i: number): Vector3 => new Vector3().fromBufferAttribute(at, corners.getX(i)).multiplyScalar(scale);
  return Array.from({ length: corners.count / 3 }, (_, i) => new Triangle(corner(i * 3), corner(i * 3 + 1), corner(i * 3 + 2)));
}

/** Part d'une corolle ouverte que le bois cache à l'œil, de 0 à 1 : des rayons partis d'un disque posé à son ouverture. */
export function hiddenShare(timber: readonly Triangle[], { at, out, size }: { at: Vector3; out: Vector3; size: number }, eye: Vector3): number {
  const middle = at.clone().addScaledVector(out, 0.4 * size);
  const sight = new Line3(middle, eye);
  const [near, spare] = [new Vector3(), new Vector3()];
  const close = timber.filter(({ a }) => sight.closestPointToPoint(a, true, near).distanceTo(a) < size * 1.2 + 0.4);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), out);
  let [hidden, rays] = [0, 0];
  for (const ring of [0, 0.35, 0.7, 1]) {
    for (let i = 0; i < Math.max(1, ring * 24); i += 1) {
      const angle = (i / Math.max(1, ring * 24)) * Math.PI * 2;
      const from = new Vector3(Math.cos(angle), Math.sin(angle), 0).multiplyScalar(ring * size).applyQuaternion(turn).add(middle);
      const ray = new Ray(from, eye.clone().sub(from).normalize());
      const reach = from.distanceTo(eye);
      rays += 1;
      if (close.some(({ a, b, c }) => (ray.intersectTriangle(a, b, c, false, spare)?.distanceTo(from) ?? Infinity) < reach)) hidden += 1;
    }
  }
  return hidden / rays;
}
