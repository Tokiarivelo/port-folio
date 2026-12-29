# Phase 6. La croissance

**But** : la noix tombe, s'ouvre, et une vraie plante pousse jusqu'à l'arbre-monde. 20 secondes qu'on peut passer, mettre en pause et revoir. Skill : `motion-design`.

| Temps | Évènement | À l'image |
|---|---|---|
| 0 à 2 s | `seed-fall` | La noix tombe dans la nuit, sur une île nue |
| 2 à 3 s | `seed-impact` | Écrasement bref, poussière, onde dans l'herbe |
| 3 à 4 s | `roots-start` | La noix se fend par le haut, la lumière du dedans paraît |
| 4 à 6 s | `sprout-visible` | La tige sort en crosse, se redresse, ouvre ses deux cotylédons ; la noix se vide et s'enfonce |
| 6 à 9 s | `first-leaves` | Les feuilles se déroulent du bourgeon, paire après paire |
| 9 à 13 s | `sapling` | La tige devient bois : jeune arbre élancé, vert tendre, la caméra recule |
| 13 à 15 s | `trunk-grown` | Le tronc épaissit et se tord, le houppier s'ouvre |
| 15 à 17,6 s | `branches-grown`, `leaves-appeared` | Les branches s'étalent et retombent, les feuilles prennent leur bleu |
| 17 à 20 s | `flowers-bloomed` | Les lucioles s'allument, les dernières fleurs s'ouvrent ; les premiers boutons sont sortis vers 14 s |
| fin | `world-revealed`, `exploration-enabled` | La main passe au visiteur |

1. [x] `app/engine/timeline.ts` : `sceneAt(t)` pure, bornes dans un tableau · 51
2. [x] `uGrowth` branché sur le bois, les feuilles et les fleurs
3. [x] Caméra sur courbe continue, regard qui suit le point de pousse · 25
4. [x] Poussière de l'impact et pollen, position calculée depuis `t` · 16
5. [x] Commandes : passer, pause, reprendre, revoir ; Échap passe
6. [x] Une seule lecture par visiteur : aux visites suivantes l'arbre est déjà grand
7. [x] Arrivée directe sur une fleur ou mouvement réduit : pas de cinématique
8. [x] États du site écrits comme une machine à états · 34
9. [x] Reprise : `app/engine/growth.ts`, squelette retrouvé depuis le modèle ; chaque segment s'allonge et emporte ce qu'il porte
10. [x] Reprise : la plantule (`views/sprout.ts`), entre la noix et le jeune arbre
11. [x] Reprise : à la première visite, l'image d'attente est l'île nue (`public/aube.webp`), plus l'arbre adulte
12. [x] Reprise : le cocon est un vrai volume creux (`views/seed.ts`) ; la crosse sort d'entre ses deux valves, qui se couchent puis rentrent sous terre
13. [x] Reprise (phase 10) : une seule plante. Le tronc naît dans la tige verte, à sa longueur et sur sa ligne ; le bourgeon monte et laisse ses feuilles derrière lui ; les branches en sortent l'une après l'autre, puis les feuilles, puis des boutons de fleurs portés par leur rameau

**Accepté quand**
- [x] Test : `sceneAt(t)` identique par lecture et par saut, pour 200 instants → `tests/unit/story.test.ts`
- [x] Aucune étape ne « saute » : planche d'une image par seconde, regardée → `pnpm look --recit --version n`
- [x] À chaque instant, l'image est une plante entière et crédible, jamais un morceau de l'arbre adulte → même planche, et `tests/unit/growth.test.ts`
- [x] La plante ne rétrécit jamais à l'écran quand la caméra recule, dans les cinq versions → `tests/unit/growth.test.ts` (avant : de 0,32 à 0,21 de l'image entre 7 et 9,5 s)
- [x] Passer prend moins d'une seconde, à tout moment → minuterie de 0,6 s
- [x] Le contenu HTML reste utilisable pendant toute la séquence

**Risques** : séquence trop longue (raccourcir à 11 s si l'attention tombe) ; branches qui apparaissent en tranches (recouvrir les étapes).
