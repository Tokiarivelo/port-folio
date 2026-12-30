import { describe, expect, it } from 'vitest';
import { flowers, journey } from '../../app/data/portfolio';
import { besideText, CameraRig, filmShift, LIMITS, subjectShift, viewOf, type Pose } from '../../app/engine/camera';
import { DEFAULT_LOOK, LOOK_IDS, parseLook } from '../../app/engine/choices';
import { LOOKS } from '../../app/engine/looks';
import { captionOf, lastingOf } from '../../app/data/caption';
import { english } from '../../app/data/en';
import { bloomAt, captioned, easePace, faceAt, FILM_AT, headAt, joinAt, lateBloomAt, leapAt, nextPhase, OPENING, paceAt, pairAt, raysAt, sceneAt, SPROUT_PAIRS, stemAt, STOP_SECONDS, STOPS, STORY_END } from '../../app/engine/timeline';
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
      expect(headAt(stop, start + 0.1)).toBeLessThan(0.5); // la branche avance sous nos yeux
      expect(headAt(stop, bloomAt(stop) + 0.6)).toBeGreaterThan(0.99); // elle est là quand la fleur s'ouvre
      let read = 0;
      for (let t = start; t < start + STOP_SECONDS; t += 0.05) {
        expect(headAt(stop, t + 0.05)).toBeGreaterThanOrEqual(headAt(stop, t));
        if (!captioned(sceneAt(t))) continue;
        read += 0.05;
        expect(t).toBeGreaterThan(bloomAt(stop));
      }
      expect(read).toBeGreaterThan(3);
    }
    expect(captioned(sceneAt(5)) || captioned(sceneAt(STORY_END))).toBe(false);
  });

  it.each([['français', flowers], ['anglais', english.flowers]])('laisse le temps de lire chaque légende, en %s', (_, texts) => {
    const captions = journey.map((id) => texts.find((flower) => flower.id === id)!).map((flower) => ({ letters: flower.title.length + captionOf(flower).length, lasting: lastingOf(flower) }));
    for (const fps of [30, 60]) {
      const shown = captions.map(() => 0);
      let pace = 1;
      let lasts = 0;
      for (let t = FILM_AT; t < STORY_END; lasts += 1 / fps) {
        const frame = sceneAt(t);
        pace = easePace(pace, paceAt(frame, frame.stop < 0 ? 0 : captions[frame.stop]!.lasting), 1 / fps);
        t += pace / fps;
        if (captioned(frame)) shown[frame.stop]! += 1 / fps;
      }
      shown.forEach((seconds, stop) => {
        expect(seconds, journey[stop]).toBeGreaterThan(4.5);
        // 17 lettres par seconde : la limite des sous-titres pour adultes, une fois le cadre ouvert.
        expect(captions[stop]!.letters / (seconds - 0.9), journey[stop]).toBeLessThan(17);
      });
      expect(lasts, 'le film entier, sans la plantule').toBeLessThan(105);
    }
  });

  it('enchaîne : la branche suivante part au ralenti pendant qu’on lit, puis file quand la caméra la rejoint', () => {
    const speed = (stop: number, t: number): number => (headAt(stop, t + 0.05) - headAt(stop, t)) / 0.05;
    for (let stop = 1; stop < STOPS; stop += 1) {
      const start = FILM_AT + stop * STOP_SECONDS;
      expect(captioned(sceneAt(start - 1))).toBe(true); // on lit encore la fleur d'avant
      expect(headAt(stop, start - 1)).toBeGreaterThan(0);
      expect(speed(stop, start - 1)).toBeLessThan(0.5 * speed(stop, start + 1.5));
      expect(leapAt(stop, start - 1)).toBe(1); // la lumière a déjà sauté jusqu'à elle
    }
  });

  it('entoure de lumière la branche qu’on suit, du départ à l’éclosion', () => {
    for (let stop = 0; stop < STOPS; stop += 1) {
      for (let into = -0.5; into < 3.4; into += 0.1) expect(raysAt(stop, FILM_AT + stop * STOP_SECONDS + into)).toBeGreaterThan(0.95);
      expect(raysAt(stop, FILM_AT + (stop + 1) * STOP_SECONDS)).toBe(0);
    }
  });

  it('ne pose la caméra devant une fleur qu’après l’avoir suivie, et la quitte sans à-coup', () => {
    for (let t = FILM_AT; t < FILM_AT + 3 * STOP_SECONDS; t += 1 / 60) {
      for (const pace of [joinAt, faceAt]) for (const stop of [1, 2]) expect(Math.abs(pace(stop, t + 1 / 60) - pace(stop, t))).toBeLessThan(0.02);
      if (faceAt(1, t) > 0.05) expect(joinAt(1, t)).toBeGreaterThan(0.95);
    }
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
    for (let i = 0; i < 60 * 3; i += 1) rig.update(1 / 60);
    for (const key of Object.keys(left) as (keyof Pose)[]) expect(rig.pose[key]).toBeCloseTo(left[key], 4);
  });

  it('oublie ce que le visiteur a tourné ou ouvert quand le récit se rejoue', () => {
    const rig = new CameraRig(HOME);
    rig.orbit(2.5, 9, 0.6);
    for (let i = 0; i < 30; i += 1) rig.update(1 / 60);
    rig.flyTo(FLOWER);
    rig.update(1 / 60);
    rig.rest(HOME);
    expect(rig.pose).toEqual(HOME);
    rig.update(1 / 60);
    rig.flyBack(); // plus aucune fleur à quitter
    rig.update(1 / 60);
    expect(rig.pose).toEqual(HOME);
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
    const sockets = flowers.map((_, i) => ({ x: Math.sin(i * 7), y: Math.cos(i * 5), z: Math.sin(i * 2), facing: Math.cos(i * 3) }));
    const places = plant(flowers, sockets);
    expect([...places].sort((a, b) => a - b)).toEqual(flowers.map((_, i) => i));
  });

  it('range le récit de bas en haut : les branches basses sont les plus vieilles', () => {
    const sockets = flowers.map((_, i) => ({ x: Math.sin(i * 7), y: Math.cos(i * 5), z: Math.sin(i * 2), facing: Math.cos(i * 3) }));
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

  it('l’arbre monte sur un écran court, et prend sa place sur une tablette', () => {
    const lift = (width: number, height: number): number => subjectShift(width, height, 0)[1];
    expect(lift(320, 568)).toBeGreaterThan(lift(390, 844));
    expect(lift(390, 844)).toBeGreaterThan(lift(1024, 1366));
    // Le même téléphone en « version pour ordinateur » : 980 px de large, même image.
    expect(lift(980, (980 * 844) / 390)).toBeCloseTo(lift(390, 844), 2);
  });

  it.each([[390, 844], [844, 390], [1920, 1080]])('sans texte en %i × %i : l’arbre est au milieu, et la fleur laisse la place de sa légende', (width, height) => {
    const [x, y] = subjectShift(width, height, 0, 1);
    expect(x).toBe(0);
    expect(Math.abs(y)).toBeLessThan(0.05);
    const [aside, up] = subjectShift(width, height, 1, 1);
    expect(besideText(width, height) ? aside : up).toBeGreaterThan(0.1);
  });

  it.each([[667, 375], [844, 390], [1280, 800], [1920, 1080]])('texte à gauche en %i × %i : la fleur est au milieu de ce qui reste', (width, height) => {
    expect(besideText(width, height)).toBe(true);
    const centre = 0.5 - subjectShift(width, height, 1)[0];
    const sheet = Math.min(88, Math.max(16, width * 0.05)) + Math.min(528, width * 0.54);
    expect(centre * width).toBeCloseTo((sheet + width) / 2, 5);
  });
});
