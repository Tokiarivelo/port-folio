---
paths:
  - "app/engine/**"
  - "scripts/blender/**"
---

# Rendu : les choix fermes

Vocabulaire et formulations prêtes à l'emploi : skill `game-dev-terms`. En cas de désaccord, ce fichier l'emporte.

| Sujet | Choix | Pourquoi |
|---|---|---|
| Ciel | Un seul, précalculé en cubemap | Fond, reflets, brume et lumière ambiante s'accordent d'eux-mêmes |
| Courbe de film | PBR Neutral, une seule fois, dans `film.ts` | AgX grise les bleus de nuit (mesuré, D35), ACES délave le jaune et le cyan |
| Étalonnage et tramage | Dans la courbe, les mêmes sur tous les paliers (`film.ts`). Aucun matériau n'en ajoute | Pas de LUT, pas de passe, pas de bandes |
| Profondeur de champ | `high`, face à une fleur seulement (`focus.ts`) | Éteinte ailleurs, elle ne coûte rien |
| Post-traitement | Palier `high` seulement | Ailleurs, l'effet est simulé dans le matériau ou par un halo |
| Halo lumineux | Plan additif sur tous les paliers, bloom en plus sur `high` | Le sujet garde son éclat sur téléphone |
| Occlusion ambiante | Cuite dans Blender (`aoMap`) | Le GTAO noircit les halos additifs |
| Translucidité | Terme de contre-jour dans le shader | La vraie transmission coûte une passe entière |
| Reflet du lac | Planaire à demi-résolution (`high`, `balanced`), ciel seul sinon | Le reflet de la graine fait l'image, mais redessine la scène |
| Brume | Hauteur et nappes, jamais de volume calculé | Coût |
| Rayons de lune | Cônes additifs | Idem |
| Ombres | Une carte, cadrée sur l'arbre, redessinée seulement si quelque chose bouge ; la lune voit l'arbre léger du reflet | Le décor est presque immobile, et l'ombre est floue |
| Lissage des bords | Dans l'image HDR en `high`, par l'écran ailleurs ; jamais les deux | L'écran lissé pèserait 40 octets par pixel pour rien |

## Réalisme

1. **La forme avant la surface.** Une silhouette fausse ne se rattrape pas avec une texture.
2. **Rien d'uni.** Chaque surface varie à trois tailles : grande tache, matière, grain.
3. **Rien de plus fin qu'un pixel** sans fondu. Scintillement et bruit sont des défauts, pas un style.
4. **Tout objet est posé** : contact assombri au sol, enfoncé un peu dedans.
5. **Rugosités vraies** : écorce 0,85 à 0,95, feuille 0,5 à 0,65, pierre mouillée 0,3 à 0,5, terre 0,95.
6. **Nuit lisible** : bleu pour l'ambiance, chaud pour ce qu'on doit regarder. Le noir pur est rare.

**On juge dans le site**, sur trois paliers, avec au moins deux tours « regarder puis corriger » (skill `verify-scene`). Des tests qui passent ne disent rien de l'image.
