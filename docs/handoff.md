# Reprise

**29 décembre 2026.** Phases 0 à 10 faites. Prochaine : **phase 11, la performance** (`docs/phases/11-performance.md`).

## État

- L'arbre existe en cinq versions (`app/engine/looks.ts`), choisies dans les réglages ou par `?version=1..5`. **Version 5, « Lucioles », par défaut.** 29 fleurs, une par entrée du portfolio.
- Croissance de 20 s, **une seule plante du bourgeon à l'arbre** : la tige sort du cocon (`views/seed.ts`), le bourgeon monte (`views/sprout.ts`), la tige devient tronc, les branches sortent du bourgeon une à une (`growth.ts`), puis les feuilles, puis les boutons de fleurs, portés par leur rameau. Elle servira à la vue cinématographique demandée pour plus tard : tout est fonction du temps (`sceneAt`).
- **L'image finale** (phase 10) : étalonnage « encre et or », courbe et tramage au même endroit (`film.ts`), flou léger face à une fleur en `high` (`focus.ts`), couleurs de catégorie distinctes pour les daltoniens.
- **Le monde** (phase 9) : ruines (`views/ruins.ts`), eau claire et caustiques près de la rive (`shallows.ts`), rayons de lune (`views/rays.ts`), fougères, fleurs sauvages et roseaux (`views/undergrowth.ts`), lucioles attirées et brume qui se lève (`views/life.ts`). Place des ruines, force des rayons et densité des plantes : par version dans `looks.ts`. Tout se coupe dans `TIER_SETTINGS`.
- **Almanach** : fiche à double filet d'or avec la planche de l'espèce ; sur téléphone, une feuille à trois hauteurs ; réglages derrière un seul bouton ; graine de chargement ; invitation à la première visite ; transitions de page.
- Contrôles passés le 29 décembre : `pnpm check` ; `pnpm run access` ; `pnpm visit` ; `pnpm look`, 16 vues regardées ; croissance regardée dans les cinq versions, téléphone debout et couché.
- JavaScript initial 83,0 Ko sur 90 ; moteur 215,2 sur 230. La vue la plus lourde est la version 2 en `high` : 83 appels, 493 000 triangles. Il ne reste presque rien pour un nouvel objet.

## Téléphone d'abord

Règle permanente, `.claude/rules/mobile.md`. À retenir :

- La mise en page dépend du **format** de l'écran, par la même condition dans le CSS et dans le moteur (`besideText`, `camera.ts`). Changer l'un oblige à changer l'autre.
- `--sheet` et `--edge` (`main.css`) donnent la place de la fiche ; `subjectShift` met la fleur au milieu du reste. Un test le vérifie.
- La feuille est portée par le défilement de la page. Ne pas y ajouter de geste en JavaScript.

## Outils

- `pnpm run access` (sans `run`, pnpm lance sa propre commande `access`) : cinq parties indépendantes (`accueil`, `fiche`, `parcours`, `versions`, `clavier`). Trois à la fois au plus, sinon le rendu logiciel sature.
- `pnpm visit http://…` sur une copie du site permet de reconstruire pendant qu'il tourne.
- `pnpm look --recit --de 2 --a 8 --pas 0.5` : détail de la germination.
- Artefact privé « The World Tree » : `pnpm artefact`, puis envoyer `build/artefact`.
- Refaire un arbre : `~/.venvs/bpy/bin/python scripts/blender/build_tree.py lucioles`, puis `node scripts/pack-tree.mjs build/lucioles.glb public/models/lucioles.glb`.

## Choix à connaître

`docs/decisions.md`, D14 à D39. Pièges de rendu : fin de `.claude/rules/moteur-3d.md`.

## Suite

1. Phase 11 : mesurer sur de vrais appareils, puis les 653 000 triangles de la croissance en `high`.
2. Phase 12 : le son prend place dans `SceneSettings.vue`, à côté du mouvement.

## En attente

- **Jamais essayé sur un vrai téléphone**, ni sur une vraie carte graphique, ni dans Firefox ou Safari. Coins creusés (`corner-shape`) et transitions : là où ils manquent, coins droits et changement simple.
- Un passage avec un vrai lecteur d'écran (`docs/accessibilite.md`).
- `references/interface/` et `references/environnement/` ne sont pas dans le dépôt : ni la fiche ni les ruines n'ont été comparées à ces modèles.
- Vers 2 s du récit, le sol tout près de la caméra montre des taches très sombres. Le texte les couvre sur téléphone.
- Palier `high` pendant la croissance : 653 000 triangles sur les images où l'ombre se redessine, budget 500 000. Pour la phase 11.
- Choix de la version à garder par défaut, et relecture du contenu (`app/data/portfolio.ts`).
- **Tout envoi sur `main` met le site en ligne** par Vercel.
