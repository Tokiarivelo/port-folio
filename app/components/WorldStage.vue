<script setup lang="ts">
import { flowerById, flowers } from '~/data/portfolio';
import { LOOKS, parseLook, type LookId } from '~/engine/looks';
import { parseTier, TIERS, type Tier } from '~/engine/quality';
import type { World } from '~/engine/host';
import type { Phase } from '~/engine/timeline';

// Le décor derrière toutes les pages. Le HTML est complet et lisible sans lui : il n'arrive qu'une fois la page affichée.
const LABELS: Record<Tier, string> = { performance: 'Qualité légère', balanced: 'Qualité équilibrée', high: 'Qualité haute' };
const TURN_PER_PIXEL = 0.0052;

const route = useRoute();
const canvas = useTemplateRef('canvas');
const ready = ref(false);
/** `waiting` : économie de données, le visiteur décide. `off` : pas de WebGL, l'image fixe reste. */
const state = ref<'loading' | 'waiting' | 'on' | 'off'>('loading');
const phase = ref<Phase>('loading');
const still = ref(false);
const changing = ref(false);
/** Nom de la fleur sous le curseur, et où l'écrire. */
const tag = ref<{ id: string; title: string; x: number; y: number } | null>(null);
const { shown, restore, choose } = useQuality();
const { look, restoreLook, chooseLook, storySeen, markStorySeen } = useDecor();
const telling = computed(() => phase.value === 'growing' || phase.value === 'paused' || phase.value === 'skipping');
const flowerId = computed(() => (typeof route.params.id === 'string' ? route.params.id : null));
/** Les pages de lecture gardent toute leur surface ; ailleurs, la partie libre se prend en main. */
const explorable = computed(() => state.value === 'on' && (route.path === '/' || flowerId.value !== null));
let world: World | null = null;
let gone = false;

/** Rend l'image fixe de l'arbre adulte (la classe est posée par le script d'en-tête, nuxt.config.ts). */
const unveil = (): void => document.documentElement.classList.remove('a-naitre');

async function open(): Promise<void> {
  if (!canvas.value) return;
  state.value = 'loading';
  try {
    const { createWorld } = await import('~/engine/host');
    // Réservé aux images de contrôle (scripts/look.mjs) : `t` fige l'heure, `recit` le récit, `oeil` la caméra.
    const query = new URLSearchParams(location.search);
    const number = (key: string): number | undefined => (query.has(key) && Number.isFinite(Number(query.get(key))) ? Number(query.get(key)) : undefined);
    const at = number('t');
    const eye = query.get('oeil')?.split(',').map(Number);
    const first = route.path === '/' && !still.value && at === undefined && !eye && !storySeen();
    world = await createWorld(canvas.value, {
      tier: restore(parseTier),
      still: still.value,
      at,
      eye: eye?.every(Number.isFinite) ? eye : undefined,
      story: number('recit') ?? (first ? 'play' : undefined),
      look: restoreLook(parseLook),
      focus: flowerId.value,
      flowers: flowers.map(({ id, category, featured }) => ({ id, category, featured })),
      cloudsUrl: '/nuages.webp',
      treeUrl: (file) => `/models/${file}`,
      barkUrl: '/textures/ecorce.webp',
      onTier: (tier) => { shown.value = tier; },
      onPhase: (next) => {
        phase.value = next;
        // Dès qu'on passe ou que l'arbre est grand, l'image de fond redevient la sienne.
        if (next === 'skipping' || next === 'exploring') unveil();
        if (next === 'exploring') markStorySeen();
      },
    });
    if (gone) return world.dispose();
    world.focus(flowerId.value); // la page a pu changer pendant le chargement
    (window as { __world?: World }).__world = world;
    state.value = 'on';
    ready.value = true;
  } catch (error) {
    console.warn('Décor 3D indisponible, image fixe conservée.', error);
    state.value = 'off';
    unveil();
  }
}

function pick(event: Event): void {
  const tier = parseTier((event.target as HTMLSelectElement).value);
  if (!tier) return;
  choose(tier);
  world?.setTier(tier);
}

async function pickLook(event: Event): Promise<void> {
  const next = parseLook((event.target as HTMLSelectElement).value);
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

const under = (event: PointerEvent): string | null => world?.pick(event.clientX, event.clientY) ?? null;

function grab(event: PointerEvent): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (fingers.size === 1) travelled = 0;
}

