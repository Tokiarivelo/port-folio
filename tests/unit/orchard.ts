import { readFileSync } from 'node:fs';
import { NodeIO, type Mesh } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Quaternion, Vector3 } from 'three';
import { LEAF_RADIUS, WOOD_RADIUS, type Blocker } from '../../app/engine/camera';
import type { TreeModel } from '../../app/engine/views/tree';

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
    sockets: nodes.filter((node) => node.getName().startsWith('WT_Tree_FlowerSocket_')).map((node) => ({ position: new Vector3(...node.getTranslation()), turn: new Quaternion(...node.getRotation()), grow: Number(node.getExtras().grow) })),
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
