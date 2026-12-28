# THE WORLD TREE

## Cahier de conception, architecture technique et plan de production complet

**Version :** 1.0\
**Type de document :** Spécification produit, direction artistique,
architecture technique, pipeline 3D et plan d'implémentation\
**Cible :** Portfolio professionnel interactif en 3D, accessible depuis
le navigateur\
**Stack de référence :** Next.js, TypeScript, React Three Fiber,
Three.js, Drei, GSAP, Zustand, Blender\
**Approche de production :** Assets artistiques créés dans Blender +
systèmes dynamiques procéduraux dans le navigateur

------------------------------------------------------------------------

# 1. Vision du projet

## 1.1 Concept

**THE WORLD TREE** est un portfolio professionnel immersif présenté sous
la forme d'un arbre-monde fantastique. L'arbre symbolise la croissance,
les connaissances, les expériences, les projets et les compétences
accumulés au fil du parcours professionnel.

Le visiteur ne consulte pas une page classique composée de sections et
de cartes. Il découvre un univers nocturne vivant dans lequel chaque
fleur lumineuse représente une partie du parcours :

-   une expérience professionnelle ;
-   un projet réalisé ;
-   une compétence ;
-   une création ou expérimentation ;
-   une étape importante du parcours.

L'expérience commence par une séquence cinématique : une noix tombe au
sol, touche la terre, puis commence à germer. Les racines se
développent, le tronc grandit, les branches apparaissent, les feuilles
se déploient et les fleurs lumineuses éclosent. Une fois cette
croissance terminée, le visiteur peut explorer librement l'arbre et
sélectionner les fleurs.

Chaque fleur est un point d'entrée vers un contenu du portfolio.
Lorsqu'une fleur est sélectionnée, la caméra se rapproche d'elle et un
panneau d'information apparaît sur la partie gauche de l'écran.

## 1.2 Intention émotionnelle

L'expérience doit évoquer :

-   la découverte d'un monde secret ;
-   la patience et la croissance ;
-   la magie discrète plutôt que le spectacle agressif ;
-   un univers ancien, vivant et contemplatif ;
-   une sensation de profondeur et d'émerveillement ;
-   une narration visuelle cohérente avec un parcours professionnel.

Le visiteur doit comprendre intuitivement que l'arbre représente une
histoire qui continue de grandir.

## 1.3 Objectifs

### Objectifs principaux

1.  Présenter le parcours professionnel de manière mémorable.
2.  Mettre les projets et les compétences en valeur dans un espace 3D
    cohérent.
3.  Proposer une expérience accessible sur le web, sans casque VR.
4.  Fournir une navigation intuitive sur ordinateur et mobile.
5.  Conserver de bonnes performances sur des ordinateurs moyens.
6.  Permettre l'ajout de nouveaux projets sans reconstruire toute la
    scène.
7.  Séparer les contenus du portfolio du code du moteur 3D.

### Objectifs secondaires

-   Créer une identité visuelle forte.
-   Montrer des capacités de développement web, de 3D temps réel et de
    conception interactive.
-   Faire évoluer l'univers avec de nouvelles fleurs, zones ou éléments.
-   Prévoir une architecture qui permette plus tard d'ajouter des sons,
    des saisons ou des interactions secondaires.

## 1.4 Ce que le projet n'est pas

-   Ce n'est pas une application VR.
-   Ce n'est pas un jeu vidéo complet.
-   Ce n'est pas une simulation botanique scientifiquement exacte.
-   Ce n'est pas une scène 3D gigantesque dès la première version.
-   Ce n'est pas un site qui oblige le visiteur à parcourir une longue
    animation sans pouvoir la passer.
-   Ce n'est pas un portfolio dont le contenu est codé directement dans
    les composants 3D.

------------------------------------------------------------------------

# 2. Direction artistique

## 2.1 Style graphique

Le style retenu est **hybride : stylisé et réaliste**.

Les formes principales doivent avoir une silhouette fantastique et
lisible. Les matériaux, l'éclairage, les ombres, les textures et
l'atmosphère doivent apporter une sensation de profondeur et de
réalisme.

Éviter deux extrêmes :

-   un rendu trop réaliste qui devient lourd, sombre et difficile à lire
    ;
-   un rendu trop cartoon qui fait perdre l'impression d'un monde ancien
    et mystérieux.

## 2.2 Ambiance générale

**Moment :** nuit.\
**Atmosphère :** calme, magique, contemplative et légèrement
mystérieuse.\
**Éclairage :** lumière lunaire froide, fleurs émissives, lucioles et
faibles reflets sur l'eau.

L'environnement peut contenir :

-   une clairière ;
-   un lac ou un bassin ;
-   des ruines anciennes ;
-   des herbes et petites plantes ;
-   des rochers recouverts de mousse ;
-   des lucioles ;
-   une brume légère ;
-   un ciel nocturne ;
-   quelques étoiles ;
-   des rayons lunaires subtils.

L'arbre reste le sujet principal. L'environnement ne doit jamais lui
voler la vedette.

## 2.3 Palette chromatique

Palette indicative, à ajuster pendant les tests de rendu :

  Élément           Couleur indicative   Fonction
  ----------------- -------------------- ---------------------------
  Nuit profonde     `#07111F`            Fond général
  Ombres bleutées   `#101D31`            Profondeur
  Bleu lunaire      `#A9C8E8`            Lumière ambiante
  Cyan              `#45DDF2`            Projets
  Or                `#FFD36A`            Expériences
  Violet            `#B99BFF`            Compétences
  Rose              `#FF9CCB`            Créations
  Vert émeraude     `#8BE0A3`            Parcours et évolution
  Blanc chaud       `#FFF3D6`            Cœurs lumineux et détails

Les couleurs des catégories doivent rester cohérentes dans le monde 3D
et dans l'interface HTML.

## 2.4 Références d'ambiance

Les références recherchées sont les génériques de fantasy et les univers
cinématiques à la *Bridgerton* et *Game of Thrones*, ainsi que certains
environnements d'anime 3D.

Il ne faut pas reproduire directement les décors, personnages, logos,
musiques ou éléments protégés de ces œuvres. Il s'agit de références
d'atmosphère, de composition, de rythme et de qualité visuelle.

## 2.5 Composition de la scène

L'arbre doit être visible dès que la séquence de révélation est
terminée.

Principes de composition :

-   le tronc constitue l'axe visuel central ;
-   les racines donnent une impression d'ancrage ;
-   les branches forment une couronne lisible ;
-   les fleurs sont réparties pour éviter les amas ;
-   le lac peut occuper un côté ou l'arrière-plan ;
-   les ruines restent secondaires ;
-   les lucioles donnent de la vie sans créer de bruit visuel ;
-   la ligne d'horizon et le ciel doivent rester simples.

## 2.6 Lisibilité

Chaque fleur sélectionnable doit être identifiable. Prévoir :

-   un halo discret au repos ;
-   un halo renforcé au survol ;
-   une animation légère de pulsation ;
-   un état visuel distinct lors de la sélection ;
-   une taille minimale adaptée au clic et au tactile.

Ne pas utiliser uniquement la couleur pour distinguer les catégories.
Ajouter des formes ou symboles cohérents dans l'interface HTML.

------------------------------------------------------------------------

# 3. Narration et expérience utilisateur

## 3.1 Parcours global

Le parcours se compose de cinq étapes :

1.  Chargement et préparation de la scène.
2.  Apparition de la noix.
3.  Croissance progressive de l'arbre.
4.  Révélation du monde et passage en exploration.
5.  Sélection des fleurs et consultation des informations.

