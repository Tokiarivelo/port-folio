# Phase 7. La caméra

**But** : explorer sans se perdre ni avoir le tournis. Skill : `motion-design`.

1. [x] Exploration : tourner et s'approcher, amortis, bornés (10 à 34 m, jamais sous l'eau ni dans le bois) · 25, 31 → 15 à 68 m, voir D20
2. [x] Plongée vers une fleur en 1,4 s (jusqu'à 2,5 s pour un demi-tour, D62), position calculée depuis son ancrage, fleur dans la partie libre de l'écran
3. [x] Contournement si une branche cache la fleur · 32 → et le feuillage s’écarte devant la fleur ouverte, rameaux compris ; elle se présente de face sur les cinq arbres (D78, `tests/unit/plunge.test.ts`)
4. [x] Passage direct d'une fleur à la suivante
5. [x] Retour à la vue d'ensemble, à l'endroit d'où l'on est parti
6. [x] Tactile : un doigt tourne, deux doigts approchent, la page défile toujours depuis le texte
7. [x] Clavier : flèches pour tourner, Entrée pour ouvrir, Échap pour revenir

**Accepté quand**
- [x] Les 29 fleurs, une par une : visible, non coupée, non cachée par le panneau (planche générée par `pnpm look`) → `pnpm look --fleurs --version 5`, planche regardée : 29 visibles
- [x] Même trajet à 30 et à 120 images/s (test) → `tests/unit/story.test.ts`
- [x] On peut interrompre une plongée à tout moment
- [x] Arrivée devant la fleur, la caméra n'en repart plus : ni tour de l'arbre, ni aller et retour, sur les cinq versions (`tests/unit/plunge.test.ts`)

**Fin de la tranche verticale** : relire le § 13.4 du cahier, point par point, avant de continuer.
