import { describe, expect, it } from 'vitest';
import { groundHeight, shoreRadius } from '../../app/engine/island';
import { fbm } from '../../app/engine/noise';
import { mulberry32, stream } from '../../app/engine/prng';
import { FrameGovernor, lighter, parseTier, tierForDevice, type Load, type Verdict } from '../../app/engine/quality';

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

  const feed = (governor: FrameGovernor, delta: number, n: number): Verdict[] => take(() => governor.frame(delta) as never, n) as never;

  it('allège sur une machine lente, garde sur une rapide', () => {
    expect(feed(new FrameGovernor(), 40, 45).at(-1)).toBe('lower');
    expect(feed(new FrameGovernor(), 16.7, 45).at(-1)).toBe('keep');
  });

  it('ignore les à-coups et les onglets cachés', () => {
    const governor = new FrameGovernor();
    feed(governor, 40, 30);
    governor.frame(4000);
    expect(feed(governor, 16.7, 44)).not.toContain('lower');
    expect(governor.frame(300)).toBe('keep');
  });

  it('descend marche après marche, puis s’arrête', () => {
    const steps: Load[] = [];
    for (let load: Load | null = { tier: 'high', scale: 1 }; load; load = lighter(load)) steps.push(load);
    expect(steps.map(({ tier, scale }) => `${tier} ${scale}`)).toEqual([
      'high 1', 'high 0.75', 'balanced 1', 'balanced 0.75', 'performance 1', 'performance 0.75', 'performance 0.55',
    ]);
  });
});
