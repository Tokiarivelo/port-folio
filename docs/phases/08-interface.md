# Phase 8. L'almanach

**But** : une interface qui a l'air d'appartenir à ce monde, et qu'on lit sans effort. **Référence** : `references/interface/almanach-panneaux-jeu.jpeg`.

1. [x] Panneau de fleur : page d'almanach (double filet d'or, coins creusés), planche de l'espèce en filigrane, ouverture en 320 ms → `app/pages/fleur/[id].vue`, `SpeciesPlate.vue`
2. [x] Sur téléphone : panneau en bas, trois hauteurs, qui se tire au doigt. C'est le défilement de la page qui le porte
3. [x] Chargement : la graine s'emplit d'or selon l'avancement réel ; jamais bloquant · 44 → `SeedLoader.vue`, `onProgress` du moteur
4. [x] Filtre par catégorie : les autres fleurs s'éteignent
5. [x] Réglages réunis derrière un seul bouton : qualité, version, mouvement → `SceneSettings.vue`. Le son y prendra place avec la phase 12
6. [x] Première visite : une fleur respire plus fort jusqu'au premier choix, avec une ligne qui le dit · 44
7. [x] Transitions entre pages par `ViewTransition`, le décor restant en direct dessous
8. [x] Demande : toujours utilisable sur téléphone → `.claude/rules/mobile.md`, un seul critère de mise en page partagé avec le moteur

**Accepté quand**
- [x] Parcours complet au clavier, noté pas à pas → `docs/accessibilite.md`, `pnpm run access clavier`
- [ ] Parcours au lecteur d'écran : structure lue contrôlée ; reste un vrai passage avec VoiceOver ou NVDA
- [x] Contraste de 4,5:1 mesuré sur les vraies images → 7,2 au plus bas, `pnpm run access`
- [x] Zoom à 200 % sans perte de contenu → même outil, 640 × 400
- [x] JavaScript initial toujours sous 90 Ko → 82,8 Ko
