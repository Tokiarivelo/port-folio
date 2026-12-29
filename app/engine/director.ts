/**
 * La mise en scène du film d'ouverture : quelles branches suivre, où elles passent à chaque instant, et d'où les regarder. Le trajet de la
 * caméra se choisit une fois par arbre, avant de raconter ; ensuite, tout ne dépend que de l'heure du récit.
 */
import { Vector3 } from 'three';
import { AXIS, viewOf, type Blocker } from './camera';
import { chasePoint, choosePlan, createRoad, type Road, type Spot, type Station } from './chase';
import { sizeAt } from './growth';
import { headAt, sceneAt, STOPS, stopAt } from './timeline';
import type { Bones } from './views/bones';
import type { FlowersView } from './views/flowers';

/** Ce que la mise en scène demande à l'arbre. */
export type Actor = Pick<Bones, 'follow' | 'reach' | 'road' | 'timber'> & { grow(value: number, leafage?: number, heads?: readonly number[]): void };

/** Recul devant une fleur : assez pour voir la branche qui la porte. Derrière le bout qui pousse, en mètres. */
const FACE = 6.3;
const CHASE = 5.4;
/** Le film présente chaque fleur de face. */
const FRONTAL = 1.1;
/** Et l'on dérive devant elle, en radians de part et d'autre (`DRIFT`, chase.ts). */
const SWAY = 0.1;

export interface Director {
  readonly stations: readonly Station[];
  readonly roads: readonly Road[];
  /** Avancée du bout sur chaque route, de 0 à 1 ; négatif : ce qui la porte sort encore. */
  readonly heads: readonly number[];
  /** Ce qui porte chaque fleur : vers où elle regarde, et de combien elle se tient au-dessus de son rameau. */
  readonly shots: readonly { readonly facing: Vector3; readonly lift: number }[];
  /** Le trajet est choisi. */
  readonly ready: boolean;
  /** Choisit le trajet, une branche après l'autre : devant chaque fleur d'abord, puis par où la rejoindre. */
  scout(trunk: Actor, anchors: FlowersView['anchors'], wide: (time: number) => Readonly<Spot>, floor: (x: number, z: number) => number): Generator<void>;
  /** Pose l'arbre à cet instant et trace toutes les routes. */
  lay(trunk: Actor, time: number): void;
  /** L'arbre a changé. */
  forget(): void;
}

const clamp = (x: number): number => Math.min(1, Math.max(-1, x));

export function createDirector(): Director {
  const stations: Station[] = Array.from({ length: STOPS }, () => ({
    head: new Vector3(), flower: new Vector3(), scale: 1, plan: { chaseYaw: 0, chasePitch: 0.3, chaseFar: CHASE, faceYaw: 0, facePitch: 0.1, faceFar: FACE, side: 1 },
  }));
  const roads = Array.from({ length: STOPS }, createRoad);
  const heads = new Array<number>(STOPS).fill(1);
  const shots: { facing: Vector3; lift: number }[] = [];
  let ready = false;

  function lay(trunk: Actor, time: number, last = STOPS - 1): void {
    const { growth, leafage } = sceneAt(time);
    for (let k = 0; k < STOPS; k += 1) heads[k] = trunk.reach(k, headAt(k, time));
    trunk.grow(growth, leafage, heads);
    const scale = sizeAt(growth) ** 0.6;
    for (let k = 0; k <= last && k < shots.length; k += 1) {
      const { facing, lift } = shots[k]!;
      const station = stations[k]!;
      trunk.road(k, facing, lift * scale, roads[k]!);
      station.scale = scale;
      station.flower.copy(roads[k]!.to);
      chasePoint(roads[k]!, heads[k]!, station.head);
    }
  }

  return {
    stations,
    roads,
    heads,
    shots,
    get ready() { return ready; },
    * scout(trunk, anchors, wide, floor) {
      ready = false;
      const route = anchors.filter(({ stop }) => stop !== undefined).sort((a, b) => a.stop! - b.stop!);
      trunk.follow(route.map(({ socket }) => socket));
      shots.splice(0, shots.length, ...route.map(({ out, lift }) => ({ facing: out, lift })));
      for (let k = 0; k < route.length; k += 1) {
        const { out, size } = route[k]!;
        const faceFar = FACE * (0.6 + 0.55 * size);
        lay(trunk, stopAt(k) + 6.6, k); // la branche suivante est déjà sortie un peu : elle ne doit pas passer devant
        const after = trunk.timber();
        // Le feuillage est clairsemé pendant le film : seul le bois peut passer devant l'œil.
        const { flower: { x, y, z }, scale } = stations[k]!;
        const pose = viewOf([x, y, z], [out.x, out.y, out.z], after.map(([a, b, c, wide]): Blocker => [a, b, c, wide + (wide > 0.025 * scale ? 0.42 : 0.3) * scale]), faceFar * scale, FRONTAL, SWAY);
        const dx = AXIS.x + Math.sin(pose.yaw) * pose.reach - x;
        const dz = AXIS.z + Math.cos(pose.yaw) * pose.reach - z;
        // La branche vient du tronc : l'autre côté de l'image est vide, la légende y va.
        const side = (AXIS.x - x) * dz - (AXIS.z - z) * dx > 0 ? -1 : 1;
        stations[k]!.plan = { chaseYaw: 0, chasePitch: 0.3, chaseFar: CHASE, faceYaw: Math.atan2(dx, dz), facePitch: Math.asin(clamp((pose.height - y) / (faceFar * scale))), faceFar, side };
        lay(trunk, stopAt(k) + 2.8, k);
        const wood = trunk.timber();
        trunk.grow(1); // on rend la main entre deux essais : l'arbre à l'écran reste le bon
        yield* choosePlan(k, stations, roads[k]!, wide, (head) => trunk.reach(k, head), wood, floor);
      }
      ready = shots.length > 0;
    },
    lay: (trunk, time) => lay(trunk, time),
    forget: () => {
      ready = false;
      shots.length = 0;
    },
  };
}
