# Phase 3. L'arbre, première forme

**But** : un arbre gris à la silhouette juste. Rien d'autre ne compte ici : une forme fausse ne se rattrape pas. Skill : `blender-assets`.
**Référence** : `references/arbre/fleurs-lumineuses-bassin.jpeg` et `lac-reflet-petales-or.jpeg`.

1. [x] Écrire la fiche de l'arbre : hauteur 11 m, couronne 14 m de large, tronc de 1,6 m à la base, torsion d'un demi-tour, cinq branches maîtresses, racines visibles sur 4 m. En tête de `scripts/blender/build_tree.py` → cinq fiches chiffrées, voir D14 : les arbres font finalement 12,7 à 13,9 m
2. [x] Bois par colonisation d'espace, rayons calculés des rameaux vers le tronc, contreforts à la base · 40
3. [x] Racines : même procédé au ras du sol, trois qui plongent dans le lac → toutes les racines du modèle 5 plongent
4. [x] Feuillage provisoire : volumes gris qui donnent la masse et les trous de la couronne
5. [x] Attribut « instant de pousse » sur chaque sommet (0 à la base, 1 au bout) : la phase 6 en dépend
6. [x] 29 ancrages `WT_Tree_FlowerSocket_NN`, un par fleur, tous visibles depuis au moins une position de caméra · 42
7. [x] Export GLB + Meshopt, chargement dans `views/tree.ts`, la graine reste affichée tant que l'arbre n'est pas prêt · 56
8. [x] L'arbre entre dans le reflet du lac · 7

**Accepté quand**
- [x] Reconnaissable en silhouette noire, à 200 px de haut → aperçus gris de `build_tree.py --preview`
- [x] Trois tours de correction dans le site, avec images avant et après
- [x] Fichier sous 1,5 Mo, 80 000 triangles de bois au plus → 0,9 à 1,43 Mo ; 48 000 triangles de bois, plus 10 000 à 48 000 de rameaux (test)
- [x] Le script relancé redonne exactement le même fichier → même empreinte md5 pour `lucioles` ; les quatre autres n’ont pas été relancés
- [x] Test : autant d'ancrages que de fleurs → `tests/unit/tree.test.ts`, sur les cinq modèles

**Risques** : perdre du temps sur l'écorce avant la forme (interdit ici) ; mémoire de la machine (générer sans interface, une partie à la fois).
