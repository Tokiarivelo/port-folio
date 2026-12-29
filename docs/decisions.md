# Décisions

Le cahier des charges garde la vision. Quand il parle d'outils, ce tableau l'emporte.

| N° | Décision | Remplace | Raison |
|---|---|---|---|
| D1 | Nuxt 4 généré en **statique**, sans backend | Next.js et React Three Fiber | Demande du projet. Du HTML servi tel quel est ce qu'il y a de plus rapide et de moins cher |
| D2 | `three` directement, sans TresJS | Composants 3D déclaratifs | Aucune réactivité dans la boucle de rendu, moteur testable sans navigateur, 144 Ko au lieu de deux couches |
| D3 | La route est l'état, pas de store | Zustand | Lien partageable, bouton Retour et référencement sans code de synchronisation |
| D4 | Pas de GSAP : une fonction du temps | Timeline GSAP | Passer, figer et rejouer deviennent un simple changement de `t`, vérifiable par test |
| D5 | Une seule ambiance : la nuit | | Un ciel précalculé, donc cohérent et presque gratuit |
| D6 | Courbe PBR Neutral | ACES | ACES délave l'or et le cyan ; AgX grise les bleus. Comparaison prévue en phase 10 |
| D7 | Tests : Vitest sans DOM, puis un vrai navigateur pour l'image | Tests de composants | La logique se vérifie en secondes, le rendu ne se juge qu'à l'image |
| D8 | TypeScript 6 | TypeScript 7 | `vue-tsc` 3.4 et `typescript-eslint` 8.77 ne prennent pas encore en charge la version 7. À lever dès que c'est le cas (`pnpm-workspace.yaml`) |
| D9 | Le bloom ne sert qu'au palier `high` | | Les autres paliers ont un halo additif qui donne presque le même éclat |
| D10 | Ni téléphone ni adresse postale sur le site | CV complet | Page publique indexée ; l'e-mail suffit |
| D11 | Projets privés et clients : seulement ce que dit le CV, sans lien ni capture | | Confidentialité. Vérifié par un test |
| D12 | Captures refaites par script, sur des pages publiques | Images à la main | Reproductible, et rien de privé à l'écran |
| D13 | Vercel sert le site généré tel quel (`vercel.json`), version de pnpm fixée | Préréglage Next.js du projet Vercel | Le site en ligne est exactement celui que `pnpm check` a contrôlé |
| D14 | Plusieurs **versions** du décor dans le même moteur (`app/engine/looks.ts`), choisies par le visiteur ou par `?version=1..5` ; « Lucioles » par défaut | Un seul arbre de 11 m | Demande : comparer et garder les essais. Une version = un modèle et des réglages, jamais une copie de code. Un seul modèle est téléchargé à la fois |
| D15 | Version 5 : une seule teinte de feuilles, mesurée sur l'image donnée en modèle (moyenne 55, 65, 99) ; toutes les fleurs de la même couleur, la forme seule dit la catégorie | Une couleur par catégorie | Demande : « trop de couleurs ». Les pictogrammes du menu gardent leurs couleurs |
| D16 | Feuilles rondes : une carte par feuille, tournée vers l'œil autour de sa tige | Cartes de feuillage croisées | Un disque reste un disque sous tous les angles, et l'on voit les brindilles entre deux feuilles |
| D17 | Écorce en WebP de 32 Ko, dépliée en normales et occlusion par le GPU au chargement | KTX2 | Une seule petite texture : le décodeur KTX2 pèserait plus lourd qu'elle |
| D18 | Bois en une seule peau, instant de pousse et axe de la branche par sommet | Un objet par branche maîtresse | Deux appels de dessin, aucune couture, et une croissance continue |
| D19 | Fleurs dessinées en code, cinq espèces, un appel par espèce | Cinq modèles Blender | Moins de poids, et l'ouverture des pétales est une fonction du temps |
| D20 | Vue d’ensemble de 15 à 68 m, élargie pour les grands arbres | 10 à 34 m | Les couronnes font 22 à 30 m de large |
| D21 | Chaque étape visuelle est montrée dans un artefact privé (`pnpm artefact`) | | Demande : pouvoir regarder sans installer le projet |
| D22 | La croissance **allonge** les branches depuis le pied : le squelette est retrouvé dans le modèle au chargement (30 à 60 ms), sa pose est calculée à chaque image puis lue par le shader dans une texture | Épaissir chaque branche à sa place finale | L'arbre semblait grand d'emblée et s'allumait par morceaux. Les cinq modèles restent inchangés, et rien n'est calculé une fois l'arbre adulte |
| D23 | Récit de 20 s au lieu de 16 | § 3.4 du cahier (durée indicative) | La germination prend 6 s à elle seule ; « Passer » reste toujours là |
| D24 | Deux images d'attente : l'île nue avant la première pousse, l'arbre ensuite. Un script d'une ligne dans l'en-tête choisit avant le premier affichage | `nuit.webp` partout | L'arbre adulte s'affichait pendant le chargement, puis disparaissait pour naître |
| D25 | Sur téléphone, la fiche se tire par le **défilement de la page** (`scroll-snap`), sans code de geste | Un panneau glissé en JavaScript | Doigt, molette, clavier et lecteur d'écran marchent d'emblée, et rien n'entre en conflit avec le défilement |
| D26 | Réglages dans un `popover` natif, avec des boutons radio | Menus déroulants alignés en bas de page | Échap, appui à côté et retour du curseur sont donnés par le navigateur ; un seul bouton à l'écran |
| D27 | Transitions de page par `ViewTransition` ; seul le texte est animé, le décor reste vivant dessous | Transitions Vue | Aucun poids ajouté ; sans prise en charge, la page change simplement |
| D28 | Un seul critère de mise en page, le **format** de l'écran (23/20), le même dans le CSS et dans le moteur (`besideText`) | Largeur de 768 px dans le CSS, format dans le moteur | Un téléphone couché ou une tablette debout recevaient deux réponses contraires, et la fleur passait derrière la fiche |
| D29 | Vue d'ensemble jusqu'à 76 m, contre 68 (D20) | | La couronne de la version 5 touchait les bords d'un téléphone |
| D30 | Le contraste se mesure sur l'image, fond réel compris (`pnpm access`) | Calcul entre deux couleurs CSS | Le fond est un décor qui bouge : la liste d'accueil tombait à 1,1 devant une luciole, sans qu'aucun calcul ne le dise |
| D31 | Ruines, galets, fougères et roseaux écrits en code, à graine | Modèles Blender | Des blocs taillés s'y prêtent : aucun fichier à télécharger, 8 Ko de moteur pour toute la phase |
| D32 | Le lac laisse voir le fond par une carte de clarté calculée une fois (`floorMap`) | Vraie réfraction, seconde passe de rendu | Une lecture de texture par pixel, zéro appel de dessin de plus |
| D33 | En version 5, les ruines sont une petite silhouette à 83 m derrière l'arbre ; dans les autres, elles bordent la rive | La même place partout | Près de l'arbre, l'arche passait derrière le texte ou la couronne, et l'image de référence veut l'arbre seul sur l'eau |
| D34 | Les îles volantes ont un tiers de facettes en moins, l'herbe des versions 2 et 3 est réduite | Relever le budget de triangles | La phase 9 tient dans les 500 000 sans différence visible |
| D35 | Courbe de film : PBR Neutral, confirmée | AgX, comparé sur cinq vues | AgX fait tomber la saturation des bleus de 0,067 à 0,044 et celle des ors de 0,071 à 0,042 (version 1) : le violet devient laiteux |
| D36 | Étalonnage « encre et or » écrit en formule dans la courbe de film (`film.ts`), le même sur tous les paliers | Une LUT en `high`, des réglages de palette ailleurs | Aucun fichier, aucune passe, et un téléphone voit la même image. Écartés : « velours » (tout tire au mauve), « argent » (l'or s'éteint) |
| D37 | Couleurs de catégorie recalculées pour rester distinctes en protanopie, deutéranopie et tritanopie | Garder les premières | L'écart le plus faible passe de 5,2 à 15,3 (OKLab × 100), sans changer de famille de couleur |
| D38 | Profondeur de champ écrite pour le projet, en demi-résolution, éteinte hors d'une fleur | `BokehPass` de three | `BokehPass` redessine toute la scène pour connaître les distances |
| D39 | La plantule et l'arbre sont une seule plante : le squelette commence par un tronc nu de la longueur de la tige (`WHIP`) | Deux plantes en fondu | Le bourgeon semblait disparaître au profit d'un petit arbre déjà fourchu |
| D40 | Le moteur tourne dans un worker (`remote.ts`, `world.worker.ts`), et dans la page là où le navigateur ne dessine pas en WebGL 2 dans un worker (Safari avant 17). Le moteur ne touche donc plus au DOM : il reçoit un `Viewport` | Le garder dans la page, coupé en étapes de 10 ms | Coupé, il restait 1,3 s de blocage cumulé et Lighthouse à 75 ; dans un worker, 0 et 99. La page est occupée à 0,3 % au lieu de 55 % (processeur ×4). Prix : `pick`, `tellAt` et `record` répondent par promesse |
| D41 | WebGL 2, pas de WebGPU | `WebGPURenderer` de three r188, essayé sur 48 pierres éclairées | 229 Ko compressés contre 134 (le moteur sortirait du budget), 0,74 ms de calcul par image contre 0,38, et 36 matières GLSL à réécrire. À revoir si un effet demande des shaders de calcul |
| D42 | Le CSS est écrit dans le HTML (`inlineStyles`) | Une feuille liée | Un aller-retour de moins avant le premier texte ; le HTML de l'accueil passe de 4,5 à 6,7 Ko |
| D43 | Le décor ne dépasse jamais les pixels d'un écran Full HD (`MAX_PIXELS`), et l'ombre comme le reflet dessinent l'arbre léger | Relever les budgets | 592 → 195 Mo sur écran dense ; 682 000 → 490 000 triangles pendant la croissance |
| D44 | Les feuilles s'éclairent à leurs sommets (`leafMaterial`), le bruit des matières se lit dans une petite texture (`READ_NOISE_GLSL`), et l'on dessine de l'avant vers l'arrière, ciel en dernier | Moins de feuilles, une finesse plus basse | Même image à l'œil. Sur Mali-G57 en `balanced`, l’image passe de 94 à environ 40 ms ; les feuilles en prenaient 60 |
| D45 | Trois images au plus confiées d'avance à la carte (`QUEUE`), et la toile ne change de taille qu'au moment d'être redessinée (`fit`) | Laisser le navigateur empiler | Une machine lente se figeait plus d'une seconde, et l'écran devenait noir à chaque changement de qualité |
| D46 | Le gouverneur juge la cadence **moyenne** de deux secondes, sans son plus long arrêt, avec un seuil par palier (48, 38, 27 images/s) | Médiane de 45 images, seuil unique | La médiane ne voyait pas dix images rendues d'un coup puis un gel |
| D47 | Version 5 plus lisible : ciel haut et eau profonde remontés, lumière d'appoint sur les feuilles à l'ombre, et un pied dans la courbe de film (`TOE`) pour toutes les versions | Relever l'exposition d'ensemble | Demande : « parfois très sombre ». Le ciel sortait à 3 sur 255. Une exposition plus forte aurait brûlé les lucioles ; les versions 1 à 4 ne bougent pas |
