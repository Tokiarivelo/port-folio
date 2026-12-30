/**
 * Les fleurs : une par entrée du portfolio, cinq espèces, un `InstancedMesh` par espèce et un seul pour les halos.
 * Un pétale est un arc : `position.y` va de sa base (0) à sa pointe (1), et le shader le courbe d'autant plus que la fleur s'ouvre.
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Material,
} from 'three';
import { ADDITIVE_OUTPUT_GLSL, MOON_DIR, NOISE_GLSL } from '../air';
import { sizeAt } from '../growth';
import { bloomAt, lateBloomAt, OPENING, restAt } from '../timeline';
import { WORLD_SEED } from '../island';
import { LIFE_GLSL, type LifeUniforms } from '../life.glsl';
import { stream, uniform } from '../prng';
import type { Socket } from './tree';
import type { View } from './view';

export interface FlowerSeed {
  readonly id: string;
  readonly category: string;
  readonly featured?: boolean;
  /** Rang dans le récit, si une branche lui est consacrée. */
  readonly stop?: number;
  /** Secondes que sa légende doit rester à l'écran pendant le récit. */
  readonly reading?: number;
}

interface Layer {
  readonly petals: number;
  /** Demi-largeur maximale, en part du pétale, et sa position le long de l'arc. */
  readonly wide: number;
  readonly belly: number;
  /** 1 = pointe aiguë, 0 = bout rond. */
  readonly point: number;
  readonly length: number;
  /** Angles avec la tige, à la base et à la pointe, fleur ouverte (radians). */
  readonly open: readonly [number, number];
  readonly cup: number;
  readonly turn?: number;
}

interface Species {
  readonly layers: readonly Layer[];
  readonly rim: readonly [number, number, number];
  readonly heart: readonly [number, number, number];
  readonly size: number;
}

/** L'ordre est celui de l'éclosion. Couleurs de `categories` (app/data/portfolio.ts), en linéaire et assombries vers la base. */
const SPECIES: Readonly<Record<string, Species>> = {
  projet: { // grande corolle translucide, cinq pétales qui se touchent
    layers: [{ petals: 5, wide: 0.66, belly: 0.72, point: 0.05, length: 1, open: [0.35, 1.45], cup: 0.16 }],
    rim: [0.100, 0.600, 0.950], heart: [0.80, 1.0, 1.0], size: 0.74,
  },
  experience: { // lotus, deux couronnes de huit
    layers: [
      { petals: 8, wide: 0.30, belly: 0.50, point: 0.85, length: 1, open: [0.95, 1.05], cup: 0.34 },
      { petals: 8, wide: 0.27, belly: 0.48, point: 0.85, length: 0.76, open: [0.42, 0.46], cup: 0.36, turn: 0.5 },
    ],
    rim: [0.880, 0.425, 0.012], heart: [1.0, 0.76, 0.24], size: 0.72,
  },
  competence: { // étoile de cristal, six pointes et six éclats
    layers: [
      { petals: 6, wide: 0.17, belly: 0.30, point: 1.4, length: 1.08, open: [1.35, 1.40], cup: 0.75 },
      { petals: 6, wide: 0.13, belly: 0.30, point: 1.4, length: 0.60, open: [0.80, 0.80], cup: 0.75, turn: 0.5 },
    ],
    rim: [0.300, 0.240, 1.000], heart: [0.86, 0.80, 1.0], size: 0.76,
  },
  creation: { // quatre pétales larges, presque à plat
    layers: [{ petals: 4, wide: 0.72, belly: 0.66, point: 0.12, length: 0.96, open: [1.05, 1.62], cup: 0.10 }],
    rim: [0.900, 0.085, 0.260], heart: [1.0, 0.72, 0.66], size: 0.66,
  },
  parcours: { // trille : trois grands pétales en pointe
    layers: [
      { petals: 3, wide: 0.52, belly: 0.46, point: 0.75, length: 1.08, open: [0.90, 1.50], cup: 0.20 },
      { petals: 3, wide: 0.16, belly: 0.40, point: 0.95, length: 0.72, open: [1.45, 1.80], cup: 0.20, turn: 0.5 },
    ],
    rim: [0.600, 0.980, 0.560], heart: [0.94, 1.0, 0.84], size: 0.70,
  },
};
export const SPECIES_ORDER = Object.keys(SPECIES);

