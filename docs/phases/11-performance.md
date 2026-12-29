# Phase 11. Performance

**But** : fluide sur de vrais appareils, pas seulement ici. Règle : `.claude/rules/performance.md`.

1. [ ] Mesurer sur un Android de milieu de gamme, un iPhone, un portable à puce Intel et une machine récente ; tableau appareil, palier, images/s, mémoire · 60
   **Attend les appareils.** L'outil est prêt : ouvrir le site avec `?mesure`, « Mesurer les trois qualités » (30 s environ), « Copier le résultat ».
2. [ ] Trouver la limite (pixels, sommets, processeur) avant de corriger · 60
   Le même panneau la donne, palier par palier (`gauge.ts`). Attend les appareils.
3. [x] Chargement dans l'ordre : texte, nuit, arbre, fleurs, reste ; la scène vit déjà pendant ce temps
   La graine tombe pendant le téléchargement, l'arbre se greffe ensuite. En 4G lente : texte à 0,3 s, décor vivant à 3,8 s (11,8 s avant), arbre à 10 s. `pnpm visit retard`.
4. [x] Décodeurs KTX2 et Meshopt servis par le site, chargés seulement s'il le faut · 56
   Meshopt est dans le morceau du moteur, chargé à la demande ; aucune texture KTX2 (D17), donc aucun décodeur. `pnpm mesure poids` : rien ne vient d'ailleurs.
5. [x] Moteur dans un worker avec `OffscreenCanvas` : essai mesuré, gardé seulement s'il libère vraiment la page
   Gardé (D40). Plus longue tâche de la page : 184 ms → 0 ; pire réaction : 137 ms → environ 20 ms.
6. [x] WebGPU : essai mesuré sur une vue, décision notée
   Écarté (D41).
7. [ ] Dix minutes ouvertes : mémoire stable, téléphone tiède
   Mémoire : 8,2 Mo de JavaScript, en palier dès la cinquième minute ; 41 Mo de vidéo et 36 objets du début à la fin (`pnpm mesure veille --minutes 10`). Reste la chaleur, sur un vrai téléphone : `?mesure`, « Suivre 10 minutes ».

**Accepté quand**
- [ ] 60, 45 et 30 images/s tenues selon le palier (vrais appareils)
- [x] Texte affiché en moins de 1,5 s et réaction en moins de 200 ms sur 4G simulée : 0,3 s et une vingtaine de ms (`pnpm mesure chargement`, 4G lente ; le frein du processeur, ×4, ne touche que la page, pas le worker)
- [x] Tout le décor sous 5 Mo téléchargés, sous 200 Mo de mémoire vidéo : 1,7 Mo ; 195 Mo au pire (écran dense, `high`), 71 Mo sur téléphone (`pnpm mesure poids video`)
- [x] Lighthouse mobile à 95 ou plus en performance et accessibilité : 99 et 100, deux passages de suite, sur le site produit servi en local

## Mesuré ici, le 29 décembre 2026 (sans carte graphique)

| | Avant | Après |
|---|---|---|
| Triangles au pire instant de la croissance, `high` | 682 000 | 490 000 |
| Mémoire vidéo, écran dense en `high` | 592 Mo | 195 Mo |
| Mémoire vidéo, téléphone en `balanced` | 117 Mo | 71 Mo |
| Plus longue tâche de la page au chargement, processeur ×4 | 2 439 ms | 0 |
