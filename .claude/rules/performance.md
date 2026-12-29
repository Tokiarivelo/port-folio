# Performance

Budgets vérifiés par un outil. Un dépassement se corrige ; relever le budget se justifie dans `docs/decisions.md`.

| Mesure (gzip) | Budget | Outil |
|---|---|---|
| JavaScript initial | 90 Ko | `pnpm check:bundle` |
| Moteur 3D, chargé après | 230 Ko | idem |
| HTML de l'accueil | 30 Ko | idem |
| CSS | 12 Ko | idem |
| Image fixe `nuit.webp` | 90 Ko | idem |
| Son, chargé quand on le met | 8 Ko | idem |
| Appels de dessin | 100 | `pnpm look` |
| Triangles | 500 000, croissance comprise | `pnpm look`, `pnpm mesure croissance` |
| Mémoire vidéo | 200 Mo | `pnpm mesure video` |
| Première visite | 5 Mo | `pnpm mesure poids` |
| Texte affiché, réaction (4G lente) | 1,5 s, 200 ms | `pnpm mesure chargement` |

Cibles à mesurer **sur de vrais appareils**, avec `?mesure` ajouté à l'adresse : 60 images/s en `high`, 45 à 60 en `balanced`, 30 stables en `performance`.

- Ordre de recherche : remplissage (résolution, transparence empilée), puis appels de dessin, puis triangles.
- Mesurer avant et après, une chose à la fois. Pas d'optimisation sans chiffre.
- Modèles : GLB + Meshopt. Textures : KTX2 (UASTC pour les normales, ETC1S pour la couleur), 1024 px par défaut.
- Le premier écran (texte) n'attend jamais un modèle, une texture ni une police.
- Une image `nuit.webp` périmée se refait avec `pnpm look --poster`.
