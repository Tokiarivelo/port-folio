# Origine des fichiers publiés

| Fichier | Origine | Licence |
|---|---|---|
| `public/nuages.webp` | Melodiscape, `clouds-broken-high.webp`, réduit à 2048 × 512. Nuages calculés par script | MIT, même auteur |
| `public/nuit.webp` | Image du décor de ce site (`pnpm look --poster`) | Projet |
| `public/aube.webp` | L'île avant la noix, même outil | Projet |
| `public/models/*.glb` | Cinq arbres générés par `scripts/blender/build_tree.py` (graine fixe), compressés par `scripts/pack-tree.mjs` | Projet |
| `public/textures/ecorce.webp` | Relief d'écorce calculé par `scripts/blender/build_bark.py` | Projet |
| Tous les sons (`app/sound/`) | Calculés par ce site dans le navigateur du visiteur, à graine fixe. Aucun enregistrement | Projet |
| `public/icone.svg` | Dessinée pour ce site | Projet |
| `public/images/projets/*.webp` | Captures des sites publics de l'auteur (`pnpm captures`) | Projet |
| Alegreya, Alegreya Sans | Juan Pablo del Peral, Huerta Tipográfica, par Fontsource | SIL OFL 1.1 |
| three.js | mrdoob et contributeurs | MIT |
| `public/partage/**/*.jpg` | Le décor de ce site, une vue par fleur (`pnpm partage`) | Projet |
| `public/cv/*.pdf` | Produits à partir des textes du site (`pnpm cv`) | Projet |
| Lucide (icônes) | Contributeurs de Lucide, d'après Feather de Cole Bemis | ISC, et MIT pour la part de Feather |
| simple-icons (dessin des logos GitHub et GitLab) | Contributeurs de simple-icons | CC0 1.0. Les marques restent à leurs propriétaires |
| meshoptimizer (décodeur, livré dans three.js) | Arseny Kapoulkine | MIT |

Le site publie lui-même les textes de licence de tous les paquets qu'il sert : `/licences.txt`, écrit à chaque génération par `modules/publication.ts`, avec un lien en bas de `/parcours`. La génération échoue si three, meshoptimizer ou les polices y manquent.
