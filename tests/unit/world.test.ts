import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOON_DIR } from '../../app/engine/air';
import { shoreRadius } from '../../app/engine/island';
import { LOOKS } from '../../app/engine/looks';
import { clarityAt } from '../../app/engine/shallows';
import { raysThrough } from '../../app/engine/views/rays';
import { ruinsGeometry } from '../../app/engine/views/ruins';

describe('eau claire', () => {
  it('laisse voir la rive, cache le large, et ne remonte jamais en s’éloignant', () => {
    for (const lake of [0, 1.25]) for (let i = 0; i < 24; i += 1) {
      const angle = (i / 24) * Math.PI * 2;
      const at = (part: number): number => clarityAt(Math.cos(angle) * shoreRadius(angle) * part, Math.sin(angle) * shoreRadius(angle) * part, lake);
      expect(at(0)).toBe(1);
      expect(at(1.33)).toBe(0);
      expect(at(1.2)).toBeLessThan(at(1.02) + 1e-9);
    }
  });
});

describe('ruines', () => {
  it.each(LOOKS)('$id : posées à gauche derrière l’arbre, enfouies, sans point perdu', ({ ruins, lake = 0 }) => {
    const geometry = ruinsGeometry(ruins, lake);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect([...min.toArray(), ...max.toArray()].every(Number.isFinite)).toBe(true);
    expect(min.y).toBeLessThan(lake);
    expect(max.y - lake).toBeGreaterThan(4);
    expect(max.y - lake).toBeLessThan(9.5); // l'arbre reste deux fois plus haut
    expect(max.z).toBeLessThan(-2);
    expect((min.x + max.x) / 2).toBeLessThan(-4);
    expect(ruinsGeometry(ruins, lake).getAttribute('position').array).toEqual(geometry.getAttribute('position').array);
  });
});

describe('rayons de lune', () => {
  it('passe par la trouée, pas à travers les feuilles', () => {
    // Un rideau de feuilles serrées, percé d'un trou de 1,1 m de rayon à 6 m du sol.
    const leaves: Vector3[] = [];
    for (let x = -14; x <= 14; x += 0.35) for (let y = -2; y <= 16; y += 0.35) if (Math.hypot(x, y - 6) > 1.1) leaves.push(new Vector3(x, y, 0));
    const { x, y, z } = raysThrough(leaves, 1)[0]!.from;
    const along = -z / MOON_DIR.z;
    expect(Math.hypot(x + MOON_DIR.x * along, y + MOON_DIR.y * along - 6)).toBeLessThan(1.1);
  });

  it('ne donne rien sans feuille, ni quand le palier les coupe', () => {
    expect(raysThrough([], 9)).toEqual([]);
    expect(raysThrough([new Vector3(0, 9, 0)], 0)).toEqual([]);
  });
});
