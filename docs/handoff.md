# Reprise

**28 décembre 2026.** Phases 0 à 7 faites. Prochaine : **phase 8, l'almanach**.

## État

- L'arbre existe en cinq versions (`app/engine/looks.ts`), choisies dans la page ou par `?version=1..5`. **Version 5, « Lucioles », par défaut** : feuilles rondes bleu ardoise, bois cuivré, essaims dorés, nuit sarcelle.
- 29 fleurs, une par entrée du portfolio. Croissance de 16 s qu'on peut passer, mettre en pause et revoir. Caméra : tourner, approcher, plonger vers une fleur, revenir.
- Contrôles passés : `pnpm check` (45 tests), `pnpm visit` (11 points), `pnpm look`, planches `--recit` et `--fleurs` des cinq versions.
- Version 5 : 42 appels et 389 000 triangles en `balanced`, 59 et 421 000 en `high`. La plus lourde est la version 2 en `high` : 76 et 489 000.

## Choix à connaître

- `docs/decisions.md`, D14 à D21 : versions, couleur mesurée sur l'image modèle, feuilles tournées vers l'œil, WebP plutôt que KTX2.
- Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.
- Artefact privé « The World Tree » : `pnpm artefact`, puis envoyer `build/artefact`.

## Refaire un arbre

`~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`. Ensuite `pnpm look --poster` si la version par défaut a changé.

## Suite

1. Relire le § 13.4 du cahier, point par point : c'est la fin de la tranche verticale.
2. Phase 8, tâche 1.

## En attente

- Pas mesuré : fluidité sur une vraie carte graphique, vrai téléphone, Firefox, Safari. Tout a été vu en rendu logiciel.
- Choix de la version à garder par défaut, et sort des autres.
- Relecture du contenu (`app/data/portfolio.ts`).
- **Tout envoi sur `main` met le site en ligne** par Vercel.
