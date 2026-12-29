/**
 * Ce qu'un visiteur peut choisir, par son nom. La page en a besoin d'emblée ; ce que chaque choix dessine
 * (`looks.ts`, `quality.ts`) ne se télécharge qu'avec le moteur.
 */
export const LOOK_IDS = ['cosmos', 'canopee', 'glycine', 'bonsai', 'lucioles'] as const;
export type LookId = (typeof LOOK_IDS)[number];
export const DEFAULT_LOOK: LookId = 'lucioles';

/** Accepte l'identifiant ou le numéro de version. */
export const parseLook = (value: string | null | undefined): LookId | null => LOOK_IDS.find((id, i) => id === value || String(i + 1) === value) ?? null;

export const TIERS = ['performance', 'balanced', 'high'] as const;
export type Tier = (typeof TIERS)[number];
export const parseTier = (value: string | null | undefined): Tier | null => TIERS.find((tier) => tier === value) ?? null;