## 3.2 Écran de chargement

Le chargement doit être court, élégant et informatif.

Éléments possibles :

-   logo ou titre THE WORLD TREE ;
-   indicateur de progression ;
-   texte bref : « Un monde prend racine... » ;
-   animation d'une petite graine ;
-   statut de chargement des ressources principales.

Ne pas bloquer indéfiniment sur un asset secondaire. L'application doit
pouvoir afficher une scène simplifiée si certains éléments facultatifs
ne sont pas encore chargés.

## 3.3 Séquence de croissance

Durée de référence : environ 16 secondes. Cette durée est indicative et
doit être ajustée après les tests.

  -----------------------------------------------------------------------
  Temps indicatif         Événement               Description
  ----------------------- ----------------------- -----------------------
  0--2 s                  `seed-fall`             La noix apparaît et
                                                  tombe

  2--3 s                  `seed-impact`           Contact avec le sol,
                                                  poussière légère et
                                                  petite vibration

  3--5 s                  `roots-start`           Les racines se
                                                  déploient

  5--7 s                  `sprout-visible`        Une pousse sort du sol

  7--10 s                 `trunk-grown`           Le tronc grandit

  10--12 s                `branches-grown`        Les branches se
                                                  développent

  12--14 s                `leaves-appeared`       Les feuilles
                                                  apparaissent

  14--16 s                `flowers-bloomed`       Les fleurs s'ouvrent et
                                                  s'illuminent
  -----------------------------------------------------------------------

La chronologie doit être pilotée par une timeline centrale, pas par
plusieurs animations indépendantes lancées au hasard.

## 3.4 Événements de narration

Noms d'événements standardisés :

-   `seed-fall`
-   `seed-impact`
-   `roots-start`
-   `sprout-visible`
-   `trunk-grown`
-   `branches-grown`
-   `leaves-appeared`
-   `flowers-bloomed`
-   `world-revealed`
-   `exploration-enabled`

Chaque événement doit pouvoir déclencher des animations, effets ou sons
associés.

## 3.5 Contrôles de la cinématique

Le visiteur doit pouvoir :

-   passer l'introduction ;
-   mettre en pause ;
-   reprendre ;
-   relancer la séquence ;
-   couper ou réduire le son ;
-   réduire les animations si l'option de mouvement réduit est activée.

Le bouton « Passer l'introduction » doit être disponible sans être
visuellement dominant.

## 3.6 Modes de caméra

Trois modes principaux :

### Cinematic

La caméra suit une trajectoire préparée. Elle montre la noix, le sol,
les racines, la pousse et la croissance de l'arbre.

### Exploration

Le visiteur peut tourner autour de l'arbre et ajuster la distance dans
des limites définies.

### Focus

La caméra se rapproche d'une fleur sélectionnée, la place dans une
composition lisible et ouvre le panneau d'information.

## 3.7 Comportement au clic sur une fleur

1.  Détecter le clic ou l'activation tactile.
2.  Identifier la fleur à partir de son identifiant stable.
3.  Mettre à jour la sélection dans le store.
4.  Passer la caméra en mode Focus.
5.  Animer la caméra vers une position calculée à partir de la fleur.
6.  Renforcer le halo de la fleur sélectionnée.
7.  Afficher le panneau d'information à gauche.
8.  Permettre la fermeture du panneau et le retour à l'exploration.

La sélection doit être accessible au clavier. Les éléments HTML
interactifs doivent disposer de labels accessibles.

## 3.8 Panneau d'information

Le panneau doit être placé à gauche sur grand écran et adapté aux petits
écrans.

Contenu recommandé :

-   catégorie ;
-   titre ;
-   date ou période ;
-   description courte ;
-   rôle personnel ;
-   technologies ;
-   réalisations ;
-   image ou aperçu ;
-   lien vers le projet, dépôt ou démonstration si disponible.

Le panneau doit rester lisible sans masquer excessivement l'arbre.

## 3.9 Navigation secondaire

Prévoir :

-   bouton retour à la vue globale ;
-   bouton relancer la cinématique ;
-   indicateur discret des contrôles ;
-   liste ou index des fleurs accessible en HTML ;
-   possibilité de rechercher une fleur si le nombre de contenus
    augmente.

La liste HTML est importante pour les personnes qui ne peuvent pas ou ne
souhaitent pas utiliser la scène 3D.

------------------------------------------------------------------------

# 4. Système des fleurs et contenu du portfolio

## 4.1 Catégories initiales

  Catégorie     Couleur   Signification
  ------------- --------- -------------------------------
  Projects      Cyan      Projets réalisés
  Experiences   Or        Expériences et missions
  Skills        Violet    Compétences
  Creations     Rose      Créations et expérimentations
  Journey       Vert      Étapes du parcours

Les couleurs ne doivent pas être modifiées au cas par cas sans raison.
Elles constituent un langage visuel.

## 4.2 Variations des fleurs

Les fleurs peuvent différer par :

-   nombre de pétales ;
-   largeur et longueur des pétales ;
-   forme du cœur ;
-   taille ;
-   intensité lumineuse ;
-   couleur ;
-   orientation ;
-   animation d'ouverture.

Chaque variation doit conserver une silhouette assez claire pour rester
reconnaissable.

## 4.3 Structure de données

Le contenu ne doit pas être écrit directement dans les composants
Three.js.

Exemple TypeScript :

``` ts
export type FlowerCategory =
  | "project"
  | "experience"
  | "skill"
  | "creation"
  | "journey";

export interface PortfolioFlower {
  id: string;
  category: FlowerCategory;
  title: string;
  subtitle?: string;
  summary: string;
  description: string;
  period?: string;
  role?: string;
  technologies?: string[];
  achievements?: string[];
  image?: string;
  links?: {
    label: string;
    url: string;
  }[];
  modelId: string;
  positionId: string;
  featured?: boolean;
}
```

Exemple de données initiales, à remplacer par les contenus réels :

``` ts
export const portfolioFlowers: PortfolioFlower[] = [
  {
    id: "mitsinjo-grid",
    category: "project",
    title: "Mitsinjo Grid",
    subtitle: "AI, énergie et simulation",
    summary: "Une expérience de simulation d'un micro-réseau énergétique.",
    description: "Présenter ici le problème traité, les objectifs, les choix techniques et les résultats réellement obtenus.",
    technologies: ["Next.js", "TypeScript", "Three.js"],
    modelId: "flower-cyan-a",
    positionId: "branch-left-01",
    featured: true
  },
  {
    id: "second-brain",
    category: "project",
    title: "Second Brain AI",
    subtitle: "Assistant de connaissance",
    summary: "Un projet d'organisation et d'exploitation de connaissances.",
    description: "Présenter ici le périmètre réel du projet, son architecture et son état d'avancement.",
    technologies: ["NestJS", "Next.js", "PostgreSQL"],
    modelId: "flower-violet-a",
    positionId: "branch-center-01"
  },
  {
    id: "creative-experiments",
    category: "creation",
    title: "Creative Experiments",
    summary: "Expérimentations visuelles et interactives.",
    description: "Présenter ici les créations sélectionnées et les techniques utilisées.",
    technologies: ["Blender", "Three.js"],
    modelId: "flower-pink-a",
    positionId: "branch-right-01"
  }
];
```

Ne pas présenter des résultats, clients, dates ou performances qui ne
sont pas confirmés. Les textes d'exemple doivent être remplacés par des
informations vérifiées.

