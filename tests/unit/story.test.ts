import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { flowers, journey } from '../../app/data/portfolio';
import { besideText, CameraRig, filmShift, FLIGHT_SECONDS, LIMITS, subjectShift, viewOf, type Pose } from '../../app/engine/camera';
import { DEFAULT_LOOK, LOOK_IDS, parseLook } from '../../app/engine/choices';
import { LOOKS } from '../../app/engine/looks';
import { bloomAt, captioned, FILM_AT, lateBloomAt, nextPhase, OPENING, pairAt, sceneAt, shotAt, shootAt, sprigAt, SPROUT_PAIRS, stemAt, STOP_SECONDS, STOPS, STORY_END } from '../../app/engine/timeline';
import { plant } from '../../app/engine/views/flowers';
import { tipAt } from '../../app/engine/views/sprig';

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
    expect(lateBloomAt(1) + OPENING).toBeLessThan(STORY_END);
    expect(end).toMatchObject({ growth: 1, leafage: 1, stop: -1, aside: 0, seed: 0, distance: HOME.reach, eyeY: HOME.height, lookX: HOME.lookX, lookY: HOME.lookY, turn: 0 });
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

describe('film des branches', () => {
  it('raconte une branche par entrée, de la plus ancienne à la plus récente', () => {
    expect(journey).toHaveLength(STOPS);
    const years = journey.map((id) => Number(/\d{4}/.exec(flowers.find((flower) => flower.id === id)?.period ?? '')?.[0]));
    expect(years.every(Number.isFinite)).toBe(true);
    expect(years).toEqual([...years].sort((a, b) => a - b));
  });

  it('suit chaque branche tour à tour : elle pousse, fleurit, puis laisse lire', () => {
    for (let stop = 0; stop < STOPS; stop += 1) {
      const start = FILM_AT + stop * STOP_SECONDS;
      expect(sceneAt(start + 0.01).stop).toBe(stop);
      expect(sceneAt(start + STOP_SECONDS - 0.01).stop).toBe(stop);
      expect(sprigAt(stop, start + 0.1)).toBeLessThan(0.5); // le rameau avance sous nos yeux
      expect(sprigAt(stop, bloomAt(stop) + 0.6)).toBeGreaterThan(0.99); // il est là quand la fleur s'ouvre
      let read = 0;
      for (let t = start; t < start + STOP_SECONDS; t += 0.05) {
        expect(shootAt(stop, t + 0.05)).toBeGreaterThanOrEqual(shootAt(stop, t));
        if (!captioned(sceneAt(t))) continue;
        read += 0.05;
        expect(t).toBeGreaterThan(bloomAt(stop));
      }
      expect(read).toBeGreaterThan(3);
    }
    expect(captioned(sceneAt(5)) || captioned(sceneAt(STORY_END))).toBe(false);
  });

  it('ne saute pas pendant un plan, et ne s’arrête jamais', () => {
    for (let into = 1 / 60; into < STOP_SECONDS; into += 1 / 60) {
      const [before, after] = [shotAt(into - 1 / 60), shotAt(into)];
      expect(Math.abs(after.swing - before.swing)).toBeLessThan(0.02);
      expect(Math.abs(after.pull - before.pull)).toBeLessThan(0.02);
      expect(after.swing).toBeLessThan(before.swing);
    }
  });

  it('mène le bout du rameau de la branche à la fleur, sans détour', () => {
    const [from, heading, to, facing] = [new Vector3(1, 6, 0), new Vector3(1, 0, 0), new Vector3(4, 7, 1), new Vector3(0, 1, 0)];
    const tip = (reach: number): Vector3 => tipAt(from, heading, to, facing, reach, new Vector3());
    expect(tip(0).distanceTo(from)).toBeCloseTo(0, 6);
    expect(tip(1).distanceTo(to)).toBeCloseTo(0, 6);
    for (let s = 0.05; s <= 1; s += 0.05) expect(tip(s).distanceTo(to)).toBeLessThan(tip(s - 0.05).distanceTo(to));
  });

  it('laisse la place à la légende : à côté sur un écran large, dessous sur un écran debout', () => {
    expect(filmShift(1280, 800, 1)[0]).toBeGreaterThan(0.1);
    expect(filmShift(1280, 800, -1)[0]).toBeLessThan(-0.1);
    expect(filmShift(390, 844, 1)).toEqual(filmShift(390, 844, -1));
    expect(filmShift(390, 844, 1)[1]).toBeGreaterThan(0.1);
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
    expect(LOOKS.map(({ id }) => id)).toEqual([...LOOK_IDS]);
    expect(LOOK_IDS).toContain(DEFAULT_LOOK);
  });

  it('donne à chaque fleur sa place, une seule fois', () => {
    const sockets = flowers.map((_, i) => ({ x: Math.sin(i * 7), y: Math.cos(i * 5), facing: Math.cos(i * 3) }));
    const places = plant(flowers, sockets);
    expect([...places].sort((a, b) => a - b)).toEqual(flowers.map((_, i) => i));
  });

  it('range le récit de bas en haut : les branches basses sont les plus vieilles', () => {
    const sockets = flowers.map((_, i) => ({ x: Math.sin(i * 7), y: Math.cos(i * 5), facing: Math.cos(i * 3) }));
    const seeds = flowers.map((flower) => ({ ...flower, stop: journey.includes(flower.id) ? journey.indexOf(flower.id) : undefined }));
    const places = plant(seeds, sockets);
    const heights = journey.map((id) => sockets[places[flowers.findIndex((flower) => flower.id === id)]!]!.y);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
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
