/**
 * Le moteur : possède le renderer, la boucle et les vues. La page ne connaît que `openWorld` (remote.ts) et l'interface `World`.
 * Il ne touche jamais au DOM : il tourne dans un worker, ou dans la page si le navigateur ne sait pas faire.
 */
import {
  Color, CustomToneMapping, DepthTexture, DirectionalLight, LessEqualCompare, LinearFilter, Object3D, PCFShadowMap, PerspectiveCamera, PMREMGenerator, RedFormat, Scene, SRGBColorSpace,
  UnsignedIntType, Vector3, WebGLRenderer, WebGLRenderTarget, type Layers,
} from 'three';
import { AMBIENT, bakeSky, CALM, loadClouds, MOOD, MOON_DIR, SKYLIGHT } from './air';
import { bakeBark, loadBark } from './bark';
import { AXIS, besideText, CameraRig, filmShift, fovOf, LEAF_RADIUS, overviewReach, portrait, standBack, subjectShift, WOOD_RADIUS, type Blocker, type Pose } from './camera';
import { along, createSpot, createTake, eyeOf, takeAt, type Spot } from './chase';
import { createDirector } from './director';
import { sizeAt } from './growth';
import { groundHeight, WORLD_SEED } from './island';
import type { LookId } from './choices';
import { lookOf } from './looks';
import { atOnce, breathe, spread } from './pace';
import { blankCanvas } from './pixels';
import type { Post } from './post';
import { allowsHigh, FrameGovernor, lighter, pixelRatioFor, TIER_SETTINGS, tierForDevice, type Load, type Tier, type TierSettings } from './quality';
import { captioned, easePace, leapAt, nextPhase, paceAt, raysAt, sceneAt, smooth, sprigsAt, stopAt, STOP_SECONDS, STOPS, STORY_END, type Phase, type PhaseEvent, type StoryFrame } from './timeline';
import { createFlowers, type FlowerSeed, type FlowersView } from './views/flowers';
import { INK_AND_GOLD, loadFilm } from './film';
import { CAUSTICS, LAKE } from './shallows';
import { createFireflies, createGlow, createGrass, createMist, type FirefliesView, type MistView } from './views/life';
import { createRays, raysThrough, type RaysView } from './views/rays';
import { createRuins } from './views/ruins';
import { createUndergrowth, type UndergrowthView } from './views/undergrowth';
import { createSeed, SEED_AT } from './views/seed';
import { createLand, type LandView } from './views/land';
import { prepareBones } from './views/bones';
import { createSprigs, type SprigsView } from './views/sprig';
import { createSprout, type SproutView } from './views/sprout';
import { createSky } from './views/sky';
import { createTrail, TRAIL, TRAILS, type TrailView } from './views/trail';
import { createTree, leafCentres, loadTree, type TreeModel, type TreeView } from './views/tree';
import { MIRROR_ONLY, NOT_MIRRORED, type View } from './views/view';
import { createWater, type WaterView } from './views/water';
import type { Viewport } from './viewport';
import { createWonders } from './views/wonders';

/** Où en est le film, pour la page : elle s'efface, puis écrit la légende de la fleur qui s'ouvre. */
export interface Cue {
  /** Branche suivie, ou -1 hors du film. */
  readonly stop: number;
  /** La fleur est ouverte : sa légende peut s'écrire. */
  readonly shown: boolean;
  /** Côté libre de l'image : 1 à droite, -1 à gauche. */
  readonly side: number;
}

export interface WorldOptions {
  /** Choix du visiteur : jamais corrigé par le gouverneur. */
  readonly tier: Tier | null;
  readonly still: boolean;
  /** Heure figée, pour les images de contrôle. */
  readonly at?: number;
  /** Caméra figée (position, puis point regardé), pour les plans de contrôle. */
  readonly eye?: readonly number[];
  readonly viewport: Viewport;
  readonly cloudsUrl: string;
  /** Début de l'adresse des modèles d'arbre ; le nom du fichier vient à la suite. */
  readonly treesUrl: string;
  readonly barkUrl: string;
  readonly look: LookId;
  readonly flowers: readonly FlowerSeed[];
  /** Raconter la croissance depuis le début, ou figer cet instant du récit (images de contrôle). Absent : l'arbre est déjà grand. */
  readonly story?: 'play' | number;
  readonly focus?: string | null;
  /** Avancement réel du chargement, de 0 à 1, sans jamais reculer. */
  readonly onProgress?: (share: number) => void;
  readonly onTier?: (tier: Tier) => void;
  readonly onPhase?: (phase: Phase) => void;
  readonly onCue?: (cue: Cue) => void;
  /** Où se tient à l'écran la fleur allumée, ou celle qui invite ; rien quand il n'y en a pas. */
  readonly onSpot?: (spot: Pointed | null) => void;
  /** L'instant du récit, à chaque image tant qu'il avance. */
  readonly onStory?: (time: number) => void;
  /** Après chaque image dessinée. */
  readonly onFrame?: () => void;
}

/** Une fleur à l'écran, en pixels depuis le coin du décor. `asked` : le visiteur la montre ; sinon, c'est elle qui invite. `reached` : la caméra est arrivée devant elle. */
export interface Pointed { readonly id: string; readonly x: number; readonly y: number; readonly asked: boolean; readonly reached: boolean }

export interface WorldStats {
  readonly tier: Tier;
  readonly scale: number;
  /** L'arbre est là ; sinon la graine attend. */
  readonly tree: boolean;
  readonly calls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly frameMs: number;
  /** Part de cette durée passée dans notre calcul ; le reste attend la carte graphique ou l'écran. */
  readonly workMs: number;
  /** Version de l'arbre à l'écran. */
  readonly look: LookId;
  /** Taille réellement dessinée, et la carte qui la dessine. */
  readonly width: number;
  readonly height: number;
  readonly card: string;
  /** Le moteur tourne hors du fil de la page. */
  readonly apart: boolean;
}