## 4.4 Placement des fleurs

Le placement doit être déterministe.

Chaque fleur possède un `positionId` stable associé à un point d'ancrage
dans la scène. Éviter de placer les fleurs avec un aléatoire différent à
chaque chargement.

Exemple conceptuel :

``` ts
export interface FlowerAnchor {
  id: string;
  branchId: string;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}
```

Les points d'ancrage peuvent être exportés depuis Blender ou définis
dans un fichier de configuration.

------------------------------------------------------------------------

# 5. Architecture 3D et pipeline artistique

## 5.1 Principe général

La production est hybride :

-   Blender produit les assets artistiques et les animations complexes.
-   Three.js exécute les animations procédurales, les effets, la
    navigation et les interactions.
-   Les fichiers GLB servent de format de livraison optimisé.

Ne pas reconstruire en code un asset organique complexe si Blender
permet d'obtenir un résultat artistique supérieur. Inversement, ne pas
exporter une animation lourde depuis Blender lorsqu'un simple shader ou
une animation procédurale suffit.

## 5.2 Répartition Blender / runtime

  Élément              Production recommandée
  -------------------- ------------------------------------------------------
  Tronc                Blender
  Racines              Blender
  Branches             Blender
  Feuilles             Blender, avec variantes instanciées
  Fleurs               Blender
  Noix                 Blender
  Ruines               Blender
  Rochers principaux   Blender
  Herbes répétitives   Instancing runtime ou asset Blender
  Lucioles             Particules runtime
  Pollen               Particules runtime
  Brume                Shader ou plans volumétriques légers
  Ondulations du lac   Shader
  Halo des fleurs      Shader / sprites
  Croissance           Animation Blender, shader ou runtime selon le besoin
  Caméra               Runtime
  Interface            React / HTML / CSS

## 5.3 Organisation Blender

Dossiers recommandés :

``` text
blender/
├── source/
│   ├── tree/
│   ├── flowers/
│   ├── seed/
│   ├── environment/
│   └── props/
├── exports/
│   ├── tree/
│   ├── flowers/
│   ├── seed/
│   ├── environment/
│   └── props/
├── materials/
├── references/
└── README.md
```

Les fichiers `.blend` sont les sources de travail. Les fichiers `.glb`
sont les livrables utilisés par l'application.

## 5.4 Découpage de l'arbre

L'arbre doit être divisé en objets indépendants afin de permettre une
animation progressive.

Noms recommandés :

-   `WT_Tree_Trunk`
-   `WT_Tree_Roots`
-   `WT_Tree_Branch_A`
-   `WT_Tree_Branch_B`
-   `WT_Tree_Branch_C`
-   `WT_Tree_Branch_D`
-   `WT_Tree_Branch_E`
-   `WT_Tree_Leaves_A`
-   `WT_Tree_Leaves_B`
-   `WT_Tree_FlowerSocket_01`

Ne pas fusionner toutes les parties en un seul mesh si elles doivent
apparaître à des moments différents.

## 5.5 Fleurs Blender

Chaque fleur doit comporter :

-   une tige ;
-   un réceptacle ou support ;
-   des pétales ;
-   un cœur ;
-   un matériau de pétales ;
-   un matériau émissif pour le cœur ;
-   une origine correctement placée ;
-   une orientation cohérente ;
-   un nom stable.

Prévoir quelques modèles maîtres et des variations de matériaux, plutôt
que des dizaines de modèles totalement différents.

## 5.6 Croissance de l'arbre

Trois approches possibles :

### Animation exportée depuis Blender

Utile pour des mouvements organiques complexes. Vérifier la
compatibilité de l'animation glTF et le poids du fichier.

### Animation par transformation

Faire apparaître les objets avec une animation d'échelle, de position ou
de rotation. Simple, robuste et peu coûteux.

### Shader de croissance

Utiliser un paramètre de progression pour révéler progressivement une
géométrie. Cette méthode peut être efficace mais demande une gestion
correcte des matériaux, normales et transparences.

**Recommandation :** commencer par les transformations et les animations
simples. Ajouter un shader de croissance seulement si le résultat visuel
le justifie.

## 5.7 Convention de nommage

Préfixe de projet : `WT_`.

Exemples :

-   `WT_Tree_Trunk`
-   `WT_Flower_Cyan_A`
-   `WT_Flower_Gold_A`
-   `WT_Seed_Main`
-   `WT_Ruin_Pillar_A`
-   `WT_Rock_Moss_A`

Clips d'animation :

-   `ANIM_Seed_Fall`
-   `ANIM_Seed_Impact`
-   `ANIM_Roots_Grow`
-   `ANIM_Sprout_Grow`
-   `ANIM_Trunk_Grow`
-   `ANIM_Branches_Grow`
-   `ANIM_Flower_Bloom`

Les noms ne doivent pas être changés sans mise à jour des références
dans le code et les manifestes.

## 5.8 Export GLB

À chaque export :

1.  vérifier les unités et l'échelle ;
2.  appliquer les transformations nécessaires ;
3.  contrôler les origines ;
4.  vérifier les normales ;
5.  réduire les géométries inutiles ;
6.  vérifier les matériaux ;
7.  contrôler les animations ;
8.  exporter en GLB ;
9.  exécuter les validations glTF ;
10. tester le fichier dans l'application.

Utiliser glTF Transform pour inspecter et optimiser les fichiers.
Meshopt ou Draco peuvent être évalués selon les résultats réels.
KTX2/Basis peut réduire le coût des textures, à condition de tester le
rendu sur les appareils ciblés.

------------------------------------------------------------------------

# 6. Architecture logicielle

## 6.1 Stack recommandée

  Couche                 Technologie          Responsabilité
  ---------------------- -------------------- -----------------------------
  Application            Next.js App Router   Structure du site et routes
  Langage                TypeScript           Typage et maintenabilité
  UI                     React                Interface HTML
  3D                     Three.js             Moteur graphique
  Intégration React 3D   React Three Fiber    Scène et composants 3D
  Helpers 3D             Drei                 Contrôles et utilitaires
  Animation              GSAP                 Timelines et transitions
  État global            Zustand              Sélection et modes
  Animation UI           Framer Motion        Panneaux et interface
  Création 3D            Blender              Modélisation et animation
  Format 3D              glTF / GLB           Livraison des assets
  Tests unitaires        Vitest               Logique métier
  Tests navigateur       Playwright           Parcours et régression
  Déploiement            Vercel               Publication web

Les versions exactes doivent être choisies et verrouillées au démarrage
du projet. Ne pas mettre à jour toutes les dépendances au milieu d'un
sprint sans raison.

## 6.2 Architecture fonctionnelle

Le moteur est organisé en domaines indépendants :

-   Tree Engine ;
-   Flower Engine ;
-   Camera Engine ;
-   Cinematic Engine ;
-   Environment Engine ;
-   Particle Engine ;
-   Portfolio Data & State ;
-   Interface utilisateur.

## 6.3 Responsabilités

### Tree Engine

-   charger les modèles de l'arbre ;
-   gérer les parties du tronc et des branches ;
-   piloter la progression de croissance ;
-   exposer les événements de croissance ;
-   gérer les états visibles et cachés.

### Flower Engine

-   charger les fleurs ;
-   associer les fleurs aux données ;
-   gérer les halos ;
-   détecter les interactions ;
-   gérer les états idle, hover, selected ;
-   exposer les points de focus caméra.

### Camera Engine

