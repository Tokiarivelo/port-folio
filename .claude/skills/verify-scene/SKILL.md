---
name: verify-scene
description: Vérifier le rendu, le poids et la fluidité de The World Tree dans un vrai navigateur, sur chaque palier de qualité, téléphone, sans WebGL et en mouvement réduit. À utiliser après tout changement du moteur, d'un modèle, d'un matériau, d'une page ou d'un style, et avant de dire qu'une tâche est finie.
---

# Vérifier la scène

## Pendant le travail

Serveur de développement ouvert (`pnpm dev`), une ou deux vues à la fois :

```bash
pnpm look --url http://localhost:3000 bureau leger
```

Images dans `tests/visual/out/`. **Les ouvrir et les regarder**, en grand sur la zone modifiée. Noter ce qui cloche avant de corriger, puis reprendre une image à la même heure (`?t=12` fige le temps).

## Avant de livrer

```bash
pnpm check    # types, lint, tests ensemble, puis génération et poids
pnpm look     # toutes les vues, sur le site produit
pnpm run access   # téléphone, contraste, clavier, zoom
pnpm visit    # parcours, mémoire, arbre en retard, langues ; découpable : pnpm visit parcours
pnpm firefox  # récit, réglages, fiche et anglais dans un vrai Firefox
```

| Vue | Ce qu'on y contrôle |
|---|---|
| `bureau`, `equilibre`, `leger` | Même image d'un palier à l'autre : couleurs, exposition, sujet. Seul le détail baisse |
| `telephone`, `petit` | Couronne entière au-dessus du texte, invitation qui ne mord pas sur le nom |
| `fleur-tel`, `tablette`, `couche` | Fleur entière dans la partie que la fiche laisse libre |
| `fleur`, `texte` | Texte lisible sur le décor |
| `sans-webgl` | Image fixe, tout le contenu présent |
| `calme` | Rien ne bouge |
| `mesure` | Panneau `?mesure` entier, sous l'arbre |
| `recit-petit` | « Passer », son et pause tiennent sur 320 px |
| `reglages`, `reglages-tel`, `reglages-couche` | Volet entier ; son contenu défile, pas son cadre |

## Grille de lecture

1. En plissant les yeux : le regard va-t-il au sujet en premier ?
2. Bandes, blocs, stries, scintillement, coutures ? (défauts, à corriger)
3. Chaque objet est-il posé, éclairé par la même lune, plus clair ou plus sombre que ce qu'il a derrière lui ?
4. Le texte se lit-il sans effort ?
5. Appels de dessin et triangles sous le budget (`.claude/rules/performance.md`) ?

## Fluidité

`pnpm look` donne le temps par image de cette machine, plafonné à 16,7 ms par l'écran : bon pour repérer une régression, pas pour promettre 60 images/s ailleurs. `pnpm mesure` compte ce qui ne dépend pas de la carte graphique : `croissance`, `video`, `poids`, `veille`, `chargement`.

Pour un vrai téléphone : ouvrir le site avec `?mesure`, lancer « Mesurer les trois qualités », copier le résultat dans la phase. Il dit aussi ce qui retient les images.

Le pilote de test s'accroche à tous les onglets d'un téléphone et n'aboutit pas. Ouvrir la page avec `adb shell am start -a android.intent.action.VIEW -d …`, puis parler à ce seul onglet (`/json/list`). Une capture prise par ce chemin montre du vide sous la page : `adb exec-out screencap -p` dit la vérité.

## Son

On ne l'entend pas d'ici : `pnpm son` mesure les niveaux et le silence après un arrêt, `pnpm visit son` vérifie le parcours. Le jugement revient à l'auteur, sur la page d'écoute (`build/ecoute`).
