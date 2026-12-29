import { readFileSync } from 'node:fs';
import { NodeIO, type Mesh } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { beforeAll, describe, expect, it } from 'vitest';
import { AXIS_WIDTH, buildSkeleton, createPose, leavesAt, poseAt, shootsOf, sizeAt, type Pose, type Skeleton } from '../../app/engine/growth';
import { groundHeight } from '../../app/engine/island';
import { LOOKS } from '../../app/engine/looks';
import { FILM_AT, sceneAt, stemAt, STOPS, shootAt } from '../../app/engine/timeline';

const FOOT = groundHeight(0, 0);
const SCALE = 24;

describe.each(LOOKS.map(({ tree, label }) => ({ tree, label })))('pousse, $label', ({ tree }) => {
  let skeleton: Skeleton;
  let along: Float32Array;

  beforeAll(async () => {
    await MeshoptDecoder.ready;
    const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
    const document = await io.readBinary(readFileSync(`public/models/${tree}`));
    const rows: number[] = [];
    for (const name of ['WT_Tree_Wood', 'WT_Tree_Twigs']) {
      const primitive = (document.getRoot().listMeshes().find((mesh) => mesh.getName() === name) as Mesh).listPrimitives()[0]!;
      const [position, spread, grow, flow] = ['POSITION', '_SPREAD', '_GROW', '_FLOW'].map((key) => primitive.getAttribute(key)!);
      for (let i = 0; i < position!.getCount(); i += 1) {
        const [p, s, g] = [position!.getElement(i, []), spread!.getElement(i, []), grow!.getElement(i, [])];
        rows.push((p[0]! - s[0]!) * SCALE, (p[1]! - s[1]!) * SCALE, (p[2]! - s[2]!) * SCALE, g[0]!, g[1]! * 40, ...flow!.getElement(i, []));
      }
    }
    const points = new Float32Array(rows);
    skeleton = buildSkeleton(points, FOOT);
    along = new Float32Array(skeleton.count);
    skeleton.nodeOf.forEach((node, i) => { along[node] = points[i * AXIS_WIDTH + 4]!; });
  });

  it('retrouve les branches : le chemin jusqu’au pied a la longueur que donne le modèle', () => {
    const { count, parent, rest } = skeleton;
    const path = new Float32Array(count);
    let wrong = 0;
    for (let i = 0; i < count; i += 1) {
      const p = parent[i]!;
      if (p < 0) { path[i] = along[i]!; continue; }
      expect(p).toBeLessThan(i);
      path[i] = path[p]! + Math.hypot(rest[i * 3]! - rest[p * 3]!, rest[i * 3 + 1]! - rest[p * 3 + 1]!, rest[i * 3 + 2]! - rest[p * 3 + 2]!);
      if (along[i]! < 27 && Math.abs(path[i]! - along[i]!) > 1.2 + 0.1 * along[i]!) wrong += 1;
    }
    expect(wrong / count).toBeLessThan(0.05);
  });

  it('ne sort aucune feuille tant que la cime est dans la tige nue de la plantule', () => {
    const pose = createPose(skeleton);
    for (let t = 7; t < 12; t += 0.1) {
      const { growth, sprout } = sceneAt(t);
      if (leavesAt(growth).size < 0.01) continue;
      poseAt(skeleton, growth, pose);
      let top = 0;
      for (let i = 0; i < skeleton.count; i += 1) top = Math.max(top, pose.at[i * 4 + 1]! - FOOT);
      expect(top).toBeGreaterThan(0.6 * stemAt(sprout).length);
      return;
    }
    throw new Error('aucune feuille en 12 secondes');
  });

  it('naît dans la tige de la plantule : même longueur, sans une branche', () => {
    const { count, parent, root, leader } = skeleton;
    const birth = Array.from({ length: 2000 }, (_, i) => sceneAt(i / 100)).find(({ growth }) => growth > 0)!;
    const pose = createPose(skeleton);
    poseAt(skeleton, birth.growth, pose);
    const at = (node: number, k: number): number => pose.at[node * 4 + k]!;
    let long = 0;
    for (let i = 1; i < leader.length; i += 1) long += Math.hypot(...[0, 1, 2].map((k) => at(leader[i]!, k) - at(leader[i - 1]!, k)));
    expect(Math.abs(long - stemAt(birth.sprout).length)).toBeLessThan(0.3);
    for (let i = 0; i < count; i += 1) if (root[i] === 0 && parent[i]! >= 0) expect(Math.hypot(at(i, 0), at(i, 2))).toBeLessThan(0.35);
  });

  it('ne rétrécit jamais à l’écran pendant que la caméra recule', () => {
    const pose: Pose = createPose(skeleton);
    let widest = 0;
    for (let t = 5; t < FILM_AT; t += 0.1) {
      const { growth, sprout, distance } = sceneAt(t);
      let top = stemAt(sprout).length;
      if (growth > 0) {
        poseAt(skeleton, growth, pose);
        for (let i = 0; i < skeleton.count; i += 1) top = Math.max(top, pose.at[i * 4 + 1]! - FOOT);
      }
      expect(top / distance, `à ${t.toFixed(1)} s`).toBeGreaterThan(widest * 0.9);
      widest = Math.max(widest, top / distance);
    }
  });

  it('déplie les branches suivies une à une, sans toucher aux autres', () => {
    const { count, grow, parent, root, leader } = skeleton;
    const trunk = new Set(leader);
    const tips = Array.from({ length: count }, (_, i) => i).filter((i) => grow[i]! > 0.8 && root[i] === 0 && !trunk.has(i) && !parent.includes(i));
    const ends = Array.from({ length: STOPS }, (_, k) => tips[Math.floor((k * tips.length) / STOPS)]!);
    const shoots = shootsOf(skeleton, ends);
    ends.forEach((end, k) => expect(shoots.limb[end]).toBe(k));
    const [free, led] = [createPose(skeleton), createPose(skeleton)];
    const t = FILM_AT + 2 * 5.2 + 0.2;
    const { growth } = sceneAt(t);
    poseAt(skeleton, growth, free);
    poseAt(skeleton, growth, led, shoots, ends.map((_, k) => shootAt(k, t)));
    expect(led.rest[ends[STOPS - 1]! * 4 + 3]).toBeLessThan(0.01); // la dernière est encore dans son bourgeon
    expect(led.rest[ends[0]! * 4 + 3]).toBeGreaterThan(0.2); // la première est sortie
    for (let i = 0; i < count; i += 1) if (shoots.limb[i]! < 0 && root[i] === 0) expect(led.at[i * 4 + 3]).toBeCloseTo(free.at[i * 4 + 3]!, 5);
  });

  it('ne prend aucune branche pour une racine, ni l’inverse', () => {
    const { count, rest, root } = skeleton;
    for (let i = 0; i < count; i += 1) if (rest[i * 3 + 1]! > FOOT + 3.4) expect(root[i]).toBe(0);
    expect(root.reduce((sum, one) => sum + one, 0)).toBeGreaterThan(300);
  });

  it('finit exactement sur l’arbre du modèle', () => {
    const pose = createPose(skeleton);
    poseAt(skeleton, 1, pose);
    let far = 0;
    for (let i = 0; i < skeleton.count; i += 1) for (let k = 0; k < 3; k += 1) far = Math.max(far, Math.abs(pose.at[i * 4 + k]! - skeleton.rest[i * 3 + k]!));
    expect(far).toBeLessThan(0.001);
  });

  it('part d’une plantule et grandit sans jamais rétrécir ni sauter', () => {
    const pose = createPose(skeleton);
    const height = (age: number): number => {
      poseAt(skeleton, age, pose);
      let top = -Infinity;
      for (let i = 0; i < skeleton.count; i += 1) top = Math.max(top, pose.at[i * 4 + 1]!);
      return top - FOOT;
    };
    const full = height(1);
    expect(height(0)).toBeLessThan(full * 0.2);
    expect(height(0.3)).toBeLessThan(full * 0.7);
    let before = height(0);
    for (let age = 0.02; age <= 1.0001; age += 0.02) {
      const now = height(Math.min(1, age));
      expect(now).toBeGreaterThan(before - 0.02);
      expect(now - before).toBeLessThan(full * 0.06);
      before = now;
    }
  });
});

describe('âge de l’arbre', () => {
  it('fait croître la taille et le feuillage ensemble, jusqu’à l’adulte', () => {
    for (let age = 0.01; age <= 1; age += 0.01) {
      expect(sizeAt(age)).toBeGreaterThan(sizeAt(age - 0.01));
      expect(leavesAt(age).share).toBeGreaterThanOrEqual(leavesAt(age - 0.01).share);
    }
    expect(leavesAt(1)).toEqual({ share: 1, size: 1 });
  });
});
