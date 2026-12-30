/**
 * Le feuillage : quatre grappes modèles, répétées en instances aux points que donne le modèle Blender.
 * Une grappe est faite de cartes découpées net (pas de fondu, donc pas de transparence empilée) ; ses normales partent de son centre,
 * si bien que la lumière la voit comme un volume et non comme des cartes.
 */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, LinearMipmapLinearFilter, Matrix4,
  MeshDepthMaterial, Quaternion, RGBADepthPacking, ShaderMaterial, SRGBColorSpace, UniformsLib, UniformsUtils, Vector3, type IUniform, type Material, type Texture,
} from 'three';
import { AMBIENT, MOON_DIR, SKYLIGHT } from '../air';
import { WORLD_SEED } from '../island';
import { BONE_GLSL, LIFE_GLSL, SIGHT_GLSL, type BoneUniforms, type LifeUniforms, type SightUniforms } from '../life.glsl';
import type { Look } from '../looks';
import { blankCanvas } from '../pixels';
import { stream, uniform, type Rng } from '../prng';
import type { TierSettings } from '../quality';
import type { Carried } from './bones';
import type { TreeModel } from './tree';
import { MIRROR_ONLY, NOT_MIRRORED } from './view';

const MODELS = 4;
const ATLAS = 1024;

type Pen = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** Une feuille : contour en deux courbes, moitié plus claire, nervure. Le bleu garde la finesse du limbe, pour le contre-jour. */
function drawLeaf(pen: Pen, x: number, y: number, angle: number, length: number, tone: number): void {
  const wide = length * 0.25;
  const half = (side: number, light: number): void => {
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.bezierCurveTo(length * 0.22, side * wide * 1.15, length * 0.68, side * wide, length, 0);
    pen.closePath();
    pen.fillStyle = `rgb(${Math.round(168 * light * tone)} ${Math.round(176 * light * tone)} ${Math.round(196 * light * tone)})`;
    pen.fill();
  };
  pen.save();
  pen.translate(x, y);
  pen.rotate(angle);
  half(1, 0.84);
  half(-1, 1.06);
  pen.strokeStyle = `rgb(${Math.round(215 * tone)} ${Math.round(215 * tone)} ${Math.round(230 * tone)})`;
  pen.lineWidth = Math.max(1, length * 0.022);
  pen.beginPath();
  pen.moveTo(0, 0);
  pen.lineTo(length * 0.92, 0);
  pen.stroke();
  pen.restore();
}

/** Une fleur de la couronne : cinq pétales ouverts et un cœur clair. */
function drawBlossom(pen: Pen, x: number, y: number, size: number, turn: number, tone: number): void {
  pen.save();
  pen.translate(x, y);
  pen.rotate(turn);
  for (let i = 0; i < 5; i += 1) {
    pen.rotate((Math.PI * 2) / 5);
    const shade = pen.createLinearGradient(0, 0, size, 0);
    const light = tone * (i % 2 ? 1 : 0.88);
    shade.addColorStop(0, `rgb(${Math.round(150 * light)} ${Math.round(140 * light)} ${Math.round(165 * light)})`);
    shade.addColorStop(1, `rgb(${Math.round(232 * light)} ${Math.round(236 * light)} ${Math.round(242 * light)})`);
    pen.fillStyle = shade;
    pen.beginPath();
    pen.moveTo(0, 0);
    pen.bezierCurveTo(size * 0.30, size * 0.50, size * 1.05, size * 0.62, size, 0);
    pen.bezierCurveTo(size * 1.05, -size * 0.62, size * 0.30, -size * 0.50, 0, 0);
    pen.fill();
  }
  pen.fillStyle = 'rgb(255 236 170)';
  pen.beginPath();
  pen.arc(0, 0, size * 0.15, 0, 7);
  pen.fill();
  pen.restore();
}

/** Une touffe : des dizaines de petites feuilles en désordre, sombres au fond, claires devant. Aucun bord droit, aucun rameau visible. */
function drawPuff(pen: Pen, rng: Rng, cell: number, count: number, small: number): void {
  const lobes = Array.from({ length: 5 }, () => [cell * uniform(rng, 0.33, 0.67), cell * uniform(rng, 0.33, 0.67), cell * uniform(rng, 0.14, 0.23)] as const);
  for (let i = 0; i < count; i += 1) {
    const [x, y, size] = lobes[Math.floor(rng() * lobes.length)]!;
    const a = rng() * 6.283;
    const r = size * rng() ** 0.42 * 1.12;
    const depth = i / count;
    const px = x + Math.cos(a) * r;
    const py = y + Math.sin(a) * r;
    drawLeaf(pen, px, py, a + uniform(rng, -0.9, 0.9) + 0.35, cell * uniform(rng, 0.050, 0.092) * small, (0.50 + 0.52 * depth) * uniform(rng, 0.86, 1.12) * (1.08 - 0.26 * (py / cell)));
  }
}

