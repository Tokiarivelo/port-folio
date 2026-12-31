/**
 * L'arbre. Le modèle vient de `scripts/blender/build_tree.py` ; ici, sa matière et sa croissance.
 * `spread` va de l'axe de la branche à sa surface : l'axe suit le squelette (`bones.ts`), la surface suit l'axe.
 */
import {
  Group, Mesh, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, type BufferGeometry, type Object3D, type Quaternion, type Texture,
  Vector3, Vector4,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { CALM, NOISE, READ_NOISE_GLSL } from '../air';
import { combGrain } from '../bark';
import { take } from '../early';
import { groundHeight } from '../island';
import { SHALLOWS_GLSL, SHALLOWS_UNIFORMS } from '../shallows';
import { BONE_GLSL, LIFE_GLSL, SIGHT_GLSL, type BoneUniforms, type LifeUniforms, type SightUniforms } from '../life.glsl';
import { spread } from '../pace';
import type { TierSettings } from '../quality';
import type { Look } from '../looks';
import { type Bones, createBones } from './bones';
import { createCharms } from './charms';
import { createEmbers } from './embers';
import { createFoliage } from './foliage';
import { MIRROR_ONLY, NOT_MIRRORED, type View } from './view';

/** Où une fleur s'accroche : +Y vers le dehors de la couronne. */
export interface Socket {
  readonly position: Vector3;
  readonly turn: Quaternion;
  /** Instant de pousse du rameau qui la porte. */
  readonly grow: number;
  /** x, y, z, part tournée vers le visiteur, avant que le modèle ne l'écarte du bois : c'est ce qui décide quelle fleur y pousse. */
  readonly place: readonly [number, number, number, number];
}

export interface TreeModel {
  readonly wood: BufferGeometry;
  readonly woodLow: BufferGeometry;
  readonly twigs: BufferGeometry;
  readonly leaves: BufferGeometry;
  readonly lights: BufferGeometry;
  /** Échelle rendue par les nœuds : les sommets sont des entiers normalisés. */
  readonly scale: number;
  readonly sockets: readonly Socket[];
}

/** Le centre de chaque grappe de feuilles, en mètres. */
export function leafCentres({ leaves, scale }: TreeModel): Vector3[] {
  const at = leaves.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => new Vector3().fromBufferAttribute(at, i).multiplyScalar(scale));
}

/** `onShare` : part reçue, de 0 à 1. Sans taille annoncée par le serveur, elle ne bouge qu'à la fin. */
export async function loadTree(url: string, onShare?: (share: number) => void): Promise<TreeModel> {
  const answer = await take(url);
  const total = Number(answer.headers.get('content-length')) || Infinity;
  let loaded = 0;
  // Relu à travers un compteur : le fichier peut avoir commencé d'arriver avant le moteur (early.ts).
  const counted = answer.body!.pipeThrough(new TransformStream<Uint8Array<ArrayBuffer>, Uint8Array<ArrayBuffer>>({
    transform: (part, out) => {
      onShare?.(Math.min(1, (loaded += part.length) / total));
      out.enqueue(part);
    },
  }));
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(await new Response(counted).arrayBuffer(), '');
  const named = (name: string): Object3D => {
    const found = scene.getObjectByName(name);
    if (!found) throw new Error(`${url} : « ${name} » manque`);
    return found;
  };
  const part = (name: string): BufferGeometry => {
    const { geometry } = named(name) as Mesh;
    // Un nom qui commence par « _ » est imposé par glTF, pas par le shader.
    for (const key of ['spread', 'grow', 'flow']) {
      const attribute = geometry.getAttribute(`_${key}`);
      if (attribute) geometry.setAttribute(key, attribute).deleteAttribute(`_${key}`);
    }
    return geometry;
  };
  const [wood, woodLow] = [part('WT_Tree_Wood'), part('WT_Tree_Wood_Low')];
  woodLow.setAttribute('grain', await spread(combGrain(wood)));
  wood.setAttribute('grain', woodLow.getAttribute('grain'));
  const sockets: Socket[] = [];
  scene.traverse((node) => {
    if (node.name.startsWith('WT_Tree_FlowerSocket_')) sockets.push({ position: node.position, turn: node.quaternion, ...(node.userData as Pick<Socket, 'grow' | 'place'>) });
  });
  return {
    wood, woodLow, twigs: part('WT_Tree_Twigs'), leaves: part('WT_Tree_Leaves'), lights: part('WT_Tree_Lights'),
    scale: named('WT_Tree_Wood').scale.x, sockets,
  };
}

