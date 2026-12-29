import { describe, expect, it } from 'vitest';
import { ShaderChunk } from 'three';
import { categories } from '../../app/data/portfolio';
import { INK_AND_GOLD, loadFilm } from '../../app/engine/film';

type Vec = [number, number, number];
type Matrix = readonly (readonly [number, number, number])[];

/** Vision simulée : matrices de Machado, Oliveira et Fernandes (2009), atteinte complète, en RVB linéaire. */
const VISIONS: Record<string, Matrix> = {
  ordinaire: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopie: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutéranopie: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopie: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const TO_LMS: Matrix = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]];
const TO_LAB: Matrix = [[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]];

const times = (m: Matrix, v: Vec): Vec => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]) as Vec;
const linear = (hex: string): Vec => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as Vec;
const oklab = (hex: string, vision: Matrix): Vec => times(TO_LAB, times(TO_LMS, times(vision, linear(hex)).map((c) => Math.min(1, Math.max(0, c))) as Vec).map(Math.cbrt) as Vec);

describe('couleurs de catégorie', () => {
  const colors = Object.entries(categories).map(([id, { color }]) => ({ id, color }));

  it.each(Object.entries(VISIONS))('restent distinctes en vision %s', (_, vision) => {
    const close = colors.flatMap((a, i) => colors.slice(i + 1).map((b) => {
      const [p, q] = [oklab(a.color, vision), oklab(b.color, vision)];
      return { pair: `${a.id} / ${b.id}`, gap: 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) };
    })).filter(({ gap }) => gap < 15);
    expect(close).toEqual([]);
  });
});

describe('étalonnage', () => {
  // Si three renomme ce bloc, le remplacement ne trouve rien et l'image perd ses couleurs sans une erreur.
  it("remplace la courbe libre de three, une fois, même appelé deux fois", () => {
    loadFilm(INK_AND_GOLD);
    loadFilm(INK_AND_GOLD);
    const chunk = ShaderChunk.tonemapping_pars_fragment;
    expect(chunk.match(/vec3 CustomToneMapping\(/g)).toHaveLength(1);
    expect(chunk).not.toContain('CustomToneMapping( vec3 color ) { return color; }');
    expect(chunk).toContain('vec3 NeutralToneMapping(');
  });
});
