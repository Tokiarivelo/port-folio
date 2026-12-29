/**
 * La pousse du bois. Le modèle ne donne que l'arbre adulte ; ici on retrouve son squelette, puis on calcule l'arbre plus jeune.
 * Chaque segment s'allonge à partir de son parent et emporte tout ce qu'il porte : les bouts avancent, le tronc épaissit derrière eux,
 * et les feuilles voyagent au bout des rameaux. À tout instant, c'est un petit arbre entier, pas un morceau du grand.
 * Pur : ni three, ni DOM.
 */
import { atOnce } from './pace';
import { clamp01, curve, smooth } from './timeline';

export interface Skeleton {
  readonly count: number;
  /** Un parent précède toujours ses enfants. -1 au pied. */
  readonly parent: Int32Array;
  /** Position adulte (x, y, z) de chaque nœud, en mètres. */
  readonly rest: Float32Array;
  /** Instant de pousse, 0 au pied, 1 au bout de chaque rameau. */
  readonly grow: Float32Array;
  /** 1 pour une racine : elle court au sol, elle ne se redresse pas vers la lumière. */
  readonly root: Uint8Array;
  /** Hauteur du sol au pied. */
  readonly foot: number;
  /** Retard de chaque branche sur la première sortie : un bourgeon s'ouvre après l'autre, jamais tous ensemble. */
  readonly late: Float32Array;
  /** Nœud de chaque point donné à `buildSkeleton`, dans l'ordre. */
  readonly nodeOf: Uint32Array;
  /** Les nœuds du tronc, du pied à sa fourche : la ligne que suit la tige de la plantule. */
  readonly leader: readonly number[];
  /** Longueur adulte de cette ligne, en mètres. */
  readonly trunk: number;
}

/** Points d'axe : x, y, z, instant de pousse, longueur depuis le pied, puis le sens de la pousse (x, y, z). */
export type AxisPoints = Float32Array;
export const AXIS_WIDTH = 8;
/** Deux points d'axe plus proches que cela sont le même nœud. */
const MERGE = 0.14;
const CELL = 0.5;
/** Écart de longueur au-delà duquel un voisin appartient à une autre branche. */
const SAME = 0.45;
/** Longueur depuis le pied sous laquelle un point sans parent est un départ. */
const START = 0.5;

const pack = (x: number, y: number, z: number): number => ((x + 128) & 255) | (((y + 128) & 255) << 8) | (((z + 128) & 255) << 16);

/** Grille d'accès : les nœuds rangés par cellule, pour trouver ses voisins sans les parcourir tous. */
class Grid {
  private readonly cells = new Map<number, number[]>();
  constructor(private readonly size: number) {}
  add(x: number, y: number, z: number, id: number): void {
    const key = pack(Math.floor(x / this.size), Math.floor(y / this.size), Math.floor(z / this.size));
    const cell = this.cells.get(key);
    if (cell) cell.push(id);
    else this.cells.set(key, [id]);
  }
  near(x: number, y: number, z: number, reach: number, visit: (id: number) => void): void {
    const a = Math.floor(x / this.size);
    const b = Math.floor(y / this.size);
    const c = Math.floor(z / this.size);
    for (let i = -reach; i <= reach; i += 1) for (let j = -reach; j <= reach; j += 1) for (let k = -reach; k <= reach; k += 1) {
      const cell = this.cells.get(pack(a + i, b + j, c + k));
      if (cell) for (let n = 0; n < cell.length; n += 1) visit(cell[n]!);
    }
  }
}

/** `Math.hypot` se protège de débordements impossibles ici, et coûte dix fois plus : il se compte en centaines de milliers d'appels. */
const far = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);

/** Retrouve les nœuds et leurs parents : le long d'une branche, la distance entre deux nœuds égale l'écart de leurs longueurs. */
export const buildSkeleton = (points: AxisPoints, foot: number): Skeleton => atOnce(skeletonSteps(points, foot));