/** Hauteur du sol au pied : les veines d'or s'éteignent en montant. */
const FOOT = groundHeight(0, 0);
/** Un carreau d'écorce couvre 1,1 m. */
const TILE = 1 / 1.1;

/**
 * L'écorce se pose à plat sur les trois plans du modèle, tournée dans le sens des fibres. Ce sens varie d'un sommet à l'autre, la place non :
 * le motif ne peut ni s'étirer ni se briser là où deux branches se touchent. Entre deux des `WT_TURNS` sens possibles, la crête la plus haute l'emporte.
 * `long` : ce qui reste de la finesse du carreau dans le sens de la pousse ; en dessous de 1, les fibres s'allongent.
 */
const LAY_GLSL = (long: number, each: string): string => /* glsl */ `
#define WT_TURNS 12.0
vec4 wtBark = vec4(0.0); vec3 wtHill = vec3(0.0); float wtAll = 0.0, wtSoft = 0.0, wtBand = 0.0, wtFoot = 0.0, wtBare = 0.0;
void wtLay(vec2 p, vec2 dx, vec2 dy, vec2 way, float part, vec3 a, vec3 b, float seed) {
  float turn = atan(way.y, way.x + 1e-6) * WT_TURNS / 6.2831853, first = floor(turn), on = smoothstep(0.2, 0.8, turn - first);
  for (int k = 0; k < 2; k++) {
    float w = part * (k == 0 ? 1.0 - on : on);
    if (w < 0.01) continue;
    float one = mod(first + float(k), WT_TURNS), c = cos(one * 3.1415927 / WT_TURNS), s = sin(one * 3.1415927 / WT_TURNS);
    mat2 lay = mat2(-s, c * ${long.toFixed(2)}, c, s * ${long.toFixed(2)}) * ${TILE.toFixed(4)};
    vec2 at = lay * p + vec2(one * 0.37 + seed, one * 0.61 + seed * 1.7);
    vec4 t = textureGrad(uBark, at, lay * dx, lay * dy);
    w *= exp2(t.a * 6.0);
    wtAll += w;
    wtBark += w * t;
    wtHill += w * ((t.r - 0.5) * (b * c - a * s) + (t.g - 0.5) * ${long.toFixed(2)} * (a * c + b * s));
    ${each}
  }
}
`;

