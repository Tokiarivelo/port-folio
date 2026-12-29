import { readFileSync } from 'node:fs';
import { NodeIO, type Mesh } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Quaternion, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { flowers, journey } from '../../app/data/portfolio';
import { along, createSpot, createTake, eyeOf, takeAt, type Spot } from '../../app/engine/chase';
import { createDirector, type Actor, type Director } from '../../app/engine/director';
import { groundHeight } from '../../app/engine/island';
import { LOOKS } from '../../app/engine/looks';
import { atOnce } from '../../app/engine/pace';
import { FILM_AT, FINALE_AT, sceneAt, stopAt, STOPS } from '../../app/engine/timeline';
import { createBones } from '../../app/engine/views/bones';
import { createFlowers } from '../../app/engine/views/flowers';
import type { TreeModel } from '../../app/engine/views/tree';

const STEP = 1 / 12;
const START = FILM_AT - 3.2;
const END = FINALE_AT + 4.6;

/** L'arbre tel que le site le reçoit, sans le dessiner. */
async function load(file: string): Promise<TreeModel> {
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

const wide = createSpot();
const wideAt = (time: number): Spot => {
  const { distance, turn, eyeY, lookX, lookY } = sceneAt(time);
  const far = Math.hypot(distance, eyeY - lookY);
  return Object.assign(wide, { x: lookX, y: lookY, z: 0, yaw: turn, far, pitch: Math.asin((eyeY - lookY) / far) });
};

describe.each(LOOKS.map((look) => ({ look, label: look.label })))('film des branches, $label', ({ look }) => {
  let director: Director;
  let actor: Actor;
  const frames: { readonly time: number; readonly eye: Vector3; readonly aim: Vector3; readonly gaze: Vector3; readonly far: number; readonly wood: number; readonly petal: number }[] = [];

  beforeAll(async () => {
    const model = await load(look.tree);
    const bones = createBones(model);
    actor = { follow: bones.follow, reach: bones.reach, road: bones.road, timber: bones.timber, grow: bones.pose };
    const seeds = flowers.map(({ id, category, featured }) => ({ id, category, featured, stop: journey.includes(id) ? journey.indexOf(id) : undefined }));
    const { anchors } = createFlowers(seeds, model.sockets, look.flower);
    director = createDirector();
    atOnce(director.scout(actor, anchors, wideAt, (x, z) => Math.max(look.lake ?? 0, groundHeight(x, z))));
    for (let time = START; time < END; time += STEP) {
      director.lay(actor, time);
      const take = takeAt(time, wideAt(time), director.stations, createTake());
      const eye = eyeOf(take, new Vector3());
      const aim = new Vector3(take.x, take.y, take.z);
      const wood = frames.length % 3 ? Infinity : actor.timber().reduce((least, [x, y, z, r]) => Math.min(least, Math.hypot(x - eye.x, y - eye.y, z - eye.z) - r), Infinity);
      const petal = director.stations.reduce((least, { flower }, k) => (time > stopAt(k) + 3 ? Math.min(least, flower.distanceTo(eye)) : least), Infinity);
      frames.push({ time, eye, aim, gaze: aim.clone().sub(eye).normalize(), far: take.far, wood, petal });
    }
  }, 60000);

  const at = (stop: number, into: number) => frames[Math.round((stopAt(stop) + into - START) / STEP)]!;

  it('ne coupe jamais : ni l’œil ni le regard ne sautent, et leur vitesse non plus', () => {
    let [turn, jolt, leap] = [0, 0, 0];
    for (let i = 2; i < frames.length; i += 1) {
      const [a, b, c] = [frames[i - 2]!, frames[i - 1]!, frames[i]!];
      const now = b.gaze.angleTo(c.gaze) / STEP;
      turn = Math.max(turn, now);
      jolt = Math.max(jolt, Math.abs(now - a.gaze.angleTo(b.gaze) / STEP) / STEP);
      leap = Math.max(leap, c.eye.distanceTo(b.eye) / STEP / Math.max(3, c.far));
    }
    expect(turn, 'radians par seconde').toBeLessThan(1.6);
    expect(jolt, 'radians par seconde, chaque seconde').toBeLessThan(2.4);
    expect(leap, 'reculs par seconde').toBeLessThan(2.6);
  });

  it('ne traverse ni le bois ni une fleur', () => {
    for (const { time, wood, petal } of frames) {
      expect(wood, `bois à ${time.toFixed(1)} s`).toBeGreaterThan(0.4);
      expect(petal, `fleur à ${time.toFixed(1)} s`).toBeGreaterThan(1.2);
    }
  });

  it('suit la branche par-derrière, puis présente la fleur de face, sans rien devant', () => {
    const [tail, tip, way] = [new Vector3(), new Vector3(), new Vector3()];
    for (let k = 0; k < STOPS; k += 1) {
      let behind = 0;
      for (const into of [1.4, 1.7, 2, 2.3]) {
        const { time, aim, gaze } = at(k, into);
        director.lay(actor, time);
        along(director.roads[k]!, director.heads[k]! - 0.25, tail);
        along(director.roads[k]!, director.heads[k]!, tip);
        if (into > 2) expect(aim.distanceTo(tip), `la branche ${k} mène l'image`).toBeLessThan(1.5);
        behind += tip.sub(tail).normalize().dot(gaze) / 4;
      }
      expect(behind, `derrière la branche ${k}`).toBeGreaterThan(-0.15);
      for (const into of [4.4, 5.8, 6.6]) {
        const { time, eye, gaze } = at(k, into);
        director.lay(actor, time);
        expect(-director.shots[k]!.facing.dot(gaze), `fleur ${k}`).toBeGreaterThan(0.75);
        const far = director.stations[k]!.flower.distanceTo(eye);
        for (const [x, y, z, wide] of actor.timber()) {
          const deep = way.set(x, y, z).sub(eye).dot(gaze);
          if (deep > 0 && deep < 0.8 * far && Math.sqrt(way.lengthSq() - deep * deep) < wide + 0.15) throw new Error(`du bois devant la fleur ${k}, à ${time.toFixed(1)} s`);
        }
      }
    }
  });
});