/** Le même travail, en étapes d'une fraction de milliseconde. */
export function* skeletonSteps(points: AxisPoints, foot: number): Generator<void, Skeleton> {
  const total = points.length / AXIS_WIDTH;
  const merge = new Grid(MERGE);
  const nodes: number[] = []; // x, y, z, pousse, longueur
  const source: number[] = []; // un point de chaque nœud, pour son sens de pousse
  const raw = new Uint32Array(total);
  for (let i = 0; i < total; i += 1) {
    if (i % 512 === 511) yield;
    const from = i * AXIS_WIDTH;
    const x = points[from]!;
    const y = points[from + 1]!;
    const z = points[from + 2]!;
    const along = points[from + 4]!;
    let found = -1;
    let best = MERGE;
    merge.near(x, y, z, 1, (id) => {
      const d = far(nodes[id * 5]! - x, nodes[id * 5 + 1]! - y, nodes[id * 5 + 2]! - z);
      if (d >= best || Math.abs(nodes[id * 5 + 4]! - along) >= 0.3) return;
      best = d;
      found = id;
    });
    if (found < 0) {
      found = nodes.length / 5;
      nodes.push(x, y, z, points[from + 3]!, along);
      source.push(i);
      merge.add(x, y, z, found);
    }
    raw[i] = found;
  }

  const count = nodes.length / 5;
  const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => nodes[a * 5 + 4]! - nodes[b * 5 + 4]!);
  const rank = new Uint32Array(count);
  order.forEach((id, slot) => { rank[id] = slot; });
  const parent = new Int32Array(count).fill(-1);
  const rest = new Float32Array(count * 3);
  const grow = new Float32Array(count);
  const root = new Uint8Array(count);
  const placed = new Grid(CELL);
  for (let slot = 0; slot < count; slot += 1) {
    if (slot % 64 === 63) yield;
    const id = order[slot]!;
    const [x, y, z, g, along] = nodes.slice(id * 5, id * 5 + 5) as [number, number, number, number, number];
    rest.set([x, y, z], slot * 3);
    grow[slot] = g;
    const [fx, fy, fz] = [5, 6, 7].map((k) => points[source[id]! * AXIS_WIDTH + k]!) as [number, number, number];
    let best = Infinity;
    // D'abord tout près, puis plus loin.
    for (let reach = 1; reach <= (along < START ? 1 : 3) && best === Infinity; reach += 1) {
      placed.near(x, y, z, reach, (other) => {
        const dx = x - rest[other * 3]!;
        const dy = y - rest[other * 3 + 1]!;
        const dz = z - rest[other * 3 + 2]!;
        const d = far(dx, dy, dz);
        // Un parent est derrière soi : sans cela, le tronc qui monte s'accroche à une racine qui descend.
        if (dx * fx + dy * fy + dz * fz < 0.3 * d - 0.05) return;
        if (root[other] === 1 && fy > 0.35 && y > foot + 0.8) return; // une racine ne monte pas : c'est le tronc
        const off = Math.abs(along - nodes[order[other]! * 5 + 4]! - d);
        const cost = d + off * 3;
        if (off > SAME * reach || cost >= best) return;
        best = cost;
        parent[slot] = other;
      });
    }
    // Rien de cohérent : un départ (le tronc, ou une racine qui se détache de lui), sinon le nœud le plus proche de la même famille.
    const low = Number(y < foot + 1 && fy < 0.2);
    if (parent[slot]! < 0 && along >= START) {
      for (let other = 0; other < slot; other += 1) {
        const d = far(rest[other * 3]! - x, rest[other * 3 + 1]! - y, rest[other * 3 + 2]! - z);
        if (root[other] === low && d < best) [best, parent[slot]] = [d, other];
      }
    }
    // Les racines partent du haut du tronc et redescendent ; le tronc, lui, part du sol.
    root[slot] = parent[slot]! < 0 ? Number(y > foot + 1) : root[parent[slot]!]!;
    placed.add(x, y, z, slot);
  }
  const line = leaderOf(count, parent, rest, grow, root);
  return { count, parent, rest, grow, root, foot, nodeOf: raw.map((id) => rank[id]!), ...line, late: lateness(count, parent, line.leader) };
}

