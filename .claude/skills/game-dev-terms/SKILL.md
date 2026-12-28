---
name: game-dev-terms
description: Vocabulaire précis du rendu temps réel et du jeu, adapté à The World Tree, pour transformer une demande vague (« plus beau », « plus réaliste », « plus vivant ») en un changement exact, vérifiable et dans le budget. À utiliser quand une demande visuelle est floue, pour rédiger une tâche de phase, ou pour choisir un effet (bruit, normales, occlusion, translucidité, reflets, caustiques, brume, bloom, LUT, LOD, instancing...).
---

# Nommer ce qu'on veut

« Rends-le plus beau » oblige à deviner. « Brume plus dense près de l'eau, lue dans `wtHorizon` » se réalise et se vérifie.

## Méthode

1. Traduire la demande en **un seul terme** (table ci-dessous). Si elle en contient plusieurs, les ordonner et les faire un par un.
2. Lire sa fiche dans `references/termes.md` : ce que c'est, où on en est ici, la consigne prête à l'emploi.
3. Prendre une image avant (`pnpm look --url ... bureau`), faire le changement, reprendre la même.
4. Finir la consigne par la clause commune.

## Clause commune, à la fin de chaque consigne

> Ne change que cette chose. Les trois paliers continuent de marcher (`performance`, `balanced`, `high`), sous 100 appels de dessin et 500 000 triangles. Le décor reste déterministe : même graine et même instant, même image. Le mouvement réduit et l'absence de WebGL restent corrects. Montre la même vue avant et après.

## De la phrase vague au terme

| On dit | On cherche |
|---|---|
| « Ça fait faux », « ça fait plastique » | 3 rugosité, 13 PBR, 1 bruit |
| « C'est plat » | 2 normales, 4 occlusion, 5 ombres |
| « Ça flotte » | 4 occlusion et contact, 5 ombres |
| « Les feuilles sont mortes » | 6 translucidité, 9 bord de lumière |
| « Il manque de la magie » | 11 halo, 16 particules, 18 rayons |
| « On ne sait pas où regarder » | 9 bord, 12 exposition, 19 étalonnage, 21 plans |
| « C'est vide » | 42 disque de Poisson, 17 décalques, 21 plans |
| « L'eau fait bizarre » | 7 reflet, 8 caustiques, 10 brume |
| « La caméra est désagréable » | 25 accélération, 31 avance, 32 bras à ressort |
| « On n'arrive pas à cliquer » | 30 zones généreuses |
| « Ça rame » | 60 budget d'image d'abord, puis 54, 55, 56 |

Les choix fermes restent dans `.claude/rules/rendu.md`, qui l'emporte sur les fiches.
