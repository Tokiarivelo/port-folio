# Phase 5. Les fleurs

**But** : chaque entrée du portfolio est une fleur, on reconnaît sa catégorie d'un coup d'œil. Skills : `blender-assets`, `pro-render`.

| Catégorie | Forme | Couleur | Référence |
|---|---|---|---|
| Projets | Cloche à cinq pétales | Cyan | `fleurs/cloche-fougeres-cyan` |
| Expériences | Lotus, huit pétales | Or | `fleurs/lotus-or-eau` |
| Compétences | Étoile de cristal, six pointes | Violet | `fleurs/cristal-cyan-givre` |
| Créations | Quatre pétales larges | Rose | `fleurs/violette-translucide` |
| Parcours | Trois pétales, trille | Vert | aucune, à dessiner |

1. [x] Cinq modèles : tige, support, pétales, cœur ; 1 500 triangles chacun → dessinées en code, voir D19
2. [x] Ouverture 0 à 1 dans le shader, par rotation des pétales autour de leur base · 28
3. [x] Pétales translucides à contre-jour, nervures, cœur lumineux qui dépasse seul le seuil du bloom · 6, 11
4. [x] Un `InstancedMesh` par catégorie ; ouverture, éclat et phase par instance (`views/flowers.ts`) · 54
5. [x] Variation à graine : taille, inclinaison, nuance · 40
6. [x] Sélection par sphère élargie, au survol, au doigt et au clavier (la liste HTML allume la fleur) · 30, 57
7. [x] Cliquer ouvre `/fleur/<id>` ; ouvrir cette adresse allume la fleur

**Accepté quand**
- [x] Les cinq formes se distinguent en niveaux de gris → la version 5 n’a qu’une couleur : la forme suffit à les distinguer
- [ ] Zone de sélection d'au moins 44 px sur téléphone → sphère élargie. Mesuré sur le TCL T702W, accueil, 19 fleurs touchables : 11 ont 48 px ou plus dans les deux sens, 8 sont rognées par une voisine (32 à 40 px). Un appui ouvre bien la fiche, et la liste mène aux mêmes fleurs. Reste l'essai avec un vrai doigt
- [x] Cinq appels de dessin pour toutes les fleurs
- [x] Le lien partagé d'une fleur ouvre la bonne

**Risques** : trop de lumière partout ; une fleur au repos reste sous la luminosité de la graine.
