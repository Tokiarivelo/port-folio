<script setup lang="ts">
import { Pause, Play, SkipForward } from '@lucide/vue';
import { flowers, journey } from '~/data/portfolio';
import { parseLook, parseTier, type LookId } from '~/engine/choices';
import type { Cue, Pointed, World } from '~/engine/host';
import type { Phase } from '~/engine/timeline';

// Le décor derrière toutes les pages. Le HTML est complet et lisible sans lui : il n'arrive qu'une fois la page affichée.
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
/** La fleur montrée et sa place à l'écran, suivie par le moteur : celle que le visiteur désigne, sinon celle qui invite. */
const spot = shallowRef<Pointed | null>(null);
/** La fleur sous le curseur. */
const over = ref<string | null>(null);
/** Assez de place, et un curseur : la légende entière. Au doigt ou sur un écran étroit, le nom seul. */
const roomy = ref(false);
const { shown, chosen, restore, choose } = useQuality();
const { look, lookChosen, restoreLook, chooseLook, storySeen, markStorySeen } = useDecor();
const { hasChosen } = useVisitor();
const { on: sounding, volume, restoreSound, toggleSound, setVolume, story, chime } = useSound();
/** Jusqu'au premier choix, une ligne dit quoi faire. */
const inviting = ref(false);
const flowerId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null));
/** Où en est le film d'ouverture : la page lui laisse l'écran, puis reprend sa place. */
const cue = ref<Cue>({ stop: -1, shown: false, side: 1 });
const filming = computed(() => cue.value.stop >= 0 && !flowerId.value);
const telling = computed(() => phase.value === 'growing' || phase.value === 'paused' || phase.value === 'skipping');
/** Les pages de lecture gardent toute leur surface ; ailleurs, la partie libre se prend en main. */
const explorable = computed(() => state.value === 'on' && (home.value || flowerId.value !== null));
/** Le visiteur a effacé les textes pour voir l'arbre en entier. La fleur approchée, elle, reste dans l'adresse. */
const wide = ref(false);
const bare = computed(() => wide.value && explorable.value);
/** L'étape choisie sur la frise du film : on y va dès que l'arbre est grand. */
let chosenStep: string | null = null;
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
    const [{ openWorld }, { lastingOf }] = await Promise.all([import('~/engine/remote'), import('~/data/caption')]); // ne servent qu'au décor : pas avec le texte
    world = await openWorld(canvas.value, {
      tier: restore(parseTier),
      still: still.value,
      at,
      eye: eye?.every(Number.isFinite) ? eye : undefined,
      story: number('recit') ?? (first ? 'play' : undefined),
      look: restoreLook(parseLook),
      focus: flowerId.value,
      flowers: flowers.map(({ id, category, featured }) => ({ id, category, featured, stop: journey.includes(id) ? journey.indexOf(id) : undefined, reading: journey.includes(id) ? lastingOf(words.value.flowerById(id)!) : undefined })),
      cloudsUrl: '/nuages.webp',
      treesUrl: '/models/',
      barkUrl: '/textures/ecorce.webp',
      onProgress: (share) => { progress.value = ENGINE_SHARE + (1 - ENGINE_SHARE) * share; },
      onTier: (tier) => { shown.value = tier; },
      onCue: (next) => { cue.value = next; },
      onSpot: (next) => { spot.value = next; },
      onPhase: (next) => {
        phase.value = next;
        // Dès qu'on passe ou que l'arbre est grand, l'image de fond redevient la sienne.
        if (next === 'skipping' || next === 'exploring') unveil();
        if (next === 'exploring') {
          markStorySeen();
          if (chosenStep) visit(chosenStep);
          chosenStep = null;
        }
        if (next !== 'growing') story(null);
      },
      onStory: story,
    }, query.get('fil') === 'page' ? 'page' : 'worker');
    if (gone) return world.dispose();
    world.focus(flowerId.value); // la page a pu changer pendant le chargement
    inviting.value = !flowerId.value && !hasChosen();
    world.beckon(true);
    address();
    (window as { __world?: World }).__world = world;
    state.value = 'on';
    ready.value = true;
  } catch (error) {
    console.warn('Décor 3D indisponible, image fixe conservée.', error);
    state.value = 'off';
    unveil();
  }
}

