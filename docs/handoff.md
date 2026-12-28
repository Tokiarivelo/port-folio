# Reprise

**28 décembre 2026.** Phases 0 à 2 faites. Prochaine : **phase 3, l'arbre, première forme**.

## État

- Le site se génère en statique : accueil, 29 fleurs, version texte.
- Décor : nuit, lune, lac avec reflet, île, herbe, lucioles, graine lumineuse. Il n'y a **pas encore d'arbre**.
- Contrôles : `pnpm check`, `pnpm look` (8 vues) et `pnpm visit` (8 points) passent. JavaScript initial 78 Ko, moteur 144 Ko (gzip).
- Appels de dessin : 41 en `high`, 24 en `balanced`, 11 en `performance`.

## Choix à connaître

- `docs/decisions.md`, surtout D3 (la route est l'état), D4 (le temps est une entrée) et D8 (TypeScript 6).
- Les pièges de rendu déjà rencontrés sont à la fin de `.claude/rules/moteur-3d.md`.

## Suite

1. Phase 3, tâche 1 : fiche chiffrée de l'arbre en tête de `scripts/blender/build_tree.py`.
2. Phase 3, tâches 2 à 4 : bois, racines, masse du feuillage. Trois tours de correction de silhouette dans le site.
3. Phase 3, tâches 5 et 6 : instant de pousse et 29 ancrages, dont dépendent les phases 5 et 6.

## En attente

- Relecture du contenu (`app/data/portfolio.ts`) et accord pour les projets de clients cités.
- Pas mesuré : vrai téléphone, Firefox, Safari.
- Node 24.11 fonctionne ici, mais Nuxt 4.7 demande 24.15 ou plus.
- Branche `refonte-nuxt`, posée sur l'historique de `main` (ancien site Next.js). `main` est relié à Vercel : l'y envoyer met le site en ligne.
