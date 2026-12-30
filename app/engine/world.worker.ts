/**
 * Le moteur hors du fil de la page : elle répond au doigt même pendant qu'il se monte. Rien n'est chargé tant qu'on ne sait pas si ce
 * navigateur dessine en WebGL 2 dans un worker (Safari depuis la version 17).
 */
import type { World, WorldOptions } from './host';
import type { Told, Asked } from './remote';

const page = globalThis as unknown as { postMessage(told: Told): void; onmessage: ((event: { data: Asked }) => void) | null };
const STATS_MS = 250;
/** Le son suit le récit d'assez près à cette cadence, et la page n'est pas dérangée à chaque image. */
const STORY_MS = 60;

let world: World | null = null;
let told = 0;
let recounted = 0;

function able(): boolean {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return gl !== null;
}

async function open(canvas: OffscreenCanvas, given: Pick<WorldOptions, 'viewport'>): Promise<void> {
  const { createWorld } = await import('./host');
  world = await createWorld(canvas, {
    ...given as WorldOptions,
    onProgress: (value) => page.postMessage({ kind: 'progress', value }),
    onTier: (value) => page.postMessage({ kind: 'tier', value }),
    onPhase: (value) => page.postMessage({ kind: 'phase', value }),
    onCue: (value) => page.postMessage({ kind: 'cue', value }),
    onSpot: (value) => page.postMessage({ kind: 'spot', value }),
    onStory: (value) => {
      const now = performance.now();
      if (now - recounted < STORY_MS) return;
      recounted = now;
      page.postMessage({ kind: 'story', value });
    },
    onFrame: () => {
      const now = performance.now();
      if (!world || now - told < STATS_MS) return;
      told = now;
      page.postMessage({ kind: 'stats', stats: world.stats() });
    },
  });
  // La page fond de l'image fixe vers le décor : elle attend qu'il soit dessiné, sinon elle fondrait vers du vide.
  await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
  page.postMessage({ kind: 'open', stats: world.stats() });
}

page.onmessage = ({ data }) => {
  if (data.kind === 'open') {
    void open(data.canvas, data.options).catch((error: unknown) => page.postMessage({ kind: 'failed', why: String(error) }));
    return;
  }
  if (!world) return;
  const answer = (world[data.name] as (...given: readonly unknown[]) => unknown)(...data.given);
  if (data.id) void Promise.resolve(answer).then((value) => page.postMessage({ kind: 'answer', id: data.id, value, stats: world!.stats() }));
};

page.postMessage({ kind: 'able', value: able() });
