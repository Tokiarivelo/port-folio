<script setup lang="ts">
import { Pause, Play, SkipForward } from '@lucide/vue';
import { flowers, journey } from '~/data/portfolio';
import { parseLook, parseTier, type LookId } from '~/engine/choices';
import type { Cue, World } from '~/engine/host';
import { openWorld } from '~/engine/remote';
import type { Phase } from '~/engine/timeline';

// Le décor derrière toutes les pages. Le HTML est complet et lisible sans lui : il n'arrive qu'une fois la page affichée.
const TURN_PER_PIXEL = 0.0052;
/** Part du moteur lui-même dans le chargement ; le reste, il le compte. */
const ENGINE_SHARE = 0.16;

const route = useRoute();
const words = useLiveWords();
const home = computed(() => words.value.page === '/');
const canvas = useTemplateRef('canvas');
const ready = ref(false);
/** `waiting` : économie de données, le visiteur décide. `off` : pas de WebGL, l'image fixe reste. */
const state = ref<'loading' | 'waiting' | 'on' | 'off'>('loading');
const progress = ref<number | null>(null);
const phase = ref<Phase>('loading');
const still = ref(false);
const changing = ref(false);
/** `?mesure` : la cadence et ce qui la retient, relevées sur l'appareil même. */
const measuring = ref(false);
/** Une mesure est en cours : les réglages la fausseraient. */
const busy = ref(false);
/** Nom de la fleur sous le curseur, et où l'écrire. */
const tag = ref<{ id: string; title: string; x: number; y: number } | null>(null);
const { shown, restore, choose } = useQuality();
const { look, restoreLook, chooseLook, storySeen, markStorySeen } = useDecor();
const { hasChosen } = useVisitor();
const { on: sounding, volume, restoreSound, toggleSound, setVolume, story, chime } = useSound();
/** Jusqu'au premier choix, une fleur respire plus fort et une ligne dit quoi faire. */
const inviting = ref(false);
const flowerId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null));
/** Où en est le film d'ouverture : la page lui laisse l'écran, puis reprend sa place. */
const cue = ref<Cue>({ stop: -1, shown: false, side: 1 });
/** Le visiteur fait défiler la page pendant le film : il veut la lire, elle revient. */
const reading = ref(false);
const filming = computed(() => cue.value.stop >= 0 && !reading.value && !flowerId.value);
const telling = computed(() => phase.value === 'growing' || phase.value === 'paused' || phase.value === 'skipping');
/** Les pages de lecture gardent toute leur surface ; ailleurs, la partie libre se prend en main. */
const explorable = computed(() => state.value === 'on' && (home.value || flowerId.value !== null));
let world: World | null = null;
let gone = false;

/** Rend l'image fixe de l'arbre adulte (la classe est posée par le script d'en-tête, nuxt.config.ts). */
const unveil = (): void => document.documentElement.classList.remove('a-naitre');

async function open(): Promise<void> {
  if (!canvas.value) return;
  state.value = 'loading';
  progress.value = 0;
  try {
    progress.value = ENGINE_SHARE;
    // Réservé aux images de contrôle (scripts/look.mjs) : `t` fige l'heure, `recit` le récit, `oeil` la caméra, `fil=page` garde le moteur dans la page.
    const query = new URLSearchParams(location.search);
    measuring.value = query.has('mesure'); // pas dans `onMounted` : l'adresse y est encore sans sa question
    const number = (key: string): number | undefined => (query.has(key) && Number.isFinite(Number(query.get(key))) ? Number(query.get(key)) : undefined);
    const at = number('t');
    const eye = query.get('oeil')?.split(',').map(Number);
    const first = home.value && !still.value && !measuring.value && at === undefined && !eye && !storySeen();
    world = await openWorld(canvas.value, {
      tier: restore(parseTier),
      still: still.value,
      at,
      eye: eye?.every(Number.isFinite) ? eye : undefined,
      story: number('recit') ?? (first ? 'play' : undefined),
      look: restoreLook(parseLook),
      focus: flowerId.value,
      flowers: flowers.map(({ id, category, featured }) => ({ id, category, featured, stop: journey.includes(id) ? journey.indexOf(id) : undefined })),
      cloudsUrl: '/nuages.webp',
      treesUrl: '/models/',
      barkUrl: '/textures/ecorce.webp',
      onProgress: (share) => { progress.value = ENGINE_SHARE + (1 - ENGINE_SHARE) * share; },
      onTier: (tier) => { shown.value = tier; },
      onCue: (next) => { cue.value = next; },
      onPhase: (next) => {
        phase.value = next;
        // Dès qu'on passe ou que l'arbre est grand, l'image de fond redevient la sienne.
        if (next === 'skipping' || next === 'exploring') unveil();
        if (next === 'exploring') markStorySeen();
        if (next !== 'growing') story(null);
      },
      onStory: story,
    }, query.get('fil') === 'page' ? 'page' : 'worker');
    if (gone) return world.dispose();
    world.focus(flowerId.value); // la page a pu changer pendant le chargement
    invite(!flowerId.value && !hasChosen());
    (window as { __world?: World }).__world = world;
    state.value = 'on';
    ready.value = true;
  } catch (error) {
    console.warn('Décor 3D indisponible, image fixe conservée.', error);
    state.value = 'off';
    unveil();
  }
}

