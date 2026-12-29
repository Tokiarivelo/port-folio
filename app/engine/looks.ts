/**
 * Les versions du décor. Même île, même code : une version change l'arbre (sa fiche dans build_tree.py), ses couleurs, son ciel et ses compagnons.
 * Une seule est chargée à la fois.
 */
export type Rgb = readonly [number, number, number];

export interface Look {
  readonly id: string;
  readonly label: string;
  /** Nom du fichier dans public/models. */
  readonly tree: string;
  /** 0 = nuit de cosmos et d'aurores ; 1 = crépuscule de nuages lavande et rose. */
  readonly mood: number;
  readonly leaf: 'rameau' | 'mousse' | 'glycine' | 'aiguille' | 'ronde';
  /** Cinq couleurs, de la plus sombre à la plus claire (linéaire). */
  readonly ramp: readonly [Rgb, Rgb, Rgb, Rgb, Rgb];
  /** Place sur la rampe d'une grappe : sa position en mètres, son nuage (0 à 1). */
  readonly hue: (x: number, y: number, z: number, pad: number) => number;
  /** Teinte appliquée à l'écorce. */
  readonly bark: Rgb;
  /** Force des braises de la couronne. */
  readonly embers: number;
  /** Lumière que le feuillage donne lui-même : sous les plateaux, puis au bout des feuilles. */
  readonly glow?: readonly [Rgb, Rgb];
  /** Bois mort argenté qui tourne autour du tronc et luit dans ses fentes : la couleur de cette lumière. */
  readonly deadwood?: Rgb;
  /** Nuit calme : ciel presque noir, brume sarcelle, ni lune, ni aurores, ni îles volantes ; l'arbre est seul sur l'eau. */
  readonly calm?: boolean;
  /** Hauteur du lac, en mètres : relevé, il noie l'île et il ne reste que le socle de racines. */
  readonly lake?: number;
  /** Recul supplémentaire de la vue d'ensemble, pour une couronne plus large (1 par défaut). */
  readonly wide?: number;
  /** Bois à longues fibres, sans mousse. */
  readonly grain?: boolean;
  /** Une seule couleur pour toutes les fleurs (pétales, cœur) : seule la forme dit la catégorie. */
  readonly flower?: readonly [Rgb, Rgb];
  /** Part de l'herbe du palier (1 par défaut) : moins sous une couronne dense, qui prend déjà le budget de triangles. */
  readonly grass?: number;
  /** Ruines : centre (x, z), cap, taille. Sur la rive derrière l'arbre, ou noyées plus loin dans l'air du lac. */
  readonly ruins: readonly [x: number, z: number, turn: number, size: number];
  /** Part d'air de nuit devant les ruines (0 : aussi nettes que l'arbre). */
  readonly haze: number;
  /** Couleur et force des rayons de lune. */
  readonly rays: Rgb;
  /** Part des fougères et des fleurs sauvages du palier (1 par défaut). */
  readonly wild?: number;
  readonly petals: readonly [Rgb, Rgb];
  /** Grands éventails lumineux, filets de lumière et papillons. */
  readonly fans: number;
  readonly strands: number;
  readonly butterflies: number;
}

/** Version 1 : teinte de chaque nuage, dans l'ordre de `PADS`. */
const COSMOS = [0.14, 0.60, 0.20, 0.34, 0.12, 0.96, 0.44, 0.22, 0.10, 0.90, 0.18, 0.52, 0.70, 0.05, 0.08, 0.16] as const;

/** Version 4 : teinte de chaque plateau du bonsaï ; trois accents roses, le reste du jade. */
const BONSAI = [0.40, 0.30, 0.46, 0.34, 0.26, 0.84, 0.10, 0.12, 0.14, 0.44, 0.92, 0.80, 0.38, 0.50] as const;

/** Derrière l'arbre, à gauche, sur la rive. */
const SHORE = [-10.2, -9.2, 0.30, 0.95] as const;

