import { describe, expect, it, vi } from 'vitest';
import { bottleneck, holds, paceOf } from '../../app/engine/gauge';
import { spread } from '../../app/engine/pace';
import { FrameGovernor, pixelRatioFor, TIER_SETTINGS } from '../../app/engine/quality';

describe('mesure sur appareil', () => {
  it('la moyenne compte les arrêts, la cadence habituelle les ignore, les basses les montrent', () => {
    const steady = Array<number>(99).fill(1000 / 60);
    expect(paceOf(steady).fps).toBeCloseTo(60);
    expect(paceOf([...steady, 400]).usual).toBeCloseTo(60);
    // Relevé sur un vrai téléphone : 60 au milieu, 9 au pire. La moyenne dit que ce n'est pas fluide.
    const bursts = Array.from({ length: 90 }, (_, i) => (i % 9 ? 1000 / 60 : 1000 / 9));
    expect(paceOf(bursts).usual).toBeCloseTo(60);
    expect(paceOf(bursts).fps).toBeLessThan(40);
    expect(paceOf([...steady, 400]).low).toBeCloseTo(60);
    expect(paceOf(steady.map((ms, i) => (i % 10 ? ms : 50))).low).toBeCloseTo(20);
    expect(paceOf([])).toEqual({ fps: 0, usual: 0, low: 0 });
  });

  it('dit ce qui retient les images', () => {
    expect(bottleneck(30, 55, 4)).toBe('pixels');
    expect(bottleneck(30, 31, 4)).toBe('sommets');
    expect(bottleneck(30, 31, 28)).toBe('calcul');
  });

  it('un écran à 60 Hz qui rend 59,9 tient sa cible', () => {
    expect(holds('high', 59.9)).toBe(true);
    expect(holds('high', 50)).toBe(false);
  });
});

describe('pixels dessinés', () => {
  const full = (tier: 'high' | 'balanced' | 'performance') => ({ tier, scale: 1 });

  it('jamais plus que l’écran ni que le palier', () => {
    expect(pixelRatioFor(full('high'), 800, 600, 1)).toBe(1);
    expect(pixelRatioFor(full('high'), 800, 600, 3)).toBe(TIER_SETTINGS.high.pixelRatio);
    expect(pixelRatioFor({ tier: 'balanced', scale: 0.5 }, 390, 844, 3)).toBe(TIER_SETTINGS.balanced.pixelRatio / 2);
  });

  it('un très grand écran ne dépasse pas l’équivalent du Full HD', () => {
    const ratio = pixelRatioFor(full('high'), 3840, 2160, 2);
    expect(3840 * 2160 * ratio ** 2).toBeCloseTo(1920 * 1080);
  });
});

describe('travail étalé', () => {
  it('rend le même résultat que d’un seul trait', async () => {
    function* steps(): Generator<void, number> {
      let sum = 0;
      for (let i = 0; i < 100; i += 1) {
        sum += i;
        if (i === 50) for (const end = performance.now() + 15; performance.now() < end;); // une étape longue : la pause a lieu à coup sûr
        yield;
      }
      return sum;
    }
    // Node n'a pas d'images à dessiner ; sans ce remplaçant, le test cassait sur une machine chargée.
    const frame = vi.fn((next: () => void) => { setTimeout(next, 16); });
    vi.stubGlobal('requestAnimationFrame', frame);
    expect(await spread(steps())).toBe(4950);
    expect(frame).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('après une pause voulue, le gouverneur oublie les images d’avant', () => {
    const governor = new FrameGovernor();
    for (let i = 0; i < 20; i += 1) governor.frame(80, 'balanced');
    governor.reset();
    const verdicts = Array.from({ length: 140 }, () => governor.frame(16, 'balanced'));
    expect(verdicts).toContain('keep');
    expect(verdicts).not.toContain('lower');
  });
});
