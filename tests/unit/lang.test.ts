import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { english, flowerWords } from '../../app/data/en';
import { bare, cvOf, inLang, langOf } from '../../app/data/lang';
import { flowers } from '../../app/data/portfolio';
import { french } from '../../app/data/ui';
import { stampOf } from '../../scripts/words.mjs';

describe('deux langues, mêmes adresses', () => {
  it.each([['/', '/en'], ['/parcours', '/en/parcours'], ['/fleur/angaly', '/en/fleur/angaly']])('%s et %s sont la même page', (french, translated) => {
    expect(inLang('en', french)).toBe(translated);
    expect(inLang('fr', translated)).toBe(french);
    expect(inLang('fr', `${translated}/`)).toBe(french);
    expect([langOf(french), langOf(translated)]).toEqual(['fr', 'en']);
  });

  it('ne prend pas « /enclos » pour de l’anglais', () => {
    expect(langOf('/enclos')).toBe('fr');
    expect(bare('/enclos')).toBe('/enclos');
  });
});

describe('version anglaise', () => {
  it('traduit chaque fleur, et aucune qui n’existe plus', () => {
    expect(Object.keys(flowerWords).sort()).toEqual(flowers.map(({ id }) => id).sort());
  });

  it.each(flowers.map((flower) => [flower.id, flower] as const))('%s dit la même chose dans les deux langues', (id, flower) => {
    const words = flowerWords[id]!;
    expect(words.details ?? []).toHaveLength(flower.details.length);
    expect(words.links ?? []).toHaveLength(flower.links?.length ?? 0);
    expect(Boolean(words.alt)).toBe(Boolean(flower.image));
    if (flower.role) expect(words.role).toBeDefined();
    if (flower.period && /[a-zéû]/.test(flower.period)) expect(words.period).toBeDefined();
    if (words.tech) expect(words.tech).toHaveLength(flower.tech.length);
    // Un chiffre écrit en chiffres d'un côté l'est de l'autre : une date ou une version ne se perd pas en route.
    const numbers = (texts: readonly (string | undefined)[]) => texts.join(' ').match(/\d+/g)?.sort() ?? [];
    const translated = english.flowers.find((one) => one.id === id)!;
    expect(numbers([translated.period, translated.summary, ...translated.details])).toEqual(numbers([flower.period, flower.summary, ...flower.details]));
  });

  it('garde les adresses, les images et le statut privé', () => {
    const facts = (list: typeof flowers) => list.map(({ id, category, restricted, featured, image, links }) => ({ id, category, restricted, featured, file: image?.file, urls: links?.map(({ url }) => url) }));
    expect(facts(english.flowers)).toEqual(facts(flowers));
  });
});

describe('fichiers tirés des textes', () => {
  const stamps = JSON.parse(readFileSync('scripts/produits.json', 'utf8')) as Record<string, string>;

  // Un projet retiré du site ne doit survivre ni dans le CV, ni dans une image.
  it.each([['cv', 'pnpm cv'], ['partage', 'pnpm build && pnpm partage']])('%s est à jour avec les textes (sinon : %s)', (name) => {
    expect(stamps[name]).toBe(stampOf([french, english]));
  });

  it.each(['fr', 'en'] as const)('existent pour chaque page, en « %s »', (lang) => {
    expect(existsSync(`public${cvOf(lang)}`)).toBe(true);
    for (const id of ['accueil', ...flowers.map((flower) => flower.id)]) expect(existsSync(`public/partage/${lang}/${id}.jpg`), id).toBe(true);
  });
});
