---
paths:
  - "app/engine/**"
---

# Moteur 3D

- **Aucun import de Vue ou de Nuxt** dans `app/engine/`.
- **Une vue = `{ object, update?, dispose }`** (`views/view.ts`). Tout ce qui est créé est libéré dans `dispose` : géométries, matériaux, textures, cibles de rendu.
- **Le temps est une entrée.** `update(time)` dessine l'instant demandé, sans mémoire de l'image précédente. C'est ce qui permet de figer, rejouer, sauter et comparer des images. Exception : le lissage du regard.
- **Hasard à graine seulement** : `stream(WORLD_SEED, 'nom')`. `Math.random` est interdit (ESLint). Un flux par usage, pour qu'en ajouter un ne déplace pas les autres.
- **Zéro allocation par image** : pas de `new`, de tableau ni de fermeture dans `update`.
- **Le mouvement répétitif vit dans le shader** (herbe, lucioles, vagues), pas dans une boucle JavaScript.
- Un objet répété = un `InstancedMesh`. Une vraie lumière se justifie : aujourd'hui, deux (la lune, la graine).
- `compileAsync` avant la première image ; la boucle s'arrête quand l'onglet est caché.
- Un réglage qui dépend de la machine va dans `TIER_SETTINGS`, jamais dans un `if` isolé.
- Le gouverneur ne fait que baisser, et ne contredit jamais le choix du visiteur.

## Pièges déjà rencontrés

- `dFdx`/`dFdy` pour un relief : visible en blocs de 2 × 2 pixels. Utiliser une pente exacte (`wtSlope`).
- Cubemap lue trop floue : les six faces se voient en bandes verticales. Pour un fondu d'horizon, calculer (`wtHorizon`).
- Mélange additif : le rendu direct additionne en sRGB, le post-traitement en linéaire. Passer par `ADDITIVE_OUTPUT_GLSL`.
- `IcosahedronGeometry` a des sommets dédoublés : souder avec `mergeVertices` avant de calculer les normales.
- `PCFSoftShadowMap` est abandonné depuis r182 : `PCFShadowMap` ou `VSMShadowMap`.
- `EffectComposer.dispose()` ne libère pas ses passes, et libérer `cible.texture` ne libère pas la cible. Vérifier que `__world.stats().textures` revient au même nombre après plusieurs changements de palier.
- Un brin plus fin qu'un pixel clignote : largeur minimale selon la distance.
- Une peau unique dont on ne change que l'épaisseur garde des triangles tendus entre deux branches, et l'arbre paraît grand d'emblée. Déplacer les axes (`growth.ts`, `BONE_GLSL`) : ce qui n'a pas poussé est replié dans son bourgeon.
- Dans le modèle, les racines partent du haut du tronc et redescendent : au pied, elles croisent le tronc qui monte. Le sens de la pousse (`flow`) les distingue, la distance seule se trompe.
- `pow(1.0 - abs(dot(a, b)), n)` : l'arrondi peut rendre la base négative, donc NaN. Un seul pixel suffit, et le bloom en fait une boule blanche. Toujours `max(…, 0.0)`. Même piège aux pôles d'une forme fermée, où les triangles plats ont une normale nulle : `n / max(length(n), 1e-3)`, et une couleur bornée avant le bloom.
- « La fleur est au bon endroit » ne veut pas dire « on la voit ». Regarder `pnpm look --fleurs` ; le feuillage s'écarte entre l'œil et la fleur (`SIGHT_GLSL`).
- `fract(uv)` pour retrouver le coin d'une carte est faux sur les bords : utiliser `gl_VertexID`.
- Un plan transparent qui plonge dans le lac y trace une ligne nette. L'effacer selon sa hauteur au-dessus de l'eau (`createMist`).
- L'eau est transparente près de la rive : elle se dessine avant tout ce qui est transparent (`renderOrder` −10). Vu en biais, le fond doit s'éteindre, sinon la silhouette de l'île noyée apparaît.
- La lune est basse (15°) et de face : un rayon sorti du haut de la couronne passe devant le feuillage. Ne garder que ceux qui sortent bas.
- Une plante qui grandit moins vite que la caméra ne recule **rétrécit à l'écran**. Comparer hauteur et distance, pas la hauteur seule ; un test le fait (`growth.test.ts`).
- Un nœud du squelette réunit des points d'axe distants de 14 cm. En travers du bois, cet écart suit l'épaisseur et non la longueur (`flow` de `wtBone`), sinon un jeune tronc naît trop large.
- En rendu direct, une lumière additive est coupée canal par canal à 1 : une braise devient blanche. `ADDITIVE_OUTPUT_GLSL` tasse la valeur et garde la teinte.