/** Le tronc n'attend pas ; à chaque fourche, une branche continue et les autres partent un peu plus tard. */
function lateness(count: number, parent: Int32Array, leader: readonly number[]): Float32Array {
  const late = new Float32Array(count);
  const main = new Set(leader);
  const continued = new Uint8Array(count);
  for (let i = 0; i < count; i += 1) {
    const p = parent[i]!;
    if (main.has(i)) {
      if (p >= 0) continued[p] = 1;
      continue;
    }
    const first = p >= 0 && !continued[p] && !(main.has(p) && p !== leader[leader.length - 1]);
    if (first) continued[p] = 1;
    const draw = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    late[i] = Math.min(0.34, (p < 0 ? 0 : late[p]!) + (first ? 0 : 0.05 + 0.16 * Math.abs(draw)));
  }
  return late;
}

/** Le tronc : on part du nœud le plus haut avant la fourche, et on redescend de parent en parent. */
function leaderOf(count: number, parent: Int32Array, rest: Float32Array, grow: Float32Array, root: Uint8Array): Pick<Skeleton, 'leader' | 'trunk'> {
  let tip = -1;
  for (let i = 0; i < count; i += 1) if (root[i] === 0 && grow[i]! < (FORK[0] + FORK[1]) / 2 && (tip < 0 || rest[i * 3 + 1]! > rest[tip * 3 + 1]!)) tip = i;
  const leader: number[] = [];
  let trunk = 0;
  for (let i = tip; i >= 0; i = parent[i]!) {
    leader.unshift(i);
    const p = parent[i]!;
    if (p >= 0) trunk += Math.hypot(rest[i * 3]! - rest[p * 3]!, rest[i * 3 + 1]! - rest[p * 3 + 1]!, rest[i * 3 + 2]! - rest[p * 3 + 2]!);
  }
  return { leader, trunk };
}

/** Taille de l'arbre (part de l'adulte) selon l'âge : une plante double, double encore, puis ralentit. */
const SIZE = [[0, 0.10], [0.12, 0.165], [0.32, 0.29], [0.55, 0.53], [0.78, 0.82], [1, 1]] as const;
export const sizeAt = (age: number): number => curve(SIZE, age);

/** Le tronc est la tige de la plantule : à l'âge 0 il a déjà sa longueur, en mètres, sans une branche. */
export const WHIP = 2.4;
/** Instants de pousse entre lesquels on passe du tronc à ses branches. */
const FORK = [0.18, 0.32] as const;
/** Part de l'arbre déjà ramifiée : les bourgeons s'ouvrent bien avant que le bois ait sa taille. */
const FRONT_SOFT = 0.34;
/** Le bois naît dans la tige verte de la plantule : sans épaisseur au premier instant. */
const BIRTH = 0.09;
/** Âges entre lesquels les premières grappes sortent, une à une : avant, la plante porte encore les feuilles de la plantule. */
const LEAFING = [0.015, 0.16] as const;
/** Jusqu'où la pousse est arrivée, en instant de pousse : d'abord le tronc seul, puis les branches sortent de son bourgeon. */
const REACH = [[0, 0.30], [0.05, 0.42], [0.2, 0.92], [0.8, 1 + FRONT_SOFT]] as const;
const front = (age: number): number => curve(REACH, age);

/** Les branches que suit le récit : elles poussent à leur heure, pas à celle de l'arbre. */
export interface Shoots {
  /** Branche de chaque nœud, -1 pour les autres. */
  readonly limb: Int8Array;
  /** Place du nœud le long de sa branche, 0 au tronc, 1 au bout. */
  readonly along: Float32Array;
  /** 1 : le nœud n'existe pas avant son heure. 0 : la branche passe par lui, mais d'autres aussi ; il peut être sorti plus tôt. */
  readonly own: Uint8Array;
}

/** Longueur propre à une branche suivie, en mètres : ce qu'on voit sortir du bourgeon. */
const OWN = 4;
/** Part de la branche en train de s'ouvrir à la fois. */
const UNFOLD = 0.3;

