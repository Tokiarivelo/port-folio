# Toujours utilisable sur téléphone

**Demande permanente** : chaque écran, chaque composant et chaque réglage de la 3D se conçoit d'abord pour un téléphone tenu en main, puis s'élargit. Une tâche dont la version téléphone n'a pas été **regardée** n'est pas terminée.

- **Largeurs à tenir** : 320, 390 (référence), 768 et 1280 px, plus le téléphone couché (844 × 390). Jamais de défilement horizontal, ni de texte coupé.
- **Un seul critère**, le format : `(max-aspect-ratio: 23/20), (max-width: 34.99rem)`. Image debout ou très étroite : texte en bas, décor en haut. Sinon, texte à gauche. Le moteur suit le même (`besideText`, `camera.ts`) : les deux changent ensemble.
- **Doigt** : cibles d'au moins 44 px, espacées. Rien n'existe seulement au survol. Le défilement vertical de la page n'est jamais confisqué par le décor.
- **Hauteurs** en `svh`, jamais `vh` : la barre du navigateur bouge. Bords avec `env(safe-area-inset-*)`.
- **Champs** à 16 px au moins, sinon iOS agrandit la page.
- **3D** : le sujet reste entier et visible dans la partie libre, en portrait comme en paysage ; palier `balanced` ou `performance`, jamais `high` par défaut au doigt.
- **Contrôle** : `pnpm run access` (largeurs, cibles, contraste, clavier) et `pnpm look telephone fleur-tel petit couche tablette`, images regardées. Un nouvel écran s'ajoute aux deux.
- L'émulation ne remplace pas un vrai appareil : le dire tant que l'essai n'a pas eu lieu.
