/**
 * Le contenu du portfolio, en français : une fleur par entrée. Seule source des textes ; ni les composants ni la 3D n'en contiennent.
 * Chaque texte a sa traduction dans `en.ts` (un test le vérifie) ; les mots de l'interface sont dans `ui.ts`.
 * Chaque fait vient du CV (octobre 2026) ou du README du dépôt public. Une année seule est celle de la création du dépôt. Règles : .claude/rules/contenu.md.
 */
export const categories = {
  projet: { label: 'Projets', one: 'Projet', color: '#78dbfe' },
  experience: { label: 'Expériences', one: 'Expérience', color: '#ebc321' },
  competence: { label: 'Compétences', one: 'Compétence', color: '#9991fd' },
  creation: { label: 'Créations', one: 'Création', color: '#f97294' },
  parcours: { label: 'Formation', one: 'Formation', color: '#d3fec0' },
} as const;

export type Category = keyof typeof categories;

export interface FlowerLink {
  readonly label: string;
  readonly url: string;
}

export interface Flower {
  readonly id: string;
  readonly category: Category;
  readonly title: string;
  readonly summary: string;
  readonly period?: string;
  readonly role?: string;
  readonly details: readonly string[];
  readonly tech: readonly string[];
  /** Fichier de public/images/projets, produit par `pnpm captures`. */
  readonly image?: { readonly file: string; readonly alt: string };
  readonly links?: readonly FlowerLink[];
  /** Dépôt fermé ou travail pour un client : ni lien, ni capture. */
  readonly restricted?: boolean;
  readonly featured?: boolean;
}

export interface Person {
  readonly name: string;
  readonly role: string;
  readonly intro: string;
  readonly place: string;
  readonly email: string;
  readonly links: readonly FlowerLink[];
  readonly languages: readonly string[];
}

export const person: Person = {
  name: 'Andriamandroso Tokiarivelo Anjaniaina',
  role: 'Lead développeur full-stack et architecte logiciel',
  intro:
    'Plus de huit ans d’expérience en développement web et mobile. Je conçois et livre des produits critiques, enrichis par des solutions d’IA.',
  place: 'Antananarivo, Madagascar',
  email: 'anjaniaina.toky14@gmail.com',
  links: [
    { label: 'GitHub', url: 'https://github.com/Tokiarivelo' },
    { label: 'GitLab', url: 'https://gitlab.com/tokiarivelo.hairun' },
  ],
  languages: ['Malagasy (natif)', 'Français (courant)', 'Anglais (professionnel)'],
};