/** Trois grappes de glycine par carreau, larges en haut, en pointe en bas ; chaque fleur est une paire de petits pétales. */
function drawTrails(pen: Pen, rng: Rng, cell: number): void {
  for (let k = 0; k < 3; k += 1) {
    const x = cell * (0.20 + 0.30 * k + uniform(rng, -0.03, 0.03));
    const long = cell * uniform(rng, 0.62, 0.95);
    const bend = uniform(rng, -0.07, 0.07);
    const count = 105;
    for (let i = 0; i < count; i += 1) {
      const s = ((i * 0.618) % 1) ** 0.85;
      const wide = cell * 0.115 * (1 - s) ** 0.75 * (0.55 + 0.45 * Math.min(1, s * 9)) + 3;
      const u = uniform(rng, -1, 1);
      const px = x + cell * bend * s * s * 2 + u * wide;
      const py = cell * 0.03 + long * s;
      const tone = (0.62 + 0.40 * (i / count)) * uniform(rng, 0.88, 1.1) * (0.86 + 0.26 * s);
      const size = cell * uniform(rng, 0.030, 0.048) * (1 - 0.4 * s);
      drawLeaf(pen, px, py, Math.PI / 2 + u * 0.9 - 0.5, size * 1.25, tone);
      drawLeaf(pen, px, py, Math.PI / 2 + u * 0.9 + 0.6, size * 1.1, tone * 1.06);
    }
  }
}

/** Une feuille ronde par carreau (disque, spatule, ovale) : à-plat doux, liseré clair, pétiole court. L'attache est en bas au milieu. */
function drawDisc(pen: Pen, cell: number, kind: number): void {
  const [wide, low] = [[0.47, 0.50], [0.43, 0.40], [0.37, 0.46]][kind] as [number, number];
  const at = (x: number, y: number): [number, number] => [cell * (0.5 + x), cell * (0.965 - y * 0.93)];
  const shape = (): void => {
    pen.beginPath();
    pen.moveTo(...at(0, 0.06));
    pen.bezierCurveTo(...at(wide * 0.55, 0.08), ...at(wide, low - 0.20), ...at(wide, low + 0.08));
    pen.bezierCurveTo(...at(wide, low + 0.36), ...at(wide * 0.52, 1), ...at(0, 1));
    pen.bezierCurveTo(...at(-wide * 0.52, 1), ...at(-wide, low + 0.36), ...at(-wide, low + 0.08));
    pen.bezierCurveTo(...at(-wide, low - 0.20), ...at(-wide * 0.55, 0.08), ...at(0, 0.06));
  };
  const shade = pen.createLinearGradient(...at(-0.15, 0), ...at(0.15, 1));
  shade.addColorStop(0, 'rgb(104 108 124)');
  shade.addColorStop(0.55, 'rgb(152 158 178)');
  shade.addColorStop(1, 'rgb(176 182 200)');
  pen.fillStyle = shade;
  shape();
  pen.fill();
  pen.strokeStyle = 'rgb(236 238 246)';
  pen.lineWidth = cell * 0.020;
  shape();
  pen.stroke();
  pen.lineCap = 'round';
  pen.lineWidth = cell * 0.022;
  pen.strokeStyle = 'rgb(118 120 136)';
  pen.beginPath();
  pen.moveTo(...at(0, 0));
  pen.lineTo(...at(0, 0.16));
  pen.stroke();
}

/** Les brindilles d'une grappe : un buisson de tiges fines qui se ramifient depuis le bas. */
function drawTwigs(pen: Pen, rng: Rng, cell: number): void {
  const grow = (x: number, y: number, angle: number, long: number, wide: number, depth: number): void => {
    const [ex, ey] = [x + Math.sin(angle) * long, y - Math.cos(angle) * long];
    const bend = uniform(rng, -0.12, 0.12) * long;
    const light = 120 + 34 * depth;
    pen.strokeStyle = `rgb(${light} ${light} ${light})`;
    pen.lineWidth = wide;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo((x + ex) / 2 + bend, (y + ey) / 2, ex, ey);
    pen.stroke();
    if (depth < 3) for (let i = 0; i < 3; i += 1) grow(ex, ey, angle + (i - 1) * 0.42 + uniform(rng, -0.16, 0.16), long * uniform(rng, 0.62, 0.86), Math.max(4, wide * 0.66), depth + 1);
  };
  pen.lineCap = 'round';
  for (let i = 0; i < 3; i += 1) grow(cell * 0.5, cell * 0.97, (i - 1) * 0.55 + uniform(rng, -0.1, 0.1), cell * 0.30, 9, 0);
}

