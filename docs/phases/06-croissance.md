# Phase 6. La croissance

**But** : la noix tombe, le monde prend racine. 16 secondes qu'on peut passer, mettre en pause et revoir. Skill : `motion-design`.

| Temps | Évènement | À l'image |
|---|---|---|
| 0 à 2 s | `seed-fall` | La noix tombe dans la lumière de lune |
| 2 à 3 s | `seed-impact` | Écrasement bref, poussière, onde dans l'herbe |
| 3 à 5 s | `roots-start` | Les racines s'étirent, l'or coule dans les gravures |
| 5 à 7 s | `sprout-visible` | Une pousse sort |
| 7 à 10 s | `trunk-grown` | Le tronc monte et se tord, la caméra recule |
| 10 à 12 s | `branches-grown` | Les branches s'ouvrent |
| 12 à 14 s | `leaves-appeared` | Les feuilles, de l'intérieur vers les bouts |
| 14 à 16 s | `flowers-bloomed` | Les fleurs s'ouvrent, catégorie par catégorie |
| fin | `world-revealed`, `exploration-enabled` | La main passe au visiteur |

1. [x] `app/engine/timeline.ts` : `sceneAt(t)` pure, bornes dans un tableau · 51
2. [x] `uGrowth` branché sur le bois, les feuilles et les fleurs
3. [x] Caméra sur courbe continue, regard qui suit le point de pousse · 25
4. [x] Poussière de l'impact et pollen, position calculée depuis `t` · 16
5. [x] Commandes : passer, pause, reprendre, revoir ; Échap passe
6. [x] Une seule lecture par visiteur : aux visites suivantes l'arbre est déjà grand
7. [x] Arrivée directe sur une fleur ou mouvement réduit : pas de cinématique
8. [x] États du site écrits comme une machine à états · 34

**Accepté quand**
- [x] Test : `sceneAt(t)` identique par lecture et par saut, pour 200 instants → `tests/unit/story.test.ts`
- [x] Aucune étape ne « saute » : planche de 16 images, une par seconde, regardée → `pnpm look --recit --version n` ; l’arbre grandit depuis le pied, comme une pousse
- [x] Passer prend moins d'une seconde, à tout moment → minuterie de 0,6 s
- [x] Le contenu HTML reste utilisable pendant toute la séquence

**Risques** : séquence trop longue (raccourcir à 11 s si l'attention tombe) ; branches qui apparaissent en tranches (recouvrir les étapes).
