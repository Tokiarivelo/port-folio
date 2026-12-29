/**
 * Le moteur : possède le renderer, la boucle et les vues. Vue ne connaît que `createWorld` et l'interface `World`.
 * Chargé à la demande (`import('~/engine/host')`) : three n'est jamais dans le JavaScript initial.
 */
import {
  Color, CustomToneMapping, DepthTexture, DirectionalLight, HalfFloatType, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { bakeSky, CALM, loadClouds, MOOD, MOON_DIR } from './air';
import { bakeBark, loadBark } from './bark';
import { AXIS, besideText, CameraRig, overviewReach, subjectShift, viewOf, type Blocker, type Pose } from './camera';
import { WORLD_SEED } from './island';
import { lookOf, type LookId } from './looks';
import type { Post } from './post';
import { FrameGovernor, lighter, TIER_SETTINGS, tierForDevice, type Load, type Tier } from './quality';
import { nextPhase, sceneAt, smooth, STORY_END, type Phase, type PhaseEvent, type StoryFrame } from './timeline';
import { createFlowers, type FlowerSeed, type FlowersView } from './views/flowers';
import { INK_AND_GOLD, loadFilm } from './film';
import { CAUSTICS, LAKE } from './shallows';
import { createFireflies, createGlow, createGrass, createMist, type FirefliesView, type MistView } from './views/life';
import { createRays, raysThrough, type RaysView } from './views/rays';
import { createRuins } from './views/ruins';
import { createUndergrowth, type UndergrowthView } from './views/undergrowth';
import { createSeed, SEED_AT } from './views/seed';
import { createLand } from './views/land';
import { createSprout, type SproutView } from './views/sprout';
import { createSky } from './views/sky';
import { createTree, leafCentres, loadTree, type TreeModel, type TreeView } from './views/tree';
import { NOT_MIRRORED, type View } from './views/view';
import { createWater, type WaterView } from './views/water';
import { createWonders } from './views/wonders';

export interface WorldOptions {
  /** Choix du visiteur : jamais corrigé par le gouverneur. */
  readonly tier: Tier | null;
  readonly still: boolean;
  /** Heure figée, pour les images de contrôle. */
  readonly at?: number;
  /** Caméra figée (position, puis point regardé), pour les plans de contrôle. */
  readonly eye?: readonly number[];
  readonly cloudsUrl: string;
  /** Adresse d'un modèle d'arbre d'après son nom de fichier. */
  readonly treeUrl: (file: string) => string;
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
}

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
}

export interface World {
  setTier(tier: Tier): void;
  setStill(still: boolean): void;
  /** Change de version : autre arbre, autre ciel. Résolue quand la nouvelle est à l'écran. */
  setLook(look: LookId): Promise<void>;
  /** Récit de la croissance. Sans effet si l'état ne s'y prête pas. */
  tell(event: 'pause' | 'resume' | 'skip' | 'replay'): void;
  /** Fige le récit à cet instant, en secondes (images de contrôle). */
  tellAt(second: number): void;
  /** Tourner (radians), monter (mètres), approcher (facteur). */
  orbit(yaw: number, rise: number, zoom?: number): void;
  /** La caméra plonge vers une fleur, ou revient d'où elle est partie. */
  focus(id: string | null): void;
  /** Allume une fleur ; `category` met les autres catégories en veille. */
  light(id: string | null, category?: string | null): void;
  /** Fait respirer plus fort une fleur bien en vue, jusqu'au premier choix du visiteur. */
  beckon(on: boolean): void;
  /** La fleur visible sous ce point (pixels depuis le coin du décor), dans une zone d'au moins 44 px. */
  pick(x: number, y: number): string | null;
  /** Regard de -1 à 1 : le décor se décale à peine, pour donner la profondeur. */
  look(x: number, y: number): void;
  stats(): WorldStats;
  dispose(): void;
}