-   gérer les modes Cinematic, Exploration et Focus ;
-   calculer les positions de caméra ;
-   gérer les transitions ;
-   empêcher les mouvements hors limites ;
-   restaurer la vue globale.

### Cinematic Engine

-   exécuter la timeline ;
-   synchroniser les animations ;
-   déclencher les événements ;
-   gérer pause, reprise, skip et replay.

### Environment Engine

-   gérer le lac ;
-   gérer les lumières ;
-   contrôler la brume ;
-   gérer les éléments d'environnement ;
-   appliquer les profils de qualité.

### Particle Engine

-   gérer les lucioles ;
-   gérer le pollen ;
-   contrôler la densité des particules ;
-   réduire ou désactiver les effets selon la qualité.

### Portfolio Data & State

-   stocker les données du portfolio ;
-   suivre la fleur sélectionnée ;
-   suivre le mode caméra ;
-   suivre l'état de la cinématique ;
-   suivre les préférences utilisateur.

## 6.4 Structure de projet proposée

``` text
the-world-tree/
├── .claude/
│   ├── rules/
│   │   ├── architecture.md
│   │   ├── threejs-performance.md
│   │   ├── blender-assets.md
│   │   ├── feature-workflow.md
│   │   ├── testing.md
│   │   └── documentation.md
│   └── skills/
│       ├── create-feature/
│       ├── create-blender-asset/
│       ├── optimize-3d-scene/
│       └── validate-release/
├── blender/
│   ├── source/
│   ├── exports/
│   ├── materials/
│   └── README.md
├── docs/
│   ├── product/
│   │   ├── vision.md
│   │   ├── user-journey.md
│   │   └── art-direction.md
│   ├── architecture/
│   │   ├── overview.md
│   │   ├── scene-architecture.md
│   │   ├── state-management.md
│   │   └── asset-pipeline.md
│   ├── production/
│   │   ├── asset-list.md
│   │   ├── blender-workflow.md
│   │   └── roadmap.md
│   ├── qa/
│   │   ├── test-plan.md
│   │   └── performance-checklist.md
│   └── development-progress.md
├── public/
│   └── assets/
│       ├── models/
│       │   ├── tree/
│       │   ├── flowers/
│       │   ├── seed/
│       │   ├── environment/
│       │   └── props/
│       ├── textures/
│       ├── audio/
│       └── icons/
├── scripts/
│   ├── validate-assets.ts
│   ├── generate-asset-manifest.ts
│   └── analyze-bundle.ts
├── src/
│   ├── app/
│   ├── components/
│   │   ├── ui/
│   │   └── layout/
│   ├── features/
│   │   ├── world/
│   │   ├── tree/
│   │   ├── flowers/
│   │   ├── camera/
│   │   ├── cinematic/
│   │   ├── environment/
│   │   ├── particles/
│   │   ├── portfolio/
│   │   └── navigation/
│   ├── shared/
│   │   ├── config/
│   │   ├── hooks/
│   │   ├── lib/
│   │   ├── types/
│   │   └── utils/
│   └── styles/
├── tests/
│   ├── unit/
│   ├── e2e/
│   └── visual/
├── README.md
├── package.json
├── tsconfig.json
└── ...
```

Cette structure est une base. Ne pas créer tous les fichiers vides dès
le premier jour. Ajouter les modules au moment où ils deviennent
nécessaires.

## 6.5 Exemple d'organisation d'une feature

``` text
src/features/flowers/
├── components/
│   ├── Flower.tsx
│   ├── FlowerCollection.tsx
│   └── FlowerInteraction.tsx
├── hooks/
│   ├── useFlowerSelection.ts
│   └── useFlowerHover.ts
├── data/
│   └── flowers.ts
├── config/
│   └── flower-config.ts
├── lib/
│   ├── flower-materials.ts
│   └── flower-position.ts
├── store/
│   └── flower-store.ts
├── types/
│   └── flower.types.ts
└── index.ts
```

------------------------------------------------------------------------

# 7. État global et règles de synchronisation

## 7.1 État minimal

Exemple conceptuel :

``` ts
type CameraMode = "cinematic" | "exploration" | "focus";
type CinematicStatus = "idle" | "playing" | "paused" | "completed";

interface WorldState {
  cameraMode: CameraMode;
  cinematicStatus: CinematicStatus;
  selectedFlowerId: string | null;
  hoveredFlowerId: string | null;
  isInfoPanelOpen: boolean;
  qualityPreset: "high" | "balanced" | "performance";
  soundEnabled: boolean;
}
```

## 7.2 Règles

-   React/Zustand gère l'état fonctionnel, pas chaque frame.
-   `useFrame` ne doit pas déclencher une mise à jour React 60 fois par
    seconde.
-   Les animations continues doivent rester dans les références
    Three.js, shaders ou systèmes d'animation.
-   Les changements de sélection, mode caméra et préférences peuvent
    être stockés dans Zustand.
-   Éviter les stores géants qui mélangent données, rendu et logique de
    caméra.

## 7.3 Transitions d'état

Exemple :

-   `cinematic playing` → `cinematic completed` ;
-   `cinematic completed` → `exploration` ;
-   `exploration` → `focus` lors d'une sélection ;
-   `focus` → `exploration` lors de la fermeture du panneau ;
-   `focus(A)` → `focus(B)` lors de la sélection d'une autre fleur.

La transition doit être explicite. Éviter les états contradictoires, par
exemple un panneau fermé alors qu'une fleur est encore sélectionnée sans
raison.

------------------------------------------------------------------------

# 8. Caméra et interactions

## 8.1 Caméra cinématique

La caméra suit une trajectoire contrôlée. La trajectoire doit
privilégier la narration et la lecture de la croissance.

Éviter les rotations rapides, les changements brusques de focale et les
mouvements qui rendent le visiteur désorienté.

## 8.2 Caméra d'exploration

Paramètres à définir par test :

-   distance minimale ;
-   distance maximale ;
-   hauteur minimale ;
-   hauteur maximale ;
-   vitesse de rotation ;
-   vitesse de zoom ;
-   amortissement ;
-   limites autour de l'arbre.

La caméra doit éviter de traverser le tronc ou de se retrouver sous le
terrain.

## 8.3 Focus sur une fleur

La position de focus ne doit pas être identique pour toutes les fleurs.
Elle doit être calculée à partir de l'ancrage et de l'orientation de la
fleur.

La fleur doit rester visible et le panneau ne doit pas la recouvrir.

## 8.4 Raycasting

Les interactions 3D doivent utiliser des cibles simples et contrôlées.

Bonnes pratiques :

-   limiter les objets interactifs ;
-   utiliser des volumes de hit-test invisibles si les pétales sont trop
    fins ;
-   éviter de faire du raycast sur toute la scène inutilement ;
-   désactiver l'interaction des éléments non sélectionnables ;
-   distinguer hover et click ;
-   prévoir un accès HTML alternatif.

## 8.5 Mobile et tactile

Sur mobile :

-   réduire les effets ;
-   limiter la distance de caméra ;
-   adapter les gestes ;
-   agrandir les zones tactiles ;
-   éviter les interactions reposant uniquement sur le hover ;
-   afficher les détails dans un panneau inférieur ou une modal adaptée
    ;
-   proposer un mode de navigation simple.

------------------------------------------------------------------------

# 9. Environnement et effets

## 9.1 Terrain

Le terrain peut être créé dans Blender ou généré de façon procédurale.

