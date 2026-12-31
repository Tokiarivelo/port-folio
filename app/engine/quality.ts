/**
 * Paliers de qualité et gouverneur d'images par seconde. Tout est pur : le moteur donne des mesures, reçoit une décision.
 * Le gouverneur ne remonte jamais seul (sinon la qualité oscille) ; un choix du visiteur n'est jamais contredit.
 */
import { TIERS, type Tier } from './choices.ts'; // avec son extension : `pnpm mesure` lit ce fichier dans Node, sans l'assembler

export type { Tier };

export interface TierSettings {
  readonly pixelRatio: number;
  /** Taille du reflet planaire, en part de l'écran ; 0 = le lac ne reflète que le ciel précalculé. */
  readonly mirror: number;
  readonly bloom: boolean;
  readonly skySize: number;
  readonly waveOctaves: number;
  readonly grass: number;
  readonly fireflies: number;
  readonly mist: number;
  /** Bois complet ; sinon le deuxième niveau de détail. */
  readonly treeDetail: boolean;
  /** Cartes par grappe de feuilles. */
  readonly leafCards: number;
  /** Côté de la carte d'ombre de lune ; 0 = pas d'ombre portée. */
  readonly shadow: number;
  /** Le lieu, élément par élément : tout se coupe d'ici. */
  readonly ruins: boolean;
  /** Filets de lumière sur les pierres et les racines immergées. */
  readonly caustics: boolean;
  /** Rayons de lune à travers la couronne. */
  readonly rays: number;
  /** Fougères, puis touffes de fleurs sauvages. */
  readonly ferns: number;
  readonly wildflowers: number;
  /** Bouquets de roseaux flous, au premier plan. */
  readonly reeds: number;
}

export const TIER_SETTINGS: Readonly<Record<Tier, TierSettings>> = {
  high: { pixelRatio: 1.75, mirror: 0.5, bloom: true, skySize: 1024, waveOctaves: 6, grass: 17000, fireflies: 260, mist: 7, treeDetail: true, leafCards: 16, shadow: 2048, ruins: true, caustics: true, rays: 14, ferns: 46, wildflowers: 130, reeds: 16 },
  balanced: { pixelRatio: 1.25, mirror: 0.33, bloom: false, skySize: 768, waveOctaves: 5, grass: 13000, fireflies: 160, mist: 4, treeDetail: true, leafCards: 13, shadow: 1024, ruins: true, caustics: true, rays: 9, ferns: 34, wildflowers: 90, reeds: 12 },
  performance: { pixelRatio: 1, mirror: 0, bloom: false, skySize: 512, waveOctaves: 3, grass: 7000, fireflies: 80, mist: 0, treeDetail: false, leafCards: 10, shadow: 0, ruins: true, caustics: false, rays: 0, ferns: 20, wildflowers: 50, reeds: 0 },
};

/** Le décor ne dessine jamais plus de pixels qu'un écran Full HD : au-delà, le remplissage et la mémoire coûtent plus que la finesse ne se voit. Le texte, lui, reste net. */
const MAX_PIXELS = 1920 * 1080;

/** Pixels dessinés par pixel de page : ce que l'écran sait montrer, ce que le palier permet, sans dépasser `MAX_PIXELS`. */
export const pixelRatioFor = ({ tier, scale }: Load, width: number, height: number, screen: number): number =>
  Math.min(screen, TIER_SETTINGS[tier].pixelRatio, Math.sqrt(MAX_PIXELS / (width * height))) * scale;

export interface Device {
  /** Le nom que le navigateur donne à la carte graphique ; vide ou vague quand il le cache. */
  readonly renderer: string;
  readonly coarsePointer: boolean;
  readonly cores: number;
  /** `navigator.deviceMemory` en Go, absent hors Chromium. */
  readonly memory?: number;
}

