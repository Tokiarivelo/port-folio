# Phase 3. L'arbre, première forme

**But** : un arbre gris à la silhouette juste. Rien d'autre ne compte ici : une forme fausse ne se rattrape pas. Skill : `blender-assets`.
**Référence** : `references/arbre/fleurs-lumineuses-bassin.jpeg` et `lac-reflet-petales-or.jpeg`.

1. [ ] Écrire la fiche de l'arbre : hauteur 11 m, couronne 14 m de large, tronc de 1,6 m à la base, torsion d'un demi-tour, cinq branches maîtresses, racines visibles sur 4 m. En tête de `scripts/blender/build_tree.py`
2. [ ] Bois par colonisation d'espace, rayons calculés des rameaux vers le tronc, contreforts à la base · 40
3. [ ] Racines : même procédé au ras du sol, trois qui plongent dans le lac
4. [ ] Feuillage provisoire : volumes gris qui donnent la masse et les trous de la couronne
5. [ ] Attribut « instant de pousse » sur chaque sommet (0 à la base, 1 au bout) : la phase 6 en dépend
6. [ ] 29 ancrages `WT_Tree_FlowerSocket_NN`, un par fleur, tous visibles depuis au moins une position de caméra · 42
7. [ ] Export GLB + Meshopt, chargement dans `views/tree.ts`, la graine reste affichée tant que l'arbre n'est pas prêt · 56
8. [ ] L'arbre entre dans le reflet du lac · 7

**Accepté quand**
- [ ] Reconnaissable en silhouette noire, à 200 px de haut
- [ ] Trois tours de correction dans le site, avec images avant et après
- [ ] Fichier sous 1,5 Mo, 80 000 triangles de bois au plus
- [ ] Le script relancé redonne exactement le même fichier
- [ ] Test : autant d'ancrages que de fleurs

**Risques** : perdre du temps sur l'écorce avant la forme (interdit ici) ; mémoire de la machine (générer sans interface, une partie à la fois).
