---
name: pro-render
description: Rendre une surface ou un objet de The World Tree crédible (écorce, mousse, pierre, feuille, pétale, eau) - matière, lumière, contact au sol, contre-jour, sans dépasser le budget. À utiliser pour créer ou reprendre un matériau, un éclairage ou un effet, ou quand on dit « plus réaliste », « ça fait plastique », « ça fait low poly », « trop plat ».
---

# Rendu réaliste

Les choix fermes sont dans `.claude/rules/rendu.md`. Ici : comment y arriver.

## Diagnostiquer avant de toucher

| On voit | Cause probable | Correction |
|---|---|---|
| Plastique | Rugosité unique, trop basse | Rugosité vraie, variée par le bruit |
| Papier découpé, plat | Pas de contraste entre clé et ambiance | Baisser l'ambiance, orienter la clé en biais ou derrière |
| Low poly | Facettes, silhouette lisse | Souder les normales, casser la silhouette, pas ajouter une texture |
| Posé sur la scène | Pas de contact | Assombrir le pied, enfoncer un peu, ombre |
| Grain qui scintille | Détail plus fin qu'un pixel | Fondu par `fwidth`, mipmaps, largeur minimale |
| Uni, « jeu mobile » | Une seule échelle de variation | Trois tailles : tache, matière, grain |
| Halo sale ou gris | Additif mal sorti, ou occlusion à l'écran | `ADDITIVE_OUTPUT_GLSL` ; occlusion cuite |

## Ordre de travail

1. Ouvrir la référence (`references/`) et noter trois faits : d'où vient la lumière, quelle est la valeur la plus sombre du sujet, ce qui se détache et pourquoi.
2. **Forme** en matériau gris. Tant que la silhouette n'est pas juste, ne pas aller plus loin.
3. **Lumière** : la lune derrière et à droite (bord froid), la graine ou les fleurs (chaud), le ciel (ambiance par PMREM).
4. **Matière** : couleur de base sans lumière dedans, rugosité, relief. Puis usure et mousse selon l'orientation.
5. **Contact**, puis **translucidité**, puis **halo**. Toujours dans cet ordre.
6. Skill `verify-scene`, deux tours au moins.

## Recettes maison

- **Bruit partagé** : `NOISE_GLSL` dans `air.ts` (`wtNoise`, `wtFbm`, `wtSlope` pour un relief à pente exacte).
- **Compléter un `MeshStandardMaterial`** par `onBeforeCompile` (exemple : `groundMaterial` dans `views/land.ts`). Donner une clé de cache distincte à chaque variante.
- **Contre-jour des feuilles et pétales** : `pow(max(dot(-vue, lune), 0), 3) * finesse * teinte chaude` ajouté à l'éclairage. Exemple dans `createGrass`.
- **Bord de lumière** : `pow(1 - dot(n, vue), 3)`, teinte du ciel, faible (0,2 à 0,4), et jamais sur tout l'objet.
- **Halo d'un point lumineux** : plan additif face à la caméra, décroissance exponentielle, bord ramené à zéro.
- **Brume d'horizon** : `wtHorizon`, jamais une couleur fixe.
