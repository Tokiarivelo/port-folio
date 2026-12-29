import { describe, expect, it } from 'vitest';
import { flowers } from '../../app/data/portfolio';
import { besideText, CameraRig, FLIGHT_SECONDS, LIMITS, subjectShift, viewOf, type Pose } from '../../app/engine/camera';
import { DEFAULT_LOOK, LOOKS, parseLook } from '../../app/engine/looks';
import { bloomOf, nextPhase, pairAt, sceneAt, SPROUT_PAIRS, stemAt, STORY_END } from '../../app/engine/timeline';
import { plant } from '../../app/engine/views/flowers';

const HOME: Pose = { yaw: 0, reach: 39, height: 2.7, lookX: 1.3, lookY: 6.6, lookZ: 0 };
const FLOWER: Pose = { yaw: 2.4, reach: 12, height: 9, lookX: -6, lookY: 9, lookZ: -3 };

describe('récit de la croissance', () => {
  it('donne la même image par lecture ou par saut, pour 200 instants', () => {
    const read = Array.from({ length: 200 }, (_, i) => sceneAt((i / 199) * STORY_END));
    for (let i = 199; i >= 0; i -= 1) expect(sceneAt((i / 199) * STORY_END)).toEqual(read[i]);
  });

  it('avance sans saut ni recul : la croissance monte, la caméra ne bondit pas', () => {
    const step = 1 / 60;
    for (let t = step; t <= STORY_END; t += step) {
      const [before, after] = [sceneAt(t - step), sceneAt(t)];
      expect(after.growth).toBeGreaterThanOrEqual(before.growth);
      expect(Math.abs(after.distance - before.distance)).toBeLessThan(0.12);
      expect(Math.abs(after.turn - before.turn)).toBeLessThan(0.01);
      expect(Math.abs(after.seedLift - before.seedLift)).toBeLessThan(0.2);
    }
  });

  it('finit exactement sur la vue d’ensemble, l’arbre grand et toutes les fleurs ouvertes', () => {
    const end = sceneAt(STORY_END);
    expect(end).toMatchObject({ growth: 1, bloom: 1, seed: 0, distance: HOME.reach, eyeY: HOME.height, lookX: HOME.lookX, lookY: HOME.lookY, turn: 0 });
    for (let order = 0; order < 5; order += 1) expect(bloomOf(end.bloom, order)).toBeCloseTo(1, 6);
  });

  it('fait pousser la plantule sans à-coup, et la remplace par l’arbre avant de l’effacer', () => {
    const leaf = { stem: 0, size: 0, open: 0, roll: 0 };
    for (let age = 0; age < 9; age += 1 / 60) {
      expect(Math.abs(stemAt(age + 1 / 60).length - stemAt(age).length)).toBeLessThan(0.04);
      for (let pair = 0; pair < SPROUT_PAIRS; pair += 1) {
        const before = pairAt(age, pair, { ...leaf });
        const after = pairAt(age + 1 / 60, pair, { ...leaf });
        expect(Math.abs(after.size - before.size)).toBeLessThan(0.03);
        expect(after.roll).toBeLessThanOrEqual(before.roll);
        expect(before.stem).toBeLessThanOrEqual(stemAt(age).length);
      }
    }
    const gone = Array.from({ length: 200 }, (_, i) => sceneAt(i / 10)).find(({ sprout }) => sprout > 0 && pairAt(sprout, 1, leaf).size < 0.01 && sprout > 5);
    expect(gone!.growth).toBeGreaterThan(0.05);
    expect(sceneAt(4).growth).toBe(0); // pas un brin de l'arbre tant que la noix s'ouvre
  });

  it('ignore une commande qui n’a pas de sens dans l’état présent', () => {
    expect(nextPhase('exploring', 'pause')).toBe('exploring');
    expect(nextPhase('paused', 'skip')).toBe('skipping');
    expect(nextPhase('skipping', 'replay')).toBe('skipping');
    expect(nextPhase('exploring', 'replay')).toBe('growing');
  });
});

