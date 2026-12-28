# Ce qu'on reprend de Melodiscape

Analyse de `~/Documents/Projects/music_world_project` (lecture seule). Les idées sont adaptées, pas copiées : Melodiscape vise un casque et suit une chanson, ici on vise un navigateur et un arbre.

## Déjà en place

| Source | Ici | Adaptation |
|---|---|---|
| `engine/prng.ts` | `app/engine/prng.ts` | Un flux de hasard par usage |
| `xr/lighting/air.ts` | `app/engine/air.ts` | Un seul air pour ciel, brume et lointains, en version nuit |
| `xr/shapes/water-material.ts` | `views/water.ts` | Vagues et Fresnel, plus chemin de lune |
| `xr/quality-tier.ts` | `quality.ts` | Trois paliers et un gouverneur, au lieu de « casque ou écran » |
| `xr/post/composer.ts` | `post.ts` | Une seule courbe de film, bloom à seuil, pas de GTAO |
| Nuages calculés | `public/nuages.webp` | Réduits à 57 Ko |

## Pour les phases à venir

| Source | Phase | Usage |
|---|---|---|
| `scripts/blender/build_trees.py` | 3 | Arbre par colonisation d'espace, racines, feuillage |
| `xr/lighting/sun-shadow.ts` | 4 | Ombre cadrée, redessinée seulement si besoin |
| `xr/textures/*`, `scripts/encode-ktx2.mjs` | 4 | Écorce et KTX2 |
| Skill `realistic-objects` | 3 à 5 | Boucle photo, forme, détail, correction dans l'application |

## Skills et règles

| Melodiscape | Ici |
|---|---|
| `pro-render`, `realistic-objects` | `pro-render` |
| `world-landscape` | `night-landscape` |
| `blender-3d-models` | `blender-assets` |
| `motion-design` | `motion-design` |
| `xr-verify` | `verify-scene` |
| `start`, `handoff` | `start`, `handoff` |
| `docs/game-dev-terms.md` | Skill `game-dev-terms` et règle `rendu.md` |

Non repris : personnages chibi, plan de ville, analyse musicale, casque, déploiement du serveur. Sans objet ici.

## Leçons retenues

1. La forme avant la surface.
2. Un seul ciel pour tout.
3. Rien de plus fin qu'un pixel sans fondu.
4. L'occlusion se cuit, elle ne se calcule pas à l'écran.
5. On juge dans l'application, avec deux tours de correction au moins.