/** Les familles de cartes qui se reconnaissent à leur nom. */
const KNOWN = /nvidia|geforce|quadro|[rg]tx|\bamd\b|radeon|apple|intel|adreno|mali|immortalis|xclipse|powervr|maleoon/i;
/** Un rendu par le processeur, ou une carte imitée par une machine virtuelle : le nom qui suit ne dit rien de la vitesse. */
const EMULATED = /swiftshader|llvmpipe|softpipe|software|basic render|virgl|svga3d/i;
/** Moins rapides que les deux plus lentes mesurées en `balanced` : Iris Pro P5200 (6 images par seconde) et Mali-G57 (37 à 40). */
const WEAK = /\bu?hd graphics|iris\S* pro|mali-(t|g31|g5[12])|adreno\D*([34]\d\d|5[01]\d|610)\b|rogue ge/i;

/** Un ordinateur assez puissant pour `high`, si sa carte suit. */
export const allowsHigh = ({ coarsePointer, cores, memory = 8 }: Omit<Device, 'renderer'>): boolean => !coarsePointer && cores >= 8 && memory >= 8;

/**
 * Palier de départ d'après la machine ; le gouverneur corrige ensuite d'après les images réellement mesurées, mais il ne sait que baisser.
 * Une carte inconnue commence donc en version légère. L'iPhone annonce deux cœurs quel que soit le modèle : ce chiffre n'y compte pas.
 */
export function tierForDevice(device: Device): Tier {
  const { renderer, coarsePointer, cores, memory = 8 } = device;
  const iPhone = coarsePointer && /apple/i.test(renderer);
  if (!KNOWN.test(renderer) || EMULATED.test(renderer) || WEAK.test(renderer) || (cores <= 2 && !iPhone) || memory <= 2) return 'performance';
  return allowsHigh(device) && !/intel/i.test(renderer) ? 'high' : 'balanced';
}

export type Verdict = 'measuring' | 'keep' | 'lower';

/** Une fenêtre se juge après ce temps, et pas sur moins d'images que cela. */
const WINDOW_MS = 2000;
const WINDOW_FRAMES = 8;
/** En dessous, on allège : un peu sous la cible du palier (gauge.ts), pour ne pas sacrifier la finesse à deux images par seconde. */
const FLOOR_FPS: Readonly<Record<Tier, number>> = { high: 48, balanced: 38, performance: 27 };

/**
 * Juge la cadence moyenne d'une fenêtre, sans son plus long arrêt : un à-coup isolé (chargement, onglet qui revient) ne dit rien de la machine,
 * deux en disent long. La médiane, elle, ne voyait pas un ordinateur qui rend dix images d'un coup puis se fige une seconde.
 */
export class FrameGovernor {
  private total = 0;
  private longest = 0;
  private count = 0;

  reset(): void {
    this.total = this.longest = this.count = 0;
  }

  frame(deltaMs: number, tier: Tier): Verdict {
    if (!(deltaMs > 0)) return 'measuring';
    this.total += deltaMs;
    this.longest = Math.max(this.longest, deltaMs);
    this.count += 1;
    const kept = this.total - this.longest;
    if (kept < WINDOW_MS || this.count <= WINDOW_FRAMES) return 'measuring';
    const mean = kept / (this.count - 1);
    this.reset();
    return mean > 1000 / FLOOR_FPS[tier] ? 'lower' : 'keep';
  }
}

export interface Load {
  readonly tier: Tier;
  /** Part de la résolution du palier. */
  readonly scale: number;
}

/** Une marche plus bas : d'abord la résolution, puis le palier. `null` quand il ne reste rien à alléger. */
export function lighter({ tier, scale }: Load): Load | null {
  if (scale > 0.8) return { tier, scale: 0.75 };
  const below = TIERS[TIERS.indexOf(tier) - 1];
  if (below) return { tier: below, scale: 1 };
  return scale > 0.6 ? { tier, scale: 0.55 } : null;
}