/** Quatre carreaux dessinés à l'ouverture : rien à télécharger, et des bords nets à toutes les tailles. */
function drawAtlas(leaf: Look['leaf']): CanvasTexture<HTMLCanvasElement | OffscreenCanvas> {
  const canvas = blankCanvas(ATLAS);
  const pen = canvas.getContext('2d') as Pen;
  const rng = stream(WORLD_SEED, 'rameaux');
  const cell = ATLAS / 2;
  for (let tile = 0; tile < 4; tile += 1) {
    pen.save();
    pen.translate((tile % 2) * cell, Math.floor(tile / 2) * cell);
    pen.beginPath();
    pen.rect(10, 10, cell - 20, cell - 20); // marge : un rameau ne déborde pas sur son voisin dans les mipmaps
    pen.clip();
    if (leaf !== 'rameau') {
      if (leaf === 'glycine' && tile > 1) drawTrails(pen, rng, cell);
      else if (leaf === 'ronde') {
        if (tile < 3) drawDisc(pen, cell, tile);
        else drawTwigs(pen, rng, cell);
      }
      else if (leaf === 'aiguille') drawPuff(pen, rng, cell, 520, 0.62); // écailles de genévrier : fines et serrées
      else drawPuff(pen, rng, cell, 210, 1);
      pen.restore();
      continue;
    }
    const bend = uniform(rng, -0.35, 0.35);
    const spine = (s: number): [number, number] => [cell * (0.5 + bend * s * s * 0.5), cell * (0.985 - 0.72 * s)];
    pen.strokeStyle = 'rgb(96 84 60)';
    pen.lineWidth = 7;
    pen.beginPath();
    pen.moveTo(...spine(0));
    for (let s = 0.1; s <= 1; s += 0.1) pen.lineTo(...spine(s));
    pen.stroke();
    const pairs = tile > 1 ? 4 : 9;
    for (let i = 0; i < pairs; i += 1) {
      const s = 0.16 + (0.8 * i) / pairs;
      for (const side of [-1, 1]) {
        const [x, y] = spine(s + uniform(rng, -0.03, 0.03));
        const open = uniform(rng, 0.5, 0.95) * (1.1 - 0.4 * s);
        drawLeaf(pen, x, y, -Math.PI / 2 + side * open + bend * s, cell * uniform(rng, 0.24, 0.34) * (1 - 0.35 * s), uniform(rng, 0.72, 1.08));
      }
    }
    const [x, y] = spine(0.9);
    drawLeaf(pen, x, y, -Math.PI / 2 + bend, cell * 0.24, 1.05);
    for (let i = 0; tile > 1 && i < 8; i += 1) {
      const [bx, by] = spine(0.22 + 0.10 * i);
      drawBlossom(pen, bx + cell * uniform(rng, -0.24, 0.24) * (1 - i * 0.07), by, cell * uniform(rng, 0.15, 0.21), rng() * 6.28, uniform(rng, 0.8, 1.05));
    }
    pen.restore();
  }
  // Sous les bords, la même teinte sans opacité : sinon les mipmaps mélangent du noir et cernent chaque feuille.
  const image = pen.getImageData(0, 0, ATLAS, ATLAS);
  for (let i = 0; i < image.data.length; i += 4) {
    if (image.data[i + 3]! < 8) image.data.set([150, 156, 174, 0], i);
  }
  const texture = new CanvasTexture(canvas);
  // L'image brute, pas la toile : une toile prémultipliée perdrait la teinte des pixels transparents.
  (texture as { image: unknown }).image = image;
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 2;
  return texture;
}

/**
 * Un petit nuage : des cartes posées en écailles sur une boule aplatie, sans attache commune. De loin les bords se perdent dans les voisines.
 * En glycine, une carte sur trois pend sous le nuage ; `x` de `hang` la marque, car elle doit tomber à la verticale quel que soit le penchant.
 */