/** L'arbre et la qualité choisis se lisent dans l'adresse : la copier, c'est partager ce qu'on voit. `all` : les dire même sans choix. */
function address(all = false): void {
  const query = new URLSearchParams(location.search);
  if (all || lookChosen.value) query.set('version', look.value);
  const tier = chosen.value ?? (all ? shown.value : null);
  if (tier) query.set('qualite', tier);
  if (query.size) history.replaceState(history.state, '', `${location.pathname}?${query}${location.hash}`);
}
useRouter().afterEach(() => { if (state.value !== 'waiting') void nextTick(address); });

function pick(value: string): void {
  const tier = parseTier(value);
  if (!tier) return;
  choose(tier);
  address();
  world?.setTier(tier);
}

async function pickLook(value: string): Promise<void> {
  const next = parseLook(value);
  if (!next) return;
  chooseLook(next as LookId);
  address();
  changing.value = true;
  await world?.setLook(next);
  changing.value = false;
}

function toggleStill(): void {
  still.value = !still.value;
  world?.setStill(still.value);
}

/** Où est vraiment le curseur : une page qui bouge sous lui passe aussi pour un survol, sans qu'on ait rien montré. */
let cursor = '';
const at = ({ clientX, clientY }: MouseEvent): string => `${clientX} ${clientY}`;

function gaze(event: PointerEvent): void {
  cursor = at(event);
  if (event.pointerType === 'mouse') world?.look((event.clientX / innerWidth) * 2 - 1, (event.clientY / innerHeight) * 2 - 1);
}

/** La fleur du lien survolé. Une liste qui s'ouvre le glisse sous le curseur, et le dit avant d'annoncer qu'elle s'est ouverte. */
let named: string | null = null;

/** Un lien vers une fleur, survolé ou atteint au clavier, allume la sienne dans l'arbre. */
function follow(event: Event): void {
  if (telling.value || (event instanceof PointerEvent && at(event) === cursor)) return;
  const link = (event.target as Element | null)?.closest?.('a[href^="/fleur/"], a[href^="/en/fleur/"]');
  named = link?.getAttribute('href')?.split('/').pop() ?? null;
  if (named) world?.light(named);
  else if (!over.value) world?.light(null, openCategory());
}

const openCategory = (): string | null => bare.value ? null : document.querySelector<HTMLElement>('details[open][data-category]')?.dataset.category ?? null;
const unfold = (): void => { if (!named) world?.light(null, openCategory()); };

const visit = (id: string): void => void navigateTo(words.value.to(`/fleur/${id}`));

/** Une étape touchée pendant le film : il s'arrête dans son fondu, puis la caméra plonge vers elle, sans que les textes reviennent. */
function fromFilm(id: string): void {
  wide.value = true;
  chosenStep = id;
  world?.tell('skip');
}

async function read(): Promise<void> {
  wide.value = false;
  await nextTick();
  document.querySelector<HTMLElement>('.flower h1')?.focus({ preventScroll: true }); // le bouton touché n'est plus là
}

function press(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (document.querySelector(':popover-open')) return; // le volet se ferme de lui-même
  if (event.key === 'Escape') {
    if (telling.value) world?.tell('skip');
    else if (spot.value?.asked) world?.light(null);
    else if (flowerId.value) void navigateTo(words.value.to('/'));
    else wide.value = false;
    return;
  }
  // Les flèches ne sont prises que si rien d'autre ne les attend.
  if (document.activeElement?.matches('input, button, summary') || flowerId.value || !explorable.value) return;
  const turn = { ArrowLeft: -0.16, ArrowRight: 0.16 }[event.key];
  if (turn) world?.orbit(turn, 0);
  else if (event.key === '+' || event.key === '-') world?.orbit(0, 0, event.key === '+' ? 0.88 : 1.14);
}

watch(filming, (on) => document.documentElement.classList.toggle('film', on));

watch(bare, (on) => {
  document.documentElement.classList.toggle('grand', on);
  world?.widen(on);
  world?.light(null, openCategory());
});

watch(flowerId, (id) => {
  if (id) {
    unveil();
    inviting.value = false;
    const flower = words.value.flowerById(id);
    if (flower) chime(flower.category);
  }
  over.value = null;
  world?.focus(id);
});