export interface World {
  /** `scale` : part de la résolution du palier. Résolue quand le nouveau palier est à l'écran. */
  setTier(tier: Tier, scale?: number): Promise<void>;
  setStill(still: boolean): void;
  /** Change de version : autre arbre, autre ciel. Résolue quand la nouvelle est à l'écran. */
  setLook(look: LookId): Promise<void>;
  /** Récit de la croissance. Sans effet si l'état ne s'y prête pas. */
  tell(event: 'pause' | 'resume' | 'skip' | 'replay'): void;
  /** Fige le récit à cet instant, en secondes (images de contrôle). */
  tellAt(second: number): Promise<void>;
  /** Tourner (radians), monter (mètres), approcher (facteur). */
  orbit(yaw: number, rise: number, zoom?: number): void;
  /** La caméra plonge vers une fleur, ou revient d'où elle est partie. */
  focus(id: string | null): void;
  /** Allume une fleur ; `category` met les autres catégories en veille. */
  light(id: string | null, category?: string | null): void;
  /** Dans la vue d'ensemble, des fleurs bien en vue s'ouvrent à tour de rôle pour inviter le visiteur. */
  beckon(on: boolean): void;
  /** La page a effacé ses textes : l'image entière est à l'arbre, et `onSpot` suit aussi la fleur approchée. */
  widen(on: boolean): void;
  /** La fleur visible sous ce point (pixels depuis le coin du décor), ou la plus proche de lui, jusqu'à `REACH` pixels. */
  pick(x: number, y: number): Promise<string | null>;
  /** Regard de -1 à 1 : le décor se décale à peine, pour donner la profondeur. */
  look(x: number, y: number): void;
  /** La page a changé de taille, s'est cachée ou revient. */
  view(viewport: Viewport): void;
  /**
   * Durées des images dessinées pendant ce temps, trois au moins : la page ne peut pas les compter, elle a sa propre cadence.
   * Décor immobile : rend une liste vide, une fois sa dernière image à l'écran.
   */
  record(ms: number): Promise<number[]>;
  stats(): WorldStats;
  dispose(): void;
}

/** Un instant bien composé, pour qui arrive en mouvement réduit. */
const STILL_AT = 12;
/** La noix posée, intacte : ce qu'on montre si l'arbre ne se charge pas. */
const WAITING = 2.3;
/** La fleur la plus proche du curseur ou du doigt répond jusqu’à cette distance, en pixels : on vise une lueur, pas le bord d’un pétale. */
const REACH = 46;
const SKIP_MS = 600;
/** Le récit attend l'arbre ici, la plantule bien ouverte, si le téléchargement n'est pas fini : le bois commence à 6,9 s (timeline.ts). */
const HOLD_AT = 6.6;
/** Le ciel qui éclaire est flou : toutes nos matières sont rugueuses. À la taille du ciel visible, il pèserait 64 Mo de plus. */
const AMBIENT_SIZE = 256;
/** Part de chaque étape dans le chargement : les fichiers, l'arbre surtout, puis le montage et les shaders. */
const SHARE = { sky: 0.06, bark: 0.04, tree: 0.62, scene: 0.10 } as const;

/**
 * Images confiées à la carte sans attendre la première. Sans borne, une machine lente en empile dix, puis se fige une seconde entière ;
 * passé `PATIENCE_MS`, on dessine quand même.
 */
const QUEUE = 3;
const PATIENCE_MS = 2000;

/** Clarté d'ensemble. Les lumières fortes sont tassées par la courbe de film : elles ne brûlent pas. */
const EXPOSURE = 1.14;

/** Ce que voit la caméra du reflet (views/water.ts). */
const MIRROR_LAYERS = new Object3D().layers;
MIRROR_LAYERS.enable(MIRROR_ONLY);

