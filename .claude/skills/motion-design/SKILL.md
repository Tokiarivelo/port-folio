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
| Croissance complète | 20 s | chaque partie démarre vite et finit lentement |
| Vent, respiration du halo | 4 à 8 s par cycle | sinus à deux fréquences |

- Une plante grandit par les bouts : allonger depuis le pied, puis épaissir. Jamais révéler l'adulte morceau par morceau. Jeune : droite, fine, vert tendre ; vieille : étalée, tordue.
- La croissance se recouvre : une étape commence avant la fin de la précédente, sinon on voit des tranches.
- L'impact de la noix : écrasement court, volume conservé, poussière, onde sur l'herbe. Pas de secousse de caméra forte.
- La caméra suit une courbe continue et n'est jamais à moins de 6 m du tronc. Pas de changement brusque de focale.
- Interface : `transform` et `opacity` seulement, en CSS. On peut toujours interrompre.

## Mouvement réduit

Avec `prefers-reduced-motion` : l'arbre est déjà grand, la caméra coupe en fondu, le décor est une image fixe. L'expérience reste complète.
