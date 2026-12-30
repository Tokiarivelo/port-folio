import type { LookId } from '~/engine/choices';
import type { Tier } from '~/engine/quality';
import { categories, flowers, person, type Category, type Flower, type Person } from './portfolio';
import type { Lang } from './lang';

/** Tout ce que le site affiche dans une langue. */
export interface Words {
  readonly lang: Lang;
  readonly ui: Ui;
  readonly person: Person;
  readonly labels: Readonly<Record<Category, string>>;
  /** Le nom d'une seule fleur de cette catégorie, pour la légende du film d'ouverture. */
  readonly kinds: Readonly<Record<Category, string>>;
  readonly flowers: readonly Flower[];
}

/** Les mots de l'interface. L'anglais (`en.ts`) a la même forme, vérifiée par TypeScript. */
export interface Ui {
  readonly nav: string;
  readonly write: string;
  readonly readAll: string;
  readonly cv: string;
  readonly cvTitle: string;
  readonly cvNote: string;
  readonly otherLanguage: string;
  readonly fullPage: string;
  readonly back: string;
  readonly overview: string;
  readonly languages: string;
  readonly licences: string;
  readonly height: string;
  readonly rank: (label: string, rank: number, total: number) => string;
  readonly role: string;
  readonly period: string;
  readonly tools: string;
  readonly restricted: string;
  readonly neighbours: string;
  readonly previous: string;
  readonly next: string;
  readonly show3d: string;
  readonly skip: string;
  readonly pause: string;
  readonly resume: string;
  readonly unavailable: string;
  readonly hint: string;
  readonly hintTouch: string;
  readonly open: string;
  readonly wide: string;
  readonly details: string;
  readonly read: string;
  readonly timeline: string;
  readonly loading: string;
  readonly loadingLabel: string;
  readonly settings: string;
  readonly settingsTitle: string;
  readonly quality: string;
  readonly tiers: Readonly<Record<Tier, string>>;
  readonly version: string;
  readonly share: string;
  readonly shared: string;
  readonly looks: Readonly<Record<LookId, string>>;
  readonly motion: string;
  readonly animated: string;
  readonly replay: string;
  readonly sound: string;
  readonly hear: string;
  readonly volume: string;
  readonly mute: string;
  readonly unmute: string;
  readonly move: string;
  readonly help: readonly (readonly [action: string, how: string])[];
}

export const ui: Ui = {
  nav: 'Contenu du portfolio',
  write: 'Contact',
  readAll: 'Parcours complet',
  cv: 'Télécharger le CV',
  cvTitle: 'CV en PDF',
  cvNote: 'Le contenu de cette page, prêt à imprimer ou à transmettre.',
  otherLanguage: 'English',
  fullPage: 'Parcours complet',
  back: 'Retour à l’accueil',
  overview: 'Vue d’ensemble',
  languages: 'Langues',
  licences: 'Licences des polices et des bibliothèques',
  height: 'Changer la hauteur de la fiche',
  rank: (label, rank, total) => `${label}, ${rank} sur ${total}`,
  role: 'Rôle',
  period: 'Période',
  tools: 'Technologies',
  restricted: 'Projet confidentiel : le code source et les captures d’écran ne sont pas publics.',
  neighbours: 'Fiches voisines',
  previous: 'Précédente',
  next: 'Suivante',
  show3d: 'Afficher le décor 3D',
  skip: 'Passer',
  pause: 'Pause',
  resume: 'Reprendre',
  unavailable: 'Décor animé indisponible dans ce navigateur',
  hint: 'Cliquez sur une fleur pour explorer mon parcours',
  hintTouch: 'Touchez une fleur pour l’ouvrir',
  open: 'Cliquer pour ouvrir',
  wide: 'Voir l’arbre en plein écran',
  details: 'Afficher les détails',
  read: 'Lire la fiche',
  timeline: 'Frise chronologique',
  loading: 'Un monde prend racine…',
  loadingLabel: 'Chargement du décor',
  settings: 'Réglages',
  settingsTitle: 'Réglages du décor',
  quality: 'Qualité',
  tiers: { performance: 'Légère', balanced: 'Équilibrée', high: 'Haute' },
  version: 'Version de l’arbre',
  share: 'Copier le lien vers ces réglages',
  shared: 'Lien copié',
  looks: { cosmos: 'Cosmos', canopee: 'Canopée', glycine: 'Glycine', bonsai: 'Bonsaï', lucioles: 'Lucioles' },
  motion: 'Mouvement',
  animated: 'Décor animé',
  replay: 'Revoir l’introduction',
  sound: 'Son',
  hear: 'Ambiance sonore',
  volume: 'Volume',
  mute: 'Couper le son',
  unmute: 'Mettre le son',
  move: 'Se déplacer',
  help: [['Tourner', 'glisser, ou flèches ← →'], ['Approcher', 'molette, deux doigts, ou + et −'], ['Revenir', 'Échap']],
};

const named = (key: 'label' | 'one') => Object.fromEntries(Object.entries(categories).map(([id, category]) => [id, category[key]])) as Record<Category, string>;
export const french: Words = { lang: 'fr', ui, person, labels: named('label'), kinds: named('one'), flowers };
