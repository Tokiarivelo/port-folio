/**
 * Paliers de qualité et gouverneur d'images par seconde. Tout est pur : le moteur donne des mesures, reçoit une décision.
 * Le gouverneur ne remonte jamais seul (sinon la qualité oscille) ; un choix du visiteur n'est jamais contredit.
 */
export const TIERS = ['performance', 'balanced', 'high'] as const;
export type Tier = (typeof TIERS)[number];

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
  /** Bords de feuilles adoucis par l'anticrénelage matériel ; demande plusieurs échantillons par pixel. */
  readonly leafCoverage: boolean;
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
  high: { pixelRatio: 1.75, mirror: 0.5, bloom: true, skySize: 1024, waveOctaves: 6, grass: 17000, fireflies: 260, mist: 7, treeDetail: true, leafCards: 16, leafCoverage: true, shadow: 2048, ruins: true, caustics: true, rays: 14, ferns: 46, wildflowers: 130, reeds: 16 },
  balanced: { pixelRatio: 1.25, mirror: 0.33, bloom: false, skySize: 768, waveOctaves: 5, grass: 13000, fireflies: 160, mist: 4, treeDetail: true, leafCards: 13, leafCoverage: true, shadow: 1024, ruins: true, caustics: true, rays: 9, ferns: 34, wildflowers: 90, reeds: 12 },
  performance: { pixelRatio: 1, mirror: 0, bloom: false, skySize: 512, waveOctaves: 3, grass: 7000, fireflies: 80, mist: 0, treeDetail: false, leafCards: 10, leafCoverage: true, shadow: 0, ruins: true, caustics: false, rays: 0, ferns: 20, wildflowers: 50, reeds: 0 },
};

/** Le décor ne dessine jamais plus de pixels qu'un écran Full HD : au-delà, le remplissage et la mémoire coûtent plus que la finesse ne se voit. Le texte, lui, reste net. */
const MAX_PIXELS = 1920 * 1080;

/** Pixels dessinés par pixel de page : ce que l'écran sait montrer, ce que le palier permet, sans dépasser `MAX_PIXELS`. */
export const pixelRatioFor = ({ tier, scale }: Load, width: number, height: number, screen: number): number =>
  Math.min(screen, TIER_SETTINGS[tier].pixelRatio, Math.sqrt(MAX_PIXELS / (width * height))) * scale;

export const parseTier = (value: string | null | undefined): Tier | null => TIERS.find((tier) => tier === value) ?? null;

export const isSoftwareRenderer = (name: string): boolean => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);

export interface Device {
  readonly renderer: string;
  readonly coarsePointer: boolean;
  readonly cores: number;
  /** `navigator.deviceMemory` en Go, absent hors Chromium. */
  readonly memory?: number;
}

/** Palier de départ d'après la machine ; le gouverneur corrige ensuite d'après les images réellement mesurées. */
export function tierForDevice({ renderer, coarsePointer, cores, memory = 8 }: Device): Tier {
  if (isSoftwareRenderer(renderer) || cores <= 2 || memory <= 2) return 'performance';
  if (coarsePointer || cores < 8 || memory < 8 || /intel/i.test(renderer)) return 'balanced';
  return 'high';
}

export type Verdict = 'measuring' | 'keep' | 'lower';

const WINDOW = 45;
/** Un trou plus long que ça vient d'un onglet caché, pas d'une machine lente. */
const GAP_MS = 500;
const SLOW_MS = 1000 / 45;

/** Juge la médiane d'une fenêtre d'images : robuste aux à-coups de chargement. */
export class FrameGovernor {
  private samples: number[] = [];

  reset(): void {
    this.samples = [];
  }

  frame(deltaMs: number): Verdict {
    if (!(deltaMs > 0) || deltaMs > GAP_MS) {
      this.reset();
      return 'measuring';
    }
    this.samples.push(deltaMs);
    if (this.samples.length < WINDOW) return 'measuring';
    const median = this.samples.sort((a, b) => a - b)[WINDOW >> 1] ?? 0;
    this.samples = [];
    return median > SLOW_MS ? 'lower' : 'keep';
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
