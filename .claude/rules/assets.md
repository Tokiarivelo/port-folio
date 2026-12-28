---
paths:
  - "scripts/blender/**"
  - "public/**"
  - "references/**"
---

# Fichiers 3D, images et droits

- **`references/` n'est jamais publié** : droits inconnus. On s'en inspire (forme, lumière, couleurs), on ne copie pas, on ne calque pas, on n'en tire pas de texture. Git les ignore.
- Tout fichier de `public/` est fait pour ce projet, ou sous licence libre notée dans `docs/licences.md` (origine, auteur, licence).
- Un modèle se **régénère par script** (`scripts/blender/*.py`, graine fixe). Le `.blend` retouché à la main n'est pas la source.
- Noms : `WT_<Famille>_<Partie>_<Variante>` (`WT_Tree_Branch_A`, `WT_Flower_Project`). Ancrages de fleurs : `WT_Tree_FlowerSocket_01`.
- Échelle en mètres, Y vers le haut à l'export, transformations appliquées, origine au point de contact ou de croissance.
- Les fichiers produits par un outil (GLB, KTX2, WebP) ne se retouchent pas : on corrige la source et on relance.