function invite(on: boolean): void {
  inviting.value = on;
  world?.beckon(on);
}

function pick(value: string): void {
  const tier = parseTier(value);
  if (!tier) return;
  choose(tier);
  world?.setTier(tier);
}

async function pickLook(value: string): Promise<void> {
  const next = parseLook(value);
  if (!next) return;
  chooseLook(next as LookId);
  changing.value = true;
  await world?.setLook(next);
  changing.value = false;
}

function toggleStill(): void {
  still.value = !still.value;
  world?.setStill(still.value);
}

function gaze(event: PointerEvent): void {
  if (event.pointerType === 'mouse') world?.look((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
}

// Main sur le décor : un doigt ou la souris tourne, deux doigts ou la molette approchent, un appui bref ouvre la fleur.
const fingers = new Map<number, { x: number; y: number }>();
let travelled = 0;
/** Numéro de la dernière question « quelle fleur ? » : une réponse en retard ne compte plus. */
let asked = 0;

const under = async (event: PointerEvent): Promise<string | null> => await world?.pick(event.clientX, event.clientY) ?? null;

function grab(event: PointerEvent): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (fingers.size === 1) travelled = 0;
  asked += 1;
}

function drag(event: PointerEvent): void {
  const finger = fingers.get(event.pointerId);
  if (!finger) return void hover(event);
  const dx = event.clientX - finger.x;
  const dy = event.clientY - finger.y;
  const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
  if (other) {
    const before = Math.hypot(finger.x - other.x, finger.y - other.y);
    const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
    if (before > 8 && after > 8) world?.orbit(0, 0, before / after);
  } else if (travelled + Math.abs(dx) + Math.abs(dy) > 6) world?.orbit(-dx * TURN_PER_PIXEL, event.pointerType === 'mouse' ? dy * 0.03 : 0);
  travelled += Math.abs(dx) + Math.abs(dy);
  finger.x = event.clientX;
  finger.y = event.clientY;
  tag.value = null;
}

async function release(event: PointerEvent): Promise<void> {
  const alone = fingers.delete(event.pointerId) && !fingers.size;
  if (!alone || event.type !== 'pointerup' || travelled > 8) return;
  const id = await under(event);
  if (id) void navigateTo(words.value.to(`/fleur/${id}`));
}

async function hover(event: PointerEvent): Promise<void> {
  if (event.pointerType !== 'mouse') return;
  const mine = ++asked;
  const id = await under(event);
  if (mine !== asked) return;
  if (id !== (tag.value?.id ?? null)) world?.light(id);
  const flower = id ? words.value.flowerById(id) : null;
  tag.value = flower ? { id: flower.id, title: flower.title, x: event.clientX, y: event.clientY } : null;
}

function leave(): void {
  asked += 1;
  if (tag.value) world?.light(null);
  tag.value = null;
}

function zoom(event: WheelEvent): void {
  if (flowerId.value) return;
  event.preventDefault();
  world?.orbit(0, 0, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.0016));
}

/** Un lien vers une fleur, survolé ou atteint au clavier, allume la sienne dans l'arbre. */
function follow(event: Event): void {
  const link = (event.target as Element | null)?.closest?.('a[href^="/fleur/"], a[href^="/en/fleur/"]');
  if (link) world?.light(link.getAttribute('href')!.split('/').pop()!);
  else if (!tag.value) world?.light(null, openCategory());
}

const openCategory = (): string | null => document.querySelector<HTMLElement>('details[open][data-category]')?.dataset.category ?? null;
const unfold = (): void => world?.light(null, openCategory());

const scrolled = (): void => { reading.value = scrollY > 40; };