function puffGeometry(rng: Rng, cards: number, trails: boolean): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const hang: number[] = [];
  const index: number[] = [];
  const out = new Vector3();
  const side = new Vector3();
  const rise = new Vector3();
  const corner = new Vector3();
  for (let card = 0; card < cards; card += 1) {
    const falling = trails && card % 3 === 0;
    const around = (card + rng() * 0.8) * 2.39996;
    const lift = Math.sin(uniform(rng, -0.35, 1.45));
    out.set(Math.cos(around) * Math.sqrt(1 - lift * lift), lift, Math.sin(around) * Math.sqrt(1 - lift * lift));
    side.set(-Math.sin(around), 0, Math.cos(around));
    rise.crossVectors(out, side).normalize();
    // Chaque écaille se décolle un peu : vue par la tranche, elle montre encore quelque chose.
    rise.addScaledVector(out, uniform(rng, 0.25, 0.95)).normalize();
    side.applyAxisAngle(out, uniform(rng, -0.7, 0.7));
    const size = uniform(rng, 0.40, 0.56);
    const tile = trails ? (falling ? 2 : 0) + Math.floor(rng() * 2) : Math.floor(rng() * 4);
    const base = position.length / 3;
    const long = uniform(rng, 0.95, 1.75);
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      if (falling) corner.set(Math.cos(around) * 0.22 + (u - 0.5) * 0.92 * Math.sin(around), (v - 1) * long + 0.1, Math.sin(around) * 0.22 - (u - 0.5) * 0.92 * Math.cos(around));
      else corner.copy(out).multiplyScalar(0.30).addScaledVector(side, (u - 0.5) * 2 * size).addScaledVector(rise, (v - 0.5) * 2 * size);
      position.push(corner.x, corner.y, corner.z);
      corner.multiplyScalar(falling ? 0.5 : 1).addScaledVector(out, 0.35).y += 0.42;
      corner.normalize();
      normal.push(corner.x, corner.y, corner.z);
      uv.push((tile % 2 + u) / 2, 1 - (Math.floor(tile / 2) + 1 - v) / 2);
      hang.push(falling ? 1 : 0);
    }
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    .setAttribute('hang', new BufferAttribute(new Float32Array(hang), 1));
  geometry.setIndex(index);
  return geometry;
}

/**
 * Feuilles rondes : une feuille par carte, tournée vers l'œil autour de sa tige (voir PLACE_GLSL). Elle reste un disque sous tous les angles,
 * et l'on voit la nuit et les brindilles entre deux feuilles. `position` est l'attache, `tip` la direction et la longueur ;
 * `hang` vaut 2 pour une feuille, 3 pour les brindilles ; sa partie décimale est le ton propre à la feuille.
 */
function discGeometry(rng: Rng, leaves: number, twigs: number): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const tip: number[] = [];
  const uv: number[] = [];
  const hang: number[] = [];
  const index: number[] = [];
  const out = new Vector3();
  for (let i = 0; i < leaves + twigs; i += 1) {
    const twig = i >= leaves;
    const around = (i + rng() * 0.8) * 2.39996;
    const lift = Math.sin(twig ? uniform(rng, -0.1, 1.2) : uniform(rng, -0.22, 1.5));
    out.set(Math.cos(around) * Math.sqrt(1 - lift * lift), lift, Math.sin(around) * Math.sqrt(1 - lift * lift));
    const from = twig ? -0.30 : uniform(rng, 0.34, 1.12);
    const long = twig ? uniform(rng, 1.15, 1.55) : uniform(rng, 0.24, 0.46);
    const tile = twig ? 3 : Math.floor(rng() * 3);
    const tone = rng() * 0.98;
    const lean = [out.x + uniform(rng, -0.45, 0.45), out.y + uniform(rng, -0.2, 0.5), out.z + uniform(rng, -0.45, 0.45)] as const;
    const base = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      position.push(out.x * from, out.y * from * 0.72, out.z * from);
      normal.push(out.x, out.y + 0.35, out.z);
      tip.push(...(twig ? out.toArray() : lean), long);
      uv.push((tile % 2 + u) / 2, 1 - (Math.floor(tile / 2) + 1 - v) / 2);
      hang.push((twig ? 3 : 2) + tone);
    }
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    .setAttribute('tip', new BufferAttribute(new Float32Array(tip), 4))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    .setAttribute('hang', new BufferAttribute(new Float32Array(hang), 1));
  geometry.setIndex(index);
  return geometry;
}

/** Des cartes en éventail autour de l'attache, penchées vers +Y (le dehors de la couronne). */
function twigGeometry(rng: Rng, cards: number): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const out = new Vector3();
  const side = new Vector3();
  const corner = new Vector3();
  for (let card = 0; card < cards; card += 1) {
    const around = (card + rng() * 0.7) * 2.39996;
    const lift = Math.sin(uniform(rng, -0.38, 1.25));
    out.set(Math.cos(around) * Math.sqrt(1 - lift * lift), lift, Math.sin(around) * Math.sqrt(1 - lift * lift));
    side.set(-Math.sin(around), 0, Math.cos(around)).applyAxisAngle(out, uniform(rng, -0.9, 0.9));
    const long = uniform(rng, 0.52, 0.72);
    const wide = long * 0.92;
    // Le dehors de la grappe est en fleurs, le dedans en feuilles.
    const tile = lift > 0.35 ? 2 + Math.floor(rng() * 2) : Math.floor(rng() * 2);
    const base = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      corner.copy(out).multiplyScalar(v * long - 0.03).addScaledVector(side, (u - 0.5) * wide);
      corner.y -= v * v * 0.05; // le bout retombe
      position.push(corner.x, corner.y, corner.z);
      corner.addScaledVector(out, 0.12).y += 0.10;
      corner.normalize();
      normal.push(corner.x, corner.y, corner.z);
      uv.push((tile % 2 + u) / 2, 1 - (Math.floor(tile / 2) + 1 - v) / 2);
    }
    index.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    .setAttribute('hang', new BufferAttribute(new Float32Array(uv.length / 2), 1));
  geometry.setIndex(index);
  return geometry;
}

