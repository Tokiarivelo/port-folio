# Phase 5. Les fleurs

**But** : chaque entrée du portfolio est une fleur, on reconnaît sa catégorie d'un coup d'œil. Skills : `blender-assets`, `pro-render`.

| Catégorie | Forme | Couleur | Référence |
|---|---|---|---|
| Projets | Cloche à cinq pétales | Cyan | `fleurs/cloche-fougeres-cyan` |
| Expériences | Lotus, huit pétales | Or | `fleurs/lotus-or-eau` |
| Compétences | Étoile de cristal, six pointes | Violet | `fleurs/cristal-cyan-givre` |
| Créations | Quatre pétales larges | Rose | `fleurs/violette-translucide` |
| Parcours | Trois pétales, trille | Vert | aucune, à dessiner |

1. [ ] Cinq modèles : tige, support, pétales, cœur ; 1 500 triangles chacun
2. [ ] Ouverture 0 à 1 dans le shader, par rotation des pétales autour de leur base · 28
3. [ ] Pétales translucides à contre-jour, nervures, cœur lumineux qui dépasse seul le seuil du bloom · 6, 11
4. [ ] Un `InstancedMesh` par catégorie ; ouverture, éclat et phase par instance (`views/flowers.ts`) · 54
5. [ ] Variation à graine : taille, inclinaison, nuance · 40
6. [ ] Sélection par sphère élargie, au survol, au doigt et au clavier (la liste HTML allume la fleur) · 30, 57
7. [ ] Cliquer ouvre `/fleur/<id>` ; ouvrir cette adresse allume la fleur

**Accepté quand**
- [ ] Les cinq formes se distinguent en niveaux de gris
- [ ] Zone de sélection d'au moins 44 px sur téléphone
- [ ] Cinq appels de dessin pour toutes les fleurs
- [ ] Le lien partagé d'une fleur ouvre la bonne

**Risques** : trop de lumière partout ; une fleur au repos reste sous la luminosité de la graine.
