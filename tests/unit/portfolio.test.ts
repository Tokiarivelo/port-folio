import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { categories, flowerById, flowers, flowersOf, person, type Category } from '../../app/data/portfolio';

describe('contenu du portfolio', () => {
  it('a des identifiants uniques, utilisables dans une adresse', () => {
    expect(new Set(flowers.map(({ id }) => id)).size).toBe(flowers.length);
    for (const { id } of flowers) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('remplit chaque catégorie', () => {
    for (const category of Object.keys(categories) as Category[]) expect(flowersOf(category).length).toBeGreaterThan(0);
  });

  it('ne publie ni lien ni capture d’un projet privé', () => {
    for (const flower of flowers.filter(({ restricted }) => restricted)) {
      expect(flower.links, flower.id).toBeUndefined();
      expect(flower.image, flower.id).toBeUndefined();
    }
  });

  it('n’expose ni téléphone ni adresse postale', () => {
    // Motifs généraux : écrire ici la vraie adresse reviendrait à la publier avec le code.
    expect(JSON.stringify([person, flowers])).not.toMatch(/\+261|\b03[2-8][ .]?\d{2}[ .]?\d{3}|\blot [a-z0-9]|\b101\b/i);
  });

  it('ne référence que des images présentes et des liens https', () => {
    for (const { id, image, links = [] } of flowers) {
      if (image) expect(existsSync(`public/images/projets/${image.file}`), id).toBe(true);
      for (const { url } of links) expect(url).toMatch(/^https:\/\//);
    }
  });

  it('répond undefined pour une fleur inconnue', () => {
    expect(flowerById('inconnue')).toBeUndefined();
  });
});
