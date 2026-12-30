import { Vector3, type Triangle } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { flowers, journey } from '../../app/data/portfolio';
import { AXIS, CameraRig, portrait, standBack, type Blocker, type Pose } from '../../app/engine/camera';
import { LOOKS } from '../../app/engine/looks';
import { createFlowers, type FlowersView } from '../../app/engine/views/flowers';
import { hiddenShare, loadTree, obstacles, timberOf } from './orchard';

const HOME: Pose = { yaw: 0, reach: 39, height: 2.7, lookX: 1.3, lookY: 6.6, lookZ: 0 };
const FPS = 60;
const seeds = flowers.map(({ id, category, featured }) => ({ id, category, featured, stop: journey.includes(id) ? journey.indexOf(id) : undefined }));
const eyeOf = ({ yaw, reach, height }: Pose): Vector3 => new Vector3(AXIS.x + Math.sin(yaw) * reach, height, AXIS.z + Math.cos(yaw) * reach);
const gazeOf = (pose: Pose): Vector3 => new Vector3(pose.lookX, pose.lookY, pose.lookZ).sub(eyeOf(pose)).normalize();

const SCREENS = [['laptop', [1366, 768]], ['téléphone', [390, 844]]] as const;

describe.each(LOOKS.flatMap((look) => SCREENS.map(([device, screen]) => ({ look, screen, label: `${look.label}, ${device}` }))))('plongée vers une fleur, $label', ({ look, screen }) => {
  let anchors: FlowersView['anchors'];
  let poses: Pose[];
  let solid: Blocker[];
  let wood: Triangle[];

  beforeAll(async () => {
    const tree = await loadTree(look.tree);
    const { timber, blockers } = obstacles(tree);
    ({ anchors } = createFlowers(seeds, tree.sockets, look.lift));
    poses = anchors.map((flower) => portrait(flower, anchors, blockers, standBack(...screen, flower.size)));
    wood = timberOf(tree);
    solid = [...timber, ...anchors.map(({ at, size }): Blocker => [at.x, at.y, at.z, size])];
  }, 60000);

  /** Suit une plongée, puis regarde encore une seconde et demie ce que fait la caméra une fois arrivée. */
  function plunge(from: Pose, to: Pose, orbit = 0): void {
    const rig = new CameraRig(from);
    if (orbit) {
      rig.orbit(orbit, 0);
      rig.settle();
    }
    const [first, last] = [gazeOf(rig.pose), gazeOf(to)];
    rig.flyTo(to, solid);
    let gaze = first;
    let eye = eyeOf(rig.pose);
    let turned = 0;
    let fastest = 0;
    const step = (): void => {
      rig.update(1 / FPS);
      const [now, at] = [gazeOf(rig.pose), eyeOf(rig.pose)];
      const angle = now.angleTo(gaze);
      turned += angle;
      fastest = Math.max(fastest, angle * FPS);
      expect(at.distanceTo(eye), 'l’œil ne saute pas').toBeLessThan(1.6);
      [gaze, eye] = [now, at];
    };
    while (rig.flying) step();
    expect(gaze.angleTo(last), 'arrivée').toBeLessThan(1e-4);
    const there = eye.clone();
    for (let i = 0; i < 1.5 * FPS; i += 1) {
      step();
      expect(eye.distanceTo(there), 'une fois arrivée, elle ne repart pas').toBeLessThan(1e-3);
    }
    expect(fastest, 'radians par seconde').toBeLessThan(3.6);
    // Au plus le grand tour (passer de l'autre côté pour éviter le bois), jamais un aller et retour.
    expect(turned, 'angle parcouru par le regard').toBeLessThan(Math.max(first.angleTo(last) + 0.6, Math.PI * 1.6));
  }

  it('arrive et s’arrête, même après avoir tourné autour de l’arbre', () => {
    poses.forEach((pose, i) => plunge(HOME, pose, [0, 2, -2.6, 7][i % 4]));
  });

  it('va d’une fleur à une autre sans refaire le tour de l’arbre', () => {
    for (let i = 0; i < poses.length; i += 1) for (const apart of [3, 11]) plunge(poses[i]!, poses[(i + apart) % poses.length]!);
  });

  it('revient à la vue d’ensemble sans tour de plus', () => {
    for (const [i, pose] of poses.entries()) if (i % 3 === 0) plunge(pose, { ...HOME, yaw: 6 });
  });

  it('montre l’intérieur de chaque fleur, jamais son dos ni sa tranche', () => {
    poses.forEach((pose, i) => expect(-gazeOf(pose).dot(anchors[i]!.out), anchors[i]!.id).toBeGreaterThan(0.6));
  });

  it('ne laisse aucune branche passer devant une fleur ouverte', () => {
    poses.forEach((pose, i) => expect(hiddenShare(wood, anchors[i]!, eyeOf(pose)), anchors[i]!.id).toBeLessThan(0.05));
  });
});
