---
name: motion-design
description: Concevoir et régler les mouvements de The World Tree (croissance de l'arbre, caméra, ouverture des fleurs, transitions d'interface). À utiliser pour toute animation, transition, trajectoire de caméra ou réglage de durée et de courbe.
---

# Mouvement

**Un mouvement explique ou il n'existe pas.** Il dit d'où vient un élément, ce qui vient de changer, ou où regarder.

## Une seule horloge

La cinématique est une fonction pure : `sceneAt(t)` donne croissance, caméra, lumière et fleurs à l'instant `t`. Pause, reprise, passage et relecture ne font que changer `t`. Aucune animation ne se lance « à côté ».

- Passer = aller à la fin en un fondu de 600 ms, pas une coupure.
- Test : `sceneAt(t)` donne le même résultat que l'on arrive par lecture ou par saut.
- Évènements nommés du cahier (`seed-fall` … `exploration-enabled`) : des bornes dans un tableau, pas des minuteries.

## Durées et courbes

| Mouvement | Durée | Courbe |
|---|---|---|
| Survol, focus, bouton | 120 à 180 ms | sortie douce |
| Panneau qui s'ouvre | 280 à 360 ms | sortie douce |
| Panneau qui se ferme | 200 ms | entrée douce |
| Caméra vers une fleur | 1,2 à 1,6 s | entrée et sortie, vitesse nulle aux deux bouts |
| Croissance, puis film des branches | 10 s, puis 8 × 5,2 s et 6 s de recul | chaque partie démarre vite et finit lentement |
| Fondu entre deux plans | 0,75 s, à travers un flou | entrée et sortie |
| Légende : repère, trait, cadre, puis lettres | 0,7 s de structure, 9 à 24 ms par lettre ; sortie 0,2 s | sortie douce |
| Vent, respiration du halo | 4 à 8 s par cycle | sinus à deux fréquences |

- Une plante grandit par les bouts : allonger depuis le pied, puis épaissir. Jamais révéler l'adulte morceau par morceau. Jeune : droite, fine, vert tendre ; vieille : étalée, tordue.
- La croissance se recouvre : une étape commence avant la fin de la précédente, sinon on voit des tranches.
- L'impact de la noix : écrasement court, volume conservé, poussière, onde sur l'herbe. Pas de secousse de caméra forte.
- La caméra suit une courbe continue. Hors du film, elle n'est jamais à moins de 6 m du tronc. Pas de changement brusque de focale.
- Interface : `transform` et `opacity` seulement, en CSS. On peut toujours interrompre.

## Le film des branches

Grammaire relevée sur le générique de Bridgerton, saison 1 (`references/generique/`) : 12 plans de 4 à 7 s, un travelling lent qui ne s'arrête jamais, le bois en gros plan, un fondu de 0,6 s à travers le flou, des textes courts à côté du sujet, d'un côté puis de l'autre.

- **Un plan = une phrase** : le rameau avance, la fleur s'ouvre, la légende dit ce que c'est, on lit. Dans cet ordre, sans rien d'autre à l'écran.
- La caméra vise le **bout du rameau** (`tipAt`), pas la place de la fleur : c'est ce qui fait la poursuite.
- L'ordre est celui des années, et celui de l'arbre : les plus anciennes sur les branches basses (`plant`), les récentes vers la cime. Une nouvelle étape s'ajoute dans `journey` (`portfolio.ts`) et dans `STOPS` (`timeline.ts`) ; un test compare les deux.
- Pendant le film, le feuillage est clairsemé (`LEAFAGE`) : sinon la branche se perd. Il se referme au recul final.
- Seul le bois peut couper l'image : l'angle se choisit contre lui (`scout`). À regarder sur téléphone, où le champ est plus haut.
- Une légende se lit en 3 s au moins une fois écrite, et tient sur trois lignes. Le texte prend sa place dès le début : rien ne bouge pendant qu'il s'écrit.

## Mouvement réduit

Avec `prefers-reduced-motion` : l'arbre est déjà grand, la caméra coupe en fondu, le décor est une image fixe. L'expérience reste complète.