/** Version 5 : la torsion du tronc. Une fibre est une ligne où `wtLineAt` ne change pas ; elles s'enroulent autour d'un nœud creux, sur le devant. */
const TWIST_GLSL = /* glsl */ `
vec2 wtCoreAt(vec3 p) { float up = p.y - ${FOOT.toFixed(2)}; return p.xz - vec2(1.95 * smoothstep(0.0, 3.4, up) - 0.6 * smoothstep(3.4, 5.4, up), 0.1); }
vec2 wtKnotAt(vec3 p) { return vec2(p.x - 1.75, (p.y - ${(FOOT + 3.15).toFixed(2)}) * 0.72); }
float wtTrunk(vec3 p) {
  float up = p.y - ${FOOT.toFixed(2)};
  return (1.0 - smoothstep(1.45, 2.35, length(wtCoreAt(p)) - 0.8 * smoothstep(2.2, 0.6, up))) * smoothstep(-0.1, 0.5, up) * (1.0 - smoothstep(4.6, 5.6, up));
}
#define WT_AROUND 7.8539816
float wtLineAt(vec3 p) {
  vec2 core = wtCoreAt(p);
  float knot = length(wtKnotAt(p));
  return mix(atan(core.x, core.y) * WT_AROUND / 6.2831853 + 0.16 * (p.y - ${FOOT.toFixed(2)}), knot * 0.95, exp(-knot * knot * 2.6) * step(0.0, core.y));
}
vec3 wtAcross(vec3 p, float here) {
  vec3 d = vec3(wtLineAt(p + vec3(0.03, 0.0, 0.0)), wtLineAt(p + vec3(0.0, 0.03, 0.0)), wtLineAt(p + vec3(0.0, 0.0, 0.03))) - here;
  return d - WT_AROUND * floor(d / WT_AROUND + 0.5); // un tour complet n'est pas une pente
}
/** Les deux bouts du tour se fondent derrière l'arbre : sans cela, une couture y descend. */
float wtVeins(float line, float up) {
  float far = line - 0.16 * up, other = line - sign(far) * WT_AROUND, back = smoothstep(0.6, 1.0, abs(far) / (0.5 * WT_AROUND));
  float veins = wtFbm(vec2(line * 7.5, up * 0.10));
  return back > 0.0 ? mix(veins, wtFbm(vec2(other * 7.5, up * 0.10)), 0.5 * back) : veins;
}
`;

/**
 * Écorce, mousse, veines d'or.
 * `fine` : les brindilles. Plus minces qu'un pixel vues de loin, lisses de près : ni relief, ni fibres, seulement leur teinte moyenne.
 */