describe('caméra', () => {
  const run = (fps: number, seconds: number, act: (rig: CameraRig) => void): Pose => {
    const rig = new CameraRig(HOME);
    act(rig);
    for (let i = 0; i < Math.round(fps * seconds); i += 1) rig.update(1 / fps);
    return { ...rig.pose };
  };

  it('fait le même trajet à 30 et à 120 images par seconde', () => {
    for (const act of [(rig: CameraRig): void => rig.flyTo(FLOWER), (rig: CameraRig): void => rig.orbit(0.8, 3, 0.7)]) {
      for (const seconds of [0.2, 0.7, 1.2]) {
        const [slow, fast] = [run(30, seconds, act), run(120, seconds, act)];
        for (const key of Object.keys(slow) as (keyof Pose)[]) expect(slow[key]).toBeCloseTo(fast[key], 6);
      }
    }
  });

  it('se laisse interrompre, puis revient d’où elle est partie', () => {
    const rig = new CameraRig(HOME);
    rig.orbit(0.5, 0);
    rig.settle();
    const left = { ...rig.pose };
    rig.flyTo(FLOWER);
    for (let i = 0; i < 20; i += 1) rig.update(1 / 60);
    rig.flyTo({ ...FLOWER, yaw: -1 });
    rig.update(1 / 60);
    rig.flyBack();
    for (let i = 0; i < 60 * FLIGHT_SECONDS + 2; i += 1) rig.update(1 / 60);
    for (const key of Object.keys(left) as (keyof Pose)[]) expect(rig.pose[key]).toBeCloseTo(left[key], 4);
  });

  it('reste dans ses bornes, au-dessus de l’eau', () => {
    const rig = new CameraRig(HOME);
    for (let i = 0; i < 40; i += 1) rig.orbit(0.3, -5, 0.5);
    rig.settle();
    expect(rig.pose).toMatchObject({ reach: LIMITS.near, height: LIMITS.low });
    for (let i = 0; i < 40; i += 1) rig.orbit(0.3, 5, 2);
    rig.settle();
    expect(rig.pose).toMatchObject({ reach: LIMITS.far, height: LIMITS.high });
  });

  it('contourne ce qui cache la fleur', () => {
    const eye = (pose: Pose): number => 1.3 + Math.sin(pose.yaw) * pose.reach;
    const free = viewOf([5, 8, 4], [0, 0, 1], [], 5);
    expect(eye(free)).toBeCloseTo(5, 1);
    const hidden = viewOf([5, 8, 4], [0, 0, 1], [[5, 8.2, 6.5, 0.6]], 5);
    expect(Math.abs(eye(hidden) - 5)).toBeGreaterThan(0.6);
  });
});

describe('versions et fleurs', () => {
  it('reconnaît une version par son nom ou son numéro, et rien d’autre', () => {
    LOOKS.forEach(({ id }, i) => {
      expect(parseLook(id)).toBe(id);
      expect(parseLook(String(i + 1))).toBe(id);
    });
    for (const wrong of [null, '', '0', '99', 'chêne', 'toString']) expect(parseLook(wrong)).toBeNull();
    expect(LOOKS.map(({ id }) => id)).toContain(DEFAULT_LOOK);
  });

  it('donne à chaque fleur sa place, une seule fois', () => {
    const sockets = flowers.map((_, i) => ({ x: Math.sin(i * 7), facing: Math.cos(i * 3) }));
    const places = plant(flowers, sockets);
    expect([...places].sort((a, b) => a - b)).toEqual(flowers.map((_, i) => i));
  });
});

describe('le sujet se place dans la partie sans texte', () => {
  it.each([[320, 568], [390, 844], [768, 1024], [480, 320]])('texte dessous en %i × %i : la fleur monte, sans se décaler', (width, height) => {
    expect(besideText(width, height)).toBe(false);
    const [x, y] = subjectShift(width, height, 1);
    expect(x).toBe(0);
    expect(y).toBeGreaterThan(0.25);
  });

  it.each([[667, 375], [844, 390], [1280, 800], [1920, 1080]])('texte à gauche en %i × %i : la fleur est au milieu de ce qui reste', (width, height) => {
    expect(besideText(width, height)).toBe(true);
    const centre = 0.5 - subjectShift(width, height, 1)[0];
    const sheet = Math.min(88, Math.max(16, width * 0.05)) + Math.min(528, width * 0.54);
    expect(centre * width).toBeCloseTo((sheet + width) / 2, 5);
  });
});