function press(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (document.querySelector(':popover-open')) return; // le volet se ferme de lui-même
  if (event.key === 'Escape') {
    if (telling.value) world?.tell('skip');
    else if (flowerId.value) void navigateTo(words.value.to('/'));
    return;
  }
  // Les flèches ne sont prises que si rien d'autre ne les attend.
  if (document.activeElement?.matches('input, button, summary') || flowerId.value || !explorable.value) return;
  const turn = { ArrowLeft: -0.16, ArrowRight: 0.16 }[event.key];
  if (turn) world?.orbit(turn, 0);
  else if (event.key === '+' || event.key === '-') world?.orbit(0, 0, event.key === '+' ? 0.88 : 1.14);
}

watch(filming, (on) => document.documentElement.classList.toggle('film', on));

watch(flowerId, (id) => {
  if (id) {
    unveil();
    invite(false);
    const flower = words.value.flowerById(id);
    if (flower) chime(flower.category);
  }
  tag.value = null;
  world?.focus(id);
});

onMounted(() => {
  restoreSound();
  still.value = matchMedia('(prefers-reduced-motion: reduce)').matches;
  addEventListener('pointermove', gaze, { passive: true });
  addEventListener('keydown', press);
  addEventListener('scroll', scrolled, { passive: true });
  document.addEventListener('pointerover', follow, { passive: true });
  document.addEventListener('focusin', follow);
  document.addEventListener('toggle', unfold, true); // `toggle` ne remonte pas
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) {
    state.value = 'waiting';
    unveil();
  } else if ('requestIdleCallback' in window) requestIdleCallback(() => void open(), { timeout: 1200 });
  else setTimeout(() => void open(), 200);
});

onBeforeUnmount(() => {
  gone = true;
  document.documentElement.classList.remove('film');
  removeEventListener('pointermove', gaze);
  removeEventListener('keydown', press);
  removeEventListener('scroll', scrolled);
  document.removeEventListener('pointerover', follow);
  document.removeEventListener('focusin', follow);
  document.removeEventListener('toggle', unfold, true);
  world?.dispose();
});
</script>

<template>
  <div class="stage" :class="{ ready: ready && !changing, skipping: phase === 'skipping' }">
    <canvas ref="canvas" aria-hidden="true" />
  </div>
  <!-- La partie libre de l'écran. Tout ce qu'elle permet existe aussi en HTML : la liste ouvre les mêmes fleurs. -->
  <div
    v-if="explorable" class="reach" :class="{ open: flowerId, pointing: tag }" aria-hidden="true"
    @pointerdown="grab" @pointermove="drag" @pointerup="release" @pointercancel="release" @pointerleave="leave" @wheel="zoom"
  />
  <p v-if="tag" class="tag" aria-hidden="true" :style="{ transform: `translate(${tag.x}px, ${tag.y}px)` }">{{ tag.title }}</p>
  <!-- Hors du décor : dedans, les commandes passeraient sous la page. -->
  <div class="controls" :class="{ pinned: flowerId }">
    <button v-if="state === 'waiting'" type="button" @click="open">{{ words.ui.show3d }}</button>
    <template v-else-if="state === 'on' && telling">
      <button type="button" class="with-icon" @click="world?.tell('skip')"><SkipForward />{{ words.ui.skip }}</button>
      <!-- L'engrenage est caché pendant le récit : on doit pouvoir y couper le son, ou le mettre dès la première visite. -->
      <LazySoundToggle :ui="words.ui" :on="sounding" @toggle="toggleSound" />
      <button type="button" class="icon tip end" :aria-label="phase === 'paused' ? words.ui.resume : words.ui.pause" @click="world?.tell(phase === 'paused' ? 'resume' : 'pause')">
        <component :is="phase === 'paused' ? Play : Pause" />
      </button>
    </template>
    <template v-else-if="state === 'on' && !busy">
      <!-- Il ne sert qu'une fois le décor ouvert : il se charge avec lui, pas avec le texte. -->
      <LazySceneSettings
        :ui="words.ui" :look="look" :tier="shown" :still="still" :changing="changing" :replayable="!still && !flowerId" :sound="sounding" :volume="volume"
        @look="pickLook" @tier="pick" @still="toggleStill" @replay="world?.tell('replay')" @sound="toggleSound" @volume="setVolume"
      />
    </template>
    <!-- Sans cette ligne, une image fixe et pas de réglages passent pour une panne. Ailleurs qu'à l'accueil, elle gênerait la lecture. -->
    <p v-else-if="state === 'off' && home" class="notice">{{ words.ui.unavailable }}</p>
  </div>
  <LazyFilmCaption v-if="state === 'on' && filming" :cue="cue" :paused="phase === 'paused'" :words="words" />
  <LazyPerfGauge v-if="measuring && state === 'on' && world" :world="world" :still="still" @busy="busy = $event" />
  <SeedLoader v-if="state === 'loading' && progress !== null" :progress="progress" :label="words.ui.loadingLabel" :text="words.ui.loading" />
  <p v-if="inviting && phase === 'exploring' && home" class="hint">{{ words.ui.hint }}</p>
