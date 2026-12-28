# Décisions

Le cahier des charges garde la vision. Quand il parle d'outils, ce tableau l'emporte.

| N° | Décision | Remplace | Raison |
|---|---|---|---|
| D1 | Nuxt 4 généré en **statique**, sans backend | Next.js et React Three Fiber | Demande du projet. Du HTML servi tel quel est ce qu'il y a de plus rapide et de moins cher |
| D2 | `three` directement, sans TresJS | Composants 3D déclaratifs | Aucune réactivité dans la boucle de rendu, moteur testable sans navigateur, 144 Ko au lieu de deux couches |
| D3 | La route est l'état, pas de store | Zustand | Lien partageable, bouton Retour et référencement sans code de synchronisation |
| D4 | Pas de GSAP : une fonction du temps | Timeline GSAP | Passer, figer et rejouer deviennent un simple changement de `t`, vérifiable par test |
| D5 | Une seule ambiance : la nuit | | Un ciel précalculé, donc cohérent et presque gratuit |
| D6 | Courbe PBR Neutral | ACES | ACES délave l'or et le cyan ; AgX grise les bleus. Comparaison prévue en phase 10 |
| D7 | Tests : Vitest sans DOM, puis un vrai navigateur pour l'image | Tests de composants | La logique se vérifie en secondes, le rendu ne se juge qu'à l'image |
| D8 | TypeScript 6 | TypeScript 7 | `vue-tsc` 3.4 et `typescript-eslint` 8.77 ne prennent pas encore en charge la version 7. À lever dès que c'est le cas (`pnpm-workspace.yaml`) |
| D9 | Le bloom ne sert qu'au palier `high` | | Les autres paliers ont un halo additif qui donne presque le même éclat |
| D10 | Ni téléphone ni adresse postale sur le site | CV complet | Page publique indexée ; l'e-mail suffit |
| D11 | Projets privés et clients : seulement ce que dit le CV, sans lien ni capture | | Confidentialité. Vérifié par un test |
| D12 | Captures refaites par script, sur des pages publiques | Images à la main | Reproductible, et rien de privé à l'écran |
| D13 | Vercel sert le site généré tel quel (`vercel.json`), version de pnpm fixée | Préréglage Next.js du projet Vercel | Le site en ligne est exactement celui que `pnpm check` a contrôlé |