/** `ends` : le nœud au bout de chaque branche suivie, dans l'ordre du récit. */
export function shootsOf({ count, parent, rest, leader }: Skeleton, ends: readonly number[]): Shoots {
  const limb = new Int8Array(count).fill(-1);
  const along = new Float32Array(count);
  const own = new Uint8Array(count);
  const used = new Uint8Array(count);
  const trunk = new Set(leader);
  const step = (i: number): number => { const p = parent[i]!; return p < 0 ? 0 : far(rest[i * 3]! - rest[p * 3]!, rest[i * 3 + 1]! - rest[p * 3 + 1]!, rest[i * 3 + 2]! - rest[p * 3 + 2]!); };
  const climb = (end: number, visit: (node: number, left: number) => void): number => {
    let left = 0;
    for (let i = end; i >= 0 && !trunk.has(i); i = parent[i]!) {
      visit(i, left);
      left += step(i);
    }
    return Math.max(left, 0.1);
  };
  const long = ends.map((end) => climb(end, (i) => { used[i]! += 1; }));
  ends.forEach((end, k) => climb(end, (i, left) => {
    if (limb[i]! >= 0) return;
    limb[i] = k;
    along[i] = 1 - left / long[k]!;
    own[i] = Number(used[i] === 1 && left < OWN);
  }));
  // Ce que la branche porte sort avec elle.
  for (let i = 0; i < count; i += 1) {
    const p = parent[i]!;
    if (limb[i]! >= 0 || p < 0 || !own[p]) continue;
    limb[i] = limb[p]!;
    along[i] = Math.min(1, along[p]! + step(i) / long[limb[p]!]!);
    own[i] = 1;
  }
  return { limb, along, own };
}

/** Un arbre à un âge donné, rangé comme la texture que lit le shader : quatre nombres par nœud dans chaque tableau. */
export interface Pose {
  readonly data: Float32Array;
  /** x, y, z du nœud à cet âge, et part de l'épaisseur adulte. */
  readonly at: Float32Array;
  /** x, y, z du nœud adulte, et allongement du bois autour de lui (0 = encore dans le bourgeon). */
  readonly rest: Float32Array;
}

export function createPose({ count, rest }: Skeleton, room = count): Pose {
  const data = new Float32Array(room * 8);
  const pose = { data, at: data.subarray(0, room * 4), rest: data.subarray(room * 4) };
  for (let i = 0; i < count; i += 1) for (let k = 0; k < 3; k += 1) pose.rest[i * 4 + k] = rest[i * 3 + k]!;
  return pose;
}

/** Côté d'une cellule de recherche, en mètres : quelques nœuds chacune dans la couronne. */
const SEEK = 1;

/**
 * Trouve le nœud qui porte un point (une grappe de feuilles) : le plus proche, du même âge que lui.
 * On cherche par coquilles de cellules, de plus en plus loin, et l'on s'arrête quand la distance seule dépasse déjà le meilleur coût.
 */
export function carriers({ count, rest, grow, root }: Skeleton): (x: number, y: number, z: number, born: number) => number {
  const cells = new Map<number, number[]>();
  const cell = (v: number): number => Math.floor(v / SEEK);
  let widest = 0;
  for (let i = 0; i < count; i += 1) {
    if (root[i] === 1) continue;
    const [a, b, c] = [cell(rest[i * 3]!), cell(rest[i * 3 + 1]!), cell(rest[i * 3 + 2]!)];
    widest = Math.max(widest, Math.abs(a) + 1, Math.abs(b) + 1, Math.abs(c) + 1);
    const known = cells.get(pack(a, b, c));
    if (known) known.push(i);
    else cells.set(pack(a, b, c), [i]);
  }
  return (x, y, z, born) => {
    let best = Infinity;
    let found = 0;
    const a = cell(x);
    const b = cell(y);
    const c = cell(z);
    const end = widest + Math.max(Math.abs(a), Math.abs(b), Math.abs(c));
    for (let shell = 0; shell <= end && (shell - 1) * SEEK <= best; shell += 1) {
      for (let i = -shell; i <= shell; i += 1) for (let j = -shell; j <= shell; j += 1) {
        const step = Math.abs(i) === shell || Math.abs(j) === shell ? 1 : Math.max(1, shell * 2); // seulement la surface du cube
        for (let k = -shell; k <= shell; k += step) {
          const known = cells.get(pack(a + i, b + j, c + k));
          if (!known) continue;
          for (let n = 0; n < known.length; n += 1) {
            const id = known[n]!;
            const cost = far(rest[id * 3]! - x, rest[id * 3 + 1]! - y, rest[id * 3 + 2]! - z) + Math.abs(grow[id]! - born) * 1.5;
            if (cost > best || (cost === best && id > found)) continue;
            best = cost;
            found = id;
          }
        }
      }
    }
    return found;
  };
}

