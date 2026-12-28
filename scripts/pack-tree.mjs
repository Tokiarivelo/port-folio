// Compresse l'arbre sorti de Blender : build/tree.glb → public/models/arbre.glb (Meshopt, sommets entiers, second niveau de détail).
//   pnpm tree:pack
import { readFileSync, writeFileSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [, , from = 'build/tree.glb', to = 'public/models/arbre.glb'] = process.argv;
/** Une seule échelle pour les positions et `_SPREAD` : le shader soustrait l'un à l'autre sans conversion. Le nœud la rend. */
const SCALE = 24;
const LOW_SHARE = 0.32;

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const document = await io.readBinary(readFileSync(from));
const root = document.getRoot();

const snorm16 = (value) => Math.round(Math.max(-1, Math.min(1, value)) * 32767);
const snorm8 = (value) => Math.round(Math.max(-1, Math.min(1, value)) * 127);
const unorm16 = (value) => Math.round(Math.max(0, Math.min(1, value)) * 65535);
const FORMATS = {
  POSITION: [Int16Array, (v) => snorm16(v / SCALE)],
  NORMAL: [Int8Array, snorm8],
  _FLOW: [Int8Array, snorm8],
  _GROW: [Uint16Array, unorm16],
};

for (const node of root.listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const leaves = mesh.getName() === 'WT_Tree_Leaves';
  const [primitive] = mesh.listPrimitives();
  const count = primitive.getAttribute('POSITION').getCount();
  const index = primitive.getIndices();
  let remap = null;
  let kept = count;
  if (index) {
    const [table, unique] = MeshoptEncoder.reorderMesh(new Uint32Array(index.getArray()), true, true);
    remap = table;
    kept = unique;
    const ordered = new Uint32Array(index.getArray()).map((i) => table[i]);
    index.setArray(kept > 65535 ? ordered : new Uint16Array(ordered));
  }
  for (const name of primitive.listSemantics()) {
    const accessor = primitive.getAttribute(name);
    const source = accessor.getArray();
    // Pour une grappe de feuilles, `_SPREAD` est une direction ; pour le bois, une longueur à l'échelle des positions.
    const [Type, encode] = FORMATS[name] ?? [Int16Array, leaves ? snorm16 : (v) => snorm16(v / SCALE)];
    const width = accessor.getElementSize();
    const target = new Type(kept * width);
    for (let i = 0; i < count; i += 1) {
      const slot = remap ? remap[i] : i;
      if (slot === 0xffffffff) continue;
      for (let k = 0; k < width; k += 1) target[slot * width + k] = encode(source[i * width + k]);
    }
    accessor.setArray(target).setNormalized(true);
  }
  node.setScale([SCALE, SCALE, SCALE]);

  if (mesh.getName() === 'WT_Tree_Wood') {
    // Palier « performance » : mêmes sommets, moins de triangles.
    const position = new Float32Array(primitive.getAttribute('POSITION').getArray()).map((v) => v / 32767);
    const full = new Uint32Array(index.getArray());
    const [low, error] = MeshoptSimplifier.simplify(full, position, 3, Math.floor((full.length * LOW_SHARE) / 3) * 3, 0.02);
    const accessor = document.createAccessor().setType('SCALAR').setBuffer(root.listBuffers()[0]).setArray(kept > 65535 ? low : new Uint16Array(low));
    const light = document.createPrimitive().setIndices(accessor);
    for (const name of primitive.listSemantics()) light.setAttribute(name, primitive.getAttribute(name));
    const far = document.createNode('WT_Tree_Wood_Low').setMesh(document.createMesh('WT_Tree_Wood_Low').addPrimitive(light)).setScale([SCALE, SCALE, SCALE]);
    root.listScenes()[0].addChild(far);
    console.log(`niveau léger : ${low.length / 3} triangles, écart ${(error * SCALE * 100).toFixed(1)} cm`);
  }
  console.log(`${mesh.getName()} : ${kept} sommets, ${index ? index.getCount() / 3 : 0} triangles`);
}

document.createExtension(KHRMeshQuantization).setRequired(true);
document.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
const packed = await io.writeBinary(document);
writeFileSync(to, packed);
console.log(`${to} : ${(packed.length / 1024).toFixed(0)} Ko`);
