---
paths:
  - "app/engine/**"
---

# Moteur 3D

- **Aucun import de Vue ou de Nuxt** dans `app/engine/`.
- **Le moteur tourne dans un worker** : ni `document`, ni `window`, ni `<img>`, ni taille lue sur la toile. La page lui dit ce qu'elle est (`viewport.ts`) ; images et toiles passent par `pixels.ts`. Seuls `remote.ts` et `viewport.ts` connaissent le DOM. Une méthode ajoutée à `World` s'ajoute aussi à `remote.ts`.
- **Un travail long se coupe** (`pace.ts`) : `breathe()` entre deux étapes, `spread()` pour un calcul. Sur un navigateur sans worker, il fige la page.
- **Une vue = `{ object, update?, dispose }`** (`views/view.ts`). Tout ce qui est créé est libéré dans `dispose` : géométries, matériaux, textures, cibles de rendu.
- **Le temps est une entrée.** `update(time)` dessine l'instant demandé, sans mémoire de l'image précédente. C'est ce qui permet de figer, rejouer, sauter et comparer des images. Exception : le lissage du regard.
- **Hasard à graine seulement** : `stream(WORLD_SEED, 'nom')`. `Math.random` est interdit (ESLint). Un flux par usage, pour qu'en ajouter un ne déplace pas les autres.
- **Zéro allocation par image** : pas de `new`, de tableau ni de fermeture dans `update`.
- **Le mouvement répétitif vit dans le shader** (herbe, lucioles, vagues), pas dans une boucle JavaScript.
- Un objet répété = un `InstancedMesh`. Une vraie lumière se justifie : aujourd'hui, deux (la lune, la graine).
- Tout se compile avant la première image (`warm`) ; la boucle s'arrête quand l'onglet est caché.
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
- `scheduler.yield()` et `setTimeout` attendent des secondes quand le rendu sature : une pause se borne par `requestAnimationFrame` (`breathe`).
- Un même matériau donne un programme différent à l'écran, dans le reflet et dans l'image HDR : `warm` les compile tous, sinon la première image les attend.
- L'ordre de dessiner n'est pas l'image à l'écran. Avant une capture ou un relevé : `await __world.record(0)`. Sinon on photographie l'image d'attente, qui lui ressemble.
- Compter les images dans la page ne dit rien du décor : chacun a sa cadence. Utiliser `record(ms)`.
- `location.search` est vide dans `onMounted` d'une page générée : la lire plus tard (`open()` de `WorldStage.vue`).
- En rendu direct, une lumière additive est coupée canal par canal à 1 : une braise devient blanche. `ADDITIVE_OUTPUT_GLSL` tasse la valeur et garde la teinte.
- Changer la taille d'une toile l'efface : le faire avant une attente (`warm`) montre un écran noir. Seul `fit()` le fait, juste avant de dessiner.
- Le navigateur accepte des images d'avance tant qu'on lui en donne, puis tout se fige. `tick` attend la carte (`fenceSync`, `QUEUE`).
- Une médiane d'images cache les gels. Juger sur la moyenne (`FrameGovernor`, `paceOf`).
- Un cap se compare à un tour près. Finir un trajet au plus court, puis amortir vers la consigne brute, fait refaire à l'œil le tour de l'arbre : à l'arrivée, la pose **devient** la consigne (`CameraRig.update`).
- Tourner un ancrage (`out`) change la part tournée vers le visiteur, donc la place d'autres fleurs (`plant`). Comparer les places avant et après.
- Déplacer un ancrage dans Blender change aussi la fleur qu'il reçoit. `place` garde la position d'avant : c'est elle que lit `plant`, jamais la nouvelle.
- Un objet ajouté autour des branches (éventail, filament, rameau) doit lire `wtSight`, sinon il passe devant la fleur ouverte (`charms.ts`).
- Sans carte graphique, une image prend une seconde, et la page apprend en retard quelle fleur est allumée. `run access clavier` échoue alors à « Échap » : comparer avec le site d'avant, ou allonger son attente de 250 ms.
- Une fleur peut en cacher une autre : au clic, celle qui est sous le doigt et la plus proche de l'œil gagne (`pick`).
- Une page qui bouge sous un curseur immobile envoie des `pointerover` : comparer la position avant de croire à un survol (`WorldStage.vue`).
- Un contrôle qui vise une fleur ouverte calcule le milieu de la partie libre, jamais un point fixe de l'écran.
- Un commentaire dans un shader est retiré à l'assemblage, sauf si sa ligne ferme la chaîne.
- Comparer deux versions sur un téléphone : à tour de rôle, même arbre forcé (`?version=5`). Il chauffe, et la seconde mesure perd toujours.
- `NOISE_GLSL` calcule, `READ_NOISE_GLSL` lit une texture : le second pour toute matière qui couvre l'écran. Leurs motifs diffèrent.
- Un bruit lu selon l'angle (`atan`) a une couture derrière l'arbre : passer par `wtAround` (`air.ts`). Tout réglage du ciel ou de la lumière se regarde aussi de dos (`pnpm look derriere`).
- Adoucir une coupure d'ombre en changeant `dotNL` seul brûle l'image : quand la lumière et la vue rasent ensemble, le reflet divise par zéro et le bloom s'emballe. Pencher la normale vers la lumière (`SOFT_LIGHT_GLSL`).
- Pour régler un shader sans reconstruire le site (75 s) : esbuild de `world.worker.ts` seul, substitué au fichier `world.worker*.js` par `route.fulfill` de Playwright.
- Un écart moyen sur l'image entière cache un défaut local : 0,2 sur 255, et pourtant le pied de l'arbre avait changé de matière. Agrandir la zone touchée, avant et après.
- Une valeur reçue du sommet sort de ses bornes au bord d'un triangle vu par la tranche (lissage de l'image HDR, `high`) : la borner avant `exp`, `pow` ou une division. Le rendu logiciel ne le montre pas : regarder `high` sur une vraie carte.
- Une direction ou un axe « le plus proche » calculé par sommet saute d'un sommet à l'autre : le triangle entre les deux avale l'écart, et la texture s'y déchire. Poser la matière sur une position continue ; faire voyager un sens par ses produits deux à deux (un demi-tour ne compte plus).
- Le scintillement se mesure : huit images décalées d'un quart de pixel, écart à la moyenne de l'image d'avant et de celle d'après, écorce seule. Une seule image ne le montre pas.
- Réduire l'épaisseur d'un rameau à zéro ne l'efface pas : aux fourches, ses triangles sont tendus entre deux axes et restent en échardes. Ne pas le peindre (`discard`).
- Masquer la lumière du pied pour mesurer son coût fait échouer les shaders des feuilles : zéro lampe, donc un tableau de taille nulle.
- Peindre la terre après l'arbre paraît malin et coûte plus : elle cache des racines, dont chaque pixel est bien plus cher (D83).
- Safari annonce deux cœurs sur iPhone, et « Apple GPU » sur tous les appareils : ne juger ni la puissance ni le modèle là-dessus.