/** Un instant bien composé, pour qui arrive en mouvement réduit. */
const STILL_AT = 12;
/** La noix posée, intacte : ce qu'on montre si l'arbre ne se charge pas. */
const WAITING = 2.3;
/** Un doigt couvre 44 px : la moitié, plus une marge. */
const TOUCH_RADIUS = 26;
/** Recul face à une fleur, en mètres. */
const CLOSE = 4.7;
/** Rayon qui cache, en mètres : une grappe de feuilles, un point du bois. */
const LEAF_RADIUS = 0.85;
const WOOD_RADIUS = 0.55;
const SKIP_MS = 600;
/** Part de chaque étape dans le chargement : les fichiers, l'arbre surtout, puis le montage et les shaders. */
const SHARE = { sky: 0.06, bark: 0.04, tree: 0.62, scene: 0.10 } as const;

export async function createWorld(canvas: HTMLCanvasElement, options: WorldOptions): Promise<World> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = SRGBColorSpace;
  loadFilm(INK_AND_GOLD);
  renderer.toneMapping = CustomToneMapping;
  renderer.info.autoReset = false;

  /** L'arbre et son écorce. Sans eux, la graine reste : le décor n'est jamais vide. */
  const loadModel = (id: LookId, onShare?: (share: number) => void): Promise<TreeModel | null> => loadTree(options.treeUrl(lookOf(id).tree), onShare).catch((error: unknown) => {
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
  const [clouds, firstTree, relief] = await Promise.all([
    loadClouds(options.cloudsUrl).finally(() => report('sky', 1)),
    loadModel(options.look, (share) => report('tree', share)).finally(() => report('tree', 1)),
    loadBark(options.barkUrl).finally(() => report('bark', 1)),
  ]);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.3, 2000);
  camera.layers.enable(NOT_MIRRORED);
  const moonlight = new DirectionalLight(0xa9c8e8, 2.7);
  // La carte d'ombre cadre l'arbre et ce que son ombre touche, entre lui et le visiteur.
  moonlight.target.position.set(0, 5, 2);
  moonlight.position.copy(MOON_DIR).multiplyScalar(40).add(moonlight.target.position);
  Object.assign(moonlight.shadow.camera, { left: -14, right: 14, top: 11, bottom: -10, near: 12, far: 76 });
  moonlight.shadow.normalBias = 0.05;
  moonlight.shadow.bias = -0.0006;
  moonlight.shadow.radius = 2.5;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  scene.add(moonlight, moonlight.target);

  const gl = renderer.getContext();
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const device = {
    renderer: String(debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)),
    coarsePointer: matchMedia('(pointer: coarse)').matches,
    cores: navigator.hardwareConcurrency || 4,
    memory: (navigator as { deviceMemory?: number }).deviceMemory,
  };
  let load: Load = { tier: options.tier ?? tierForDevice(device), scale: 1 };
  let locked = options.tier !== null;
  let still = options.still;
  let views: View[] = [];
  let water: WaterView | null = null;
  /** La cible, pas seulement sa texture : c'est elle qu'il faut libérer. */
  let environment: WebGLRenderTarget | null = null;
  let releaseSky = (): void => {};
  let post: Post | null = null;
  let tree: TreeModel | null = firstTree;
  let flowers: FlowersView | null = null;
  /** Ce qui suit le récit : reconstruit avec les vues, commandé par `tellStory`. */
  let grown: { tree: TreeView | null; seed: ReturnType<typeof createSeed>; sprout: SproutView; grass: ReturnType<typeof createGrass>; glow: ReturnType<typeof createGlow>; wonders: ReturnType<typeof createWonders>; undergrowth: UndergrowthView; rays: RaysView; mist: MistView | null } | null = null;
  let fireflies: FirefliesView | null = null;
  /** Ce qui attire les lucioles : la dernière fleur survolée ou choisie, et de combien, sans à-coup. */
  const lure = { at: new Vector3(), now: 0, to: 0 };
  /** Centres des grappes et points du bois : ce qui peut cacher une fleur. */
  let blockers: Blocker[] = [];
  let bark: WebGLRenderTarget | null = null;
  let disposed = false;
  /** Numéro du dernier chantier demandé : un chantier dépassé s'arrête de lui-même. */
  let job = 0;
  let building = false;

  const governor = new FrameGovernor();
  const pointer = { x: 0, y: 0, toX: 0, toY: 0 };
  /** Heure du monde, en secondes. Elle n'avance que lorsqu'une image bouge : figer puis reprendre repart du même instant. */
  let clock = options.at ?? (still ? STILL_AT : 0);
  let last = 0;
  let frameMs = 0;
  let raf = 0;

  const home: Pose = { yaw: 0, reach: 39, height: 2.7, lookX: 1.3, lookY: 6.6, lookZ: 0 };
  const rig = new CameraRig(home);
  let reach = 39;
  /** 0 = vue d'ensemble, 1 = face à une fleur : décale l'image vers la partie libre de l'écran. */
  let near = 0;
  let framed = -1;
  let focused: string | null = null;
  /** La dernière fleur approchée : le feuillage se referme sur elle quand on repart. */
  const gazed = new Vector3();
  let lit: { id: string | null; category: string | null } = { id: null, category: null };
  let beckoning = false;

  let told = typeof options.story === 'number' ? options.story : null;
  let phase: Phase = 'loading';
  let storyTime = options.story === undefined || !tree ? STORY_END : (told ?? 0);
  let frame: StoryFrame = sceneAt(storyTime);
  let shadowAt = -1;
  let skipTimer = 0;

  function resize(): void {
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const ratio = Math.min(devicePixelRatio || 1, TIER_SETTINGS[load.tier].pixelRatio) * load.scale;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    post?.composer.setPixelRatio(ratio);
    post?.composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.9 ? 50 : 38;
    framed = -1;
    const wanted = overviewReach(camera.aspect) * (look.wide ?? 1);
    rig.orbit(0, 0, wanted / reach);
    if (!focused) rig.settle();
    reach = wanted;
    water?.resize(width, height);
    grown?.undergrowth.frame(wanted, !besideText(width, height));
  }

  /** Le texte occupe la gauche sur grand écran, le bas sur téléphone : le sujet se décale à l'opposé, un peu plus face à une fleur. */
  function compose(): void {
    if (near === framed) return;
    framed = near;
    const width = Math.max(1, canvas.clientWidth);
    const height = Math.max(1, canvas.clientHeight);
    const [x, y] = subjectShift(width, height, near);
    camera.setViewOffset(width, height, width * x, height * y, width, height);
  }

  function place(time: number): void {
    compose();
    if (options.eye) {
      const [x = 0, y = 3, z = 30, toX = 0, toY = 5, toZ = 0] = options.eye;
      camera.position.set(x, y, z);
      camera.lookAt(toX, toY, toZ);
      return;
    }
    const telling = phase !== 'exploring' || told !== null;
    const free = 1 - 0.85 * near;
    const sway = (Math.sin(time * 0.05) * 0.045 + pointer.x * 0.05) * free;
    const lift = (pointer.y * 0.5 + Math.sin(time * 0.07) * 0.15) * free;
    if (telling) {
      // Un écran étroit recule plus : la plantule tient dans n'importe quelle largeur, l'arbre non.
      const stretch = 1 + (reach / 39 - 1) * smooth((frame.distance - 10) / 20);
      const angle = frame.turn + sway;
      camera.position.set(frame.lookX + Math.sin(angle) * frame.distance * stretch, frame.eyeY + lift, Math.cos(angle) * frame.distance * stretch);
      camera.lookAt(frame.lookX, frame.lookY, 0);
      return;
    }
    const { pose } = rig;
    camera.position.set(AXIS.x + Math.sin(pose.yaw + sway) * pose.reach, Math.max(lake + 0.9, pose.height + lift), AXIS.z + Math.cos(pose.yaw + sway) * pose.reach);
    camera.lookAt(pose.lookX, pose.lookY, pose.lookZ);
  }

  /** Pose tout le décor à l'instant du récit. Le même instant donne la même image, qu'on y arrive par lecture ou par saut. */
  function tellStory(): void {
    frame = sceneAt(storyTime);
    if (!grown) return;
    const growth = tree ? frame.growth : 0;
    grown.tree?.grow(growth);
    grown.grass.grow(growth);
    grown.grass.wave(storyTime < STORY_END ? frame.dust : -1);
    grown.wonders.grow(growth);
    grown.undergrowth.grow(growth);
    grown.rays.grow(growth);
    grown.mist?.grow(growth);
    grown.glow.follow(tree ? frame.seedLift : 0, growth, tree ? frame.seed : 1);
    const shown = tree ? frame : sceneAt(WAITING);
    grown.seed.tell(shown);
    grown.sprout.tell(shown, growth > 0 && growth < 1 ? grown.tree?.spine() ?? null : null);
    flowers?.bloom(frame.bloom, growth, grown.tree?.socket);
    // L'ombre se redessine par paliers de croissance, puis plus du tout.
    if (moonlight.castShadow && Math.abs(growth - shadowAt) > (growth === 1 ? 0 : 0.012)) {
      shadowAt = growth;
      renderer.shadowMap.needsUpdate = true;
    }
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

  /** Celle qui regarde le plus le visiteur, parmi celles qu'on met en avant ; à droite de préférence, loin du texte. */
  function hostess(): string | null {
    const chosen = options.flowers.filter(({ featured }) => featured);
    const facing = flowers?.anchors.filter(({ id }) => chosen.some((flower) => flower.id === id)) ?? [];
    return facing.reduce<(typeof facing)[number] | null>((best, one) => (!best || one.out.z + one.at.x * 0.08 > best.out.z + best.at.x * 0.08 ? one : best), null)?.id ?? null;
  }

  function attend(): void {
    flowers?.beckon(beckoning && !focused && !lit.id ? hostess() : null);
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

  function depart(): void {
    const target = focused ? flowers?.anchors.find(({ id }) => id === focused) : null;
    if (target) {
      const { at, out, size } = target;
      gazed.copy(at);
      const others = flowers!.anchors.filter((one) => one !== target).map((one): Blocker => [
        one.at.x + one.out.x * one.size * 0.4, one.at.y + one.out.y * one.size * 0.4, one.at.z + one.out.z * one.size * 0.4, one.size,
      ]);
      rig.flyTo(viewOf([at.x, at.y, at.z], [out.x, out.y, out.z], [...blockers, ...others], CLOSE * (0.6 + 0.55 * size)));
    } else rig.flyBack();
    if (still || building) {
      rig.settle();
      near = rig.focused ? 1 : 0;
    }
    attend();
  }

  function draw(time: number): void {
    place(time);
    grown?.tree?.clear(camera.position, gazed, near);
    for (const view of views) view.update?.(time);
    renderer.info.reset();
    post?.aim(camera.position.distanceTo(gazed), near);
    if (post) post.composer.render();
    else renderer.render(scene, camera);
  }

  function tick(now: number): void {
    raf = requestAnimationFrame(tick);
    const delta = now - last;
    last = now;
    const ease = 1 - Math.exp(-Math.min(delta, 100) / 420);
    pointer.x += (pointer.toX - pointer.x) * ease;
    pointer.y += (pointer.toY - pointer.y) * ease;
    const dt = Math.min(delta, 100) / 1000;
    if (options.at === undefined) clock += dt;
    if (phase === 'growing' && told === null) {
      storyTime = Math.min(STORY_END, storyTime + dt);
      if (storyTime >= STORY_END) finish();
      else tellStory();
    }
    rig.update(dt);
    const toNear = rig.focused ? 1 : 0;
    if (near !== toNear) near = Math.abs(toNear - near) < 0.002 ? toNear : near + (toNear - near) * (1 - Math.exp(-dt / 0.32));
    flowers?.ease(dt);
    if (lure.now !== lure.to) {
      lure.now = Math.abs(lure.to - lure.now) < 0.004 ? lure.to : lure.now + (lure.to - lure.now) * (1 - Math.exp(-dt / 0.9));
      fireflies?.lure(lure.at, lure.now);
      if (lure.now < 0.05 && !lure.to) attend();
    }
    draw(clock);
    if (delta < 500) frameMs += (delta - frameMs) * 0.08;
    if (!locked && options.at === undefined && governor.frame(delta) === 'lower') {
      const next = lighter(load);
      if (next) void apply(next);
      else locked = true;
    }
  }

  /** La boucle tourne seulement si quelqu'un regarde ; en mouvement réduit, une image suffit. */
  function wake(): void {
    cancelAnimationFrame(raf);
    if (disposed || building || document.hidden) return;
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
    water = null;
    environment?.dispose();
    bark?.dispose();
    bark = null;
    releaseSky();
    post?.dispose();
    post = null;
  }

  async function build(tier: Tier): Promise<void> {
    const mine = ++job;
    building = true;
    const settings = TIER_SETTINGS[tier];
    const bloom = settings.bloom ? await import('./post') : null;
    if (disposed || mine !== job) return;
    clear();
    MOOD.value = look.mood;
    CALM.value = look.calm ? 1 : 0;
    lake = LAKE.value = look.lake ?? 0;
    CAUSTICS.value = settings.caustics ? 1 : 0;
    moonlight.color.copy(new Color(0xa9c8e8)).lerp(new Color(0xffe2c4), look.mood * 0.55);
    moonlight.intensity = look.calm ? 1.5 : 2.7;
    moonlight.castShadow = tree !== null && settings.shadow > 0;
    renderer.shadowMap.enabled = moonlight.castShadow;
    moonlight.shadow.map?.dispose();
    moonlight.shadow.map = null;
    moonlight.shadow.mapSize.setScalar(settings.shadow || 1);
    const sky = bakeSky(renderer, clouds, settings.skySize);
    releaseSky = sky.dispose;
    const pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromCubemap(sky.texture);
    pmrem.dispose();
    scene.environment = environment.texture;
    scene.environmentIntensity = 2.6;
    water = createWater(sky.texture, SEED_AT, settings, renderer, lake, look.calm ? 0 : 1);
    if (tree) bark = bakeBark(renderer, relief, 1024);
    grown = {
      tree: tree && bark && createTree(tree, bark.texture, settings, look), seed: createSeed(), sprout: createSprout(), glow: createGlow(), wonders: createWonders(tree !== null, look.calm ?? false),
      undergrowth: createUndergrowth(settings, look), rays: createRays(tree ? raysThrough(leafCentres(tree), settings.rays) : [], look.rays, lake), mist: settings.mist ? createMist(settings.mist, lake) : null,
      grass: createGrass(Math.round(settings.grass * (look.grass ?? 1)), tree && leafCentres(tree)),
    };
    fireflies = createFireflies(settings.fireflies, look.calm ?? false, lake);
    views = [createSky(sky.texture, clouds, WORLD_SEED, look.calm ?? false), createLand(look.calm ?? false, lake), water, grown.grass, grown.undergrowth, grown.rays, grown.glow, fireflies, grown.wonders, grown.seed, grown.sprout];
    if (grown.tree) views.push(grown.tree);
    if (tree) {
      flowers = createFlowers(options.flowers, tree.sockets, look.flower);
      views.push(flowers);
    }
    if (settings.ruins) views.push(createRuins(look));
    if (grown.mist) views.push(grown.mist);
    shadowAt = -1;
    tellStory();
    for (const view of views) scene.add(view.object);
    if (bloom) post = bloom.createComposer(renderer, scene, camera, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4, depthTexture: new DepthTexture(1, 1) }), new Vector2(1, 1));
    resize();
    attend();
    flowers?.ease(9);
    place(clock);
    report('scene', 1);
    await renderer.compileAsync(scene, camera); // les shaders se compilent sans figer la page
    if (mine === job) building = false;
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

  const observer = new ResizeObserver(() => {
    if (building) return;
    resize();
    if (still) draw(clock);
  });
  document.addEventListener('visibilitychange', wake);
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
    blockers = leafCentres(tree).map(({ x, y, z }) => [x, y, z, LEAF_RADIUS] as const);
    for (let i = 0; i < wood.count; i += 9) if (wood.getY(i) * scale > 4) blockers.push([wood.getX(i) * scale, wood.getY(i) * scale, wood.getZ(i) * scale, WOOD_RADIUS]);
  }

  survey();
  await apply(load);
  observer.observe(canvas);
  if (options.focus) {
    focused = options.focus;
    depart();
    rig.settle();
    near = rig.focused ? 1 : 0;
  }
  options.onProgress?.(1);
  move(storyTime < STORY_END ? 'ready' : 'ready-grown');
  if (still) draw(clock);
  const spot = new Vector3();
  const eyeLine = new Vector3();

  return {
    setTier: (tier) => {
      locked = true;
      void apply({ tier, scale: 1 });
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
    tellAt: (second) => {
      told = second;
      storyTime = second;
      tellStory();
      if (still) draw(clock);
    },
    tell: (event) => {
      if (!tree || told !== null) return;
      const before = phase;
      move(event);
      if (phase === before) return;
      if (event === 'replay') {
        focused = null;
        rig.flyBack();
        rig.settle();
        near = 0;
        storyTime = 0;
        tellStory();
      } else if (event === 'skip') {
        // La page fond le décor vers l'image fixe et revient ; le saut a lieu au milieu, quand rien ne se voit.
        clearTimeout(skipTimer);
        skipTimer = window.setTimeout(() => { storyTime = STORY_END; tellStory(); }, SKIP_MS / 2);
        window.setTimeout(() => { if (!disposed && phase === 'skipping') finish(); }, SKIP_MS);
      }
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
        finish();
      }
      lit = { id: null, category: null };
      depart();
    },
    light: (id, category = null) => {
      if (lit.id === id && lit.category === category) return;
      lit = { id, category };
      attend();
    },
    beckon: (on) => {
      beckoning = on;
      attend();
    },
    pick: (x, y) => {
      if (!flowers || phase !== 'exploring') return null;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      let found: string | null = null;
      let best = Infinity;
      for (const { id, at, size } of flowers.anchors) {
        spot.copy(at).project(camera);
        if (spot.z > 1) continue;
        const away = Math.hypot((spot.x * 0.5 + 0.5) * width - x, (0.5 - spot.y * 0.5) * height - y);
        const distance = eyeLine.copy(camera.position).sub(at).length();
        const seen = (size * camera.projectionMatrix.elements[5]! * height * 0.5) / distance;
        if (away > Math.max(TOUCH_RADIUS, seen) || away >= best) continue;
        // Une fleur derrière la couronne ne se choisit pas à travers elle.
        eyeLine.divideScalar(distance);
        const hidden = blockers.filter(([a, b, c]) => {
          const along = (a - at.x) * eyeLine.x + (b - at.y) * eyeLine.y + (c - at.z) * eyeLine.z;
          if (along < 0.7 || along > distance) return false;
          return Math.hypot(a - at.x - eyeLine.x * along, b - at.y - eyeLine.y * along, c - at.z - eyeLine.z * along) < 0.42;
        }).length;
        if (hidden > 2) continue;
        best = away;
        found = id;
      }
      return found;
    },
    look: (x, y) => {
      pointer.toX = x;
      pointer.toY = y;
    },
    stats: () => ({
      ...load,
      tree: tree !== null && !building,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      frameMs,
    }),
    dispose: () => {
      disposed = true;
      clearTimeout(skipTimer);
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
      clear();
      clouds.dispose();
      relief.dispose();
      moonlight.dispose();
      renderer.dispose();
    },
  };
}
