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
| Caméra vers une fleur | 1,4 s, jusqu'à 2,5 s pour un demi-tour | entrée et sortie, vitesse nulle aux deux bouts |
| Croissance, puis film des branches | 10 s, puis 8 × 7,4 s et 6 s de recul | un seul plan |
| D'une fleur à la branche suivante, puis devant sa fleur | 3 s, puis 2,7 s, qui se touchent | `glide` : ni vitesse ni élan aux deux bouts |
| Légende : repère, trait, cadre, puis lettres | 0,7 s de structure, 9 à 24 ms par lettre ; sortie 0,2 s | sortie douce |
| Vent, respiration du halo | 4 à 8 s par cycle | sinus à deux fréquences |

- Une plante grandit par les bouts : allonger depuis le pied, puis épaissir. Jamais révéler l'adulte morceau par morceau. Jeune : droite, fine, vert tendre ; vieille : étalée, tordue.
- La croissance se recouvre : une étape commence avant la fin de la précédente, sinon on voit des tranches.
- L'impact de la noix : écrasement court, volume conservé, poussière, onde sur l'herbe. Pas de secousse de caméra forte.
- Une plongée tourne autour de ce que l'œil regarde, jamais autour du tronc : sinon elle dépasse la fleur et se retourne. Elle évite le bois (`routeBetween`).
- La caméra suit une courbe continue. Hors du film, elle n'est jamais à moins de 6 m du tronc. Pas de changement brusque de focale.
- Interface : `transform` et `opacity` seulement, en CSS. On peut toujours interrompre.

## Le film des branches

Grammaire relevée sur le générique de Bridgerton, saison 1 (`references/generique/`) : 12 plans de 4 à 7 s, un travelling lent qui ne s'arrête jamais, le bois en gros plan, un fondu de 0,6 s à travers le flou, des textes courts à côté du sujet, d'un côté puis de l'autre. Le site garde tout sauf le fondu : **un seul plan, sans coupure** (D58).

- **Une branche = une phrase** : elle avance, la fleur s'ouvre, la légende dit ce que c'est, on lit. Dans cet ordre, sans rien d'autre à l'écran.
- La caméra vise le **bout qui pousse** (`chasePoint`), pas la place de la fleur, et se tient derrière lui : c'est ce qui fait la poursuite.
- **Le mouvement suivant commence avant la fin du précédent.** Pendant qu'on lit, la branche d'après sort au ralenti ; la lumière quitte la fleur et y saute, la caméra la suit. Un déplacement a toujours une raison visible.
- Dans un virage, l'œil recule un peu (`BREATH`) et l'image penche (`BANK`). Devant une fleur, il dérive sans s'arrêter (`DRIFT`) : tout l'arc doit être dégagé, pas seulement son milieu.
- Une transition de montage (filé, bokeh, percée de lumière) cache une coupe. Sans coupe, on en filme le geste dans le décor.
- L'ordre est celui des années, et celui de l'arbre : les plus anciennes sur les branches basses (`plant`), les récentes vers la cime. Une nouvelle étape s'ajoute dans `journey` (`portfolio.ts`) et dans `STOPS` (`timeline.ts`) ; un test compare les deux.
- Pendant le film, le feuillage est clairsemé (`LEAFAGE`) : sinon la branche se perd. Il se referme au recul final.
- Seul le bois peut couper l'image : le trajet se choisit contre lui (`director.ts`, `choosePlan`), rameaux fins compris. `film.test.ts` le mesure sur les cinq arbres. À regarder sur téléphone, où le champ est plus haut.
- Une légende reste le temps de la lire (`readingTime`, 5 s au moins) : le récit ralentit (`paceAt`), ses instants ne bougent pas. Elle tient sur trois lignes. Le texte prend sa place dès le début : rien ne bouge pendant qu'il s'écrit.

## Mouvement réduit

Avec `prefers-reduced-motion` : l'arbre est déjà grand, la caméra coupe en fondu, le décor est une image fixe. L'expérience reste complète.