Il doit fournir une base crédible à l'arbre et guider le regard vers
celui-ci.

## 9.2 Herbes

Utiliser des instances plutôt que des centaines d'objets React
indépendants.

Variations possibles :

-   hauteur ;
-   inclinaison ;
-   teinte ;
-   densité ;
-   mouvement de vent.

Le mouvement doit être subtil. Une animation trop forte rend
l'environnement agité.

## 9.3 Lucioles

Les lucioles sont des particules lumineuses :

-   déplacement lent ;
-   trajectoires variées ;
-   légère pulsation ;
-   répartition autour de l'arbre ;
-   densité réduite dans le profil Performance.

Éviter de créer une lumière dynamique coûteuse pour chaque luciole.
Utiliser des points lumineux ou sprites avec un nombre limité de vraies
sources lumineuses.

## 9.4 Pollen

Le pollen peut apparaître lors de l'ouverture des fleurs. Il doit rester
localisé et léger.

## 9.5 Lac

Le lac doit fournir un reflet ou une surface calme.

Commencer par :

-   une surface simple ;
-   une couleur sombre ;
-   des ondulations discrètes ;
-   quelques reflets lumineux ;
-   une animation shader peu coûteuse.

Les réflexions en temps réel complètes peuvent être très coûteuses. Ne
les utiliser que si elles apportent un gain visuel important et restent
compatibles avec les appareils cibles.

## 9.6 Brume

La brume doit être légère et localisée. Éviter un brouillard dense qui
cache les fleurs ou réduit la lisibilité.

## 9.7 Ruines

Les ruines donnent une impression d'ancienneté.

Pour le vertical slice, une arche, quelques colonnes ou des fragments
suffisent. Les détails complexes sont secondaires.

------------------------------------------------------------------------

# 10. Performance et compatibilité

## 10.1 Principe

Le projet vise des ordinateurs moyens et puissants. Il doit toutefois
pouvoir proposer une version dégradée sur les appareils moins
performants.

Ne pas viser uniquement une machine de développement haut de gamme.

## 10.2 Profils de qualité

  -----------------------------------------------------------------------
  Profil                  Cible                   Réglages
  ----------------------- ----------------------- -----------------------
  High Quality            Machines puissantes     Particules plus
                                                  nombreuses, ombres plus
                                                  détaillées, effets
                                                  supplémentaires

  Balanced                Profil par défaut       Densité modérée,
                                                  textures optimisées,
                                                  éclairage limité

  Performance             Machines modestes       Particules réduites,
                                                  ombres limitées, effets
                                                  désactivables
  -----------------------------------------------------------------------

Cibles indicatives :

-   High Quality : viser 60 FPS ;
-   Balanced : viser 45--60 FPS ;
-   Performance : viser au minimum une expérience stable autour de 30
    FPS.

Ces objectifs doivent être mesurés sur des appareils réels. Ils ne
constituent pas une garantie avant profilage.

## 10.3 Mesures prioritaires

-   limiter le nombre de draw calls ;
-   utiliser InstancedMesh pour les éléments répétitifs ;
-   réduire le nombre de lumières dynamiques ;
-   compresser les textures ;
-   utiliser des niveaux de détail lorsque cela apporte un bénéfice ;
-   charger les assets à la demande ;
-   éviter les géométries invisibles ;
-   éviter les allocations dans `useFrame` ;
-   limiter les matériaux uniques ;
-   surveiller la mémoire GPU ;
-   tester la perte et la restauration du contexte WebGL.

## 10.4 Résolution

Un DPR maximum initial de 1.5 peut servir de point de départ. Il doit
être ajusté par mesure, selon la taille de l'écran et la puissance
disponible.

## 10.5 Chargement

Priorité de chargement :

1.  scène minimale ;
2.  arbre principal ;
3.  fleurs visibles ;
4.  données du portfolio ;
5.  environnement secondaire ;
6.  effets facultatifs ;
7.  sons.

Ne pas attendre la fin du chargement de tous les effets avant de rendre
la scène principale.

## 10.6 Fallback

Si WebGL n'est pas disponible :

-   afficher une présentation HTML alternative ;
-   proposer une image de l'arbre ;
-   rendre les projets accessibles sous forme de liste ;
-   ne pas laisser une page noire ou un canvas vide.

------------------------------------------------------------------------

# 11. Interface et accessibilité

## 11.1 Principes

L'interface HTML doit compléter la scène, pas la concurrencer.

Elle doit être discrète, lisible, cohérente avec l'ambiance nocturne et
utilisable au clavier.

## 11.2 Éléments d'interface

-   titre THE WORLD TREE ;
-   bouton Skip Intro ;
-   commandes caméra ;
-   panneau de fleur sélectionnée ;
-   bouton retour à la vue globale ;
-   bouton son ;
-   réglages de qualité ;
-   liste HTML des contenus ;
-   aide de navigation.

## 11.3 Accessibilité

Prévoir :

-   navigation clavier ;
-   focus visible ;
-   textes alternatifs pour les images ;
-   labels accessibles ;
-   contrastes suffisants ;
-   réduction des animations ;
-   alternative HTML à la navigation 3D ;
-   contrôles suffisamment grands sur mobile.

La 3D ne doit jamais être le seul moyen d'accéder à une information
professionnelle importante.

------------------------------------------------------------------------

# 12. Audio

L'audio est facultatif pour le premier vertical slice, mais
l'architecture doit permettre de l'ajouter proprement.

Pistes possibles :

-   ambiance nocturne originale ou sous licence adaptée ;
-   bruissement léger ;
-   son discret de chute de la noix ;
-   son de croissance stylisé ;
-   tintement doux à l'ouverture des fleurs ;
-   son d'interface très léger.

Ne pas intégrer de musique ou d'effet sonore sans droits d'utilisation
adaptés.

Prévoir :

-   bouton mute ;
-   volume ;
-   respect des politiques d'autoplay des navigateurs ;
-   absence de lecture automatique avec son avant une interaction
    utilisateur lorsque le navigateur l'exige.

------------------------------------------------------------------------

# 13. Vertical slice prioritaire

## 13.1 Définition

Le vertical slice est une petite version complète de l'expérience. Il
doit prouver le fonctionnement du concept de bout en bout avant de
construire le monde entier.

## 13.2 Contenu

-   un arbre principal ;
-   un tronc ;
-   des racines ;
-   trois branches principales ;
-   trois fleurs ;
-   une noix ;
-   une pousse ;
-   une petite clairière ;
-   un lac simple ;
-   quelques ruines ;
-   quelques lucioles ;
-   une caméra cinématique ;
-   une caméra d'exploration ;
-   le focus sur une fleur ;
-   un panneau d'information.

## 13.3 Trois fleurs de démonstration

  Fleur                  Catégorie   Contenu
  ---------------------- ----------- ---------------------------
  Mitsinjo Grid          Project     Présentation du projet
  Second Brain AI        Project     Présentation du projet
  Creative Experiments   Creation    Présentation de créations

Le contenu réel doit être vérifié et rédigé avant publication.

## 13.4 Critères de validation du vertical slice

Le vertical slice est validé si :

-   la scène se charge ;
-   la noix tombe correctement ;
-   la croissance s'enchaîne ;
-   les fleurs apparaissent ;
-   l'introduction peut être passée ;
-   l'exploration fonctionne ;
-   les trois fleurs sont sélectionnables ;
-   la caméra se focalise correctement ;
-   le panneau affiche les bonnes données ;
-   le retour à la vue globale fonctionne ;
-   le parcours est utilisable au clavier ;
-   le profil Performance reste utilisable ;
-   aucun asset manquant ne provoque une page blanche.

