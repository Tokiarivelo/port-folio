import type { Texture, Vector3, Vector4 } from 'three';

/**
 * Âge et vent, partagés par le bois, les feuilles et les fleurs : une feuille suit exactement le rameau qui la porte.
 * `at` est toujours un point d'attache (l'axe de la branche), jamais la surface : une section reste ronde quand elle bouge.
 */
export const LIFE_GLSL = /* glsl */ `
uniform float uGrowth, uTime;
/** Tronc immobile, branches lentes, rameaux plus souples. Racines (sous 4 m) jamais. */
vec3 wtWind(vec3 at, float g) {
  float free = g * g * smoothstep(4.0, 8.0, at.y);
  float slow = sin(uTime * 0.62 + at.x * 0.24 + at.z * 0.17), quick = sin(uTime * 1.43 + at.x * 0.8 - at.z * 0.6 + at.y * 0.5);
  return free * vec3(0.075 * slow + 0.026 * quick, 0.030 * quick - 0.014 * slow, 0.040 * sin(uTime * 0.81 + at.x * 0.3) + 0.020 * quick);
}
`;

/** Nœuds par ligne de `uBones`. */
export const BONES_WIDE = 128;
/**
 * L'arbre plus jeune. `uBones` (views/bones.ts) dit où est chaque nœud du squelette à cet âge : première moitié, sa place et son épaisseur ;
 * seconde moitié, sa place adulte et son allongement. `axis` est un point d'axe adulte ; `thick` reçoit la part d'épaisseur.
 * `flow` : sens du bois. En travers, l'écart suit l'épaisseur, sinon les cordes d'un jeune tronc s'écartent comme celles d'un vieux. Zéro : sans objet.
 */
export const BONE_GLSL = /* glsl */ `
uniform highp sampler2D uBones; uniform vec3 uLeaf; attribute float bone;
vec3 wtBone(vec3 axis, vec3 flow, out float thick) {
  thick = 1.0;
  if (uGrowth >= 1.0) return axis;
  int id = int(bone + 0.5);
  ivec2 slot = ivec2(id % ${BONES_WIDE}, id / ${BONES_WIDE});
  vec4 now = texelFetch(uBones, slot, 0), rest = texelFetch(uBones, slot + ivec2(0, textureSize(uBones, 0).y / 2), 0);
  thick = now.w;
  vec3 off = (axis - rest.xyz) * rest.w;
  float has = dot(flow, flow);
  if (has < 0.01) return now.xyz + off;
  vec3 along = flow * dot(off, flow) / has;
  return now.xyz + along + (off - along) * min(1.0, thick / max(rest.w, 1e-4));
}
/** Taille d'une grappe : les premières sorties sont tirées au sort (rank de 0 à 1). */
float wtLeafOut(float rank) { return uLeaf.y * smoothstep(0.0, 0.12, uLeaf.x * 1.12 - rank); }
`;

export interface BoneUniforms {
  readonly uBones: { value: Texture | null };
  /** Part des grappes sorties, leur taille, puis l'épaisseur du bois bien ouvert à cet âge. */
  readonly uLeaf: { value: Vector3 };
}

/** Combien reste d'une chose posée en `at` quand une fleur est choisie : 0 dans le couloir entre l'œil et elle, 1 ailleurs. */
export const SIGHT_GLSL = /* glsl */ `
uniform vec3 uEye; uniform vec4 uSpot;
float wtSight(vec3 at, float near, float far) {
  vec3 way = uSpot.xyz - uEye;
  float along = clamp(dot(at - uEye, way) / max(dot(way, way), 0.0001), 0.0, 0.96);
  return 1.0 - uSpot.w * (1.0 - smoothstep(near, far, distance(at, uEye + way * along)));
}
`;

/** L'œil, puis la fleur choisie et (w) de combien le feuillage s'écarte entre les deux. */
export interface SightUniforms {
  readonly uEye: { value: Vector3 };
  readonly uSpot: { value: Vector4 };
}

/** Les deux horloges du décor vivant, partagées par référence entre tous les matériaux. */
export interface LifeUniforms {
  readonly uGrowth: { value: number };
  readonly uTime: { value: number };
}