export const flowers: readonly Flower[] = [
  {
    id: 'mitsinjo-grid',
    category: 'projet',
    title: 'Mitsinjo Grid',
    summary: 'Aide à la décision et jumeau numérique 3D pour les micro-réseaux solaires ruraux.',
    period: '2026',
    role: 'Concepteur et développeur unique, hackathon Meta Global AI',
    details: [
      'Simule 24 heures d’énergie, le stockage en batterie et le délestage des usages essentiels.',
      'Chaque chiffre provient d’un moteur de calcul déterministe : l’IA appelle ses outils et cite la simulation dont la donnée est issue.',
      'Trois stratégies de délestage comparables, et toute action sur le réseau demande un accord humain ou passe par un mode autonome encadré.',
      'Les données sont simulées : le projet ne pilote pas d’installation réelle.',
    ],
    tech: ['Next.js 15', 'TypeScript', 'Three.js', 'Turborepo', 'Muse Spark', 'Playwright'],
    image: { file: 'mitsinjo-grid.webp', alt: 'Tableau de bord de Mitsinjo Grid avec le village en 3D' },
    links: [
      { label: 'Ouvrir la démo', url: 'https://mitsinjo-grid.vercel.app' },
      { label: 'Voir la vidéo', url: 'https://youtu.be/GSu96kD7HRw' },
      { label: 'Code source', url: 'https://github.com/Tokiarivelo/mitsinjo-grid' },
    ],
    featured: true,
  },
  {
    id: 'melodiscape',
    category: 'projet',
    title: 'Melodiscape',
    summary: 'Transforme une chanson en un monde 3D qui se construit note après note, dans le navigateur ou en VR.',
    period: '2026',
    role: 'Auteur, hackathon Kiroween',
    details: [
      'La chanson est séparée en instruments, puis transcrite note par note avant de bâtir le décor.',
      'Un directeur artistique IA lit l’harmonie, l’énergie et les paroles pour proposer l’univers visuel.',
      'Le monde est une fonction du temps de la chanson : avancer ou reculer donne exactement le même état.',
    ],
    tech: ['Next.js', 'Three.js', 'IWSDK / WebXR', 'Python', 'FastAPI', 'Blender'],
    image: { file: 'melodiscape.webp', alt: 'Un monde musical généré par Melodiscape' },
    links: [
      { label: 'Ouvrir la démo', url: 'https://melodiscape.cloud/play/demo' },
      { label: 'Voir la vidéo', url: 'https://youtu.be/trMNqiBFbUs' },
      { label: 'Code source', url: 'https://github.com/Tokiarivelo/melodiscape' },
    ],
    featured: true,
  },
  {
    id: 'digidom',
    category: 'projet',
    title: 'Digidom',
    summary: 'Plateforme de domiciliation d’entreprise : bureau virtuel web et mobile, inscription, back-office.',
    period: 'Depuis 2019',
    role: 'Chef de projet et développeur chez Hairun',
    details: [
      'Bureau virtuel web et application React Native : courriers, abonnements, validation d’identité, notifications.',
      'Parcours d’inscription créé de zéro en encadrant deux développeurs, puis migré vers Nuxt 4.',
      'Back-office avec rôles, permissions, journaux d’audit et actions en masse.',
    ],
    tech: ['React', 'React Native', 'Nuxt 4', 'Vue 3', 'GraphQL', 'Apollo', 'Docker', 'Sentry'],
    links: [
      { label: 'Bureau virtuel', url: 'https://app.digidom.pro' },
      { label: 'Application Android', url: 'https://play.google.com/store/apps/details?id=com.digidom' },
    ],
    featured: true,
  },
  {
    id: 'mitsinjo-grid-vr',
    category: 'projet',
    title: 'Mitsinjo Grid VR',
    summary: 'Le micro-réseau de Mitsinjo Grid piloté à la main dans un casque Meta Quest.',
    period: '2026',
    details: [
      'On marche dans le village, on actionne les disjoncteurs et on valide les propositions de l’IA sur place.',
      'Le moteur de calcul reste le même que dans la version web. Projet en cours.',
    ],
    tech: ['WebXR', 'Three.js', 'Next.js 15', 'TypeScript'],
    image: { file: 'mitsinjo-grid-vr.webp', alt: 'Mitsinjo Grid avec l’entrée en réalité virtuelle' },
    links: [
      { label: 'Ouvrir la démo', url: 'https://mitsinjo-grid-vr.vercel.app' },
      { label: 'Code source', url: 'https://github.com/Tokiarivelo/mitsinjo-grid-vr' },
    ],
  },
  {
    id: 'trading-bot',
    category: 'projet',
    title: 'AI Trading Bot',
    summary: 'Robot de trading connecté à MetaTrader 5, dont les stratégies sont générées par IA à partir de documents PDF.',
    period: '2026',
    details: [
      'Le fournisseur d’IA se choisit par tâche : Claude API, Ollama et d’autres.',
      'Les stratégies s’affinent automatiquement toutes les dix transactions.',
      'Un seul service communique avec MetaTrader : une architecture hexagonale en isole le reste du code.',
    ],
    tech: ['FastAPI', 'Next.js', 'TypeScript', 'Claude API', 'Ollama'],
    links: [{ label: 'Code source', url: 'https://github.com/tokiarivelo-orga/trading-bot' }],
  },
  {
    id: 'tiklivepro',
    category: 'projet',
    title: 'TikLivePro',
    summary: 'Diffuse un live sur plusieurs plateformes à la fois et réunit tous les commentaires dans un même fil.',
    period: '2026',
    details: [
      'Connexion des comptes TikTok et Facebook, offre gratuite et offre premium.',
      'Services séparés reliés par un bus d’événements, avec une API documentée en OpenAPI.',
    ],
    tech: ['Next.js 15', 'Expo', 'Fastify', 'NATS', 'PostgreSQL', 'Kubernetes'],
    links: [{ label: 'Code source', url: 'https://github.com/TikLivePro/tik-live-pro' }],
  },
  {
    id: 'angaly',
    category: 'projet',
    title: 'ANGALY',
    summary: 'Maison de couture numérique : vitrine, boutique, sur-mesure et génération de patrons.',
    period: '2026',
    details: [
      'Le Pattern Studio calcule les patrons avec un moteur géométrique déterministe, assisté par un service d’IA.',
      'Vitrine, espace client et back-office dans un même monorepo.',
    ],
    tech: ['Next.js 15', 'NestJS 11', 'FastAPI', 'Prisma', 'MinIO'],
    links: [{ label: 'Code source', url: 'https://github.com/Tokiarivelo/angaly' }],
  },
  {
    id: 'sirh',
    category: 'projet',
    title: 'SIRH HaiRun',
    summary: 'Système d’information RH complet : employés, paie et workflows, en temps réel.',
    period: '2026',
    details: ['Authentification JWT RS256, Clean Architecture et DDD côté API, Feature-Sliced côté interface.'],
    tech: ['Next.js 15', 'React 19', 'NestJS 11', 'Prisma 6', 'PostgreSQL 16', 'Socket.IO'],
    restricted: true,
  },
  {
    id: 'e-services',
    category: 'projet',
    title: 'Catalogue e-Services',
    summary: 'Découverte et gestion d’API pour des plateformes d’interopérabilité.',
    period: '2026',
    details: ['Trois portails (public, administrateur, fournisseur) et une API dans un monorepo aux paquets partagés.'],
    tech: ['NestJS', 'React', 'Vite', 'PostgreSQL'],
    restricted: true,
  },
  {
    id: 'docassist',
    category: 'projet',
    title: 'DocAssist AI',
    summary: 'Gestion documentaire avec une IA locale : recherche, résumé, comparaison et questions.',
    details: ['Les réponses citent leurs sources et respectent les droits d’accès de chacun.'],
    tech: ['NestJS', 'Next.js', 'React Native', 'RAG', 'Ollama'],
    restricted: true,
  },
  {
    id: 'izi-r',
    category: 'projet',
    title: 'IzI-R',
    summary: 'Plateforme fintech de plus de dix microservices : identité, paiement, livraison, marchands.',
    details: ['Architecture distribuée pilotée par les événements.'],
    tech: ['Node.js', 'Microservices', 'NATS'],
    restricted: true,
  },
  {
    id: 'checkzat',
    category: 'projet',
    title: 'CheckzatApp',
    summary: 'Application mobile d’espaces de travail, de projets et de tâches, utilisable hors ligne.',
    details: ['Synchronisation qui détecte les conflits, temps réel et paiement Stripe. Projet archivé.'],
    tech: ['React Native', 'Offline-first', 'Stripe'],
    restricted: true,
  },
  {
    id: 'hairun-lead',
    category: 'experience',
    title: 'Lead développeur JavaScript',
    summary: 'Hairun, Antananarivo',
    period: 'Depuis janvier 2025',
    details: [
      'Tableaux de bord métier modulaires et bibliothèques de composants réutilisables.',
      'API GraphQL et REST avec NestJS, autorisations et schémas Prisma.',
      'Plateformes d’interopérabilité, traduction par IA locale, prototypes eKYC et eSignet.',
      'Management technique, revues de code et mentorat de développeurs juniors.',
    ],
    tech: ['NestJS', 'React', 'React Native', 'GraphQL', 'Docker', 'Sentry'],
  },
  {
    id: 'hairun-fullstack',
    category: 'experience',
    title: 'Développeur full-stack JavaScript',
    summary: 'Hairun, Antananarivo',
    period: 'Novembre 2019 à décembre 2024',
    details: [
      'Digidom : bureau virtuel web et mobile, parcours d’inscription, back-office et interface de paiement.',
      'Encadrement de projets transverses : Safe Driving, CheckzatApp et SIRH.',
      'Écosystème fintech IzI-R, plus de dix microservices.',
    ],
    tech: ['React', 'React Native', 'Nuxt', 'GraphQL', 'Node.js'],
  },
  {
    id: 'madamonitor',
    category: 'experience',
    title: 'Développeur .NET',
    summary: 'Madamonitor (Auxipress), Antananarivo',
    period: 'Janvier 2018 à octobre 2019',
    details: ['Applications ASP.NET, services Windows et interfaces WPF.', 'Automatisation de processus métier et génération de rapports.'],
    tech: ['.NET', 'ASP.NET', 'WPF'],
  },
  {
    id: 'frontend-mobile',
    category: 'competence',
    title: 'Frontend et mobile',
    summary: 'Des interfaces web et mobiles, du composant à l’application complète.',
    details: [],
    tech: ['React', 'Next.js 15/16', 'Nuxt 4', 'Vue 3', 'Angular', 'React Native', 'Flutter', 'TypeScript', 'Tailwind CSS', 'TanStack Query', 'Zustand'],
  },
  {
    id: 'backend-apis',
    category: 'competence',
    title: 'Backend et API',
    summary: 'Des API typées, sécurisées et documentées.',
    details: [],
    tech: ['Node.js', 'NestJS 11', 'GraphQL', 'Apollo', 'REST', 'Socket.IO', 'FastAPI', 'Python', 'Java'],
  },
  {
    id: 'architecture',
    category: 'competence',
    title: 'Architecture',
    summary: 'Des architectures modulaires, conçues pour durer et évoluer.',
    details: [],
    tech: ['Clean Architecture', 'DDD', 'CQRS', 'Event Sourcing', 'Feature-Sliced', 'Microservices', 'Nx / Turborepo', 'Offline-first'],
  },
  {
    id: 'ia-llm',
    category: 'competence',
    title: 'IA et LLM',
    summary: 'Intégration de l’IA dans des produits réels, avec des modèles hébergés ou locaux.',
    details: [],
    tech: ['Claude API', 'Gemini', 'RAG', 'Multi-agents', 'Ollama'],
  },
  {
    id: 'donnees',
    category: 'competence',
    title: 'Données',
    summary: 'Modélisation et stockage : relationnel, documents, cache et objets.',
    details: [],
    tech: ['PostgreSQL', 'MongoDB', 'Redis', 'Prisma', 'MinIO'],
  },
  {
    id: 'devops',
    category: 'competence',
    title: 'DevOps',
    summary: 'Déploiement continu, infrastructure as code et supervision en production.',
    details: [],
    tech: ['Docker', 'CI/CD', 'Terraform', 'Ansible', 'NATS', 'Sentry', 'Git'],
  },
  {
    id: 'multi-agent',
    category: 'creation',
    title: 'Multi-Agent',
    summary: 'Orchestration d’agents IA par workflows, avec plusieurs fournisseurs de modèles.',
    period: '2026',
    details: ['Workflows en graphe, recherche vectorielle et exécution d’outils isolée.'],
    tech: ['NestJS', 'Next.js', 'NATS', 'Qdrant'],
    links: [{ label: 'Code source', url: 'https://github.com/Tokiarivelo/multi-agent' }],
  },
  {
    id: 'ai4local',
    category: 'creation',
    title: 'AI4Local',
    summary: 'Marketing numérique assisté par IA, conçu pour les PME malgaches et les connexions lentes.',
    period: '2025',
    details: [],
    tech: ['Next.js', 'NestJS', 'GraphQL', 'Gemini'],
    links: [{ label: 'Code source', url: 'https://github.com/Tokiarivelo/AI4Local-Nextjs-Nestjs' }],
  },
  {
    id: 'second-brain',
    category: 'creation',
    title: 'Second Brain',
    summary: 'Assistant conversationnel minimaliste pour interroger ses propres documents.',
    period: '2026',
    details: [],
    tech: ['TypeScript', 'RAG'],
    links: [{ label: 'Code source', url: 'https://github.com/tokiarivelo-orga/second-brain' }],
  },
  {
    id: 'safe-driving',
    category: 'creation',
    title: 'Safe Driving',
    summary: 'Réservation de transport avec suivi des trajets en temps réel et messagerie.',
    period: '2025',
    details: [],
    tech: ['Next.js', 'NestJS', 'GraphQL', 'Prisma', 'Flutter'],
    links: [{ label: 'Code source', url: 'https://github.com/Tokiarivelo/safe-driving' }],
  },
  {
    id: 'ticketing',
    category: 'creation',
    title: 'Micro-Service Ticketing',
    summary: 'Billetterie découpée en microservices : authentification et interface web.',
    period: '2025',
    details: [],
    tech: ['Node.js', 'Docker'],
    links: [{ label: 'Code source', url: 'https://github.com/Tokiarivelo/micro-service-ticketing' }],
  },
  {
    id: 'master-physique',
    category: 'parcours',
    title: 'Master en physique et modélisation',
    summary: 'Université d’Antananarivo',
    period: '2015 à 2016',
    details: [],
    tech: [],
  },
  {
    id: 'licence-physique',
    category: 'parcours',
    title: 'Licence en physique et applications',
    summary: 'Université d’Antananarivo',
    period: '2013 à 2014',
    details: [],
    tech: [],
  },
];

/** Les branches que suit le film d'ouverture, de la plus ancienne à la plus récente. Leur nombre est celui de `STOPS` (engine/timeline.ts). */
export const journey: readonly string[] = ['licence-physique', 'master-physique', 'madamonitor', 'hairun-fullstack', 'digidom', 'hairun-lead', 'mitsinjo-grid', 'melodiscape'];
