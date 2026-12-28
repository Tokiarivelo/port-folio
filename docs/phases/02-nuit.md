# Phase 2. La nuit

**But** : le lieu où l'arbre va pousser, déjà beau avec une simple graine. Skill : `night-landscape`.

- [x] Ciel unique précalculé : fond, reflets, ambiance (`air.ts`) · termes 12, 14
- [x] Lune, nuages, étoiles (`views/sky.ts`)
- [x] Île, rive mouillée, rochers, trois rangs de collines (`views/land.ts`) · 1, 4, 21, 40
- [x] Lac : vagues, Fresnel, reflet planaire, chemin de lune (`views/water.ts`) · 7
- [x] Herbe au vent, lucioles, brume, graine gravée (`views/life.ts`) · 6, 10, 11, 16
- [x] Trois paliers, gouverneur d'images par seconde, choix du visiteur (`quality.ts`) · 60
- [x] Mouvement réduit, onglet caché, perte du contexte WebGL
- [ ] Mesure sur un vrai téléphone Android et un iPhone

**Accepté quand**
- [x] Même image sur les trois paliers, détail mis à part (`pnpm look`)
- [x] Moins de 100 appels de dessin : 41, 24 et 11
- [x] Aucune mémoire perdue après plusieurs changements de palier (`pnpm visit`)
- [ ] 45 images/s sur téléphone de milieu de gamme en `balanced`