</template>

<style scoped>
.stage {
  position: fixed;
  inset: 0;
  z-index: -1;
  background: #0a1626 url('/nuit.webp') 50% 50% / cover no-repeat;
}

/* L'arbre va pousser : l'image d'attente montre l'île avant lui, sinon il serait grand, puis disparaîtrait pour naître. */
:global(html.a-naitre .stage) {
  background-image: url('/aube.webp');
}

canvas {
  display: block;
  width: 100%;
  height: 100%;
  opacity: 0;
  transition: opacity 1.2s var(--ease-out);
}

.ready canvas {
  opacity: 1;
}

/* Passer le récit : un fondu par l'image fixe, où l'arbre est déjà grand. Elle reste tant que le vrai n'est pas téléchargé. */
.skipping canvas {
  opacity: 0;
  transition-duration: 0.3s;
}

.reach {
  position: fixed;
  inset: 0 0 0 calc(clamp(0rem, 4vw, 4.5rem) + min(29rem, 52vw));
  z-index: 1;
  cursor: grab;
  touch-action: pan-y;
}

.reach.open {
  left: calc(var(--edge) + var(--sheet));
}

.reach:active {
  cursor: grabbing;
}

.reach.pointing {
  cursor: pointer;
}

.tag {
  position: fixed;
  top: 0;
  left: 0;
  z-index: 2;
  margin: 1.1rem 0 0 1.1rem;
  padding: 0.3rem 0.7rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--warm);
  font-family: var(--serif);
  pointer-events: none;
}

.notice {
  margin: 0;
  padding: 0.5rem 0.9rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--moon);
}

.hint {
  position: fixed;
  bottom: max(1.6rem, env(safe-area-inset-bottom));
  left: 67%;
  z-index: 2;
  padding: 0.3rem 0.9rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--warm);
  font-family: var(--serif);
  pointer-events: none;
  translate: -50% 0;
  animation: hint 0.6s var(--ease-out);
}

@keyframes hint {
  from {
    opacity: 0;
  }
}

/* Le voile sert la lecture du texte ; en CSS, il ne coûte rien au moteur. */
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(7 17 31 / 0.9), rgb(7 17 31 / 0.86) calc(var(--edge) + min(23rem, 48vw)), rgb(7 17 31 / 0.5) calc(var(--edge) + min(31rem, 60vw)), transparent calc(var(--edge) + min(42rem, 74vw)));
  pointer-events: none;
}

/* Le film prend l'écran : le voile du texte s'efface avec lui. */
.stage::after {
  transition: opacity 0.7s var(--ease-out);
}

:global(html.film .stage::after) {
  opacity: 0;
}

.controls {
  position: fixed;
  right: max(1rem, env(safe-area-inset-right));
  bottom: max(1rem, env(safe-area-inset-bottom));
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: flex-end;
  font-size: 0.875rem;
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .stage::after {
    background: linear-gradient(0deg, rgb(7 17 31 / 0.92) 30%, transparent 66%);
  }

  .controls {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    bottom: auto;
    left: max(1rem, env(safe-area-inset-left));
  }

  /* Les commandes sont en haut : leur infobulle s'ouvre dessous. */
  .controls :deep(.tip::after) {
    top: calc(100% + 0.5rem);
    bottom: auto;
  }

  /* Sur une fiche, la page défile pour tirer la feuille : le bouton reste à sa place, au bout de sa barre. */
  .controls.pinned {
    position: fixed;
    left: auto;
    z-index: 4;
  }

  .hint {
    position: absolute;
    top: calc(46svh - 3.4rem); /* juste au-dessus du nom, qui commence à 46svh */
    bottom: auto;
    left: 50%;
    white-space: nowrap;
  }

  .reach {
    position: absolute;
    inset: 0 0 auto;
    height: 44svh;
  }

  .reach.open {
    left: 0;
    height: calc(100svh - var(--low));
  }
}
</style>