/**
 * Place chaque nœud pour cet âge (0 : la plantule vient de se lignifier ; 1 : l'arbre adulte, exactement celui du modèle).
 * `shoots`, `out` : les branches suivies, et de combien chacune est sortie.
 * Une jeune tige file droit vers la lumière ; ses branches s'ouvrent et retombent en prenant du poids.
 */
export function poseAt({ count, parent, rest, grow, root, foot, trunk, late }: Skeleton, age: number, pose: Pose, shoots?: Shoots, out?: readonly number[]): void {
  const u = clamp01(age);
  const size = sizeAt(u);
  const reached = front(u);
  const rising = 0.93 * (1 - smooth(u / 0.92)) ** 0.8;
  const spread = size ** 1.4;
  const buried = 0.14 * (1 - u) ** 4; // de jeunes racines sont sous terre ; elles affleurent avec l'âge
  const born = smooth(u / BIRTH);
  // Le tronc ne repart pas de rien : il a la longueur de la tige, puis gagne le reste.
  const whip = Math.min(1, WHIP / trunk);
  const stretch = u >= 1 ? 1 : whip + (1 - whip) * ((size - SIZE[0][1]) / (1 - SIZE[0][1])) ** 0.55;
  const waiting = 1 - smooth(u / 0.7);
  const soft = 0.12 + (FRONT_SOFT - 0.12) * smooth(u / 0.3);
  const { at, rest: held } = pose;
  for (let i = 0; i < count; i += 1) {
    const g = grow[i]!;
    const p = parent[i]!;
    const bough = smooth((g - FORK[0]) / (FORK[1] - FORK[0])); // 0 sur le tronc, 1 sur une branche
    let open = u >= 1 ? 1 : smooth((reached - g - late[i]! * waiting * bough) / soft);
    let bud = 0.10;
    if (shoots && out && u < 1 && shoots.limb[i]! >= 0) {
      const drawn = smooth((out[shoots.limb[i]!]! * (1 + UNFOLD) - shoots.along[i]!) / UNFOLD);
      open = shoots.own[i] ? drawn : Math.max(open, drawn);
      if (shoots.own[i]) bud = 0.10 * drawn; // ni bois ni feuille avant son heure
    }
    at[i * 4 + 3] = u >= 1 ? 1 : size ** 1.6 * (bud + 0.94 * open) * born;
    if (root[i] === 1 || p < 0) {
      // Les racines gardent leur dessin et s'étendent autour du pied : elles restent posées au sol.
      held[i * 4 + 3] = spread;
      at[i * 4] = rest[i * 3]! * spread;
      at[i * 4 + 1] = foot + (rest[i * 3 + 1]! - foot) * spread - buried;
      at[i * 4 + 2] = rest[i * 3 + 2]! * spread;
      continue;
    }
    // Le tronc gagne d'abord en hauteur, la couronne s'étale ensuite.
    const long = u >= 1 ? 1 : (stretch + (size ** (0.62 + 0.30 * g) - stretch) * bough) * open;
    held[i * 4 + 3] = long;
    let x = rest[i * 3]! - rest[p * 3]!;
    let y = rest[i * 3 + 1]! - rest[p * 3 + 1]!;
    let z = rest[i * 3 + 2]! - rest[p * 3 + 2]!;
    if (rising > 0) {
      const length = far(x, y, z);
      const lean = rising * (1 - 0.55 * bough); // la tige file droit, une branche s'écarte dès sa sortie
      x *= 1 - lean;
      y = y * (1 - lean) + length * lean;
      z *= 1 - lean;
      const scale = length / Math.max(1e-6, far(x, y, z));
      x *= scale;
      y *= scale;
      z *= scale;
    }
    at[i * 4] = at[p * 4]! + x * long;
    at[i * 4 + 1] = at[p * 4 + 1]! + y * long;
    at[i * 4 + 2] = at[p * 4 + 2]! + z * long;
  }
}

/** Le feuillage à cet âge : part des grappes sorties, et taille de chacune. */
export const leavesAt = (age: number): { readonly share: number; readonly size: number } => {
  const size = sizeAt(clamp01(age));
  return age >= 1 ? { share: 1, size: 1 } : { share: size ** 1.15 * smooth((age - LEAFING[0]) / (LEAFING[1] - LEAFING[0])), size: size ** 0.62 };
};
