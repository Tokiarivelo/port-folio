import { describe, expect, it } from 'vitest';
import { groundHeight, shoreRadius } from '../../app/engine/island';
import { fbm } from '../../app/engine/noise';
import { mulberry32, stream } from '../../app/engine/prng';
import { parseTier } from '../../app/engine/choices';
import { FrameGovernor, lighter, tierForDevice, type Load, type Tier, type Verdict } from '../../app/engine/quality';

const take = (rng: () => number, n: number): number[] => Array.from({ length: n }, rng);

describe('hasard à graine', () => {
  it('redonne la même suite pour la même graine, une autre pour une autre clé', () => {
    expect(take(mulberry32(7), 20)).toEqual(take(mulberry32(7), 20));
    expect(take(stream(1, 'herbe'), 5)).not.toEqual(take(stream(1, 'rochers'), 5));
  });

  it('reste dans [0, 1[', () => {
    for (const value of take(mulberry32(3), 5000)) expect(value >= 0 && value < 1).toBe(true);
    for (let i = 0; i < 500; i += 1) {
      const value = fbm(i * 0.37 - 80, i * -0.21, 4);
      expect(value >= 0 && value <= 1).toBe(true);
    }
  });
});

describe('île', () => {
  it('sort de l’eau au centre et passe dessous au-delà de la rive, dans toutes les directions', () => {
    expect(groundHeight(0, 0)).toBeGreaterThan(1);
    for (let i = 0; i < 90; i += 1) {
      const angle = (i / 90) * Math.PI * 2;
      const far = shoreRadius(angle) * 1.3;
      expect(groundHeight(Math.cos(angle) * far, Math.sin(angle) * far)).toBeLessThan(0);
    }
  });

  it('n’a pas une rive ronde', () => {
    const radii = Array.from({ length: 180 }, (_, i) => shoreRadius((i / 90) * Math.PI));
    expect(Math.max(...radii) / Math.min(...radii)).toBeGreaterThan(1.12);
  });
});

describe('qualité', () => {
  const device = { renderer: 'ANGLE (NVIDIA GeForce RTX 3060)', coarsePointer: false, cores: 12, memory: 8 };

  it('choisit un palier de départ d’après la machine', () => {
    expect(tierForDevice(device)).toBe('high');
    expect(tierForDevice({ ...device, renderer: 'ANGLE (Intel, Iris Pro)' })).toBe('balanced');
    expect(tierForDevice({ ...device, coarsePointer: true })).toBe('balanced');
    expect(tierForDevice({ ...device, renderer: 'Google SwiftShader' })).toBe('performance');
    expect(tierForDevice({ ...device, memory: 2 })).toBe('performance');
  });

  it('refuse un palier inconnu', () => {
    expect(parseTier('high')).toBe('high');
    expect(parseTier('ultra')).toBeNull();
    expect(parseTier(null)).toBeNull();
  });

  /** Des images de `delta` ms pendant `ms`, puis les jugements rendus en route. */
  const feed = (governor: FrameGovernor, delta: number, ms: number, tier: Tier = 'balanced'): Verdict[] =>
    Array.from({ length: Math.ceil(ms / delta) }, () => governor.frame(delta, tier)).filter((verdict) => verdict !== 'measuring');

  it('allège sur une machine lente, garde sur une rapide', () => {
    expect(feed(new FrameGovernor(), 40, 2500)).toEqual(['lower']);
    expect(feed(new FrameGovernor(), 16.7, 2500)).toEqual(['keep']);
    // Très lente : jugée dès qu'il y a assez d'images, sans attendre une minute.
    expect(feed(new FrameGovernor(), 1200, 12_000)).toEqual(['lower']);
  });

  it('demande plus d’un palier haut que d’un palier bas', () => {
    const at30 = (tier: Tier): Verdict[] => feed(new FrameGovernor(), 1000 / 30, 2500, tier);
    expect([at30('high'), at30('balanced'), at30('performance')]).toEqual([['lower'], ['lower'], ['keep']]);
  });

  it('voit les gels répétés que la cadence habituelle cache', () => {
    const governor = new FrameGovernor();
    const verdicts = Array.from({ length: 60 }, (_, i) => governor.frame(i % 10 ? 16.7 : 900, 'balanced'));
    expect(verdicts).toContain('lower');
  });

  it('ignore les à-coups et les onglets cachés', () => {
    const governor = new FrameGovernor();
    feed(governor, 16.7, 1000);
    governor.frame(4000, 'balanced');
    expect(feed(governor, 16.7, 1500)).toEqual(['keep']);
  });

  it('descend marche après marche, puis s’arrête', () => {
    const steps: Load[] = [];
    for (let load: Load | null = { tier: 'high', scale: 1 }; load; load = lighter(load)) steps.push(load);
    expect(steps.map(({ tier, scale }) => `${tier} ${scale}`)).toEqual([
      'high 1', 'high 0.75', 'balanced 1', 'balanced 0.75', 'performance 1', 'performance 0.75', 'performance 0.55',
    ]);
  });
});
