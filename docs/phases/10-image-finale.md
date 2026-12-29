# Phase 10. L'image finale

**But** : passer de « bien » à « saisissant », sans nouvel objet. Skills : `pro-render`, `game-dev-terms`.

1. [x] Comparer PBR Neutral et AgX sur cinq vues, choisir, noter la décision · 12 → Neutral (D35) : AgX perd un tiers de la saturation des bleus et des ors
2. [x] Étalonnage : trois propositions, une retenue · 19 → « encre et or » (`film.ts`, D36). Une formule au lieu d'une LUT : la même image sur tous les paliers
3. [x] Régler les intensités ensemble : lune, graine, fleurs, lucioles · 11 → lune et sa route baissées, galaxies à 70 %, fleurs au repos plus claires ; l'arbre prend 37 % de l'attention au lieu de 33 (version 1)
4. [x] Bloom : seuil, rayon, coût ; halo équivalent sur les autres paliers · 11 → réglage gardé (0,32 ; 0,55 ; 1) contre plus fort et sans ; ailleurs, les halos se tassent sans blanchir (`ADDITIVE_OUTPUT_GLSL`)
5. [x] Profondeur de champ légère à la plongée, `high` seulement, si elle vaut son coût → `focus.ts` : demi-résolution, coût non mesurable en rendu logiciel (450 ms avec ou sans, 633 en pleine résolution)
6. [x] Nouvelle image fixe avec l'arbre (`pnpm look --poster`) → 49 Ko sur 90
7. [x] Demande en cours de phase : **le bourgeon devient l'arbre**. Détail dans la fiche 06, tâche 13

**Accepté quand**
- [x] Une capture sans interface peut servir d'affiche → `public/nuit.webp`, regardée
- [x] Les cinq couleurs de catégorie restent distinctes, y compris en vision daltonienne simulée → `tests/unit/image.test.ts`, écart d'au moins 15 dans les quatre visions (5,2 avant) ; pétales rendus mesurés en version 1 : 11,4 au moins
- [x] Pas de bandes dans le ciel sur écran 8 bits → aucun carré de 10 pixels d'une seule couleur, `high` et `balanced`
