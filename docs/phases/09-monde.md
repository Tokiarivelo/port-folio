# Phase 9. Le monde

**Faite le 29 décembre 2026.**

**But** : le lieu a une histoire. Skill : `night-landscape`. **Références** : `references/environnement/` (absentes de la machine de travail : le rendu n'a pas été comparé à ces images).

1. [x] Ruines : une arche brisée et trois fûts, mousse, à moitié enfouis, derrière l'arbre à gauche · 2, 15, 17 · `views/ruins.ts`, bâties pierre par pierre, un appel de dessin
2. [x] Racines dans l'eau et pierres immergées, avec caustiques · 8 · `shallows.ts`, `views/water.ts` : l'eau laisse voir le fond près de la rive
3. [x] Rayons de lune à travers la couronne · 18 · `views/rays.ts` : placés dans les vraies trouées du feuillage
4. [x] Fleurs sauvages et fougères près du tronc, éparses ensuite · 42 · `views/undergrowth.ts`
5. [x] Avant-plan flou de roseaux · 21 · même fichier ; absent en portrait, où le bas de l'image est au texte
6. [x] Lucioles attirées par la fleur survolée · 36 · `views/life.ts`, seize à chaque palier
7. [x] Brume qui se lève pendant la croissance · 10 · `views/life.ts`

**Accepté quand**
- [x] L'arbre reste le premier point regardé : images de `bureau`, `cosmos` et `canopee` floutées, la couronne et le tronc ressortent seuls
- [x] Moins de 95 appels de dessin en `high` : 66 (v5), 78 (v1), 83 (v2), 81 (v3), 81 (v4), par `pnpm look`
- [x] Chaque ajout peut être coupé par palier dans `TIER_SETTINGS` : `ruins`, `caustics`, `rays`, `ferns`, `wildflowers`, `reeds`, `mist`. Essayé avec tout à zéro : décor intact, aucune erreur