------------------------------------------------------------------------

# 14. Plan de production Blender

## Phase A --- Blockout de l'arbre

Objectif : valider la silhouette et la composition.

Tâches :

1.  créer le tronc ;
2.  créer les racines principales ;
3.  créer trois branches ;
4.  définir les proportions ;
5.  placer les points d'ancrage des fleurs ;
6.  vérifier la silhouette de face ;
7.  vérifier la silhouette en vue trois-quarts ;
8.  tester l'arbre dans une scène sombre ;
9.  exporter un GLB de blockout ;
10. valider l'échelle dans Three.js.

Livrable : `WT_Tree_Blockout.glb`.

## Phase B --- Assets principaux

Tâches :

1.  améliorer le tronc ;
2.  détailler les racines ;
3.  créer les branches ;
4.  créer un premier lot de feuilles ;
5.  créer les trois fleurs du vertical slice ;
6.  créer la noix ;
7.  créer la pousse ;
8.  définir les matériaux ;
9.  vérifier les normales et origines ;
10. exporter les GLB.

## Phase C --- Environnement

Tâches :

1.  créer le terrain ;
2.  créer les rochers ;
3.  créer les ruines simples ;
4.  préparer le lac ;
5.  créer les herbes ;
6.  définir les matériaux d'environnement ;
7.  optimiser les textures ;
8.  tester la lisibilité nocturne.

## Phase D --- Animations

Tâches :

1.  animation de chute de la noix ;
2.  impact ;
3.  croissance des racines ;
4.  apparition de la pousse ;
5.  croissance du tronc ;
6.  apparition des branches ;
7.  apparition des feuilles ;
8.  ouverture des fleurs ;
9.  vérification des transitions ;
10. test de l'export glTF.

## Phase E --- Livraison

Tâches :

1.  vérifier les noms ;
2.  vérifier les pivots ;
3.  vérifier les unités ;
4.  réduire les meshes inutiles ;
5.  optimiser les textures ;
6.  exporter les GLB ;
7.  valider les fichiers ;
8.  mettre à jour le manifeste ;
9.  tester dans le navigateur ;
10. documenter les assets.

------------------------------------------------------------------------

# 15. Roadmap de développement

La roadmap est organisée en 12 sprints. La durée de chaque sprint doit
être ajustée à la disponibilité réelle et à la complexité des assets.

## S00 --- Foundation

Objectifs :

-   initialiser Next.js et TypeScript ;
-   installer les dépendances ;
-   définir les règles du projet ;
-   mettre en place les conventions ;
-   créer le README ;
-   créer le suivi de progression ;
-   vérifier le rendu 3D minimal.

Critères d'acceptation :

-   application exécutable ;
-   scène Three.js minimale affichée ;
-   lint et typecheck configurés ;
-   structure documentée.

## S01 --- Asset Pipeline

Objectifs :

-   définir la convention de nommage ;
-   créer un premier GLB ;
-   mettre en place la validation ;
-   tester le chargement ;
-   documenter le pipeline Blender.

Critères :

-   GLB chargé dans la scène ;
-   erreurs de validation visibles ;
-   procédure d'export reproductible.

## S02 --- World Scene

Objectifs :

-   créer le terrain ;
-   intégrer le blockout de l'arbre ;
-   ajouter le ciel nocturne ;
-   configurer les lumières ;
-   cadrer la caméra initiale.

Critères :

-   composition lisible ;
-   arbre visible ;
-   rendu stable ;
-   scène structurée.

## S03 --- Tree Engine

Objectifs :

-   intégrer tronc et racines ;
-   gérer les branches ;
-   préparer les points d'ancrage ;
-   gérer les états de croissance.

Critères :

-   les parties peuvent apparaître séparément ;
-   la progression est pilotable ;
-   les objets sont identifiables par nom ou ID.

## S04 --- Flower Engine

Objectifs :

-   intégrer les trois fleurs ;
-   associer les données ;
-   gérer hover et sélection ;
-   créer les halos ;
-   exposer les positions de focus.

Critères :

-   chaque fleur est sélectionnable ;
-   chaque fleur renvoie le bon contenu ;
-   les états visuels sont cohérents.

## S05 --- Camera Engine

Objectifs :

-   caméra cinématique ;
-   caméra d'exploration ;
-   caméra Focus ;
-   transitions ;
-   limites de navigation.

Critères :

-   aucune transition brutale ;
-   focus correct ;
-   retour à la vue globale ;
-   contrôles utilisables.

## S06 --- Cinematic Engine

Objectifs :

-   créer la timeline ;
-   synchroniser les animations ;
-   gérer pause et reprise ;
-   gérer skip et replay ;
-   déclencher les événements.

Critères :

-   séquence complète ;
-   événements ordonnés ;
-   skip fonctionnel ;
-   aucune animation bloquée.

## S07 --- Interaction Engine

Objectifs :

-   raycasting ;
-   gestion du hover ;
-   gestion du clic ;
-   gestion du tactile ;
-   navigation clavier.

Critères :

-   sélection fiable ;
-   zones tactiles correctes ;
-   interactions accessibles ;
-   aucune sélection involontaire fréquente.

## S08 --- Portfolio Interface

Objectifs :

-   panneau d'information ;
-   transitions UI ;
-   données de portfolio ;
-   liens externes ;
-   liste HTML alternative.

Critères :

-   données correctes ;
-   panneau responsive ;
-   liens fonctionnels ;
-   accès sans navigation 3D.

## S09 --- Environment

Objectifs :

-   lac ;
-   herbes ;
-   rochers ;
-   ruines ;
-   brume ;
-   lucioles ;
-   pollen.

Critères :

-   ambiance cohérente ;
-   effets non intrusifs ;
-   performances acceptables ;
-   effets désactivables.

## S10 --- Optimization

Objectifs :

-   profils de qualité ;
-   compression ;
-   lazy loading ;
-   mesure des performances ;
-   test mobile ;
-   test WebGL fallback.

Critères :

-   profil Performance utilisable ;
-   aucun asset inutile chargé au démarrage ;
-   pas de fuite mémoire évidente ;
-   rapport de performance documenté.

## S11 --- Release

Objectifs :

-   tests finaux ;
-   vérification du contenu ;
-   SEO ;
-   accessibilité ;
-   déploiement ;
-   documentation utilisateur.

Critères :

-   build de production réussi ;
-   parcours complet testé ;
-   liens valides ;
-   fallback disponible ;
-   README et documentation à jour.

------------------------------------------------------------------------

# 16. Tests et qualité

## 16.1 Tests unitaires

Tester notamment :

-   validation des données de fleurs ;
-   transitions de mode caméra ;
-   logique de sélection ;
-   calcul de positions ;
-   gestion des préférences ;
-   état de la cinématique.

## 16.2 Tests end-to-end

Avec Playwright :

1.  ouvrir le site ;
2.  attendre la scène ;
3.  passer l'introduction ;
4.  sélectionner une fleur ;
5.  vérifier le titre du panneau ;
6.  fermer le panneau ;
7.  sélectionner une autre fleur ;
8.  vérifier la mise à jour ;
9.  vérifier le retour global ;
10. tester le parcours clavier.

## 16.3 Tests visuels

Capturer des images de référence :

-   scène initiale ;
-   noix ;
-   arbre en croissance ;
-   arbre terminé ;
-   fleur survolée ;
-   fleur sélectionnée ;
-   vue mobile ;
-   profil Performance.

