/**
 * La finition de l'image, la même sur tous les paliers : étalonnage, puis courbe PBR Neutral, puis tramage.
 * Elle remplace `CustomToneMapping` de three : chaque matériau l'applique en rendu direct, `OutputPass` l'applique une fois en `high`.
 * Une formule au lieu d'une table de couleurs (LUT) : rien à télécharger, aucune passe de plus, et un téléphone voit la même image.
 */
import { ShaderChunk } from 'three';

type Rgb = readonly [number, number, number];

export interface Grade {
  /** Pente autour de `PIVOT`, en valeurs logarithmiques : au-dessus de 1, les ombres descendent et le sujet monte. */
  readonly contrast: number;
  /** Teinte des ombres et des lumières ; une valeur moyenne reçoit un peu des deux. */
  readonly shadows: Rgb;
  readonly lights: Rgb;
  /** Saturation des ombres, puis des lumières. */
  readonly saturation: readonly [number, number];
}

/** Valeur linéaire qui ne bouge pas : le feuillage éclairé. */
const PIVOT = 0.10;
/** Part du pivot sous laquelle la pente n'assombrit plus : sans ce pied, les ombres d'une nuit déjà sombre tombaient au noir. */
const TOE = 0.12;

const vec = (color: readonly number[]): string => `vec${color.length}(${color.map((x) => x.toFixed(3)).join(', ')})`;

export const filmGlsl = ({ contrast, shadows, lights, saturation }: Grade): string => /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  const vec3 WEIGHT = vec3( 0.2126, 0.7152, 0.0722 );
  float value = max( dot( color, WEIGHT ), 1e-5 ), bright = value / ( value + ${PIVOT.toFixed(3)} );
  // Au-delà du pivot, la pente s'éteint : la lune et les braises gardent leur éclat, le bloom son seuil.
  color *= pow( clamp( value / ${PIVOT.toFixed(3)}, ${TOE.toFixed(3)}, 1.0 + 0.6 * bright ), ${(contrast - 1).toFixed(3)} );
  color *= mix( ${vec(shadows)}, ${vec(lights)}, bright );
  color = max( mix( vec3( dot( color, WEIGHT ) ), color, mix( ${saturation[0].toFixed(3)}, ${saturation[1].toFixed(3)}, bright ) ), 0.0 );
  color = NeutralToneMapping( color );
  // Un demi-pas de bruit avant la quantification : sans lui, un dégradé de nuit montre des bandes.
  vec3 grain = fract( gl_FragCoord.xyx * 0.1031 ); grain += dot( grain, grain.yzx + 33.33 );
  return color + ( fract( ( grain.x + grain.y ) * grain.z ) - 0.5 ) * 0.009 * pow( max( color, vec3( 0.0015 ) ), vec3( 0.58 ) );
}`;

/** « Encre et or » : ombres bleues, lumières chaudes, un peu plus de pente. Retenu contre « velours » (tout tire au mauve) et « argent » (l'or s'éteint). */
export const INK_AND_GOLD: Grade = { contrast: 1.18, shadows: [0.86, 0.98, 1.16], lights: [1.08, 1.0, 0.90], saturation: [1.0, 1.10] };

/** À appeler avant la création du premier matériau. */
export function loadFilm(grade: Grade): void {
  ShaderChunk.tonemapping_pars_fragment = ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\( vec3 color \) \{[\s\S]*\}\s*$/, filmGlsl(grade));
}
