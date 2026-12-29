import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { flowers } from '../../app/data/portfolio';
import { groundHeight } from '../../app/engine/island';
import { LOOKS } from '../../app/engine/looks';

interface GltfNode { readonly name: string; readonly translation?: readonly [number, number, number]; readonly mesh?: number }
interface Gltf {
  readonly nodes: readonly GltfNode[];
  readonly meshes: readonly { readonly name: string; readonly primitives: readonly { readonly indices?: number }[] }[];
  readonly accessors: readonly { readonly count: number }[];
  readonly scenes: readonly { readonly extras: { readonly ground: readonly number[]; readonly height: number } }[];
}

describe.each(LOOKS.map(({ tree, label }) => ({ tree, label })))('modèle de l’arbre, $label', ({ tree }) => {
  const file = readFileSync(`public/models/${tree}`);
  const gltf = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString('utf8')) as Gltf;
  const sockets = gltf.nodes.filter(({ name }) => name.startsWith('WT_Tree_FlowerSocket_'));
  const triangles = (name: string): number => {
    const index = gltf.meshes.find((mesh) => mesh.name === name)?.primitives[0]?.indices;
    return index === undefined ? 0 : (gltf.accessors[index]?.count ?? 0) / 3;
  };

  it('a un ancrage pour chaque fleur du portfolio ; un ancrage en trop reste vide', () => {
    expect(sockets.length).toBeGreaterThanOrEqual(flowers.length);
    expect(new Set(sockets.map(({ name }) => name)).size).toBe(sockets.length);
  });

  it('écarte les fleurs les unes des autres et les tient dans la couronne', () => {
    const at = sockets.map(({ translation }) => translation ?? [0, 0, 0] as const);
    at.forEach(([x, y, z], i) => {
      expect(Math.hypot(x, z)).toBeLessThan(18);
      expect(y - groundHeight(0, 0)).toBeGreaterThan(1.5);
      for (const [a, b, c] of at.slice(i + 1)) expect(Math.hypot(a - x, b - y, c - z)).toBeGreaterThan(1.2);
    });
  });

  it('pousse sur le même sol que celui du site (island.py et island.ts)', () => {
    const { ground } = gltf.scenes[0]!.extras;
    for (let i = 0; i < ground.length; i += 3) expect(groundHeight(ground[i]!, ground[i + 1]!)).toBeCloseTo(ground[i + 2]!, 5);
  });

  it('tient son budget : 100 000 triangles de bois, 1,5 Mo', () => {
    expect(triangles('WT_Tree_Wood')).toBeGreaterThan(10_000);
    expect(triangles('WT_Tree_Wood') + triangles('WT_Tree_Twigs')).toBeLessThan(100_000);
    expect(triangles('WT_Tree_Wood_Low')).toBeLessThan(triangles('WT_Tree_Wood') / 2);
    expect(file.length).toBeLessThan(1.5 * 1024 * 1024);
  });
});