onMounted(() => {
  restoreSound();
  still.value = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const room = matchMedia('(hover: hover) and (min-aspect-ratio: 23/20) and (min-width: 48rem)');
  roomy.value = room.matches;
  room.addEventListener('change', () => { roomy.value = room.matches; });
  addEventListener('pointermove', gaze, { passive: true });
  addEventListener('keydown', press);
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
  document.documentElement.classList.remove('film', 'grand');
  removeEventListener('pointermove', gaze);
  removeEventListener('keydown', press);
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
  <!-- La partie libre de l'écran, prise en main. Elle se charge avec le décor. -->
  <LazySceneReach v-if="explorable && world" v-model:over="over" :world="world" :flower="flowerId" :wide="bare" @open="visit" />
  <LazyFlowerNames v-if="explorable && phase === 'exploring' && !flowerId" :spot="spot" :roomy="roomy" :wide="bare" :words="words" />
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
        :ui="words.ui" :look="look" :tier="shown" :still="still" :changing="changing" :replayable="!still && !flowerId" :sound="sounding" :volume="volume" :wide="wide"
        @wide="wide = !wide" @share="address(true)" @look="pickLook" @tier="pick" @still="toggleStill" @replay="world?.tell('replay')" @sound="toggleSound" @volume="setVolume"
      />
    </template>
    <!-- Sans cette ligne, une image fixe et pas de réglages passent pour une panne. Ailleurs qu'à l'accueil, elle gênerait la lecture. -->
    <p v-else-if="state === 'off' && home" class="notice">{{ words.ui.unavailable }}</p>
  </div>
  <!-- Après les commandes : au clavier, la frise vient juste derrière le bouton qui l'a ouverte. -->
  <LazyWideView v-if="bare && phase === 'exploring'" :id="flowerId" :spot="spot" :still="still" :words="words" @go="visit" @read="read" @back="home || navigateTo(words.to('/'))" />
  <LazyFilmCaption v-if="state === 'on' && filming" :cue="cue" :paused="phase === 'paused'" :words="words" @go="fromFilm" />
  <LazyPerfGauge v-if="measuring && state === 'on' && world" :world="world" :still="still" @busy="busy = $event" />
  <SeedLoader v-if="state === 'loading' && progress !== null" :progress="progress" :label="words.ui.loadingLabel" :text="words.ui.loading" />
  <p v-if="inviting && phase === 'exploring' && home && !wide" class="hint">{{ roomy ? words.ui.hint : words.ui.hintTouch }}</p>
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

.notice {
  margin: 0;
  padding: 0.5rem 0.9rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--moon);
}

/* Téléphone couché : elle reste dans la moitié du décor, sans toucher les liens de l'accueil. */
@media (min-aspect-ratio: 23/20) and (max-height: 33.99rem) {
  .notice {
    max-width: 38vw;
  }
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

/* Téléphone couché : en bas, elle toucherait les liens d'un côté ou les commandes de l'autre. */
@media (min-aspect-ratio: 23/20) and (max-height: 33.99rem) {
  .hint {
    top: 0.75rem;
    right: max(1rem, env(safe-area-inset-right));
    bottom: auto;
    left: auto;
    white-space: nowrap;
    translate: none;
  }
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

:global(html.film .stage::after),
:global(html.grand .stage::after) {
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
    top: max(0.75rem, env(safe-area-inset-top));
    bottom: auto;
    left: max(1rem, env(safe-area-inset-left));
  }

  /* Les commandes sont en haut : leur infobulle s'ouvre dessous. */
  .controls :deep(.tip::after) {
    top: calc(100% + 0.5rem);
    bottom: auto;
  }

  /* Sur une fiche, le bouton passe au-dessus de la feuille, au bout de sa barre. */
  .controls.pinned {
    left: auto;
    z-index: 4;
  }

  .hint {
    top: calc(max(0.75rem, env(safe-area-inset-top)) + 0.35rem); /* dans le ciel, sur la ligne des commandes */
    bottom: auto;
    left: max(1rem, env(safe-area-inset-left));
    padding-inline: min(0.6rem, 1.8vw);
    font-size: min(1em, 4vw); /* à 320 px, elle laisse leur place aux deux boutons */
    white-space: nowrap;
    translate: none;
  }

  /* Écran très court : dans ce peu de ciel, elle couvrirait le nom des fleurs. */
  @media (max-height: 30rem) {
    .hint {
      display: none;
    }
  }
}
</style>
