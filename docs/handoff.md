# Reprise

**29 décembre 2026.** Phases 0 à 7 faites ; la croissance (phase 6) a été refaite. Prochaine : **phase 8, l'almanach**.

## État

- L'arbre existe en cinq versions (`app/engine/looks.ts`), choisies dans la page ou par `?version=1..5`. **Version 5, « Lucioles », par défaut** : feuilles rondes bleu ardoise, bois cuivré, essaims dorés, nuit sarcelle.
- 29 fleurs, une par entrée du portfolio. Caméra : tourner, approcher, plonger vers une fleur, revenir.
- **Croissance de 20 s, celle d'une vraie plante** : noix, crosse, cotylédons, feuilles paire après paire, jeune arbre, adulte. On peut la passer, la mettre en pause et la revoir. L'image finale n'a pas changé.
- Contrôles passés le 29 décembre : `pnpm check` ; `pnpm visit`, 15 points ; `pnpm look`, 12 vues ; planche `--recit` des cinq versions.
- Version 5 : 42 appels et 389 000 triangles en `balanced`, 59 et 421 000 en `high`. La plus lourde est la version 2 en `high` : 76 et 489 000.

## Comment pousse l'arbre

- `timeline.ts` dit quand (`sceneAt`, `stemAt`, `pairAt`), `growth.ts` calcule (squelette retrouvé dans le modèle, `poseAt`), `views/bones.ts` l'envoie au shader, `views/sprout.ts` dessine la plantule.
- L'arbre prend le relais **dans** la tige de la plantule. Ses feuilles attendent que sa cime y arrive (`LEAFING`), sinon elles percent la tige.
- Modèles réels dans `references/pousse/`, images hors du dépôt ; sources et licences dans `sources.csv`.
- Détail d'un moment : `pnpm look --recit --de 4 --a 9 --pas 0.5`.

## Choix à connaître

- `docs/decisions.md`, D14 à D24 : croissance, versions, couleur mesurée sur l'image modèle, feuilles tournées vers l'œil, WebP plutôt que KTX2.
- Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.
- Artefact privé « The World Tree » : `pnpm artefact`, puis envoyer `build/artefact`.

## Refaire un arbre

`~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`. Ensuite `pnpm look --poster` si la version par défaut a changé.

## Suite

1. Relire le § 13.4 du cahier, point par point : c'est la fin de la tranche verticale.
2. Phase 8, tâche 1.

## En attente

- Palier `high`, pendant la croissance : 653 000 triangles sur les images où l'ombre se redessine, pour un budget de 500 000. C'était déjà le cas avant la reprise. À régler en phase 11.
- Pas mesuré : fluidité sur une vraie carte graphique, vrai téléphone, Firefox, Safari. Tout a été vu en rendu logiciel.
- Choix de la version à garder par défaut, et sort des autres.
- Relecture du contenu (`app/data/portfolio.ts`).
- **Tout envoi sur `main` met le site en ligne** par Vercel.
