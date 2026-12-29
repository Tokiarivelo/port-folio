import { describe, expect, it } from 'vitest';
import { categories, flowers, journey } from '../../app/data/portfolio';
import { bloomAt, FINALE_AT, STOP_SECONDS, stopAt, STORY_END } from '../../app/engine/timeline';
import { creaks, cricket, drops, LOW_RATE, rustling } from '../../app/sound/loops';
import { bedAt, CUES, cuesBetween, NOTES } from '../../app/sound/score';

describe('boucles', () => {
  const loops = { clapot: drops(13, 'clapot gauche'), grillon: cricket(11, 0.47, 4150, 'grillon 4150'), bois: creaks(6, 'bois gauche'), feuilles: rustling(5, 'feuilles gauche') };

  it.each(Object.entries(loops))('%s : le passage de la fin au début ne fait pas plus de bruit que le reste', (_, loop) => {
    let steepest = 0;
    for (let i = 1; i < loop.length; i += 1) steepest = Math.max(steepest, Math.abs(loop[i]! - loop[i - 1]!));
    expect(Math.abs(loop[0]! - loop.at(-1)!)).toBeLessThan(steepest * 0.5);
    expect(loop.every(Number.isFinite)).toBe(true);
  });

  it('une bulle née à la fin finit au début', () => {
    // Sur une boucle courte, des grappes débordent forcément : le début ne doit pas être muet.
    expect(drops(4, 'court').subarray(0, LOW_RATE / 2).some((x) => Math.abs(x) > 0.01)).toBe(true);
  });
});

describe('récit', () => {
  it('se tait avant et après la croissance', () => {
    for (const t of [0, STORY_END]) {
      const { air, wood, leaves, hum } = bedAt(t);
      expect(Math.max(air, wood, leaves, hum)).toBeLessThan(0.01);
    }
  });

  it('le bois travaille quand une branche file, et se fait oublier pendant qu’on lit ; l’arbre craque de plus en plus grave', () => {
    for (let stop = 0; stop < journey.length; stop += 1) expect(bedAt(stopAt(stop) + 1.5).wood, `${stop}`).toBeGreaterThan(3 * bedAt(stopAt(stop) + 5).wood);
    expect(bedAt(FINALE_AT).pitch).toBeLessThan(bedAt(10).pitch);
  });

  it('chaque fleur suivie tinte pendant qu’elle s’ouvre, à la note de sa catégorie', () => {
    journey.forEach((id, stop) => {
      const heard = CUES.filter(({ at, kind }) => kind === 'flower' && at >= bloomAt(stop) && at < stopAt(stop) + STOP_SECONDS);
      expect(heard, id).toMatchObject([{ category: flowers.find((flower) => flower.id === id)!.category }]);
    });
  });

  it('chaque bruit bref se joue une fois, quelle que soit la cadence', () => {
    for (const step of [1 / 60, 0.1, 0.33]) {
      let heard = 0;
      for (let t = 0; t < STORY_END; t += step) heard += cuesBetween(t, Math.min(STORY_END, t + step)).length;
      expect(heard, `${step}`).toBe(CUES.length);
    }
  });

  it('un saut, un retour en arrière et un temps figé ne déclenchent rien', () => {
    expect(cuesBetween(1, STORY_END)).toEqual([]);
    expect(cuesBetween(STORY_END, 0)).toEqual([]);
    expect(cuesBetween(2, 2)).toEqual([]);
  });

  it('chaque catégorie a sa note', () => {
    const notes = Object.keys(categories).map((id) => NOTES[id as keyof typeof NOTES]);
    expect(new Set(notes).size).toBe(Object.keys(categories).length);
  });
});
