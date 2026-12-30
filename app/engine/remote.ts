import type { Cue, Pointed, World, WorldOptions, WorldStats } from './host';
import type { Tier } from './quality';
import type { Phase } from './timeline';
import { viewportOf, watchViewport } from './viewport';

/** Ce que la page demande au worker, et ce qu'il lui dit. `id` à 0 : personne n'attend la réponse. */
export type Asked =
  | { readonly kind: 'open'; readonly canvas: OffscreenCanvas; readonly options: Pick<WorldOptions, 'viewport'> }
  | { readonly kind: 'call'; readonly id: number; readonly name: Exclude<keyof World, 'stats' | 'dispose'>; readonly given: readonly unknown[] };
export type Told =
  | { readonly kind: 'able'; readonly value: boolean }
  | { readonly kind: 'progress' | 'story'; readonly value: number }
  | { readonly kind: 'tier'; readonly value: Tier }
  | { readonly kind: 'phase'; readonly value: Phase }
  | { readonly kind: 'cue'; readonly value: Cue }
  | { readonly kind: 'spot'; readonly value: Pointed | null }
  | { readonly kind: 'open' | 'stats'; readonly stats: WorldStats }
  | { readonly kind: 'answer'; readonly id: number; readonly value: unknown; readonly stats: WorldStats }
  | { readonly kind: 'failed'; readonly why: string };

type Wanted = Omit<WorldOptions, 'viewport' | 'onFrame'>;

/** Un worker qui sait dessiner, ou rien. La toile n'est cédée qu'après sa réponse : une fois cédée, elle ne revient pas. */
function hire(canvas: HTMLCanvasElement): Promise<Worker | null> {
  if (typeof Worker === 'undefined' || !('transferControlToOffscreen' in canvas)) return Promise.resolve(null);
  return new Promise((done) => {
    const worker = new Worker(new URL('./world.worker.ts', import.meta.url), { type: 'module' });
    const settle = (able: boolean): void => {
      if (!able) worker.terminate();
      done(able ? worker : null);
    };
    worker.onmessage = ({ data }: MessageEvent<Told>) => settle(data.kind === 'able' && data.value);
    worker.onerror = () => settle(false);
  });
}

function lead(worker: Worker, canvas: HTMLCanvasElement, { onProgress, onTier, onPhase, onCue, onSpot, onStory, ...options }: Wanted): Promise<World> {
  let stats: WorldStats;
  let asked = 0;
  const waiting = new Map<number, (value: unknown) => void>();
  const send = (name: (Asked & { kind: 'call' })['name'], given: readonly unknown[], id = 0): void => worker.postMessage({ kind: 'call', id, name, given } satisfies Asked);
  const ask = <T>(name: (Asked & { kind: 'call' })['name'], ...given: readonly unknown[]): Promise<T> => new Promise((done) => {
    waiting.set(++asked, done as (value: unknown) => void);
    send(name, given, asked);
  });
  return new Promise((done, fail) => {
    let unwatch = (): void => {};
    const world: World = {
      setTier: (...given) => ask('setTier', ...given),
      setLook: (...given) => ask('setLook', ...given),
      tellAt: (...given) => ask('tellAt', ...given),
      pick: (...given) => ask('pick', ...given),
      record: (...given) => ask('record', ...given),
      setStill: (...given) => send('setStill', given),
      tell: (...given) => send('tell', given),
      orbit: (...given) => send('orbit', given),
      focus: (...given) => send('focus', given),
      light: (...given) => send('light', given),
      beckon: (...given) => send('beckon', given),
      widen: (...given) => send('widen', given),
      look: (...given) => send('look', given),
      view: (...given) => send('view', given),
      stats: () => stats,
      dispose: () => {
        unwatch();
        worker.terminate(); // le contexte et tout ce qu'il a créé partent avec lui
      },
    };
    worker.onerror = null;
    worker.onmessage = ({ data }: MessageEvent<Told>) => {
      if ('stats' in data) stats = data.stats;
      if (data.kind === 'progress') onProgress?.(data.value);
      else if (data.kind === 'tier') onTier?.(data.value);
      else if (data.kind === 'phase') onPhase?.(data.value);
      else if (data.kind === 'cue') onCue?.(data.value);
      else if (data.kind === 'spot') onSpot?.(data.value);
      else if (data.kind === 'story') onStory?.(data.value);
      else if (data.kind === 'failed') {
        worker.terminate();
        fail(new Error(data.why));
      } else if (data.kind === 'answer') {
        waiting.get(data.id)?.(data.value);
        waiting.delete(data.id);
      } else if (data.kind === 'open') {
        unwatch = watchViewport(canvas, world.view);
        done(world);
      }
    };
    const surface = canvas.transferControlToOffscreen();
    worker.postMessage({ kind: 'open', canvas: surface, options: { ...options, viewport: viewportOf(canvas) } } satisfies Asked, [surface]);
  });
}

/**
 * Ouvre le décor hors du fil de la page si le navigateur le permet, dans la page sinon. Le moteur est le même, et `World` aussi.
 * Ce fichier ne contient pas three : la page le charge avant de savoir où le moteur tournera.
 */
export async function openWorld(canvas: HTMLCanvasElement, options: Wanted, thread: 'worker' | 'page' = 'worker'): Promise<World> {
  const worker = thread === 'worker' ? await hire(canvas) : null;
  if (worker) return lead(worker, canvas, options);
  const { createWorld } = await import('./host');
  const world = await createWorld(canvas, { ...options, viewport: viewportOf(canvas) });
  const unwatch = watchViewport(canvas, world.view);
  return { ...world, dispose: () => { unwatch(); world.dispose(); } };
}