function drag(event: PointerEvent): void {
  const finger = fingers.get(event.pointerId);
  if (!finger) return hover(event);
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

function release(event: PointerEvent): void {
  const alone = fingers.delete(event.pointerId) && !fingers.size;
  if (!alone || event.type !== 'pointerup' || travelled > 8) return;
  const id = under(event);
  if (id) void navigateTo(`/fleur/${id}`);
}

function hover(event: PointerEvent): void {
  if (event.pointerType !== 'mouse') return;
  const id = under(event);
  if (id !== (tag.value?.id ?? null)) world?.light(id);
  const flower = id ? flowerById(id) : null;
  tag.value = flower ? { id: flower.id, title: flower.title, x: event.clientX, y: event.clientY } : null;
}

function leave(): void {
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
  const link = (event.target as Element | null)?.closest?.('a[href^="/fleur/"]');
  if (link) world?.light(link.getAttribute('href')!.split('/').pop()!);
  else if (!tag.value) world?.light(null, openCategory());
}

const openCategory = (): string | null => document.querySelector<HTMLElement>('details[open][data-category]')?.dataset.category ?? null;
const unfold = (): void => world?.light(null, openCategory());

function press(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'Escape') {
    if (telling.value) world?.tell('skip');
    else if (flowerId.value) void navigateTo('/');
    return;
  }
  // Les flèches ne sont prises que si rien d'autre ne les attend.
  if (document.activeElement !== document.body || flowerId.value || !explorable.value) return;
  const turn = { ArrowLeft: -0.16, ArrowRight: 0.16 }[event.key];
  if (turn) world?.orbit(turn, 0);
  else if (event.key === '+' || event.key === '-') world?.orbit(0, 0, event.key === '+' ? 0.88 : 1.14);
}

watch(flowerId, (id) => {
  if (id) unveil();
  tag.value = null;
  world?.focus(id);
});

onMounted(() => {
  still.value = matchMedia('(prefers-reduced-motion: reduce)').matches;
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
  <!-- La partie libre de l'écran. Tout ce qu'elle permet existe aussi en HTML : la liste ouvre les mêmes fleurs. -->
  <div
    v-if="explorable" class="reach" :class="{ open: flowerId, pointing: tag }" aria-hidden="true"
    @pointerdown="grab" @pointermove="drag" @pointerup="release" @pointercancel="release" @pointerleave="leave" @wheel="zoom"
  />
  <p v-if="tag" class="tag" aria-hidden="true" :style="{ transform: `translate(${tag.x}px, ${tag.y}px)` }">{{ tag.title }}</p>
  <!-- Hors du décor : dedans, les commandes passeraient sous la page. -->
  <div class="controls">
    <button v-if="state === 'waiting'" type="button" @click="open">Afficher le décor 3D</button>
    <template v-else-if="state === 'on' && telling">
      <button type="button" @click="world?.tell('skip')">Passer</button>
      <button type="button" @click="world?.tell(phase === 'paused' ? 'resume' : 'pause')">{{ phase === 'paused' ? 'Reprendre' : 'Pause' }}</button>
    </template>
    <template v-else-if="state === 'on'">
      <button type="button" @click="toggleStill">{{ still ? 'Animer' : 'Figer' }}</button>
      <button v-if="!still && !flowerId" type="button" @click="world?.tell('replay')">Revoir la croissance</button>
      <select :value="look" aria-label="Version du décor" :disabled="changing" @change="pickLook">
        <option v-for="{ id, label } in LOOKS" :key="id" :value="id">{{ label }}</option>
      </select>
      <select class="quality" :value="shown" aria-label="Qualité du décor" @change="pick">
        <option v-for="tier in TIERS" :key="tier" :value="tier">{{ LABELS[tier] }}</option>
      </select>
    </template>
  </div>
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

/* Passer le récit : un fondu par l'image fixe, où l'arbre est déjà grand. */
.skipping canvas {
  animation: blink 0.6s ease-in-out;
}

@keyframes blink {
  45%,
  55% {
    opacity: 0;
  }
}

.reach {
  position: fixed;
  inset: 0 0 0 calc(clamp(0rem, 4vw, 4.5rem) + 29rem);
  z-index: 1;
  cursor: grab;
  touch-action: pan-y;
}

.reach.open {
  left: calc(clamp(0rem, 4vw, 4.5rem) + 32rem);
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
  background: rgb(7 17 31 / 0.86);
  color: var(--warm);
  font-family: var(--serif);
  pointer-events: none;
}

/* Le voile sert la lecture du texte ; en CSS, il ne coûte rien au moteur. */
.stage::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, rgb(7 17 31 / 0.78), rgb(7 17 31 / 0.45) 34%, transparent 58%);
  pointer-events: none;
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

@media (max-width: 47.99rem) {
  .stage::after {
    background: linear-gradient(0deg, rgb(7 17 31 / 0.92) 30%, transparent 66%);
  }

  .controls {
    position: absolute;
    top: max(0.75rem, env(safe-area-inset-top));
    bottom: auto;
    left: max(1rem, env(safe-area-inset-left));
  }

  .reach {
    position: absolute;
    inset: 0 0 auto;
    height: 44svh;
  }

  .reach.open {
    left: 0;
    height: 34svh;
  }
}
</style>