export const LOOKS = [
  {
    id: 'cosmos', label: 'Version 1 · Cosmos', tree: 'arbre.glb', grass: 0.9, mood: 0, leaf: 'rameau',
    ramp: [[0.055, 0.040, 0.250], [0.185, 0.070, 0.480], [0.430, 0.270, 0.720], [0.760, 0.270, 0.560], [0.640, 0.045, 0.300]],
    hue: (_x, _y, _z, pad) => COSMOS[Math.round(pad * COSMOS.length) % COSMOS.length]!,
    bark: [1, 1, 1], embers: 1, petals: [[0.34, 0.16, 0.62], [0.95, 0.32, 0.52]], fans: 0, strands: 0, butterflies: 0,
    ruins: SHORE, haze: 0.22, rays: [0.260, 0.270, 0.360],
  },
  {
    id: 'canopee', label: 'Version 2 · Canopée', tree: 'canopee.glb', grass: 0.26, mood: 1, leaf: 'mousse',
    ramp: [[0.008, 0.036, 0.075], [0.010, 0.095, 0.105], [0.026, 0.165, 0.060], [0.125, 0.300, 0.040], [0.520, 0.560, 0.100]],
    // La lumière vient de la gauche et du haut : or et vert tendre d'un côté, bleu profond de l'autre.
    hue: (x, y, z, pad) => 0.40 - x * 0.036 + (y - 10) * 0.075 + z * 0.012 + 0.16 * Math.sin(pad * 40),
    bark: [0.62, 0.92, 1.25], embers: 0.30, petals: [[0.10, 0.55, 0.85], [0.55, 0.80, 0.35]], fans: 10, strands: 54, butterflies: 12,
    ruins: SHORE, wild: 0.7, haze: 0.26, rays: [0.400, 0.300, 0.300],
  },
  {
    id: 'glycine', grass: 0.74, label: 'Version 3 · Glycine', tree: 'glycine.glb', mood: 0.4, leaf: 'glycine',
    ramp: [[0.050, 0.030, 0.220], [0.190, 0.085, 0.500], [0.440, 0.260, 0.780], [0.820, 0.350, 0.640], [1.000, 0.600, 0.720]],
    hue: (x, y, _z, pad) => 0.46 + 0.24 * Math.sin(pad * 27 + 1) + 0.12 * Math.sin(x * 0.5) - (y - 9) * 0.03,
    bark: [0.92, 0.88, 1.08], embers: 0.8, petals: [[0.45, 0.25, 0.80], [1.00, 0.50, 0.68]], fans: 0, strands: 26, butterflies: 7,
    ruins: SHORE, haze: 0.24, rays: [0.330, 0.280, 0.380],
  },
  {
    id: 'bonsai', label: 'Version 4 · Bonsaï', tree: 'bonsai.glb', mood: 0.22, leaf: 'aiguille',
    ramp: [[0.003, 0.034, 0.066], [0.006, 0.120, 0.135], [0.030, 0.310, 0.190], [0.620, 0.200, 0.420], [1.000, 0.480, 0.620]],
    hue: (_x, _y, _z, pad) => BONSAI[Math.round(pad * BONSAI.length) % BONSAI.length]!,
    bark: [1.05, 0.88, 0.80], embers: 1.35, glow: [[1.700, 0.720, 0.200], [0.260, 1.900, 1.500]], deadwood: [0.150, 0.850, 1.000],
    petals: [[0.95, 0.45, 0.62], [1.00, 0.72, 0.80]], fans: 0, strands: 22, butterflies: 8,
    ruins: SHORE, haze: 0.22, rays: [0.280, 0.290, 0.360],
  },
  {
    id: 'lucioles', label: 'Version 5 · Lucioles', tree: 'lucioles.glb', mood: 0, leaf: 'ronde',
    // Couleurs mesurées sur l'image donnée en modèle (moyenne 55, 65, 99) : bleu ardoise, quelques feuilles lavande, jamais de violet vif.
    // Le peu de rose du dessous vient de la lumière des lucioles, pas des feuilles.
    ramp: [[0.030, 0.090, 0.165], [0.046, 0.090, 0.195], [0.070, 0.098, 0.208], [0.095, 0.101, 0.200], [0.128, 0.108, 0.188]],
    hue: (_x, y, _z, pad) => 0.42 - (y - 8) * 0.045 + 0.07 * Math.sin(pad * 31),
    bark: [0.84, 0.76, 0.74], embers: 1.7, calm: true, grass: 0, lake: 1.25, wide: 1.13, grain: true, flower: [[0.150, 0.215, 0.420], [1.0, 0.50, 0.18]],
    petals: [[0.12, 0.16, 0.34], [0.34, 0.26, 0.42]], fans: 0, strands: 0, butterflies: 0,
    // L'arbre reste seul sur l'eau : les ruines ne sont qu'une ombre au loin, assez petite pour tenir entre le lac et la couronne,
    // à côté du texte sur grand écran comme au-dessus de lui sur téléphone.
    ruins: [-20.5, -83, 0.30, 1.25], haze: 0.62, rays: [0.035, 0.150, 0.175], wild: 0.45,
  },
] as const satisfies readonly Look[];

export type LookId = (typeof LOOKS)[number]['id'];
export const DEFAULT_LOOK: LookId = 'lucioles';

/** Accepte l'identifiant ou le numéro de version. */
export const parseLook = (value: string | null | undefined): LookId | null => LOOKS.find(({ id }, i) => id === value || String(i + 1) === value)?.id ?? null;
export const lookOf = (id: LookId): Look => LOOKS.find((look) => look.id === id) ?? LOOKS[0];