Les tests visuels doivent tolérer les différences mineures de rendu
entre appareils.

## 16.4 Checklist qualité

-   [ ] Pas d'erreur TypeScript.
-   [ ] Pas d'erreur lint bloquante.
-   [ ] Pas de dépendance inutilisée importante.
-   [ ] Pas de données inventées dans le portfolio.
-   [ ] Pas de liens cassés.
-   [ ] Pas d'asset manquant.
-   [ ] Pas de console error critique.
-   [ ] Pas de mise à jour React par frame.
-   [ ] Pas de fuite évidente de ressources.
-   [ ] Fonctionnement clavier vérifié.
-   [ ] Fallback WebGL vérifié.
-   [ ] README mis à jour.

------------------------------------------------------------------------

# 17. Déploiement et publication

## 17.1 Déploiement

Vercel peut héberger l'application Next.js.

Les assets volumineux doivent être optimisés et chargés à la demande. Si
les GLB deviennent trop lourds, envisager un stockage adapté aux assets
statiques avec cache CDN.

## 17.2 CI

Pipeline recommandé :

1.  installation avec lockfile ;
2.  lint ;
3.  typecheck ;
4.  tests unitaires ;
5.  validation des assets ;
6.  build ;
7.  tests E2E sur environnement adapté.

## 17.3 Variables et configuration

Les paramètres de qualité, URLs et options de déploiement doivent être
configurés proprement.

Ne jamais committer de secrets. Les liens publics de portfolio ne
doivent pas exposer de clés privées.

## 17.4 Licences

Pour chaque asset externe, conserver :

-   source ;
-   auteur ;
-   licence ;
-   conditions d'attribution ;
-   modifications éventuelles.

Les assets Blender originaux doivent être conservés comme sources. Ne
pas publier un asset tiers sans vérifier ses droits.

------------------------------------------------------------------------

# 18. Règles de travail avec Claude Code

## 18.1 Objectif

Claude Code doit agir comme un assistant de développement rigoureux. Il
ne doit pas générer toute l'application en une seule opération.

Le travail doit être incrémental, vérifiable et documenté.

## 18.2 Règles générales

1.  Inspecter le projet avant toute modification.
2.  Lire le README et les règles existantes.
3.  Identifier les fichiers concernés.
4.  Proposer un plan court avant une modification importante.
5.  Définir les critères d'acceptation.
6.  Implémenter une seule tranche cohérente.
7.  Exécuter les tests adaptés.
8.  Corriger les erreurs réellement observées.
9.  Mettre à jour le README après chaque génération ou modification
    significative.
10. Mettre à jour `docs/development-progress.md`.
11. Ne jamais déclarer un test réussi s'il n'a pas été exécuté.
12. Ne jamais inventer un asset qui n'existe pas.
13. Ne pas modifier une architecture entière pour une petite feature.
14. Minimiser le contexte et éviter de relire inutilement tous les
    fichiers.
15. Préserver les conventions déjà établies.

## 18.3 Règles Three.js

-   Ne pas créer de nouvelles géométries ou matériaux à chaque frame.
-   Réutiliser les ressources lorsque c'est possible.
-   Nettoyer les ressources qui ne sont plus utilisées.
-   Limiter les lumières dynamiques.
-   Utiliser l'instancing pour les éléments répétés.
-   Éviter les textures surdimensionnées.
-   Ne pas mélanger les responsabilités UI et moteur 3D.
-   Ne pas utiliser Zustand pour piloter chaque frame.
-   Mesurer avant d'optimiser prématurément.

## 18.4 Règles Blender

-   Respecter les conventions `WT_`.
-   Garder les fichiers sources `.blend`.
-   Nommer clairement les objets et animations.
-   Vérifier les pivots et unités.
-   Exporter uniquement les assets nécessaires.
-   Ne pas fusionner des objets qui doivent être animés séparément.
-   Documenter les assets et leurs dépendances.
-   Vérifier les GLB dans l'application, pas uniquement dans Blender.

## 18.5 Règles de documentation

Après chaque feature :

-   mettre à jour le README ;
-   documenter les nouveaux paramètres ;
-   mettre à jour le statut ;
-   noter les décisions importantes ;
-   noter les limites connues ;
-   indiquer les tests exécutés et leurs résultats.

## 18.6 Prompt maître Claude Code

Copier ce prompt au début d'une session de travail :

``` text
Tu es l'ingénieur principal chargé de développer THE WORLD TREE, un portfolio
professionnel immersif en 3D accessible sur le web.

CONTEXTE
THE WORLD TREE représente un parcours professionnel sous la forme d'un arbre
fantastique. Une noix tombe, germe, puis l'arbre grandit. Des fleurs lumineuses
représentent les projets, expériences, compétences, créations et étapes du parcours.
Le visiteur découvre une cinématique puis peut explorer l'arbre librement.
Lorsqu'il sélectionne une fleur, la caméra se focalise sur elle et un panneau
d'information apparaît.

STACK
- Next.js App Router
- TypeScript
- React
- Three.js
- React Three Fiber
- Drei
- GSAP
- Zustand
- Framer Motion
- Blender pour les assets
- GLB/glTF pour les exports
- Vitest et Playwright pour les tests

PRINCIPES D'ARCHITECTURE
- Architecture feature-based.
- Séparation entre UI, données, moteur 3D et orchestration.
- Blender pour les assets artistiques complexes.
- Runtime Three.js pour les effets procéduraux et interactions.
- Données du portfolio séparées des composants.
- État global limité aux états fonctionnels.
- Pas de mise à jour React 60 fois par seconde.
- Chargement progressif des assets.
- Profils High Quality, Balanced et Performance.

RÈGLES DE TRAVAIL
1. Inspecte les fichiers pertinents avant de modifier.
2. Lis les règles du projet et le README.
3. Ne suppose jamais qu'un fichier, asset, script ou package existe.
4. Pour une tâche importante, commence par un plan et des critères d'acceptation.
5. Implémente une tranche cohérente et limitée.
6. Respecte les conventions de nommage.
7. Ajoute ou adapte les tests pertinents.
8. Exécute réellement les commandes de validation.
9. Ne prétends jamais qu'un test a réussi sans l'avoir exécuté.
10. Mets à jour README.md après chaque génération ou changement significatif.
11. Mets à jour docs/development-progress.md.
12. Signale clairement les limites, risques et éléments non vérifiés.
13. Évite les abstractions prématurées.
14. Évite les dépendances inutiles.
15. Préserve le code existant lorsqu'il est correct.

FORMAT DE RÉPONSE À CHAQUE TÂCHE
- Diagnostic bref.
- Plan.
- Fichiers concernés.
- Critères d'acceptation.
- Implémentation.
- Tests exécutés et résultats.
- Documentation mise à jour.
- Risques ou tâches restantes.

TÂCHE
[Décrire ici une seule tâche précise.]

Commence par inspecter le projet et propose le plan. Ne code pas avant d'avoir
identifié les fichiers concernés et les critères d'acceptation.
```

## 18.7 Exemple de prompt pour une feature

