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
- [x] Plan à 6 m du tronc : ni flou, ni répétition visible, ni scintillement en bougeant → mesuré sur une vraie carte (GTX 960M), cinq arbres, quatre côtés (D76). Plages floues de face, version 5 : 32,4 → 0,2 % ; 4,4 % au pire ailleurs. Plus fort écho du motif avec lui-même : 0,16 (1 = copie). Tremblement moyen pour un glissement d'un quart de pixel : 1,3 à 3,1 sur 255 selon l'arbre et le côté, 3,9 au pire (version 2, de face). Pas encore regardé sur un vrai téléphone
- [x] La couronne se détache du ciel sur les trois paliers
- [ ] Moins de 70 appels de dessin et 350 000 triangles, reflet compris → **pas tenu tel quel** : 49 appels et 416 000 triangles en `balanced`, 66 et 451 000 en `high` (version 5, 30 décembre). Le budget général (100 et 500 000) est tenu, croissance comprise : 92 et 497 000 au pire. **Proposition, à trancher par l'auteur** : remplacer ce critère par le budget général, déjà vérifié à chaque livraison ; en échange, rien n'entre plus dans la scène sans en sortir autant (il reste 3 000 triangles)
- [x] Bois et feuillage sous 3 Mo, textures comprises

**Risques** : trop de transparence empilée dans le feuillage (découpe nette `alphaTest`, pas de fondu) ; feuilles qui scintillent (`alphaToCoverage`, marges dans la texture).
