/**
 * Le moteur : possède le renderer, la boucle et les vues. Vue ne connaît que `createWorld` et l'interface `World`.
 * Chargé à la demande (`import('~/engine/host')`) : three n'est jamais dans le JavaScript initial.
 */
import {
  DirectionalLight, HalfFloatType, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { bakeSky, loadClouds, MOON_DIR } from './air';
import { WORLD_SEED } from './island';
import type { Post } from './post';
import { FrameGovernor, lighter, TIER_SETTINGS, tierForDevice, type Load, type Tier } from './quality';
import { createFireflies, createGrass, createMist, createSeed, SEED_AT } from './views/life';
import { createLand } from './views/land';
import { createSky } from './views/sky';
import { NOT_MIRRORED, type View } from './views/view';
import { createWater, type WaterView } from './views/water';

export interface WorldOptions {
  /** Choix du visiteur : jamais corrigé par le gouverneur. */
  readonly tier: Tier | null;
  readonly still: boolean;
  /** Heure figée, pour les images de contrôle. */
  readonly at?: number;
  readonly cloudsUrl: string;
  readonly onTier?: (tier: Tier) => void;
}

export interface WorldStats {
  readonly tier: Tier;
  readonly scale: number;
  readonly calls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly frameMs: number;
}

export interface World {
  setTier(tier: Tier): void;
  setStill(still: boolean): void;
  /** Regard de -1 à 1 : le décor se décale à peine, pour donner la profondeur. */
  look(x: number, y: number): void;
  stats(): WorldStats;
  dispose(): void;
}

/** Un instant bien composé, pour qui arrive en mouvement réduit. */
const STILL_AT = 12;
const TARGET = new Vector3(0, 5.2, 0);

export async function createWorld(canvas: HTMLCanvasElement, options: WorldOptions): Promise<World> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NeutralToneMapping;
  renderer.info.autoReset = false;

  const clouds = await loadClouds(options.cloudsUrl);
  const scene = new Scene();
  const camera = new PerspectiveCamera(38, 1, 0.3, 2000);
  camera.layers.enable(NOT_MIRRORED);
  const moonlight = new DirectionalLight(0xa9c8e8, 1.5);
  moonlight.position.copy(MOON_DIR);
  scene.add(moonlight);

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
    // Le texte occupe la gauche sur grand écran, le bas sur téléphone : le sujet se décale à l'opposé.
    const [aside, above] = camera.aspect > 1.15 ? [-0.17, 0.02] : [0, 0.16];
    camera.setViewOffset(width, height, width * aside, height * above, width, height);
    water?.resize(width, height);
  }

  function place(time: number): void {
    const wide = Math.min(1.9, Math.max(1, 1.25 / camera.aspect));
    const drift = Math.sin(time * 0.05) * 0.045;
    const angle = drift + pointer.x * 0.05;
    const distance = 33 * wide;
    camera.position.set(Math.sin(angle) * distance, 2.7 + pointer.y * 0.5 + Math.sin(time * 0.07) * 0.15, Math.cos(angle) * distance);
    camera.lookAt(TARGET);
  }

  function draw(time: number): void {
    place(time);
    for (const view of views) view.update?.(time);
    renderer.info.reset();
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
    if (options.at === undefined) clock += Math.min(delta, 100) / 1000;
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
    water = null;
    environment?.dispose();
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
    const sky = bakeSky(renderer, clouds, settings.skySize);
    releaseSky = sky.dispose;
    const pmrem = new PMREMGenerator(renderer);
    environment = pmrem.fromCubemap(sky.texture);
    pmrem.dispose();
    scene.environment = environment.texture;
    scene.environmentIntensity = 3.2;
    water = createWater(sky.texture, SEED_AT, settings, renderer);
    views = [createSky(sky.texture, clouds, WORLD_SEED), createLand(), water, createGrass(settings.grass), createSeed(), createFireflies(settings.fireflies)];
    if (settings.mist) views.push(createMist(settings.mist));
    for (const view of views) scene.add(view.object);
    if (bloom) post = bloom.createComposer(renderer, scene, camera, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }), new Vector2(1, 1));
    resize();
    place(0);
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

  await apply(load);
  observer.observe(canvas);

  return {
    setTier: (tier) => {
      locked = true;
      void apply({ tier, scale: 1 });
    },
    setStill: (value) => {
      still = value;
      wake();
    },
    look: (x, y) => {
      pointer.toX = x;
      pointer.toY = y;
    },
    stats: () => ({
      ...load,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      geometries: renderer.info.memory.geometries,
      textures: renderer.info.memory.textures,
      frameMs,
    }),
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener('visibilitychange', wake);
      clear();
      clouds.dispose();
      renderer.dispose();
    },
  };
}