const DISC_GLSL = '#define WT_DISC\nattribute vec4 tip; ';

const PLACE_GLSL = /* glsl */ `
#include <project_vertex>
#ifdef USE_INSTANCING
  float wtBough, wtOut = wtLeafOut(look.w / 6.2832); vec3 wtFoot = wtBone(instanceMatrix[3].xyz, vec3(0.0), wtBough);
  if (uGrowth < 1.0) wtOut *= smoothstep(0.30, 0.95, wtBough / uLeaf.z); // le bois d'abord, ses feuilles ensuite
#ifndef WT_DISC
  // Les grappes entre l'œil et la fleur choisie se replient : rien ne la cache. Une grappe pendante se juge à mi-longueur, pas à son attache.
  transformed *= wtSight(wtFoot - vec3(0.0, hang * 0.7 * length(instanceMatrix[0].xyz), 0.0), 1.05 + 0.3 * hang, 1.55 + 0.5 * hang);
#endif
  vec4 wtAt = vec4(mat3(instanceMatrix) * (transformed * wtOut) + wtFoot, 1.0);
  // Une grappe pendante oublie le penchant de son nuage et se balance du bout.
  if (hang > 0.5 && hang < 1.5) wtAt = vec4(wtFoot + transformed * wtOut * length(instanceMatrix[0].xyz) + transformed.y * transformed.y * 0.05 * vec3(sin(uTime * 0.9 + wtFoot.x), 0.0, cos(uTime * 0.7 + wtFoot.z)), 1.0);
  wtAt.xyz += wtWind(wtFoot, look.x);
  float wtLever = length(transformed) * wtOut;
  wtAt.xyz += wtLever * 0.10 * vec3(sin(uTime * 2.7 + look.w), 0.7 * sin(uTime * 3.3 + look.w * 1.7), cos(uTime * 2.3 + look.w * 1.3)) * (0.55 + 0.45 * sin(uTime * 0.5 + wtFoot.x * 0.4));
  mvPosition = modelViewMatrix * wtAt;
#ifdef WT_DISC
  // La tige garde un tiers de sa fuite vers l'œil : la feuille se raccourcit un peu, sans jamais se voir par la tranche.
  vec3 wtStem = (modelViewMatrix * vec4(mat3(instanceMatrix) * tip.xyz, 0.0)).xyz;
  wtStem = normalize(vec3(wtStem.xy + 1e-4, wtStem.z * 0.38));
  vec3 wtSide = normalize(cross(wtStem, vec3(0.35 * sin(hang * 91.0), 0.35 * cos(hang * 57.0), 1.0)));
  vec2 wtCorner = vec2(gl_VertexID % 2, (gl_VertexID / 2) % 2); // quatre sommets par feuille, dans l'ordre
  // Au dos de la grappe, une feuille est cachée par celles de devant : elle se replie avant d'être peinte pour rien.
  float wtShown = hang > 2.99 ? 1.0 : smoothstep(-0.62, -0.34, dot(normalize(mat3(instanceMatrix) * position), normalize(cameraPosition - wtFoot)));
  float wtSize = wtShown * tip.w * length(instanceMatrix[0].xyz) * wtOut * (hang > 2.99 ? wtSight(wtFoot, 1.8, 2.4) : wtSight(wtAt.xyz, 0.95, 1.30));
  mvPosition.xyz += (wtStem * wtCorner.y + wtSide * (wtCorner.x - 0.5)) * wtSize;
#endif
  gl_Position = projectionMatrix * mvPosition;
#endif`;

/**
 * La feuille s'éclaire à ses sommets, pas à ses pixels. De loin elle en couvre quatre, et la couronne en empile une vingtaine l'une sur l'autre :
 * un éclairage complet par pixel prenait les deux tiers de l'image sur un téléphone. La normale est celle du nuage, elle varie trop lentement
 * pour que l'œil voie la différence.
 */