function nameOf(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

/** Le nom de la carte graphique, lu sur une toile jetée aussitôt. */
function cardName(): string {
  const gl = blankCanvas(1).getContext('webgl2') as WebGL2RenderingContext | null;
  if (!gl) return '';
  const name = nameOf(gl);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return name;
}

export async function createWorld(canvas: HTMLCanvasElement | OffscreenCanvas, options: WorldOptions): Promise<World> {
  let page = options.viewport;
  /** La page à laquelle l'image est ajustée : elle peut changer pendant un chantier. */
  let fitted: Viewport | null = null;
  const device = { coarsePointer: page.coarsePointer, cores: navigator.hardwareConcurrency || 4, memory: (navigator as { deviceMemory?: number }).deviceMemory };
  // Le palier `high` lisse ses bords dans sa propre image : un écran à quatre échantillons serait payé pour rien. Le nom de la carte ne se lit
  // que si le reste de la machine permet ce palier.
  const first = options.tier ?? (allowsHigh(device) ? tierForDevice({ ...device, renderer: cardName() }) : null);
  const sharpScreen = first !== 'high';
  // Toile opaque : le décor couvre tout. Transparente, elle laissait l'image d'attente percer au bord des feuilles, et le navigateur mélangeait les deux.
  const wanted = { alpha: false, antialias: sharpScreen, powerPreference: 'high-performance', stencil: false } as const;
  const renderer = new WebGLRenderer({ canvas, context: (canvas.getContext('webgl2', wanted) as WebGL2RenderingContext | null) ?? undefined, ...wanted });
  const gl = renderer.getContext() as WebGL2RenderingContext;
  renderer.outputColorSpace = SRGBColorSpace;
  loadFilm(INK_AND_GOLD);
  renderer.toneMapping = CustomToneMapping;
  renderer.toneMappingExposure = EXPOSURE;
  renderer.info.autoReset = false;

  /** L'arbre et son écorce. Sans eux, la graine reste : le décor n'est jamais vide. */
  const loadModel = (id: LookId, onShare?: (share: number) => void): Promise<TreeModel | null> => loadTree(options.treesUrl + lookOf(id).tree, onShare).catch((error: unknown) => {
    console.warn('Arbre indisponible, la graine reste.', error);
    return null;
  });
  let look = lookOf(options.look);
  /** Niveau de l'eau. */
  let lake = look.lake ?? 0;
  const done = { sky: 0, bark: 0, tree: 0, scene: 0 };
  const report = (step: keyof typeof SHARE, share: number): void => {
    done[step] = Math.max(done[step], share);
    options.onProgress?.(SHARE.sky * done.sky + SHARE.bark * done.bark + SHARE.tree * done.tree + SHARE.scene * done.scene);
  };
  const treeFile = loadModel(options.look, (share) => { if (!awaited) report('tree', share); });
  /** L'arbre est en route et le récit a commencé sans lui : la graine tombe pendant que le modèle se télécharge. */
  let awaited = options.story === 'play';
  if (awaited) report('tree', 1);
  /** Hors du film, l'arbre se télécharge pendant que tout le reste se monte et se compile ; rien ne se montre sans lui. */
  let arriving = awaited ? null : treeFile.finally(() => report('tree', 1));
  const [clouds, relief] = await Promise.all([
    loadClouds(options.cloudsUrl).finally(() => report('sky', 1)),
    loadBark(options.barkUrl).finally(() => report('bark', 1)),
  ]);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.3, 2000);
  camera.layers.enable(NOT_MIRRORED);
  const moonlight = new DirectionalLight(0xa9c8e8);
  // La carte d'ombre cadre l'arbre et ce que son ombre touche, entre lui et le visiteur.
  moonlight.target.position.set(0, 5, 2);
  moonlight.position.copy(MOON_DIR).multiplyScalar(40).add(moonlight.target.position);
  Object.assign(moonlight.shadow.camera, { left: -14, right: 14, top: 11, bottom: -10, near: 12, far: 76 });
  moonlight.shadow.normalBias = 0.05;
  moonlight.shadow.bias = -0.0006;
  moonlight.shadow.radius = 2.5;
  moonlight.shadow.camera.layers.set(MIRROR_ONLY); // la lune voit l'arbre léger, celui du reflet
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(moonlight, moonlight.target);

  const card = nameOf(gl);
  let load: Load = { tier: options.tier ?? tierForDevice({ ...device, renderer: card }), scale: 1 };
  let locked = options.tier !== null;
  let still = options.still;
  let views: View[] = [];
  let water: WaterView | null = null;
  /** La cible, pas seulement sa texture : c'est elle qu'il faut libérer. */
  let environment: WebGLRenderTarget | null = null;
  let releaseSky = (): void => {};
  let post: Post | null = null;
  let tree: TreeModel | null = null;
  let flowers: FlowersView | null = null;
  let sprigs: SprigsView | null = null;
  /** Ce qui suit le récit : reconstruit avec les vues, commandé par `tellStory`. */
  let grown: { land: LandView; tree: TreeView | null; seed: ReturnType<typeof createSeed>; sprout: SproutView; grass: ReturnType<typeof createGrass>; glow: ReturnType<typeof createGlow>; trail: TrailView; wonders: ReturnType<typeof createWonders>; undergrowth: UndergrowthView; rays: RaysView | null; mist: MistView | null } | null = null;
  let fireflies: FirefliesView | null = null;
  /** Ce qui attire les lucioles : la dernière fleur survolée ou choisie, et de combien, sans à-coup. */
  const lure = { at: new Vector3(), now: 0, to: 0 };
  /** Centres des grappes et points du bois : ce qui peut cacher une fleur. */
  let blockers: Blocker[] = [];
  /** Le bois seul : ce que l'œil contourne pendant une plongée. */
  let timber: Blocker[] = [];
  let bark: WebGLRenderTarget | null = null;
  let disposed = false;
  /** Numéro du dernier chantier demandé : un chantier dépassé s'arrête de lui-même. */
  let job = 0;
  let building = false;
  /** Des étapes de l'arbre se glissent entre les images : leur durée ne dit rien de la machine. */
  let grafting = false;

  const governor = new FrameGovernor();
  /** Un jalon par image confiée à la carte graphique et pas encore finie. */
  const sent: WebGLSync[] = [];
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };
  /** Heure du monde, en secondes. Elle n'avance que lorsqu'une image bouge : figer puis reprendre repart du même instant. */
  let clock = options.at ?? (still ? STILL_AT : 0);
  let last = 0;
  let frameMs = 0;
  let workMs = 0;
  let recording: { readonly from: number; readonly ms: number; readonly deltas: number[]; readonly done: (deltas: number[]) => void } | null = null;
  let raf = 0;

  /** La dernière image du récit est la première du visiteur : une seule pose, et l'œil ne saute pas entre les deux. */
  const end = sceneAt(STORY_END);
  const home: Pose = { yaw: end.turn, reach: end.distance, height: end.eyeY, lookX: end.lookX, lookY: end.lookY, lookZ: 0 };
  const rig = new CameraRig(home);
  let reach = 39;
  /** Recul devant une fleur, dans ce format d'écran. */
  let stand = standBack(page.width, page.height);
  /** 0 = vue d'ensemble, 1 = face à une fleur : décale l'image vers la partie libre de l'écran. */
  let near = 0;
  /** 1 = aucun texte à l'écran : le sujet se recentre. */
  let bare = 0;
  let toBare = 0;
  let framed = -1;
  let focused: string | null = null;
  /** La fleur approchée : le feuillage s'écarte devant elle, la mise au point y est, et il se referme sur elle quand on repart. */
  const gazed = new Vector3();
  /** D'une fleur à l'autre, `gazed` glisse avec la caméra ; d'un bond, l'écart du feuillage et le flou sautaient au départ. */
  const gazeFrom = new Vector3();
  const gazeTo = new Vector3();
  let lit: { id: string | null; category: string | null } = { id: null, category: null };
  let beckoning = false;

  let told = typeof options.story === 'number' ? options.story : null;
  let phase: Phase = 'loading';
  let storyTime = options.story === undefined || (!tree && !awaited) ? STORY_END : (told ?? 0);
  let frame: StoryFrame = sceneAt(storyTime);
  let shadowAt = -1;
  let skipTimer: ReturnType<typeof setTimeout> | undefined;
  /** La mise en scène du film : les branches, leurs routes, et par où passe la caméra. */
  const director = createDirector();
  const { stations, roads, heads, shots } = director;
  const wide = createSpot();
  const take = createTake();
  /** Ce que vise la caméra du film : le bout qui pousse, qui devient la fleur, puis la branche suivante. */
  const aim = new Vector3();
  const bend = new Vector3();
  const mote = new Vector3();
  const marker = new Vector3();
  const spot = new Vector3();
  const eyeLine = new Vector3();
  const said = { stop: -1, shown: false };
  /** Dernière place annoncée à la page. */
  let shownSpot: Pointed | null = null;
  /** Allure du récit : elle tombe à 0 en douceur quand il faut attendre l'arbre. */
  let pace = 1;
  /** Secondes de lecture de chaque légende, dans l'ordre du récit. */
  const readings: number[] = [];
  for (const { stop, reading } of options.flowers) if (stop !== undefined && reading) readings[stop] = reading;

  /** La toile n'a pas encore la taille voulue. */
  let unsized = false;

  /**
   * Changer la taille d'une toile l'efface. On ne le fait donc qu'au moment de dessiner dedans : fait plus tôt, l'écran devenait noir à chaque
   * changement de qualité, le temps que l'image suivante arrive.
   */
  function fit(): void {
    unsized = false;
    const { width, height } = page;
    const ratio = pixelRatioFor(load, width, height, page.ratio);
    renderer.setDrawingBufferSize(width, height, ratio);
    post?.composer.setPixelRatio(ratio);
    post?.composer.setSize(width, height);
    water?.resize(width, height);
  }

  function resize(): void {
    fitted = page;
    unsized = true;
    const { width, height } = page;
    camera.aspect = width / height;
    camera.fov = fovOf(camera.aspect);
    framed = -1;
    const wanted = overviewReach(camera.aspect) * (look.wide ?? 1);
    rig.orbit(0, 0, wanted / reach);
    if (!focused) rig.settle();
    reach = wanted;
    const back = standBack(width, height);
    rig.standOff(back / stand);
    stand = back;
    grown?.undergrowth.frame(wanted, !besideText(width, height));
  }

  const telling = (): boolean => phase !== 'exploring' || told !== null;

  /** Le texte occupe la gauche sur grand écran, le bas sur téléphone : le sujet se décale à l'opposé, un peu plus face à une fleur. */
  function compose(): void {
    const aside = telling() ? frame.aside : 0;
    const side = telling() ? take.side : 0;
    const key = near + aside * 10 + side * 100 + bare * 1000;
    if (key === framed) return;
    framed = key;
    const { width, height } = page;
    const [x, y] = subjectShift(width, height, near, bare);
    const [filmX, filmY] = filmShift(width, height, side);
    camera.setViewOffset(width, height, width * (x + (filmX - x) * aside), height * (y + (filmY - y) * aside), width, height);
  }

  /** La vue large à cet instant du récit, comme une place autour de ce qu'elle regarde. */
  function wideAt({ distance, turn, eyeY, lookX, lookY }: StoryFrame, sway: number, lift: number, out: Spot): Spot {
    // Un écran étroit recule plus : la plantule tient dans n'importe quelle largeur, l'arbre non.
    const back = distance * (1 + (reach / 39 - 1) * smooth((distance - 10) / 20));
    const rise = eyeY + lift - lookY;
    out.x = lookX;
    out.y = lookY;
    out.z = 0;
    out.yaw = turn + sway;
    out.far = Math.hypot(back, rise);
    out.pitch = Math.asin(rise / out.far);
    return out;
  }

  /** Choisit le trajet du film. */
  function scout(trunk: TreeView, blossoms: FlowersView): Generator<void> {
    const around = createSpot();
    return director.scout(trunk, blossoms.anchors, (time) => wideAt(sceneAt(time), 0, 0, around), (x, z) => Math.max(lake, groundHeight(x, z)));
  }

  /** Les rayons : chaque traînée est une suite de points derrière la lumière, sur la branche, dans l'air d'une fleur à l'autre, ou sur la plantule. */
  function layTrails(age: number): void {
    if (!grown) return;
    const { trail, sprout } = grown;
    const told = storyTime < STORY_END;
    const now = Math.max(0, Math.floor((storyTime - stopAt(0)) / STOP_SECONDS));
    const ready = shots.length > 0 && age > 0;
    const scale = Math.max(0.42, sizeAt(age) ** 0.6);
    for (let k = now; k <= now + 1; k += 1) {
      const power = told && k < STOPS && (ready || k === 0) ? raysAt(k, storyTime) : 0;
      trail.light(k % TRAILS, power, scale);
      if (!power) continue;
      const step = (3.8 * scale) / (TRAIL - 1);
      const road = roads[k]!;
      const from = k ? stations[k - 1]!.flower : null;
      const leap = k ? leapAt(k, storyTime) : 1;
      const green = k ? 0 : 1 - smooth((frame.sprout - 4) / 1.2); // la plantule d'abord, le bois ensuite
      const hop = from ? from.distanceTo(aim.fromArray(road.points)) * 1.25 : 1;
      const head = leap < 1 ? (leap - 1) * hop : Math.max(0, heads[k]!) * road.length;
      for (let j = 0; j < TRAIL; j += 1) {
        const out = trail.points[(k % TRAILS) * TRAIL + j]!;
        const at = head - j * step;
        let wide = 0.03;
        if (green < 1) {
          if (at >= 0 || !from) wide = along(road, at / road.length, mote);
          else {
            // Un arc : elle s'élance de la fleur dans son sens, et arrive sur la branche dans le sien.
            const s = Math.max(0, 1 + at / hop);
            const u = 1 - s;
            along(road, 0.12, bend);
            along(road, 0, aim);
            bend.sub(aim).normalize().multiplyScalar(-0.35 * hop).add(aim);
            mote.copy(from).multiplyScalar(u ** 3).addScaledVector(from, 3 * u * u * s).addScaledVector(shots[k - 1]!.facing, 3 * u * u * s * 0.4 * hop).addScaledVector(bend, 3 * u * s * s).addScaledVector(aim, s ** 3);
          }
        }
        if (green > 0) {
          sprout.stem(j * step, aim);
          if (green < 1) mote.lerp(aim, green);
          else mote.copy(aim);
          wide += (0.05 - wide) * green;
        }
        out.set(mote.x, mote.y, mote.z, wide);
      }
    }
  }

  function place(time: number): void {
    if (options.eye) {
      compose();
      const [x = 0, y = 3, z = 30, toX = 0, toY = 5, toZ = 0] = options.eye;
      camera.position.set(x, y, z);
      camera.lookAt(toX, toY, toZ);
      return;
    }
    const free = 1 - 0.85 * near;
    const sway = (Math.sin(time * 0.05) * 0.045 + pointer.x * 0.05) * free;
    const lift = (pointer.y * 0.5 + Math.sin(time * 0.07) * 0.15) * free;
    if (telling()) {
      if (director.ready) takeAt(storyTime, wideAt(frame, sway, lift, wide), stations, take);
      else Object.assign(take, wideAt(frame, sway, lift, wide), { side: 0, film: 0, roll: 0 });
      if (camera.aspect < 0.9) take.far *= 1 + 0.1 * take.film;
      take.yaw += sway * 0.5 * take.film;
      compose();
      eyeOf(take, camera.position);
      const { x, z } = camera.position;
      camera.position.y = Math.max(camera.position.y, Math.max(lake, groundHeight(x, z)) + 0.55);
      aim.set(take.x, take.y, take.z);
      camera.lookAt(aim);
      camera.rotateZ(take.roll);
      return;
    }
    compose();
    const { pose } = rig;
    camera.position.set(AXIS.x + Math.sin(pose.yaw + sway) * pose.reach, Math.max(lake + 0.9, pose.height + lift), AXIS.z + Math.cos(pose.yaw + sway) * pose.reach);
    camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
  }

  /** Pose tout le décor à l'instant du récit. Le même instant donne la même image, qu'on y arrive par lecture ou par saut. */
  function tellStory(): void {
    frame = sceneAt(storyTime);
    if (!grown) return;
    const coming = tree ?? arriving;
    const growth = coming ? frame.growth : 0;
    grown.land.grow(growth);
    const told = storyTime < STORY_END && grown.tree !== null && flowers !== null;
    if (told && !director.ready) atOnce(scout(grown.tree!, flowers!));
    if (told) director.lay(grown.tree!, storyTime);
    else grown.tree?.grow(growth);
    grown.grass.grow(growth);
    grown.grass.wave(storyTime < STORY_END ? frame.dust : -1);
    grown.wonders.grow(growth);
    grown.undergrowth.grow(growth);
    grown.rays?.grow(growth);
    grown.mist?.grow(growth);
    const shown = coming || awaited ? frame : sceneAt(WAITING);
    grown.glow.follow(coming || awaited ? frame.seedLift : 0, growth, shown === frame ? frame.seed : 1);
    grown.seed.tell(shown);
    grown.sprout.tell(shown, growth > 0 && growth < 1 ? grown.tree?.spine() ?? null : null);
    flowers?.bloom(storyTime, growth, grown.tree?.socket);
    const thick = told && growth > 0 ? sizeAt(growth) ** 0.6 * sprigsAt(storyTime) : 0;
    for (let k = 0; k < shots.length; k += 1) {
      const { from, heading, to, split } = roads[k]!;
      sprigs?.lay(k, from, heading, to, shots[k]!.facing, Math.min(1, Math.max(0, (heads[k]! - split) / Math.max(1e-3, 1 - split))), thick);
    }
    layTrails(growth);
    // L'ombre se redessine par paliers de croissance, puis plus du tout.
    if (moonlight.castShadow && Math.abs(growth - shadowAt) > (growth === 1 ? 0 : 0.012)) {
      shadowAt = growth;
      renderer.shadowMap.needsUpdate = true;
    }
  }

  /** Prévient la page, une fois par changement. */
  function say(): void {
    const stop = storyTime < STORY_END && director.ready ? frame.stop : -1;
    const shown = stop >= 0 && captioned(frame);
    if (stop === said.stop && shown === said.shown) return;
    said.stop = stop;
    said.shown = shown;
    options.onCue?.({ stop, shown, side: stations[Math.max(0, stop)]!.plan.side });
  }

  function move(event: PhaseEvent): void {
    const next = nextPhase(phase, event);
    if (next === phase) return;
    phase = next;
    options.onPhase?.(phase);
  }

  function finish(): void {
    storyTime = STORY_END;
    tellStory();
    move('end');
  }

  /** Combien de grappes et de points du bois cachent cette place à l'œil. */
  function veils({ x, y, z }: Vector3): number {
    const distance = eyeLine.copy(camera.position).sub(spot.set(x, y, z)).length();
    eyeLine.divideScalar(distance);
    let hidden = 0;
    for (const [a, b, c] of blockers) {
      const along = (a - x) * eyeLine.x + (b - y) * eyeLine.y + (c - z) * eyeLine.z;
      if (along < 0.7 || along > distance) continue;
      if (Math.hypot(a - x - eyeLine.x * along, b - y - eyeLine.y * along, c - z - eyeLine.z * along) < 0.42) hidden += 1;
    }
    return hidden;
  }

  /**
   * Qui invite à ce tour : parmi les fleurs bien visibles d'où l'on est, la suivante dans l'ordre du portfolio, une catégorie après l'autre.
   * Le choix se refait à chaque tour : en tournant autour de l'arbre, ce sont toujours des fleurs que l'on voit qui appellent.
   */
  function hostess(round: number): string | null {
    const seen = (flowers?.anchors ?? []).filter(({ at, out }) => {
      spot.copy(at).project(camera);
      // Dans l'image, et hors du texte de l'accueil : son nom s'écrirait dessus.
      if (Math.abs(spot.x) > 0.92 || Math.abs(spot.y) > 0.92 || (spot.x < -0.12 && !toBare && besideText(page.width, page.height))) return false;
      eyeLine.copy(camera.position).sub(at).normalize();
      return eyeLine.dot(out) > -0.1 && veils(at) < 2;
    });
    const rows = [...new Set(options.flowers.map(({ category }) => category))]
      .map((category) => options.flowers.filter((flower) => flower.category === category && seen.some(({ id }) => id === flower.id)))
      .filter((row) => row.length);
    const row = rows[round % rows.length];
    return row?.[Math.floor(round / rows.length) % row.length]?.id ?? null;
  }

  /** Dit à la page où écrire le nom de la fleur montrée. La page n'est prévenue que si la place a bougé d'un demi-pixel. */
  function point(): void {
    if (!options.onSpot) return;
    // Devant une fleur, seulement sans les textes, et une fois arrivé : sa légende s'ouvre alors à côté d'elle.
    const reached = toBare && bare > 0.9 && !rig.flying ? focused : null;
    const id = phase !== 'exploring' ? null : focused ? reached : lit.id ?? flowers?.host;
    const flower = id ? flowers!.anchors.find((one) => one.id === id) : null;
    if (!flower) {
      if (shownSpot) options.onSpot(shownSpot = null);
      return;
    }
    marker.copy(flower.at).addScaledVector(flower.out, 0.3 * flower.size).project(camera);
    const x = (marker.x * 0.5 + 0.5) * page.width;
    const y = (0.5 - marker.y * 0.5) * page.height;
    const asked = !focused && lit.id !== null;
    if (shownSpot && shownSpot.id === flower.id && shownSpot.asked === asked && shownSpot.reached === !!focused && Math.abs(shownSpot.x - x) + Math.abs(shownSpot.y - y) < 0.5) return;
    options.onSpot(shownSpot = { id: flower.id, x, y, asked, reached: !!focused });
  }

  function attend(): void {
    flowers?.beckon(beckoning && !focused && !lit.id && !lit.category ? hostess : null);
    const category = lit.category;
    const known = flowers?.anchors as readonly { id: string }[] | undefined;
    const of = new Map(options.flowers.map((flower) => [flower.id, flower.category]));
    flowers?.mark(lit.id ?? focused, focused && !lit.id ? (id) => id === focused : category && known ? (id) => of.get(id) === category : null);
    const wanted = flowers?.anchors.find(({ id }) => id === (lit.id ?? focused));
    // Une lueur déjà partie vers une fleur la quitte avant d'aller à la suivante, sinon l'essaim se téléporte.
    if (wanted && (lure.now < 0.05 || still)) lure.at.copy(wanted.at).addScaledVector(wanted.out, 0.3);
    lure.to = wanted && lure.at.distanceTo(wanted.at) < 1 ? 1 : 0;
    if (still) {
      lure.now = lure.to;
      fireflies?.lure(lure.at, lure.now);
      flowers?.ease(9);
      draw(clock);
    }
  }

  /** Les fleurs, que l'œil contourne aussi pendant une plongée. */
  const petals = (): Blocker[] => (flowers?.anchors ?? []).map(({ at, size }): Blocker => [at.x, at.y, at.z, size]);

  function depart(): void {
    const target = focused ? flowers?.anchors.find(({ id }) => id === focused) : null;
    if (target) {
      gazeTo.copy(target.at);
      gazeFrom.copy(near > 0.05 ? gazed : target.at);
      rig.flyTo(portrait(target, flowers!.anchors, blockers, standBack(page.width, page.height, target.size)), [...timber, ...petals()]);
    } else {
      gazeFrom.copy(gazed);
      gazeTo.copy(gazed);
      rig.flyBack([...timber, ...petals()]);
    }
    if (still || building) {
      rig.settle();
      near = rig.focused ? 1 : 0;
    }
    attend();
  }

  function draw(time: number): void {
    if (unsized) fit();
    paint(time);
    say();
    point();
    options.onFrame?.();
  }

  function paint(time: number): void {
    place(time);
    const film = telling() && !options.eye ? take.film : 0;
    gazed.lerpVectors(gazeFrom, gazeTo, rig.progress);
    const spot = film ? aim : gazed;
    const close = film || near;
    grown?.tree?.clear(camera.position, spot, close);
    if (film) grown?.glow.escort(aim, camera.position, film);
    for (const view of views) view.update?.(time);
    renderer.info.reset();
    post?.aim(camera.position.distanceTo(spot), close);
    if (post) post.render();
    else renderer.render(scene, camera);
  }

  /** Une image de trop en attente ? Celles que la carte a finies sortent de la file. Contexte perdu : `null`, donc la file se vide. */
  function behind(): boolean {
    while (sent[0] && gl.getSyncParameter(sent[0], gl.SYNC_STATUS) !== gl.UNSIGNALED) gl.deleteSync(sent.shift()!);
    return sent.length >= QUEUE;
  }

  function tick(now: number): void {
    raf = requestAnimationFrame(tick);
    if (behind() && now - last < PATIENCE_MS) return;
    const began = performance.now();
    const delta = now - last;
    last = now;
    const ease = 1 - Math.exp(-Math.min(delta, 100) / 420);
    pointer.x += (pointer.toX - pointer.x) * ease;
    pointer.y += (pointer.toY - pointer.y) * ease;
    const dt = Math.min(delta, 100) / 1000;
    if (options.at === undefined) clock += dt;
    if (phase === 'growing' && told === null) {
      const waiting = awaited && storyTime > HOLD_AT - 0.8;
      pace = easePace(pace, waiting ? 0 : paceAt(frame, readings[frame.stop] ?? 0), dt);
      storyTime = Math.min(awaited ? HOLD_AT : STORY_END, storyTime + dt * pace);
      if (storyTime >= STORY_END) finish();
      else {
        tellStory();
        options.onStory?.(storyTime);
      }
    }
    rig.update(dt);
    const toNear = rig.focused ? 1 : 0;
    if (near !== toNear) near = Math.abs(toNear - near) < 0.002 ? toNear : near + (toNear - near) * (1 - Math.exp(-dt / 0.32));
    if (bare !== toBare) bare = Math.abs(toBare - bare) < 0.002 ? toBare : bare + (toBare - bare) * (1 - Math.exp(-dt / 0.32));
    flowers?.ease(dt);
    if (lure.now !== lure.to) {
      lure.now = Math.abs(lure.to - lure.now) < 0.004 ? lure.to : lure.now + (lure.to - lure.now) * (1 - Math.exp(-dt / 0.5));
      fireflies?.lure(lure.at, lure.now);
      if (lure.now < 0.05 && !lure.to) attend();
    }
    draw(clock);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) sent.push(sync);
    workMs += (performance.now() - began - workMs) * 0.08;
    if (delta < 500) frameMs += (delta - frameMs) * 0.08;
    recording?.deltas.push(delta);
    if (recording && recording.deltas.length > 2 && now - recording.from > recording.ms) {
      recording.done(recording.deltas);
      recording = null;
    }
    if (!locked && !grafting && options.at === undefined && governor.frame(delta, load.tier) === 'lower') {
      const next = lighter(load);
      if (next) void apply(next);
      else locked = true;
    }
  }

  /** La boucle tourne seulement si quelqu'un regarde ; en mouvement réduit, une image suffit. */
  function wake(): void {
    cancelAnimationFrame(raf);
    if (disposed || building || page.hidden) return;
    if (page !== fitted) resize();
    if (still) draw(clock);
    else {
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
  }

  function clear(): void {
    for (const view of views) {
      scene.remove(view.object);
      view.dispose();
    }
    views = [];
    grown = null;
    fireflies = null;
    flowers = null;
    sprigs = null;
    water = null;
    environment?.dispose();
    bark?.dispose();
    bark = null;
    releaseSky();
    post?.dispose();
    post = null;
    director.forget();
  }

  /** La carte d'ombre, sur un octet de couleur que personne ne lit : three en réserverait quatre. */
  function shadowMap(size: number): WebGLRenderTarget {
    const map = new WebGLRenderTarget(size, size, { format: RedFormat });
    map.depthTexture = new DepthTexture(size, size, UnsignedIntType);
    map.depthTexture.compareFunction = LessEqualCompare;
    map.depthTexture.minFilter = map.depthTexture.magFilter = LinearFilter;
    return map;
  }

  /**
   * Demande les shaders d'avance, sans les attendre, pour les sorties où ils serviront : un même matériau donne un autre programme à l'écran,
   * dans le reflet et dans l'image HDR du palier `high`. `all` : aussi ce qui est caché pour l'instant (la noix, la plantule), quand le récit va le montrer.
   */
  async function compile(root: Object3D, all: boolean): Promise<void> {
    const seenBy = (layers: Layers): Object3D => Object.assign(new Object3D(), { traverse: (each: (object: Object3D) => void) => root[all ? 'traverse' : 'traverseVisible']((object) => { if (object.layers.test(layers)) each(object); }) });
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(post?.drawn ?? null);
    renderer.compile(seenBy(camera.layers), camera, scene);
    renderer.setRenderTarget(before);
    await breathe();
    if (disposed) return;
    if (water?.mirror) {
      renderer.setRenderTarget(water.mirror);
      renderer.compile(seenBy(MIRROR_LAYERS), camera, scene);
      renderer.setRenderTarget(before);
      await breathe();
    }
  }

  /** Les demande, et les attend : sans cela, la première image les attendrait tous, et la page se figerait. */
  async function warm(root: Object3D, all: boolean): Promise<void> {
    await compile(root, all);
    // Le premier usage d'un programme attend sa compilation. Un par un, avec une pause entre deux : d'un bloc, la page se figeait deux secondes
    // là où le navigateur ne sait pas compiler en parallèle (`isReady` y répond toujours oui).
    for (const program of [...renderer.info.programs!] as unknown as { isReady(): boolean; getUniforms(): unknown; usedTimes: number }[]) {
      while (!disposed && !program.isReady()) await breathe();
      if (disposed) return;
      const began = performance.now();
      if (program.usedTimes > 0) program.getUniforms();
      if (performance.now() - began > 3) await breathe(); // déjà prêt, il ne coûte rien : pas de pause
    }
  }

  interface Grove {
    readonly views: readonly View[];
    readonly bark: WebGLRenderTarget;
    readonly tree: TreeView;
    readonly rays: RaysView;
    readonly flowers: FlowersView;
    readonly sprigs: SprigsView;
  }

  /** Tout ce qui dépend du modèle d'arbre, monté par étapes sans rien montrer. `null` : ce chantier est dépassé. */
  async function raise(model: TreeModel, settings: TierSettings, stale: () => boolean): Promise<Grove | null> {
    const wood = bakeBark(renderer, relief, 1024);
    const made: View[] = [];
    const drop = (): null => {
      for (const view of made) view.dispose();
      wood.dispose();
      return null;
    };
    const keep = <T extends View>(view: T): T => { made.push(view); return view; };
    await breathe();
    if (stale()) return drop();
    const clumps = leafCentres(model);
    const trunk = keep(createTree(model, wood.texture, settings, look));
    await breathe();
    if (stale()) return drop();
    const beams = keep(createRays(raysThrough(clumps, settings.rays), look.rays, lake));
    await breathe();
    if (stale()) return drop();
    const blossoms = keep(createFlowers(options.flowers, model.sockets, look.lift));
    await breathe();
    if (stale()) return drop();
    if (storyTime < STORY_END) {
      await spread(scout(trunk, blossoms));
      if (stale()) return drop();
    }
    return { views: made, bark: wood, tree: trunk, rays: beams, flowers: blossoms, sprigs: keep(createSprigs(STOPS, look.bark)) };
  }

  /** Met l'arbre dans la scène, à l'âge où en est le récit. */
  function adopt(grove: Grove): void {
    if (!grown) return;
    bark = grove.bark;
    grown.tree = grove.tree;
    grown.rays = grove.rays;
    flowers = grove.flowers;
    sprigs = grove.sprigs;
    views.push(...grove.views);
    for (const view of grove.views) scene.add(view.object);
    shadowAt = -1;
  }

  async function build(tier: Tier): Promise<void> {
    const mine = ++job;
    const stale = (): boolean => disposed || mine !== job;
    building = true;
    const settings = TIER_SETTINGS[tier];
    const effects = settings.bloom || !sharpScreen ? await import('./post') : null;
    if (stale()) return;
    clear();
    MOOD.value = look.mood;
    CALM.value = look.calm ? 1 : 0;
    lake = LAKE.value = look.lake ?? 0;
    CAUSTICS.value = settings.caustics ? 1 : 0;
    moonlight.color.copy(new Color(0xa9c8e8)).lerp(new Color(0xffe2c4), look.mood * 0.55);
    moonlight.intensity = 4.6; // elle est derrière l'arbre : de face on ne voit que ses bords, de dos c'est elle qui éclaire tout
    moonlight.castShadow = settings.shadow > 0; // même sans arbre encore : l'allumer plus tard recompilerait le sol
    renderer.shadowMap.enabled = moonlight.castShadow;
    moonlight.shadow.map?.depthTexture?.dispose();
    moonlight.shadow.map?.dispose();
    moonlight.shadow.map = settings.shadow ? shadowMap(settings.shadow) : null;
    moonlight.shadow.mapSize.setScalar(settings.shadow || 1);
    moonlight.shadow.camera.updateProjectionMatrix();
    const sky = bakeSky(renderer, clouds, settings.skySize);
    releaseSky = sky.dispose;
    await breathe();
    if (stale()) return;
    const ambient = bakeSky(renderer, clouds, AMBIENT_SIZE);
    await breathe();
    if (stale()) return ambient.dispose();
    const pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromCubemap(ambient.texture);
    pmrem.dispose();
    ambient.dispose();
    scene.environment = SKYLIGHT.value = environment.texture;
    scene.environmentIntensity = AMBIENT.value.x;
    AMBIENT.value.y = environment.texture.mipmaps!.length - 1;

    /** Une vue faite est aussitôt rangée : si ce chantier est dépassé, le suivant la libère. */
    const put = <T extends View>(view: T): T => { views.push(view); return view; };
    const made: Partial<NonNullable<typeof grown>> = { tree: null, rays: null, mist: null };
    const calm = look.calm ?? false;
    const steps: readonly (() => void)[] = [
      () => put(createSky(sky.texture, clouds, WORLD_SEED, calm)),
      () => { made.land = put(createLand(calm, lake)); },
      () => { water = put(createWater(sky.texture, SEED_AT, settings, renderer, lake, calm ? 0 : 1)); },
      () => { made.grass = put(createGrass(Math.round(settings.grass * (look.grass ?? 1)))); },
      () => { made.undergrowth = put(createUndergrowth(settings, look)); },
      () => {
        made.glow = put(createGlow());
        made.trail = put(createTrail());
        fireflies = put(createFireflies(settings.fireflies, calm, lake));
        if (settings.mist) made.mist = put(createMist(settings.mist, lake));
      },
      () => { made.wonders = put(createWonders(tree !== null || arriving !== null, calm)); },
      () => { made.seed = put(createSeed()); },
      () => { made.sprout = put(createSprout()); },
      () => { if (settings.ruins) put(createRuins(look)); },
    ];
    for (const step of steps) {
      await breathe();
      if (stale()) return;
      step();
    }
    grown = made as NonNullable<typeof grown>;
    for (const view of views) scene.add(view.object);
    if (effects) post = effects.createComposer(renderer, scene, camera, settings.bloom);
    if (arriving) {
      tellStory();
      await compile(scene, false);
      tree = await arriving;
      arriving = null;
      if (stale()) return;
      survey();
    }
    if (tree) {
      if (storyTime < STORY_END) await prepareBones(tree);
      const grove = stale() ? null : await raise(tree, settings, stale);
      if (!grove) return;
      adopt(grove);
      grown.grass.shelter(leafCentres(tree));
    }
    await breathe();
    if (stale()) return;
    shadowAt = -1;
    tellStory();
    resize();
    attend();
    flowers?.ease(9);
    place(clock);
    report('scene', 1);
    await breathe();
    if (stale()) return;
    await warm(scene, storyTime < STORY_END);
    renderer.info.reset(); // les cuissons ne comptent pas : zéro appel tant que rien n'est à l'écran
    if (mine === job) building = false;
  }

  /** L'arbre arrive alors que le récit a commencé : il se monte entre deux images, puis prend la suite de la plantule. */
  async function graft(model: TreeModel | null): Promise<void> {
    if (disposed) return;
    const mine = job;
    const stale = (): boolean => disposed || mine !== job;
    if (model) {
      grafting = true;
      await prepareBones(model);
      const grove = stale() ? null : await raise(model, TIER_SETTINGS[load.tier], stale);
      if (disposed) return;
      if (grove) {
        const hidden = new Object3D();
        for (const view of grove.views) hidden.add(view.object);
        await warm(hidden, true);
        await breathe();
        grown?.grass.shelter(leafCentres(model));
        await breathe();
      }
      tree = model;
      survey();
      if (grove && !stale()) adopt(grove);
      else {
        for (const view of grove?.views ?? []) view.dispose();
        grove?.bark.dispose();
        await build(load.tier); // le décor a changé entre-temps
        wake();
      }
      governor.reset();
      grafting = false;
    }
    awaited = false;
    tellStory();
    // Passé pendant l'attente, ou pas d'arbre du tout : le récit s'arrête là.
    if (!model) move('skip');
    if (phase === 'skipping') finish();
    if (focused) {
      depart();
      rig.settle();
      near = rig.focused ? 1 : 0;
    } else attend();
  }

  async function apply(next: Load): Promise<void> {
    const rebuild = next.tier !== load.tier || !views.length;
    load = next;
    cancelAnimationFrame(raf);
    if (rebuild) await build(next.tier);
    else resize();
    options.onTier?.(load.tier);
    wake();
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    cancelAnimationFrame(raf);
  });
  canvas.addEventListener('webglcontextrestored', () => void build(load.tier).then(wake));

  /** Ce qui peut cacher une fleur : toutes les grappes, et un point du bois sur quelques-uns. */
  function survey(): void {
    if (!tree) return;
    const wood = tree.woodLow.getAttribute('position');
    const { scale } = tree;
    timber = [];
    for (let i = 0; i < wood.count; i += 9) timber.push([wood.getX(i) * scale, wood.getY(i) * scale, wood.getZ(i) * scale, WOOD_RADIUS]);
    blockers = [...leafCentres(tree).map(({ x, y, z }): Blocker => [x, y, z, LEAF_RADIUS]), ...timber.filter(([, y]) => y > 4)];
  }

  await apply(load);
  if (options.focus) {
    focused = options.focus;
    depart();
    rig.settle();
    near = rig.focused ? 1 : 0;
  }
  options.onProgress?.(1);
  move(storyTime < STORY_END ? 'ready' : 'ready-grown');
  if (awaited) void treeFile.then(graft);
  if (still) draw(clock);
  function direct(event: 'pause' | 'resume' | 'skip' | 'replay'): void {
    if ((!tree && !awaited) || told !== null) return;
    const before = phase;
    move(event);
    if (phase === before) return;
    if (event === 'replay') {
      focused = null;
      rig.rest({ ...home, reach }); // là où le film finira, pas là où le visiteur avait tourné l'arbre
      near = 0;
      storyTime = 0;
      pace = 1;
      tellStory();
    } else if (event === 'skip' && !awaited) { // sinon, `graft` finit le récit dès que l'arbre est là
      // La page fond le décor vers l'image fixe et revient ; le saut a lieu au milieu, quand rien ne se voit.
      clearTimeout(skipTimer);
      skipTimer = setTimeout(() => { storyTime = STORY_END; tellStory(); }, SKIP_MS / 2);
      setTimeout(() => { if (!disposed && phase === 'skipping') finish(); }, SKIP_MS);
    }
  }

  return {
    setTier: (tier, scale = 1) => {
      locked = true;
      return apply({ tier, scale });
    },
    setStill: (value) => {
      still = value;
      if (still) rig.settle();
      wake();
    },
    setLook: async (id) => {
      const next = lookOf(id);
      if (next.id === look.id || disposed) return;
      const model = await loadModel(id);
      if (!model || disposed) return;
      cancelAnimationFrame(raf);
      clear(); // libère les géométries de l'ancien arbre
      look = next;
      tree = model;
      survey();
      await build(load.tier);
      depart();
      rig.settle();
      wake();
    },
    tellAt: async (second) => {
      told = second;
      storyTime = second;
      tellStory();
      if (still) draw(clock);
    },
    tell: (event) => {
      if (event === 'replay' && tree && !director.ready && phase === 'exploring') {
        // La première image du récit demande le squelette, le trajet de la caméra, la noix et la plantule : tout se prépare d'abord, sans figer la page.
        const ready = async (): Promise<void> => {
          await prepareBones(tree!);
          if (grown?.tree && flowers && !director.ready) await spread(scout(grown.tree, flowers));
          await warm(scene, true);
          if (!disposed) direct(event);
        };
        void ready();
        return;
      }
      direct(event);
    },
    orbit: (yaw, rise, zoom) => {
      if (phase !== 'exploring') return;
      rig.orbit(yaw, rise, zoom);
      if (still) {
        rig.settle();
        draw(clock);
      }
    },
    focus: (id) => {
      if (id === focused) return;
      focused = id;
      if (phase === 'growing' || phase === 'paused') {
        move('skip');
        if (!awaited) finish();
      }
      lit = { id: null, category: null };
      depart();
    },
    light: (id, category = null) => {
      if (lit.id === id && lit.category === category) return;
      lit = { id, category };
      attend();
    },
    widen: (on) => {
      toBare = on ? 1 : 0;
      if (!still) return;
      bare = toBare;
      draw(clock);
    },
    beckon: (on) => {
      beckoning = on;
      attend();
    },
    pick: async (x, y) => {
      if (!flowers || phase !== 'exploring') return null;
      const { width, height } = page;
      let found: string | null = null;
      let best = Infinity;
      for (const { id, at, size } of flowers.anchors) {
        spot.copy(at).project(camera);
        if (spot.z > 1) continue;
        const away = Math.hypot((spot.x * 0.5 + 0.5) * width - x, (0.5 - spot.y * 0.5) * height - y);
        const distance = eyeLine.copy(camera.position).sub(at).length();
        const seen = (size * camera.projectionMatrix.elements[5]! * height * 0.5) / distance;
        // Sous le doigt, la fleur la plus proche de l'œil cache les autres ; à côté, la moins loin du doigt l'emporte.
        const rank = away < seen * 0.8 ? distance - 1e4 : away;
        if (away > Math.max(REACH, seen * 1.2) || rank >= best) continue;
        // Une fleur derrière la couronne ne se choisit pas à travers elle.
        if (veils(at) > 3 && id !== focused) continue; // devant la fleur ouverte, le feuillage s'écarte
        best = rank;
        found = id;
      }
      return found;
    },
    look: (x, y) => {
      pointer.toX = x;
      pointer.toY = y;
    },
    view: (next) => {
      const { width, height, ratio, hidden } = page;
      const resized = next.width !== width || next.height !== height || next.ratio !== ratio;
      if (!resized && next.hidden === hidden) return;
      page = next;
      if (hidden !== next.hidden) wake();
      else if (!building) {
        resize();
        if (still) draw(clock);
      }
    },
    record: (ms) => new Promise((done) => {
      if (still) return void requestAnimationFrame(() => requestAnimationFrame(() => done([])));
      recording?.done(recording.deltas);
      recording = { from: performance.now(), ms, deltas: [], done };
    }),
    stats: () => ({
      ...load,
      tree: tree !== null && !building,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      frameMs,
      workMs,
      look: look.id as LookId,
      width: canvas.width,
      height: canvas.height,
      card,
      apart: typeof document === 'undefined',
    }),
    dispose: () => {
      disposed = true;
      clearTimeout(skipTimer);
      cancelAnimationFrame(raf);
      clear();
      clouds.dispose();
      relief.dispose();
      moonlight.dispose();
      renderer.dispose();
    },
  };
}
