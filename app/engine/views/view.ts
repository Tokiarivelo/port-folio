import type { Object3D } from 'three';

/** Une partie du décor. `update` n'alloue rien ; `time` est l'heure du monde en secondes, jamais un cumul d'images. */
export interface View {
  readonly object: Object3D;
  update?(time: number): void;
  dispose(): void;
}

/** Ce qui ne mérite pas d'être redessiné dans le lac (herbe, brume) va sur cette couche. */
export const NOT_MIRRORED = 1;

/** L'inverse : une version allégée de l'arbre, vue seulement par le lac. */
export const MIRROR_ONLY = 2;