function leafMaterial(atlas: Texture, look: Look, uniforms: Record<string, IUniform>): ShaderMaterial {
  const disc = look.leaf === 'ronde';
  const soft = look.leaf !== 'rameau';
  /** La teinte suit la clarté de la feuille : deux couleurs, mélangées au pixel. */
  const shaded = soft && !disc;
  const calm = look.calm ?? false;
  const varyings = `varying highp vec2 vAtlas; varying vec3 vTint, vFill${shaded ? ', vBright' : ''}${look.glow ? ', vUnder, vTip' : ''};`;
  const vertexShader = /* glsl */ `
#include <common>
${disc ? DISC_GLSL : ''}${LIFE_GLSL}${BONE_GLSL}${SIGHT_GLSL}
attribute vec4 look; attribute float warm, hang;
uniform vec3 uMoon, uRamp[5], uGlow[2]; uniform samplerCube uSkylight; uniform vec2 uAmbient;
struct DirectionalLight { vec3 direction, color; }; uniform DirectionalLight directionalLights[NUM_DIR_LIGHTS];
struct PointLight { vec3 position, color; float distance, decay; }; uniform PointLight pointLights[NUM_POINT_LIGHTS];
#ifdef USE_SHADOWMAP
uniform sampler2DShadow directionalShadowMap[1]; uniform mat4 directionalShadowMatrix[1]; uniform bool receiveShadow;
#endif
${varyings}
/** La couleur d'un nuage de la couronne, le long de la rampe de la version. */
vec3 wtBloom(float t) {
  vec3 c = mix(uRamp[0], uRamp[1], smoothstep(0.0, 0.28, t));
  c = mix(c, uRamp[2], smoothstep(0.28, 0.52, t));
  c = mix(c, uRamp[3], smoothstep(0.52, 0.78, t));
  return mix(c, uRamp[4], smoothstep(0.78, 1.0, t));
}
void main() {
  vec3 transformed = position;
  ${PLACE_GLSL}
  vAtlas = uv;
  vec3 at = (modelMatrix * wtAt).xyz, n = normalize(mat3(instanceMatrix) * normal), toLight = normalize((viewMatrix * vec4(n, 0.0)).xyz);
  float inner = clamp(length(position) * ${soft ? '1.45' : '2.0'}, 0.0, 1.0);
  float deep = smoothstep(0.35, 1.0, mix(1.0, look.y, smoothstep(0.15, 0.7, uGrowth))); // le cœur des nuages reste sombre : c'est lui qui donne le volume

  // Ce que la feuille reçoit : le ciel, la lune, la lumière du pied.
  vec3 sky = textureLod(uSkylight, n, uAmbient.y).rgb * uAmbient.x;
  vec3 light = sky${soft ? ' * mix(vec3(0.55, 0.60, 0.70), vec3(1.15), smoothstep(-0.6, 0.9, n.y))' : ''};
  // Le ciel de nuit n'éclaire presque rien. Cette lumière d'appoint garde lisibles les côtés à l'ombre, d'où qu'on regarde.
  light += ${calm ? 'vec3(0.42, 0.34, 0.41)' : 'vec3(0.27, 0.27, 0.36)'} * (0.65 + 0.35 * n.y);
  float moon = max(dot(toLight, directionalLights[0].direction), 0.0);
#ifdef USE_SHADOWMAP
  if (receiveShadow) {
    vec3 s = (directionalShadowMatrix[0] * vec4(at + n * 0.05, 1.0)).xyz - vec3(0.0, 0.0, 0.0006);
    vec2 r = 1.6 / vec2(textureSize(directionalShadowMap[0], 0));
    if (all(lessThan(abs(s - 0.5), vec3(0.5)))) moon *= 0.25 * (texture(directionalShadowMap[0], s + vec3(r.x, r.y * 0.4, 0.0)) + texture(directionalShadowMap[0], s + vec3(-r.x * 0.4, r.y, 0.0))
      + texture(directionalShadowMap[0], s - vec3(r.x, r.y * 0.4, 0.0)) + texture(directionalShadowMap[0], s - vec3(-r.x * 0.4, r.y, 0.0)));
  }
#endif
  light += directionalLights[0].color * moon * RECIPROCAL_PI;
  vec3 way = pointLights[0].position - mvPosition.xyz; float far = max(length(way), 0.1);
  light += pointLights[0].color * RECIPROCAL_PI * max(dot(toLight, way / far), 0.0) * pow(far, -pointLights[0].decay) * pow2(saturate(1.0 - pow4(far / pointLights[0].distance)));
  // Ce qui la traverse : la lune prend le dessus et le bord des nuages.
  float toMoon = dot(normalize(at - cameraPosition), uMoon), facing = max(toMoon, 0.0), behind = max(-toMoon, 0.0);
  light += vec3(0.80, 0.88, 1.0) * 1.7 * (0.25 * facing * facing + 1.3 * pow(facing, 22.0)) * deep * inner * (0.25 + 1.3 * smoothstep(-0.1, 0.9, n.y));
  // La lune dans le dos du visiteur : chaque feuille lui montre sa face éclairée. Sans cela, le revers de l'arbre restait dans le noir.
  light += vec3(0.80, 0.86, 1.0) * ${calm ? '0.62' : '0.80'} * behind * behind * mix(0.35, 1.0, deep) * (0.6 + 0.4 * n.y);
  // Les braises éclairent les feuilles voisines par en dessous.
  float ember = warm * warm * ${(2.2 * look.embers).toFixed(2)} * smoothstep(0.9, 1.0, uGrowth);
  light += ${calm ? 'vec3(1.02, 0.70, 0.60)' : 'vec3(0.80, 0.37, 0.18)'} * ember;

  // Sa couleur. Le feuillage jeune est d'un vert tendre ; il prend la teinte de l'arbre en vieillissant.
  float tender = 0.80 * (1.0 - smoothstep(0.06, 0.62, uGrowth)); vec3 green = vec3(0.075, 0.170, 0.060) * tender;
${disc ? `  // Chaque feuille a son ton : quelques-unes nettement plus claires ou plus mauves que leurs voisines. Les brindilles sont de cuivre.
  float ton = fract(hang), brown = step(3.0, hang);
  green *= 1.0 - brown; tender *= 1.0 - brown;
  vec3 tint = mix(wtBloom(clamp(look.z + 0.34 * (ton - 0.5), 0.0, 1.0)) * (0.60 + 0.80 * fract(ton * 7.3)) * 2.0 * mix(0.30, 1.0, deep) * mix(0.40, 1.0, inner), vec3(0.190, 0.092, 0.068) * mix(0.35, 1.0, deep), brown);
  vTint = (tint * (1.0 - tender) + green * dot(tint, vec3(1.8))) * light + mix(vec3(0.022, 0.009, 0.010), vec3(0.210, 0.078, 0.026), brown) * ember;
  vFill = (green * 0.55) * light + sky * 0.005;` : `  float shade = 1.5 * mix(0.16, 1.0, deep) * mix(0.35, 1.0, inner);
  vec3 tint = wtBloom(clamp(look.z${soft ? ' + 0.20 * (inner - 0.6) - 0.05' : ''}, 0.0, 1.0)) * shade;
  vTint = (tint * (1.0 - tender) + green * dot(tint, vec3(1.8))) * light;
  ${shaded ? `tint = wtBloom(clamp(look.z + 0.20 * (inner - 0.6) + 0.05, 0.0, 1.0)) * shade;
  vBright = (tint * (1.0 - tender) + green * dot(tint, vec3(1.8))) * light;` : ''}
  vFill = green * 0.55 * light + sky * ${soft ? '0.005' : '0.04'}${calm ? '' : ' + vec3(0.0500, 0.0083, 0.0022) * ember'};`}
${look.glow ? `  // Une lampe au cœur de chaque plateau éclaire le dessous ; une onde lente fait luire la pointe des aiguilles.
  vec3 tone = wtBloom(clamp(look.z + 0.20 * (inner - 0.6), 0.0, 1.0));
  float under = smoothstep(0.35, -0.55, n.y), awake = smoothstep(0.92, 1.0, uGrowth);
  vUnder = awake * uGlow[0] * under * (0.10 + 0.95 * warm * warm);
  vTip = awake * (uGlow[1] * 0.5 + tone * 0.6) * smoothstep(0.55, 1.0, inner) * deep * (0.72 + 0.28 * sin(uTime * 0.55 + at.x * 0.45 + at.y * 0.7)) * 0.95;
  vFill += awake * tone * under * 0.16 + vUnder * 0.012;` : ''}
}`;
  // Demi-précision : c'est de la couleur, et une puce de téléphone va deux fois plus vite.
  const fragmentShader = /* glsl */ `
precision mediump float;
uniform sampler2D uAtlas; ${varyings}
void main() {
  vec4 leaf = texture2D(uAtlas, vAtlas);
  // Les mipmaps rongent l'opacité : sans correction, la couronne s'éclaircit en s'éloignant.
  vec2 texel = fwidth(vAtlas) * ${ATLAS.toFixed(1)};
  float a = leaf.a * (1.0 + 0.28 * max(0.0, log2(max(texel.x, texel.y))));
  a = smoothstep(0.5, 0.5 + max(fwidth(a), 1e-3), a);
  if (a <= 0.0) discard;
  vec3 c = ${disc ? 'leaf.g * vTint' : `leaf.rgb * ${shaded ? 'mix(vTint, vBright, clamp((leaf.r - 0.14) * 1.6, 0.0, 1.0))' : 'vTint'}`} + vFill;
  ${look.glow ? 'c += leaf.g * leaf.g * (vUnder * 0.55 + vTip * leaf.g);' : ''}
  gl_FragColor = vec4(c, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
  return new ShaderMaterial({
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.lights), ...uniforms, uSkylight: SKYLIGHT, uAmbient: AMBIENT, uAtlas: { value: atlas }, uMoon: { value: MOON_DIR },
      uRamp: { value: look.ramp.map((c) => new Vector3(...c)) }, uGlow: { value: (look.glow ?? [[0, 0, 0], [0, 0, 0]]).map((c) => new Vector3(...c)) },
    },
    vertexShader, fragmentShader, lights: true, side: DoubleSide, alphaToCoverage: true,
  });
}

export function createFoliage(model: TreeModel, tier: TierSettings, look: Look, life: LifeUniforms & BoneUniforms, sight: SightUniforms): { object: Group; carried: readonly Carried[]; dispose(): void } {
  const atlas = drawAtlas(look.leaf);
  const soft = look.leaf !== 'rameau';
  const disc = look.leaf === 'ronde';
  const own = disc ? DISC_GLSL : '';
  const material = leafMaterial(atlas, look, { ...life, ...sight });
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, map: atlas, alphaTest: 0.4, side: DoubleSide });
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, life, sight);
    shader.vertexShader = `${own}${LIFE_GLSL}${BONE_GLSL}${SIGHT_GLSL}attribute vec4 look; attribute float hang;\n${shader.vertexShader}`.replace('#include <project_vertex>', PLACE_GLSL);
  };

  const at = model.leaves.getAttribute('position') as BufferAttribute;
  const out = model.leaves.getAttribute('spread') as BufferAttribute;
  const grow = model.leaves.getAttribute('grow') as BufferAttribute;
  const rng = stream(WORLD_SEED, 'feuillage');
  const up = new Vector3(0, 1, 0);
  const point = new Vector3();
  const way = new Vector3();
  const turn = new Quaternion();
  const spin = new Quaternion();
  const size = new Vector3();
  const matrix = new Matrix4();
  const object = new Group();
  const meshes: InstancedMesh[] = [];
  const carried: Carried[] = [];

  /** `every` : une grappe sur n, agrandie d'autant ; le reflet du lac et l'ombre n'en demandent pas plus. */
  const plant = (cards: number, every: number, layer: number | null): void => {
    for (let kind = 0; kind < MODELS; kind += 1) {
      const picked: number[] = [];
      for (let i = kind * every; i < at.count; i += MODELS * every) picked.push(i);
      const mesh = new InstancedMesh(disc ? discGeometry(rng, cards, layer === MIRROR_ONLY ? 1 : 4) : soft ? puffGeometry(rng, cards, look.leaf === 'glycine') : twigGeometry(rng, cards), material, picked.length);
      const looks = new Float32Array(picked.length * 4);
      const warm = new Float32Array(picked.length);
      // Celles qui font face au visiteur d'abord : elles cachent les autres avant qu'on ne les peigne. L'ordre des tirages, lui, ne change pas.
      const front = picked.map((_, k) => k).sort((a, b) => at.getZ(picked[b]!) - at.getZ(picked[a]!));
      const slotOf = new Uint32Array(picked.length);
      front.forEach((k, slot) => { slotOf[k] = slot; });
      picked.forEach((i, k) => {
        const slot = slotOf[k]!;
        way.fromBufferAttribute(out, i).normalize();
        turn.setFromUnitVectors(up, way).multiply(spin.setFromAxisAngle(up, rng() * 6.28));
        size.setScalar(uniform(rng, 0.85, 1.3) * every ** 0.42);
        mesh.setMatrixAt(slot, matrix.compose(point.fromBufferAttribute(at, i).multiplyScalar(model.scale), turn, size));
        const hue = look.hue(point.x, point.y, point.z, grow.getZ(i)) + uniform(rng, -0.11, 0.11);
        looks.set([Math.min(grow.getX(i), 0.999), grow.getY(i), Math.min(1, Math.max(0, hue)), rng() * 6.28], slot * 4);
        warm[slot] = grow.getW(i);
      });
      carried.push({ geometry: mesh.geometry, picked: front.map((k) => picked[k]!) });
      mesh.geometry.setAttribute('look', new InstancedBufferAttribute(looks, 4)).setAttribute('warm', new InstancedBufferAttribute(warm, 1));
      mesh.customDepthMaterial = depth;
      mesh.frustumCulled = false;
      mesh.renderOrder = -1; // avant le bois, dont chaque pixel coûte bien plus cher et que la couronne cache
      if (layer !== null) mesh.layers.set(layer);
      mesh.castShadow = tier.shadow > 0 && layer === MIRROR_ONLY;
      mesh.receiveShadow = tier.shadow > 0 && layer !== MIRROR_ONLY;
      meshes.push(mesh);
      object.add(mesh);
    }
  };
  // Une couronne « souple » a deux fois plus de grappes : moins de cartes chacune, même budget.
  plant(disc ? Math.round(tier.leafCards * 2.6) : soft ? Math.round(tier.leafCards * 0.58) : tier.leafCards, 1, tier.mirror ? NOT_MIRRORED : null);
  if (tier.mirror) plant(disc ? 14 : soft ? 6 : 9, soft ? 3 : 2, MIRROR_ONLY);

  return {
    object,
    carried,
    dispose: () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        mesh.dispose();
      }
      for (const own of [material, depth] as Material[]) own.dispose();
      atlas.dispose();
    },
  };
}
