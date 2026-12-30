---
name: blender-assets
description: Modéliser, prévisualiser, exporter et brancher les modèles 3D de The World Tree (arbre, racines, branches, feuillage, fleurs, noix, ruines) par script Blender sans interface, puis GLB Meshopt et textures KTX2. À utiliser pour créer ou refaire un modèle, ou régler son poids, ses ancrages ou ses niveaux de détail.
---

# Modèles Blender

## Outils sur cette machine

| Outil | Chemin |
|---|---|
| Blender en module Python | `~/.venvs/bpy/bin/python` |
| Blender avec interface | `/snap/bin/blender` |
| Encodeur KTX2 | `~/.local/bin/basisu` |
| Arbre par colonisation d'espace (source, lecture seule) | `~/Documents/Projects/music_world_project/scripts/blender/build_trees.py` |

La machine est modeste (GTX 960M 2 Go, disque presque plein) : cuire en 1024 px, une carte à la fois, et supprimer ses propres fichiers intermédiaires.

## Boucle

1. **Sujet précis**, en tête du script : espèce ou référence, proportions chiffrées, parties, couleurs mesurées. « Un vieux chêne, tronc 1 : couronne 2,6 », pas « un arbre ».
2. **Blockout** gris. Rendu de face, de profil, à hauteur de visiteur. Comparer la silhouette à la référence, corriger.
3. **Deuxième niveau** : contreforts, fourches, torsions, bois mort. Puis seulement la surface.
4. **Export**, branchement dans le site, skill `verify-scene`. L'aperçu Blender ne juge que la forme.
5. Recommencer 2 à 4 au moins deux fois.

## L'arbre

- Reprendre l'idée de `build_trees.py` : points d'attraction dans le volume de la couronne, branches qui poussent vers eux, rayon calculé des rameaux vers le tronc (`r^2.4 = somme des r^2.4`). Racines par le même procédé, au ras du sol.
- **Découper pour la croissance** : tronc, racines, cinq branches maîtresses et leurs feuilles sont des objets séparés, origine au point de départ.
- **Donner la croissance au shader** : écrire dans un attribut de sommet l'instant de pousse (0 à la base, 1 au bout du rameau). Une seule variable `uGrowth` anime tout, sans clip.
- Feuillage : grappes de feuilles en cartes découpées, normales orientées depuis le centre de la grappe, teinte et épaisseur en couleur de sommet.
- **Ancrages** : objets vides `WT_Tree_FlowerSocket_NN`, un par fleur du portfolio, orientés vers l'extérieur. Le script leur fait de la place (`clear`, `part`, D81) : ni bois ni autre fleur devant, feuilles écartées. `place` garde la position d'avant, celle qui attribue les fleurs. Après un changement de forme, `film.test.ts` et `plunge.test.ts` tranchent : essayer un autre tirage (`DRAW`), ou laisser l'ancrage en place (`KEPT`).
- **Reproduire à l'octet près** : `bpy` 5.x sous Python 3.13. La version 4.5 donne un autre arbre.

## Budget

| Objet | Triangles (proche) | Appels de dessin |
|---|---|---|
| Tronc, racines, branches | 60 000 | 7 |
| Feuillage | 120 000 | 5 |
| Fleur | 1 500 chacune | 1 par catégorie (instances) |
| Ruines | 15 000 | 2 |

Fichiers : arbre 1,5 Mo au plus, tout le décor 3 Mo au plus, compressés. Deux niveaux de détail pour le palier `performance`.

## Export

GLB, transformations appliquées, sans lumière ni caméra, sans matériau inutile. Puis Meshopt (`gltf-transform`), textures KTX2 : UASTC pour les normales, ETC1S pour la couleur, occlusion + rugosité + métal dans une seule texture. Vérifier avec `gltf-transform inspect` et noter les tailles dans la phase.