function barkMaterial(maps: Texture, scale: number, look: Look, life: LifeUniforms & BoneUniforms, fine: boolean): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life, SHALLOWS_UNIFORMS, { uNoise: NOISE, uCalm: CALM, uBark: { value: maps }, uTint: { value: new Vector3(...look.bark) }, uWarm: { value: look.embers }, uDead: { value: new Vector3(...(look.deadwood ?? [0, 0, 0])) } });
    // Le sens des fibres voyage par ses produits deux à deux : une racine qui descend et un tronc qui monte ont alors le même, sans demi-tour entre eux.
    const shared = 'varying vec3 vAt, vUp, vTwin, vCross; varying vec4 vGrow; varying float vThick, vGirth;\n';
    shader.vertexShader = `${LIFE_GLSL}${BONE_GLSL}${fine ? SIGHT_GLSL : ''}attribute vec3 spread, flow, grain; attribute vec4 grow; ${shared}${shader.vertexShader}`
      .replace('#include <begin_vertex>', `
vec3 wtAxis = (position - spread) * ${scale.toFixed(1)};
vec3 wtNow = wtBone(wtAxis, flow, vThick);${fine ? '\nvThick *= wtSight(wtNow, 1.2, 1.55); // un rameau s\'efface avec ses feuilles' : ''}
vec3 transformed = (wtNow + spread * ${scale.toFixed(1)} * vThick + wtWind(wtNow, grow.x)) / ${scale.toFixed(1)}; vAt = position * ${scale.toFixed(1)}; vGirth = length(spread) * ${scale.toFixed(1)}; vGrow = grow; vTwin = grain * grain; vCross = grain * grain.yzx; vUp = normal;`);
    shader.fragmentShader = `uniform sampler2D uBark; uniform vec3 uTint, uDead; uniform float uTime, uGrowth, uWarm; ${shared}${READ_NOISE_GLSL}${SHALLOWS_GLSL}${fine ? '' : (look.grain ? TWIST_GLSL : '') + LAY_GLSL(look.grain ? 0.28 : 1, look.grain
      ? 'wtBand += w * (0.25 + 0.5 * wtNoise(vec2(at.x * 6.0, at.y * 0.8)));'
      : `if (wtFoot > 0.01) wtSoft += w * textureLod(uBark, at, 4.5).a;${look.deadwood ? ' if (wtBare > 0.0) wtBand += w * wtFbm(vec2(at.x * 6.0, at.y * 0.8));' : ''}`)}\n${shader.fragmentShader}`
      .replace('#include <color_fragment>', fine ? `
if (vThick < 0.02) discard; // aux fourches, un rameau d'épaisseur nulle garde des triangles tendus entre deux axes
vec3 wtN = normalize(vUp);
float wtShut = mix(0.25, 1.0, smoothstep(0.25, 0.95, vGrow.z)), wtFine = wtNoise((vAt.xz + vAt.y * vec2(0.7, -0.6)) * 4.2);
vec3 wtWood = ${look.grain ? 'vec3(0.074, 0.057, 0.045)' : 'vec3(0.064, 0.050, 0.040)'} * (0.7 + 0.6 * wtFine);
${look.deadwood ? 'wtWood = mix(wtWood, vec3(0.39, 0.36, 0.36) / max(uTint, vec3(0.2)), step(0.67, vGrow.y));' : ''}
diffuseColor.rgb = mix(wtWood * uTint * mix(0.35, 1.0, wtShut), vec3(0.050, 0.115, 0.040) * (0.7 + 0.6 * wtFine), 1.0 - smoothstep(0.04, 0.42, uGrowth));` : `
vec3 wtN = normalize(vUp), wtW = pow(abs(wtN), vec3(6.0)), wtDx = dFdx(vAt), wtDy = dFdy(vAt);
wtW /= wtW.x + wtW.y + wtW.z;
float wtUp = max(vAt.y - ${FOOT.toFixed(2)}, 0.0);
wtFoot = exp(-wtUp * 1.15 - max(length(vAt.xz) - 0.9, 0.0) * 0.55);
${look.deadwood ? `// Bois mort : les branches nues (longueur au-delà de 27 m), et une bande qui tourne autour de l'axe du tronc.
vec2 wtCore = vAt.xz - vec2(2.1 * smoothstep(2.3, 5.0, vAt.y) - 1.1 * smoothstep(6.0, 7.8, vAt.y), 0.2);
float wtRing = cos(atan(wtCore.y, wtCore.x) - wtUp * 0.68 + 0.25 + 0.5 * wtNoise(vec2(wtUp * 1.5, 3.0)));
wtBare = max(step(0.5, vGrow.y), step(0.2, wtRing) * step(abs(wtUp - 3.0), 2.4));` : ''}
vec3 wtTwin = vTwin, wtCross = vCross;
${look.grain ? `// Le tronc est fait de plusieurs cordes, mais ses fibres suivent une seule torsion : elles longent les veines.
float wtInner = wtTrunk(vAt), wtVeinAt = wtLineAt(vAt);
if (wtInner > 0.0) {
  vec3 wtRun = cross(wtN, wtAcross(vAt, wtVeinAt));
  wtRun /= max(length(wtRun), 1e-4);
  wtTwin = mix(wtTwin, wtRun * wtRun, wtInner); wtCross = mix(wtCross, wtRun * wtRun.yzx, wtInner);
}` : ''}
if (wtW.x > 0.02) wtLay(vAt.zy, wtDx.zy, wtDy.zy, vec2(wtTwin.z - wtTwin.y, 2.0 * wtCross.y), wtW.x, vec3(0.0, 0.0, 1.0), vec3(0.0, 1.0, 0.0), 0.0);
if (wtW.y > 0.02) wtLay(vAt.xz, wtDx.xz, wtDy.xz, vec2(wtTwin.x - wtTwin.z, 2.0 * wtCross.z), wtW.y, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0), 0.37);
if (wtW.z > 0.02) wtLay(vAt.xy, wtDx.xy, wtDy.xy, vec2(wtTwin.x - wtTwin.y, 2.0 * wtCross.x), wtW.z, vec3(1.0, 0.0, 0.0), vec3(0.0, 1.0, 0.0), 0.71);
wtBark /= wtAll; wtHill /= wtAll; wtSoft /= wtAll; wtBand /= wtAll;
float wtCave = wtBark.b, wtHigh = wtBark.a;
float wtThin = smoothstep(0.03, 0.16, vGirth); // un rameau est lisse
wtCave = mix(1.0, wtCave, wtThin);
vec2 wtP = vAt.xz + vAt.y * vec2(0.7, -0.6);
float wtLarge = wtFbm(wtP * 0.7), wtFine = wtFbm(wtP * 4.2 + 9.0);
vec3 wtWood = mix(vec3(0.034, 0.024, 0.018), vec3(0.150, 0.124, 0.102), wtHigh * wtHigh * (0.55 + 1.0 * wtFine));
wtWood = mix(wtWood, wtWood * vec3(0.80, 0.92, 1.10) + 0.012, smoothstep(0.45, 0.75, wtLarge)); // plaques grises, lavées par la pluie
// La mousse aime le dessus, l'ombre (côté opposé à la lune) et les sillons.
float wtShade = dot(wtN, normalize(vec3(-0.35, 0.0, 0.9))) * 0.5 + 0.5;
float wtMossy = smoothstep(0.52, 0.86, wtN.y * 0.42 + wtShade * 0.20 + wtLarge * 0.62 + (1.0 - wtHigh) * 0.12) * smoothstep(9.5, 4.0, vAt.y) * smoothstep(0.12, 0.5, vAt.y);
vec3 wtMoss = mix(vec3(0.012, 0.034, 0.015), vec3(0.026, 0.070, 0.028), wtFine * 0.8 + 0.3 * wtHigh);
float wtWet = 1.0 - smoothstep(0.02, 0.42, vAt.y - uLake);
float wtShut = min(wtCave, 1.0) * mix(0.25, 1.0, smoothstep(0.25, 0.95, vGrow.z));
float wtDead = 0.0;
${look.deadwood ? `// Fibres longues, gris d'argent. Le bord suit les fibres : l'écorce s'effiloche au lieu d'être coupée net.
float wtFibre = clamp(0.5 + 1.6 * (wtBand - 0.47), 0.0, 1.0), wtFray = 0.55 * (wtFibre - 0.5);
wtDead = max(smoothstep(0.58, 0.70, vGrow.y + wtFray * 0.1), smoothstep(0.58, 0.84, wtRing + wtFray) * smoothstep(1.2, 3.0, wtUp + wtFray * 3.0) * smoothstep(4.3, 3.1, wtUp + wtFray * 3.0) * smoothstep(1.85, 1.50, length(wtCore) + wtFray));
wtWood = mix(wtWood, mix(vec3(0.16, 0.15, 0.17), vec3(0.62, 0.58, 0.55), smoothstep(0.25, 0.75, wtFibre) * (0.40 + 0.60 * smoothstep(0.10, 0.55, wtHigh))) / max(uTint, vec3(0.2)), wtDead);
wtMossy *= 1.0 - wtDead;` : ''}
${look.grain ? `// Longues fibres qui suivent la pousse : de grandes veines claires et sombres, puis le fil du bois. Pas de mousse.
if (wtInner > 0.0) wtBand = mix(wtBand, wtVeins(wtVeinAt + 0.10 * wtNoise(wtP * 1.1), wtUp), wtInner);
wtWood = mix(vec3(0.026, 0.017, 0.013), vec3(0.185, 0.150, 0.118), smoothstep(0.26, 0.76, wtBand) * (0.34 + 0.80 * smoothstep(0.15, 0.70, wtHigh)));
wtWood *= 1.0 - 0.92 * smoothstep(0.34, 0.14, length(wtKnotAt(vAt))) * wtInner * step(0.0, wtN.z);
wtMossy = 0.0;` : ''}
diffuseColor.rgb = mix(wtWood * uTint, wtMoss, wtMossy) * mix(0.35, 1.0, wtShut) * (1.0 - 0.6 * wtWet);
// Une jeune tige est verte ; elle brunit en épaississant.
float wtGreen = (1.0 - smoothstep(0.04, 0.42, uGrowth)) * (1.0 - smoothstep(0.03, 0.13, vGirth * vThick));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.050, 0.115, 0.040) * (0.7 + 0.6 * wtFine), wtGreen);`)
      .replace('#include <roughnessmap_fragment>', fine ? '#include <roughnessmap_fragment>' : '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(0.95, 0.80, wtHigh * wtFine), 0.38, wtWet);')
      .replace('#include <normal_fragment_maps>', fine ? 'normal = normalize((viewMatrix * vec4(wtN, 0.0)).xyz);' : `
vec3 wtBent = wtN - (wtHill - wtN * dot(wtHill, wtN)) * ${look.grain ? '1.7' : '3.0'} * wtThin * (1.0 - 0.45 * wtMossy) * (1.0 - 0.7 * wtWet);
normal = normalize((viewMatrix * vec4(normalize(wtBent), 0.0)).xyz);`)
      .replace('#include <aomap_fragment>', `
reflectedLight.indirectDiffuse *= wtShut; reflectedLight.indirectSpecular *= wtShut * wtShut;`)
      // Ce que la graine a laissé : de l'or au fond des sillons, qui respire et monte à peine.
      .replace('#include <emissivemap_fragment>', `${fine ? '' : `
${look.grain ? '' : `float wtVein = (smoothstep(0.30, 0.10, wtHigh) + 0.28 * smoothstep(0.50, 0.22, wtSoft)) * step(0.01, wtFoot) * wtFoot * wtThin * (1.0 - 0.8 * wtMossy);
wtVein *= smoothstep(0.25, 0.75, wtNoise(wtP * 0.9 + 3.0)) * (0.75 + 0.25 * sin(uTime * 1.25 - wtUp * 1.6 - length(vAt.xz) * 0.8));
totalEmissiveRadiance += vec3(1.0, 0.50, 0.12) * wtVein * 1.9;`}
${look.deadwood ? `// La sève de lumière monte dans les fentes du bois mort.
float wtSlit = pow(1.0 - abs(2.0 * wtFibre - 1.0), 16.0) * smoothstep(0.32, 0.58, wtLarge), wtRise = 0.55 + 0.45 * sin(vAt.y * 1.3 - uTime * 0.9);
totalEmissiveRadiance += uDead * wtDead * (wtSlit * 1.5 * wtRise + 0.05) * step(vGrow.y, 0.67) + uDead * step(0.67, vGrow.y) * wtSlit * 0.5;` : ''}`}
// Le dos du tronc : loin de la lumière du pied, seule la couronne l'éclaire.
float wtRear = pow(max(dot(wtN, normalize(vec3(-0.35, 0.30, -0.9))), 0.0), 1.5);
totalEmissiveRadiance += diffuseColor.rgb * ${look.grain ? 'vec3(1.0, 0.76, 0.62) * (0.07 + 0.46 * pow(max(dot(wtN, normalize(vec3(0.45, 0.35, 0.8))), 0.0), 1.5) + 1.30 * wtRear); // tout un essaim éclaire le tronc de face' : 'vec3(1.0, 0.66, 0.42) * 0.80 * wtRear;'}
// La lueur des braises de la couronne, cuite dans le modèle : trois cents lumières pour le prix d'une addition.
totalEmissiveRadiance += diffuseColor.rgb * ${look.grain ? 'vec3(1.0, 0.60, 0.38)' : 'vec3(1.0, 0.44, 0.16)'} * vGrow.w * vGrow.w * ${look.grain ? '4.2' : '7.5'} * uWarm * smoothstep(0.9, 1.0, uGrowth);
${fine ? '' : 'totalEmissiveRadiance += diffuseColor.rgb * wtCaustics(vAt, 0.35 + 0.65 * wtN.y) * 7.0;'}`)
      .replace('#include <opaque_fragment>', 'outgoingLight *= wtDrown(vAt);\n#include <opaque_fragment>');
  };
  material.customProgramCacheKey = () => `wt-ecorce-${look.id}-${fine}`;
  return material;
}

