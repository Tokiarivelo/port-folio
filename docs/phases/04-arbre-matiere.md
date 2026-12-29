# Phase 4. L'arbre fini

**But** : l'arbre a l'air vieux, vivant et éclairé par cette lune. Skill : `pro-render`.

1. [x] Écorce : normales, occlusion et rugosité cuites en 1024 px ; triplanaire dans le sens de la pousse · 2, 3, 4, 15
2. [x] Mousse au-dessus et côté nord, racines sombres et lisses sous la ligne d'eau · 1, 3, 17 → sauf version 5, à longues fibres sans mousse
3. [x] Feuillage : quatre grappes modèles en instances, teinte et finesse par sommet · 54
4. [x] Contre-jour des feuilles, liseré froid côté lune · 6, 9
5. [x] Vent : tronc immobile, branches lentes, feuilles rapides, dans le shader
6. [x] Ombre de lune, une carte cadrée sur l'arbre ; sol assombri au pied · 5, 4
7. [x] Deuxième niveau de détail pour `performance` · 55
8. [x] Textures en KTX2, mesures avant et après · 56 → remplacé par un WebP de 32 Ko, voir D17

**Accepté quand**
- [ ] Plan à 6 m du tronc : ni flou, ni répétition visible, ni scintillement en bougeant → vu sur images fixes ; en mouvement, à regarder sur une vraie carte graphique
- [x] La couronne se détache du ciel sur les trois paliers
- [ ] Moins de 70 appels de dessin et 350 000 triangles, reflet compris → **pas tenu tel quel** : 42 appels et 389 000 triangles en `balanced`, 59 et 421 000 en `high` (version 5). Le budget général (100 et 500 000) est tenu
- [x] Bois et feuillage sous 3 Mo, textures comprises

**Risques** : trop de transparence empilée dans le feuillage (découpe nette `alphaTest`, pas de fondu) ; feuilles qui scintillent (`alphaToCoverage`, marges dans la texture).