/** Une invitation dure un peu plus de quatre secondes, le rythme d'un souffle calme, puis passe à la fleur suivante. */
const BREATH = 4.4;
/**
 * Au repos, chaque fleur s'allume un instant, à son heure : un éclat qui naît attire l'œil bien plus qu'une lumière constante.
 * `at` : la place de la fleur, pour que ses pétales et son halo battent ensemble. Exige `uTime` et `uRest`.
 */
const CALL_GLSL = `uniform float uRest;
float wtCall(vec3 at) { return uRest * pow(0.5 + 0.5 * sin(uTime * 1.05 + at.x * 2.3 + at.y * 5.1 + at.z * 3.7), 9.0); }
`;
const ALONG = 9;
const ACROSS = 6;
const STEM = 0.95;

function flowerGeometry({ layers }: Species): BufferGeometry {
  const position: number[] = []; // en travers, le long, relief du creux
  const petal: number[] = []; // cap, longueur, angle à la base, angle à la pointe
  const kind: number[] = []; // 0 pétale, 1 cœur, 2 tige ; puis en travers (-1 à 1 ; tige : le long) ; puis le long
  const index: number[] = [];
  for (const layer of layers) {
    const across = layer.wide > 0.5 ? 12 : ACROSS; // un grand pétale montre ses facettes
    for (let p = 0; p < layer.petals; p += 1) {
      const base = position.length / 3;
      const heading = ((p + (layer.turn ?? 0)) / layer.petals) * Math.PI * 2;
      for (let i = 0; i <= ALONG; i += 1) {
        const s = layer.point < 0.3 ? 1 - (1 - i / ALONG) ** 1.9 : i / ALONG; // un bout rond se resserre vite : les rangs s'y pressent
        const swell = s < layer.belly ? Math.sin((s / layer.belly) * Math.PI * 0.5) ** 0.8 : Math.cos(((s - layer.belly) / (1 - layer.belly)) * Math.PI * 0.5) ** (0.45 + layer.point);
        for (let k = 0; k <= across; k += 1) {
          const u = (k / across) * 2 - 1;
          const frill = layer.point < 0.3 ? 0.05 * Math.cos(u * 9) * s : 0; // bord festonné des corolles rondes
          position.push(u * (0.045 + layer.wide * swell), s * (1 - 0.10 * u * u * (1 - layer.point) + frill), layer.cup * u * u);
          petal.push(heading, layer.length, ...layer.open);
          kind.push(0, u, s);
          if (i < ALONG && k < across) {
            const at = base + i * (across + 1) + k;
            index.push(at, at + 1, at + across + 1, at + 1, at + across + 2, at + across + 1);
          }
        }
      }
    }
  }
  // Cœur : un petit dôme ; tige : un tube courbe qui rejoint le rameau.
  for (const [rows, sides, what] of [[4, 10, 1], [6, 5, 2]] as const) {
    const base = position.length / 3;
    for (let i = 0; i <= rows; i += 1) {
      for (let k = 0; k <= sides; k += 1) {
        const a = (k / sides) * Math.PI * 2;
        const s = i / rows;
        const r = what === 1 ? 0.115 * Math.cos(s * 1.5) : 0.022 + 0.05 * s ** 6;
        const y = what === 1 ? 0.05 + 0.13 * Math.sin(s * 1.5) : -STEM * (1 - s);
        const bend = what === 1 ? 0 : 0.16 * Math.sin(s * Math.PI);
        position.push(Math.cos(a) * r + bend, y, Math.sin(a) * r);
        petal.push(0, 1, 0, 0);
        kind.push(what, s, s);
        if (i < rows && k < sides) {
          const at = base + i * (sides + 1) + k;
          index.push(at, at + sides + 1, at + 1, at + 1, at + sides + 1, at + sides + 2);
        }
      }
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    .setAttribute('petal', new BufferAttribute(new Float32Array(petal), 4))
    .setAttribute('kind', new BufferAttribute(new Float32Array(kind), 3));
  geometry.setIndex(index);
  return geometry;
}

const PETAL_GLSL = /* glsl */ `
/** Point et normale d'un pétale : un arc de cercle, puis le creux en travers. */
void wtPetal(vec3 p, vec4 petal, float open, out vec3 at, out vec3 n) {
  float a = mix(0.02, petal.z, open), b = mix(-0.55, petal.w, open) - a, s = p.y;
  float k = abs(b) < 0.001 ? 0.001 : b, now = a + k * s;
  float away = (cos(a) - cos(now)) / k, up = (sin(now) - sin(a)) / k;
  float narrow = mix(0.42, 1.0, open);
  float cup = p.z * mix(1.6, 1.0, open) * sin(3.1416 * min(s * 1.1, 1.0));
  vec3 out3 = vec3(cos(petal.x), 0.0, sin(petal.x)), side = vec3(-out3.z, 0.0, out3.x);
  vec3 face = cos(now) * out3 - vec3(0.0, sin(now), 0.0);
  at = (out3 * (away - cup * cos(now) * 0.6 + 0.05) + vec3(0.0, up + cup * sin(now) * 0.6, 0.0) + side * p.x * narrow) * petal.y;
  n = normalize(-face + side * p.x * 0.9);
}
`;

export interface FlowersView extends View {
  /** Instant du récit, en secondes : chaque fleur a le sien pour s'ouvrir. Tant que l'arbre pousse (`age` sous 1), `socket` dit où son rameau porte chaque fleur. */
  bloom(second: number, age: number, socket?: (index: number, out: Vector3) => void): void;
  /** Fleur survolée ou choisie, et celles qu'on laisse en veille. */
  mark(lit: string | null, awake: ((id: string) => boolean) | null): void;
  /** Des fleurs s'ouvrent et se referment à tour de rôle, pour inviter à les choisir : elles montrent ce que fera un survol. `next` dit à qui le tour, d'après son rang. */
  beckon(next: ((round: number) => string | null) | null): void;
  /** Celle dont c'est le tour, tant qu'elle est ouverte. */
  readonly host: string | null;
  /** Rapproche les éclats de leur consigne ; vrai tant que quelque chose bouge. */
  ease(dt: number): boolean;
  /** `live` : où est la fleur à l'âge de l'arbre ; `at`, sa place adulte. */
  readonly anchors: readonly { readonly id: string; readonly at: Vector3; readonly live: Vector3; readonly out: Vector3; readonly size: number; readonly socket: number; readonly lift: number; readonly stop?: number }[];
}

/** Écart voulu entre deux fleurs qui se suivent dans le récit, en mètres. */
const APART = 3.6;

/**
 * Quelle fleur sur quel ancrage. Celles du récit d'abord : les plus anciennes sur les branches basses, qui sont les plus vieilles, les récentes
 * vers la cime, chacune près de la précédente : la caméra monte autour de l'arbre sans le traverser. Puis les ancrages qui regardent le visiteur, de gauche à droite, et les catégories à tour
 * de rôle : chacune se voit dès la vue d'ensemble, et aucune couleur ne fait bloc.
 */
export function plant(seeds: readonly FlowerSeed[], sockets: readonly { readonly x: number; readonly y: number; readonly z: number; readonly facing: number }[]): number[] {
  const placeOf = new Array<number>(seeds.length).fill(-1);
  const order = sockets.map((_, i) => i).sort((a, b) => sockets[b]!.facing - sockets[a]!.facing);
  const front = order.slice(0, Math.ceil(order.length * 0.6)).sort((a, b) => sockets[a]!.y - sockets[b]!.y);
  const told = seeds.flatMap(({ stop }, i) => (stop === undefined ? [] : [i])).sort((a, b) => seeds[a]!.stop! - seeds[b]!.stop!);
  let before: (typeof sockets)[number] | undefined;
  // Trop près, on ne verrait pas la branche pousser ; trop loin, la caméra balaierait le ciel.
  const detour = (one: number): number => {
    if (!before) return Math.abs(sockets[one]!.x);
    const away = Math.hypot(sockets[one]!.x - before.x, sockets[one]!.y - before.y, sockets[one]!.z - before.z);
    return away < APART ? 100 - away : away;
  };
  told.forEach((seed, k) => {
    const floor = front.slice(Math.floor((k * front.length) / told.length), Math.floor(((k + 1) * front.length) / told.length));
    const place = floor.reduce((best, one) => (detour(one) < detour(best) ? one : best), floor[0] ?? -1);
    placeOf[seed] = place;
    before = sockets[place] ?? before;
  });
  const rows = SPECIES_ORDER.map((name) => seeds.flatMap((seed, i) => (seed.category === name && placeOf[i]! < 0 ? [i] : [])));
  for (const row of rows) row.sort((a, b) => Number(seeds[b]!.featured ?? false) - Number(seeds[a]!.featured ?? false));
  const turnwise: number[] = [];
  for (let round = 0; turnwise.length < rows.reduce((sum, row) => sum + row.length, 0); round += 1) {
    for (const row of rows) if (row[round] !== undefined) turnwise.push(row[round]!);
  }
  const free = order.filter((place) => !placeOf.includes(place));
  const half = Math.ceil(free.length * 0.6);
  const byX = (a: number, b: number): number => sockets[a]!.x - sockets[b]!.x;
  const places = [...free.slice(0, half).sort(byX), ...free.slice(half).sort(byX)];
  turnwise.forEach((seed, i) => { placeOf[seed] = places[i] ?? -1; });
  return placeOf;
}

export function createFlowers(seeds: readonly FlowerSeed[], sockets: readonly Socket[], lift = 0): FlowersView {
  const life: LifeUniforms = { uGrowth: { value: 1 }, uTime: { value: 0 } };
  const rng = stream(WORLD_SEED, 'fleurs');
  const object = new Group();
  const up = new Vector3(0, 1, 0);
  const matrix = new Matrix4();
  const spin = new Quaternion();
  const parts: { geometry: BufferGeometry; material: Material; dispose(): void }[] = [];
  const facing = sockets.map((socket) => ({ x: socket.position.x, y: socket.position.y, z: socket.position.z, facing: up.clone().applyQuaternion(socket.turn).z + socket.position.z * 0.1 }));
  const places = plant(seeds, facing);
  const planted = seeds.filter((_, i) => places[i]! >= 0).map((seed) => {
    const socket = sockets[places[seeds.indexOf(seed)]!]!;
    const species = SPECIES[seed.category] ?? SPECIES.projet!;
    const size = species.size * uniform(rng, 0.92, 1.10) * (seed.featured ? 1.28 : 1);
    const turn = socket.turn.clone().multiply(spin.setFromAxisAngle(up, rng() * 6.28));
    const at = lift ? socket.position.clone().addScaledVector(up.clone().applyQuaternion(socket.turn), lift) : socket.position;
    return { ...seed, socket: places[seeds.indexOf(seed)]!, lift, at, live: at.clone(), turn, size, tint: rng(), phase: rng() * 6.28, out: up.clone().applyQuaternion(socket.turn), now: 0, awake: 1, toNow: 0, toAwake: 1, order: 0 };
  });
  // Celles du récit s'ouvrent quand la caméra arrive ; les autres à la fin, une à une, dans un ordre tiré au sort.
  const lag = stream(WORLD_SEED, 'eclosion');
  planted.map((flower) => ({ flower, draw: lag() })).sort((a, b) => a.draw - b.draw).forEach(({ flower }, rank) => { flower.order = flower.stop === undefined ? lateBloomAt(rank / Math.max(1, planted.length - 1)) : bloomAt(flower.stop); });
  const first = Math.min(...planted.map(({ order }) => order));
  /** Éclat (0 repos, 1 choisie) et veille (1 éveillée), par instance : écrits à chaque changement, partagés avec les halos. */
  const states: { attribute: InstancedBufferAttribute; members: number[] }[] = [];
  /** Une seule horloge pour toutes, celle du récit ; chaque fleur a son heure (`look.x`). */
  const open = { value: 1e3 };
  /** 0 : le film, fleurs grandes ouvertes ; 1 : mi-closes, elles attendent le visiteur. */
  const rest = { value: 1 };
  const placed: { mesh: InstancedMesh; members: number[] }[] = [];

  const petalFragment = /* glsl */ `${NOISE_GLSL}
uniform vec3 uRim, uHeart, uMoon; uniform float uTime; varying vec3 vN, vAt, vPlace, vKind; varying vec4 vTone; varying float vWoken, vCall;
void main() {
  vec3 view = normalize(cameraPosition - vAt), n = normalize(vN);
  float lit = vTone.x, awake = vTone.y;
  // Sur un pétale vu par la tranche, le lissage des bords lit au-delà de sa longueur : sans borne, exp(-s) explose et le bloom en fait une boule blanche.
  float s = clamp(vPlace.y, 0.0, 1.2);
  float beat = 0.88 + 0.12 * sin(uTime * 1.05 + vTone.w);
  if (vKind.x > 1.5) { // tige
    vec3 stem = mix(vec3(0.030, 0.050, 0.055), uRim * 0.30, vKind.y * vKind.y);
    gl_FragColor = vec4(stem * (0.6 + 0.5 * max(n.y, 0.0)), 1.0);
  } else if (vKind.x > 0.5) { // cœur : seul à dépasser le seuil du bloom
    gl_FragColor = vec4(uHeart * (1.35 + 0.9 * vCall + 1.3 * lit) * beat * mix(0.25, 1.0, awake) * (0.75 + 0.35 * wtNoise(vPlace.xz * 60.0)), 1.0);
  } else {
    float fan = vPlace.x / (0.18 + s); // les nervures partent de la base et s'écartent
    float vein = pow(1.0 - abs(2.0 * fract(fan * 4.5 + 0.12 * wtNoise(vec2(fan * 3.0, s * 5.0))) - 1.0), 7.0) * smoothstep(0.05, 0.3, s) * (1.0 - 0.55 * s);
    vec3 tint = mix(uRim, uRim.gbr, (vTone.z - 0.5) * 0.10);
    float glow = exp(-s * 2.3); // la lumière du cœur se perd vers la pointe
    float thin = 0.35 + 0.65 * smoothstep(0.15, 1.0, s);
    float through = pow(max(dot(-view, uMoon), 0.0), 2.0) * thin;
    float rim = pow(max(1.0 - abs(dot(n, view)), 0.0), 2.0);
    vec3 c = tint * (0.16 + 0.20 * max(dot(n, uMoon), 0.0) + 0.34 * through + 0.30 * thin * smoothstep(0.55, 1.0, s));
    c += mix(tint, uHeart, 0.55) * glow * 0.62 * beat + mix(tint, uHeart, 0.4) * vein * 0.34 + mix(tint, vec3(0.8, 0.9, 1.0), 0.35) * rim * 0.26;
    // De loin, la fleur éclaire d'elle-même : la nuit et l'ombre du feuillage ne l'éteignent plus. De près, ce sont ses nervures qu'on vient voir.
    // À force égale, un violet paraît bien plus sombre qu'un vert : chaque teinte reçoit de quoi se voir autant que les autres.
    float away = distance(cameraPosition, vAt);
    float gain = clamp(0.42 / dot(tint, vec3(0.2126, 0.7152, 0.0722)), 0.5, 1.6) * smoothstep(13.0, 26.0, away);
    c += mix(tint, uHeart, 0.18) * gain * (0.10 + 0.16 * thin + 0.12 * vein + 0.40 * vCall + 0.34 * lit) * mix(0.8, 1.0, s);
    c *= mix(0.16, 1.0, awake) * (1.14 + 0.16 * lit);
    // Un filet de lumière court sur le bord : il part de la base, passe par la pointe et redescend, chaque pétale à son tour.
    float side = abs(vKind.y), pixel = max(0.7 * length(fwidth(vPlace.xy)), 1e-5);
    float inside = (1.0 - side) / max(fwidth(side), 1e-5) * pixel / max(0.024, 1.1 * pixel); // distance au bord, en largeurs de filet
    float hem = exp(-inside * inside) * smoothstep(0.10, 0.30, vKind.z);
    float round = atan(vPlace.x, 0.45 - vPlace.y) * 0.15915 + 0.5;
    float late = fract(uTime * 0.20 + vTone.w + vPlace.z - round); // retard sur l'étincelle
    float spark = exp(-late * 6.0) * (1.0 - smoothstep(0.985, 1.0, late)) + 0.05;
    c = mix(c, vec3(1.0, 0.86, 0.56), 0.85 * min(1.0, hem * spark * 1.4) * awake * smoothstep(0.4, 0.9, vWoken) * smoothstep(24.0, 7.0, away));
    c += vec3(1.0, 0.86, 0.56) * hem * spark * 1.6 * awake * smoothstep(0.4, 0.9, vWoken) * smoothstep(24.0, 7.0, away);
    gl_FragColor = vec4(c, 1.0);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

  SPECIES_ORDER.forEach((name, order) => {
    const members = planted.flatMap((flower, i) => ((flower.category in SPECIES ? flower.category : 'projet') === name ? [i] : []));
    if (!members.length) return;
    const species = SPECIES[name]!;
    const material = new ShaderMaterial({
      side: DoubleSide,
      uniforms: { ...life, uBloom: open, uRest: rest, uRim: { value: new Vector3(...species.rim) }, uHeart: { value: new Vector3(...species.heart) }, uMoon: { value: MOON_DIR } },
      vertexShader: `${LIFE_GLSL}${PETAL_GLSL}${CALL_GLSL}uniform float uBloom; attribute vec4 petal; attribute vec3 kind; attribute vec4 look; attribute vec2 state;
varying vec3 vN, vAt, vPlace, vKind; varying vec4 vTone; varying float vWoken, vCall;
void main() {
  vec3 p = position, n = normalize(vec3(position.x, 0.4, position.z));
  // D'abord un bouton fermé qui gonfle, ensuite les pétales s'écartent.
  float wtAge = smoothstep(0.0, ${OPENING.toFixed(1)}, uBloom - look.x), wtOpen = smoothstep(0.35, 1.0, wtAge);
  vCall = wtCall(instanceMatrix[3].xyz);
  // Mi-close au repos, grande ouverte sous le curseur : c'est l'ouverture qui dit « celle-ci ».
  float held = mix(0.86, 0.60, uRest) + 0.04 * sin(uTime * 0.5 + look.w) + 0.05 * vCall;
  float open = clamp(wtOpen * mix(held, 1.02, state.x), 0.0, 1.05);
  if (kind.x < 0.5) wtPetal(position, petal, open, p, n);
  p *= smoothstep(0.0, 0.55, wtAge) * (1.0 + (0.10 + 0.28 * uRest) * state.x);
  vec4 at = instanceMatrix * vec4(p, 1.0);
  at.xyz += wtWind(instanceMatrix[3].xyz, 0.999) * 1.15;
  vAt = at.xyz; vN = normalize(mat3(instanceMatrix) * n); vPlace = position; vTone = vec4(state, look.z, look.w); vKind = kind; vWoken = wtOpen;
  if (kind.x < 0.5) vPlace.z = petal.x * 0.159;
  gl_Position = projectionMatrix * viewMatrix * at;
}`,
      fragmentShader: petalFragment,
    });
    const mesh = new InstancedMesh(flowerGeometry(species), material, members.length);
    const look = new Float32Array(members.length * 4);
    const state = new InstancedBufferAttribute(new Float32Array(members.length * 2), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    members.forEach((i, slot) => {
      const flower = planted[i]!;
      mesh.setMatrixAt(slot, matrix.compose(flower.at, flower.turn, new Vector3().setScalar(flower.size)));
      look.set([flower.order, order, flower.tint, flower.phase], slot * 4);
    });
    mesh.geometry.setAttribute('look', new InstancedBufferAttribute(look, 4)).setAttribute('state', state);
    mesh.frustumCulled = false;
    states.push({ attribute: state, members });
    object.add(mesh);
    placed.push({ mesh, members });
    parts.push({ geometry: mesh.geometry, material, dispose: () => mesh.dispose() });
  });

  // Halos : un plan face à la caméra par fleur, un seul appel de dessin.
  const halo = new InstancedMesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { ...life, uBloom: open, uRest: rest },
    vertexShader: `${LIFE_GLSL}${CALL_GLSL}uniform float uBloom; attribute vec4 tone; attribute vec2 state; varying vec2 vUv2; varying vec3 vColor;
void main() {
  vUv2 = position.xy;
  float open = smoothstep(0.0, ${OPENING.toFixed(1)}, uBloom - tone.w);
  vec4 view = viewMatrix * vec4(instanceMatrix[3].xyz + wtWind(instanceMatrix[3].xyz, 0.999) * 1.15, 1.0);
  float far = smoothstep(13.0, 26.0, -view.z); // devant une fleur, un halo de vue d'ensemble noierait ses pétales
  vColor = tone.rgb * open * mix(0.06, 1.0, state.y) * mix(0.22 + 0.10 * state.x, 0.50 + 0.45 * wtCall(instanceMatrix[3].xyz) + 0.95 * state.x, far);
  view.z += 0.9; // devant ses pétales, et sur les feuilles voisines : la fleur les éclaire
  view.xy += position.xy * length(instanceMatrix[0].xyz) * (2.9 + 0.5 * wtCall(instanceMatrix[3].xyz) + (1.1 + 1.3 * far) * state.x);
  gl_Position = projectionMatrix * view;
}`,
    fragmentShader: `varying vec2 vUv2; varying vec3 vColor;
void main() {
  float r = length(vUv2), edge = max(1.0 - r, 0.0);
  gl_FragColor = vec4(vColor * (exp(-r * 5.0) * 0.55 + 0.10 * edge) * edge, 1.0);
  ${ADDITIVE_OUTPUT_GLSL}
}`,
  }), planted.length);
  const tone = new Float32Array(planted.length * 4);
  const haloState = new InstancedBufferAttribute(new Float32Array(planted.length * 2), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
  planted.forEach((flower, i) => {
    halo.setMatrixAt(i, matrix.compose(flower.at, flower.turn, new Vector3().setScalar(flower.size)));
    const known = flower.category in SPECIES ? flower.category : 'projet';
    tone.set([...SPECIES[known]!.rim, flower.order], i * 4);
  });
  halo.geometry.setAttribute('tone', new InstancedBufferAttribute(tone, 4)).setAttribute('state', haloState);
  halo.frustumCulled = false;
  halo.renderOrder = 3;
  object.add(halo);
  placed.push({ mesh: halo, members: planted.map((_, i) => i) });
  parts.push({ geometry: halo.geometry, material: halo.material, dispose: () => halo.dispose() });
  states.push({ attribute: haloState, members: planted.map((_, i) => i) });

  const spot = new Vector3();
  const wide = new Vector3();
  /** Les fleurs suivent encore leur rameau : à l'âge adulte, on les repose une dernière fois. */
  let rode = false;
  let inviting: ((round: number) => string | null) | null = null;
  let round = -1;
  let turn = -1;
  let breath = 0;
  const write = (): void => {
    for (const { attribute, members } of states) {
      for (let slot = 0; slot < members.length; slot += 1) {
        const i = members[slot]!;
        const { now, awake } = planted[i]!;
        attribute.setXY(slot, i === turn ? Math.max(now, breath * awake) : now, awake);
      }
      attribute.needsUpdate = true;
    }
  };
  write();
  return {
    object,
    anchors: planted,
    update: (time) => {
      life.uTime.value = time;
      if (!inviting) return;
      const now = Math.floor(time / BREATH);
      if (now !== round) {
        round = now;
        const id = inviting(now);
        turn = planted.findIndex((flower) => flower.id === id);
      }
      breath = Math.min(1, 1.25 * Math.sin(Math.PI * (time / BREATH - now)) ** 2); // elle reste ouverte un instant, puis se referme
      write();
    },
    bloom: (second, age, socket) => {
      open.value = second;
      rest.value = restAt(second);
      object.visible = second > first;
      const riding = age < 1 && socket !== undefined;
      if (!riding && !rode) return;
      rode = riding;
      const grown = riding ? sizeAt(age) ** 0.6 : 1;
      for (const { mesh, members } of placed) {
        for (let slot = 0; slot < members.length; slot += 1) {
          const flower = planted[members[slot]!]!;
          if (riding) {
            socket(flower.socket, spot);
            spot.addScaledVector(flower.out, flower.lift * grown);
          } else spot.copy(flower.at);
          flower.live.copy(spot);
          mesh.setMatrixAt(slot, matrix.compose(spot, flower.turn, wide.setScalar(flower.size * grown)));
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    beckon: (next) => {
      if ((inviting === null) === (next === null)) return;
      inviting = next;
      [round, turn] = [-1, -1];
      write();
    },
    get host() {
      return turn >= 0 && breath > 0.35 ? planted[turn]!.id : null;
    },
    mark: (lit, awake) => {
      for (const flower of planted) {
        flower.toNow = flower.id === lit ? 1 : 0;
        // Une fleur survolée se détache aussi parce que les autres baissent.
        flower.toAwake = flower.id === lit ? 1 : awake ? Number(awake(flower.id)) : lit ? 0.5 : 1;
      }
    },
    ease: (dt) => {
      const k = 1 - Math.exp(-dt / 0.14);
      let moving = false;
      for (const flower of planted) {
        const a = flower.toNow - flower.now;
        const b = flower.toAwake - flower.awake;
        if (Math.abs(a) + Math.abs(b) < 0.002) continue;
        moving = true;
        flower.now += a * k;
        flower.awake += b * k;
      }
      if (moving) write();
      return moving;
    },
    dispose: () => {
      for (const part of parts) {
        part.geometry.dispose();
        part.material.dispose();
        part.dispose();
      }
    },
  };
}
