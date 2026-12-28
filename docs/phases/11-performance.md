# Phase 11. Performance

**But** : fluide sur de vrais appareils, pas seulement ici. Règle : `.claude/rules/performance.md`.

1. [ ] Mesurer sur un Android de milieu de gamme, un iPhone, un portable à puce Intel et une machine récente ; tableau appareil, palier, images/s, mémoire · 60
2. [ ] Trouver la limite (pixels, sommets, processeur) avant de corriger · 60
3. [ ] Chargement dans l'ordre : texte, nuit, arbre, fleurs, reste ; la scène vit déjà pendant ce temps
4. [ ] Décodeurs KTX2 et Meshopt servis par le site, chargés seulement s'il le faut · 56
5. [ ] Moteur dans un worker avec `OffscreenCanvas` : essai mesuré, gardé seulement s'il libère vraiment la page
6. [ ] WebGPU : essai mesuré sur une vue, décision notée
7. [ ] Dix minutes ouvertes : mémoire stable, téléphone tiède

**Accepté quand**
- [ ] 60, 45 et 30 images/s tenues selon le palier
- [ ] Texte affiché en moins de 1,5 s et réaction en moins de 200 ms sur 4G simulée
- [ ] Tout le décor sous 5 Mo téléchargés, sous 200 Mo de mémoire vidéo
- [ ] Lighthouse mobile à 95 ou plus en performance et accessibilité