``` text
Implémente le système de sélection des fleurs.

Avant de coder :
- inspecte la feature flowers ;
- inspecte le store existant ;
- inspecte les composants de scène ;
- vérifie les conventions du projet.

Résultat attendu :
- chaque fleur possède un identifiant stable ;
- le hover change son apparence ;
- le clic sélectionne la fleur ;
- le store expose selectedFlowerId ;
- la caméra reçoit un événement ou une demande de focus ;
- le panneau HTML affiche les données correspondantes ;
- sélectionner une autre fleur met à jour le panneau ;
- fermer le panneau revient à la vue globale.

Contraintes :
- ne pas mettre à jour React à chaque frame ;
- ne pas coder les contenus directement dans les composants 3D ;
- ne pas inventer d'assets ;
- gérer les cas où une fleur n'a pas de données ;
- prévoir une interaction clavier ou un accès HTML équivalent.

Ajoute les tests nécessaires, exécute-les, puis mets à jour README.md et
docs/development-progress.md.
```

------------------------------------------------------------------------

# 19. Gestion des risques

  -----------------------------------------------------------------------
  Risque                  Conséquence             Réponse
  ----------------------- ----------------------- -----------------------
  Arbre trop complexe     Retard et perte de      Blockout puis vertical
  trop tôt                temps                   slice

  GLB trop lourd          Chargement lent         Compression et
                                                  chargement progressif

  Trop de lumières        Chute de FPS            Halos shader et sources
                                                  limitées

  Caméra inconfortable    Mauvaise expérience     Mouvements lents et
                                                  limites

  Interface illisible     Portfolio difficile à   Tests de lisibilité
                          consulter               

  Dépendance à la 3D      Contenu inaccessible    Liste HTML alternative

  Animation trop longue   Abandon du visiteur     Skip et replay

  Mauvaise gestion des    Références cassées      Manifeste et validation
  assets                                          

  Données mélangées au    Maintenance difficile   Modèle de données
  rendu                                           séparé

  Scope trop ambitieux    Projet inachevé         Priorité au vertical
                                                  slice
  -----------------------------------------------------------------------

------------------------------------------------------------------------

# 20. Definition of Done

Une feature est terminée lorsque :

-   son comportement correspond aux critères d'acceptation ;
-   les erreurs TypeScript sont corrigées ;
-   les tests pertinents sont exécutés ;
-   les ressources sont correctement libérées ;
-   les états de chargement et d'erreur sont gérés ;
-   l'accessibilité minimale est assurée ;
-   les performances ont été vérifiées à un niveau adapté ;
-   le README est à jour ;
-   `docs/development-progress.md` est à jour ;
-   les limites restantes sont documentées.

Le projet est prêt à être publié lorsque :

-   l'introduction fonctionne ;
-   le skip fonctionne ;
-   l'exploration fonctionne ;
-   la sélection des fleurs fonctionne ;
-   les panneaux affichent les données exactes ;
-   le site fonctionne sur desktop et mobile dans les limites définies ;
-   le fallback WebGL existe ;
-   le build de production réussit ;
-   les tests critiques passent ;
-   les licences des assets sont vérifiées ;
-   le contenu du portfolio a été relu.

------------------------------------------------------------------------

# 21. Ordre de priorité absolu

Ne pas commencer par les détails des ruines, des centaines de lucioles
ou des textures très complexes.

Ordre recommandé :

1.  blockout de l'arbre ;
2.  trois fleurs ;
3.  noix et pousse ;
4.  scène nocturne minimale ;
5.  chargement GLB ;
6.  croissance de l'arbre ;
7.  caméra cinématique ;
8.  exploration ;
9.  sélection des fleurs ;
10. panneau de portfolio ;
11. effets visuels ;
12. optimisation ;
13. enrichissement de l'environnement.

Le critère principal est simple : **une expérience complète, même
petite, vaut mieux qu'un grand décor magnifique mais sans interaction
fonctionnelle.**

------------------------------------------------------------------------

# 22. Checklist de suivi de production

## Produit et conception

-   [ ] Vision et périmètre validés.
-   [ ] Parcours utilisateur défini.
-   [ ] Palette définie.
-   [ ] Catégories de fleurs définies.
-   [ ] Contenus du portfolio préparés.
-   [ ] Wireframes de l'interface validés.

## Blender

-   [ ] Blockout de l'arbre.
-   [ ] Racines.
-   [ ] Tronc.
-   [ ] Branches.
-   [ ] Feuilles.
-   [ ] Trois fleurs.
-   [ ] Noix.
-   [ ] Pousse.
-   [ ] Terrain.
-   [ ] Lac.
-   [ ] Ruines simples.
-   [ ] Rochers.
-   [ ] Herbes.
-   [ ] Animations.
-   [ ] Exports GLB validés.

## Moteur 3D

-   [ ] Scène de base.
-   [ ] Chargement GLB.
-   [ ] Tree Engine.
-   [ ] Flower Engine.
-   [ ] Camera Engine.
-   [ ] Cinematic Engine.
-   [ ] Environment Engine.
-   [ ] Particle Engine.
-   [ ] Gestion des ressources.
-   [ ] Profils de qualité.

## Interface

-   [ ] Écran de chargement.
-   [ ] Skip Intro.
-   [ ] Contrôles caméra.
-   [ ] Panneau d'information.
-   [ ] Retour global.
-   [ ] Liste HTML des projets.
-   [ ] Responsive mobile.
-   [ ] Accessibilité clavier.

## Qualité et publication

-   [ ] Tests unitaires.
-   [ ] Tests E2E.
-   [ ] Tests visuels.
-   [ ] Profilage.
-   [ ] Fallback WebGL.
-   [ ] SEO.
-   [ ] Vérification des liens.
-   [ ] Vérification des licences.
-   [ ] Build de production.
-   [ ] Déploiement.
-   [ ] README final.

------------------------------------------------------------------------

# 23. Première tâche concrète

La première tâche ne doit pas être de construire tout l'arbre final.

Commencer par un **blockout Blender de l'arbre** avec :

-   une silhouette fantastique ;
-   un tronc principal ;
-   des racines visibles ;
-   trois branches principales ;
-   trois emplacements de fleurs ;
-   une noix au sol ;
-   une échelle cohérente ;
-   des objets séparés et correctement nommés.

Exporter le blockout en GLB et l'intégrer dans une scène React Three
Fiber minimale.

Valider ensuite :

1.  l'échelle ;
2.  la silhouette ;
3.  le cadrage caméra ;
4.  la lisibilité des fleurs ;
5.  la possibilité d'animer les parties indépendamment.

Une fois ce test validé, passer à la qualité artistique.

------------------------------------------------------------------------

# 24. Décisions à ne pas oublier

-   Le projet est un portfolio web 3D, pas une application VR.
-   Le style est hybride stylisé/réaliste.
-   L'ambiance est nocturne, calme et magique.
-   La caméra combine une séquence cinématique et une exploration libre.
-   L'arbre est fantastique.
-   La production combine Blender et runtime procédural.
-   La cible de performance est équilibrée pour ordinateurs moyens et
    puissants.
-   Les fleurs représentent des catégories de contenu distinctes.
-   Le panneau d'information apparaît à gauche sur desktop.
-   La scène doit rester navigable et le contenu accessible sans 3D.
-   La priorité est le vertical slice.
-   Les `.blend` sont les sources ; les GLB sont les livrables web.
-   Toute nouvelle feature doit être testée et documentée.
-   Le README doit être mis à jour après chaque génération ou
    modification significative.

------------------------------------------------------------------------

**Fin du cahier de conception THE WORLD TREE --- Version 1.0**

Ce document constitue la référence initiale du projet. Toute décision
importante qui modifie la vision, l'architecture, les conventions
d'assets ou les critères de performance doit être reportée dans la
documentation du dépôt.
