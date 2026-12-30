/** Page de démonstration du moteur, sans Nuxt : `pnpm artefact` la rassemble dans build/artefact, prête à publier. */
import { createApp, h, ref } from 'vue';
import FilmCaption from '../../app/components/FilmCaption.vue';
import FlowerNames from '../../app/components/FlowerNames.vue';
import WideView from '../../app/components/WideView.vue';
import { lastingOf } from '../../app/data/caption';
import { flowers, journey } from '../../app/data/portfolio';
import { french } from '../../app/data/ui';
import { DEFAULT_LOOK, parseLook, parseTier, type LookId } from '../../app/engine/choices';
import type { Cue, Pointed } from '../../app/engine/host';
import { LOOKS, lookOf } from '../../app/engine/looks';
import { openWorld } from '../../app/engine/remote';

const get = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = get<HTMLCanvasElement>('scene');
const versions = get('versions');
const tier = get<HTMLSelectElement>('tier');
const still = get<HTMLButtonElement>('still');
const story = get<HTMLButtonElement>('story');
const wide = get<HTMLButtonElement>('wide');
const first: LookId = parseLook(new URLSearchParams(location.search).get('version')) ?? DEFAULT_LOOK;
const cue = ref<Cue>({ stop: -1, shown: false, side: 1 });
const spot = ref<Pointed | null>(null);
const roomy = matchMedia('(hover: hover) and (min-aspect-ratio: 23/20) and (min-width: 48rem)').matches; // comme `WorldStage.vue`
let calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const large = ref(false); // l'arbre en plein écran, avec la frise du site
const chosen = ref<string | null>(null);
const frozen = ref(calm);

try {
  let telling = false;
  const world = await openWorld(canvas, {
    tier: null, still: calm, look: first, story: calm ? undefined : 'play',
    cloudsUrl: 'nuages.webp', treesUrl: '', barkUrl: 'ecorce.webp',
    flowers: flowers.map((flower) => {
      const { id, category, featured } = flower;
      return { id, category, featured, ...(journey.includes(id) && { stop: journey.indexOf(id), reading: lastingOf(flower) }) };
    }),
    onSpot: (next) => { spot.value = next; },
    onCue: (next) => {
      cue.value = next;
      document.body.classList.toggle('film', next.stop >= 0 || large.value);
    },
    onTier: (value) => { tier.value = value; },
    onPhase: (phase) => {
      telling = phase === 'growing' || phase === 'paused' || phase === 'skipping';
      story.textContent = telling ? 'Passer' : 'Voir pousser l’arbre';
      versions.toggleAttribute('inert', telling);
      wide.hidden = telling;
    },
  }, 'page'); // une page publiée seule n'a pas le droit d'ouvrir un worker
  document.body.classList.add('on');
  createApp({ render: () => {
    if (cue.value.stop >= 0) return h(FilmCaption, { cue: cue.value, paused: false, words: french, onGo: focus });
    if (large.value) return h(WideView, { id: chosen.value, spot: spot.value, still: frozen.value, words: french, onGo: focus, onRead: () => widen(false), onBack: () => focus(null) });
    return h(FlowerNames, { spot: spot.value, roomy, words: french });
  } }).mount('#film');
  world.beckon(true);

  const mark = (id: LookId): void => { for (const button of versions.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.value === id)); };
  for (const { id } of LOOKS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.value = id;
    button.textContent = lookOf(id).label.split(' · ')[1]!;
    button.addEventListener('click', async () => {
      mark(id);
      focus(null);
      document.body.classList.add('changing');
      await world.setLook(id);
      document.body.classList.remove('changing');
    });
    versions.append(button);
  }
  mark(first);

  function focus(id: string | null): void {
    chosen.value = id;
    world.focus(id);
    const flower = flowers.find((one) => one.id === id);
    get('card').hidden = !flower || large.value;
    get('name').textContent = flower?.title ?? '';
    get('line').textContent = flower?.summary ?? '';
  }

  function widen(on: boolean): void {
    large.value = on;
    world.widen(on);
    document.body.classList.toggle('film', on);
    document.body.classList.toggle('large', on);
    wide.textContent = on ? 'Afficher les détails' : 'Plein écran';
    get('card').hidden = !chosen.value || on;
  }
  wide.addEventListener('click', () => widen(!large.value));

  const relabel = (): void => { still.textContent = calm ? 'Animer' : 'Figer'; story.hidden = calm; };
  relabel();
  tier.addEventListener('change', () => { world.setTier(parseTier(tier.value) ?? 'balanced'); });
  still.addEventListener('click', () => {
    calm = !calm;
    frozen.value = calm;
    world.setStill(calm);
    relabel();
  });
  story.addEventListener('click', () => {
    if (!telling) {
      widen(false);
      focus(null);
    }
    world.tell(telling ? 'skip' : 'replay');
  });
  get('back').addEventListener('click', () => focus(null));
  addEventListener('keydown', (event) => { if (event.key === 'Escape' && chosen.value) focus(null); });

  // Un doigt ou la souris tourne, deux doigts ou la molette approchent, un appui bref ouvre une fleur.
  const fingers = new Map<number, { x: number; y: number }>();
  let travelled = 0;
  canvas.addEventListener('pointerdown', (event) => {
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 1) travelled = 0;
  });
  canvas.addEventListener('pointermove', async (event) => {
    const finger = fingers.get(event.pointerId);
    if (!finger) {
      world.look((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
      const id = event.pointerType === 'mouse' ? await world.pick(event.clientX, event.clientY) : null;
      world.light(id);
      canvas.style.cursor = id ? 'pointer' : '';
      return;
    }
    const dx = event.clientX - finger.x;
    const dy = event.clientY - finger.y;
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    if (other) {
      const before = Math.hypot(finger.x - other.x, finger.y - other.y);
      const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
      if (before > 8 && after > 8) world.orbit(0, 0, before / after);
    } else world.orbit(-dx * 0.0052, dy * 0.03);
    travelled += Math.abs(dx) + Math.abs(dy);
    Object.assign(finger, { x: event.clientX, y: event.clientY });
  });
  const release = async (event: PointerEvent): Promise<void> => {
    fingers.delete(event.pointerId);
    if (fingers.size || event.type !== 'pointerup' || travelled > 8) return;
    const id = await world.pick(event.clientX, event.clientY);
    if (id) focus(id);
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (!chosen.value) world.orbit(0, 0, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.0016));
  }, { passive: false });
} catch (error) {
  console.warn(error);
  get('state').textContent = 'Le décor 3D ne peut pas s’afficher ici : ce navigateur n’a pas WebGL 2.';
}