export interface TreeView extends View {
  /** 0 : rien n'a poussé ; 1 : l'arbre adulte. Le reste : voir `Bones.pose`. */
  grow(value: number, leafage?: number, out?: readonly number[]): void;
  /** Les ancrages au bout des branches que suit le récit. */
  follow(sockets: readonly number[]): void;
  /** La ligne du tronc à cet âge : la tige de la plantule la suit, elles ne font qu'une. */
  spine(): Float32Array | null;
  /** Où est un ancrage de fleur à cet âge. */
  socket(index: number, out: Vector3): void;
  /** Les branches du récit : voir `Bones`. */
  readonly reach: Bones['reach'];
  readonly road: Bones['road'];
  readonly timber: Bones['timber'];
  /** Écarte le feuillage entre l'œil et une fleur ; `amount` de 0 à 1. */
  clear(eye: Vector3, spot: Vector3, amount: number): void;
}

export function createTree(model: TreeModel, barkMaps: Texture, tier: TierSettings, look: Look): TreeView {
  const bones = createBones(model);
  const life: LifeUniforms & BoneUniforms = { uGrowth: { value: 1 }, uTime: { value: 0 }, ...bones.uniforms };
  const sight: SightUniforms = { uEye: { value: new Vector3() }, uSpot: { value: new Vector4() } };
  const bark = barkMaterial(barkMaps, model.scale, look, life, false);
  const twig = barkMaterial(barkMaps, model.scale, look, { ...life, ...sight }, true);
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life);
    shader.vertexShader = `${LIFE_GLSL}${BONE_GLSL}attribute vec3 spread, flow;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>', `vec3 wtAxis = (position - spread) * ${model.scale.toFixed(1)}; float wtWide; vec3 wtNow = wtBone(wtAxis, flow, wtWide);
  vec3 transformed = (wtNow + spread * ${model.scale.toFixed(1)} * wtWide) / ${model.scale.toFixed(1)};`);
  };
  const object = new Group();
  // L'arbre léger du reflet porte aussi l'ombre (la lune regarde sa couche, host.ts) : l'arbre complet redessiné pour elle doublait les triangles.
  const part = (geometry: BufferGeometry, layer: number | null, material = bark): void => {
    const mesh = new Mesh(geometry, material);
    mesh.scale.setScalar(model.scale);
    mesh.frustumCulled = false;
    if (layer !== null) mesh.layers.set(layer);
    mesh.castShadow = tier.shadow > 0 && layer === MIRROR_ONLY;
    mesh.receiveShadow = tier.shadow > 0 && layer !== MIRROR_ONLY;
    mesh.customDepthMaterial = depth;
    object.add(mesh);
  };
  part(tier.treeDetail ? model.wood : model.woodLow, tier.mirror ? NOT_MIRRORED : null);
  part(model.twigs, tier.mirror ? NOT_MIRRORED : null, twig);
  if (tier.mirror) part(model.woodLow, MIRROR_ONLY);
  const foliage = createFoliage(model, tier, look, life, sight);
  bones.carry(foliage.carried);
  const embers = createEmbers(model, look, life, sight);
  const charms = createCharms(model, look, { ...life, ...sight });
  object.add(foliage.object, embers.object, charms.object);
  return {
    object,
    update: (time) => { life.uTime.value = time; },
    grow: (value, leafage, out) => {
      life.uGrowth.value = value;
      object.visible = value > 0;
      bones.pose(value, leafage, out);
    },
    follow: bones.follow,
    spine: bones.spine,
    socket: bones.socket,
    reach: bones.reach,
    road: bones.road,
    timber: bones.timber,
    clear: (eye, spot, amount) => {
      sight.uEye.value.copy(eye);
      sight.uSpot.value.set(spot.x, spot.y, spot.z, amount);
    },
    dispose: () => {
      for (const geometry of [model.wood, model.woodLow, model.twigs]) geometry.dispose();
      bones.dispose();
      bark.dispose();
      twig.dispose();
      depth.dispose();
      foliage.dispose();
      embers.dispose();
      charms.dispose();
    },
  };
}
