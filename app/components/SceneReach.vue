<script setup lang="ts">
import type { World } from '~/engine/host';

/**
 * La main du visiteur sur le décor : un doigt ou la souris tourne, deux doigts ou la molette approchent, un appui bref ouvre la fleur.
 * Tout ce que cette zone permet existe aussi en HTML : la liste ouvre les mêmes fleurs.
 * `over` : la fleur montrée. `wide` : pas de texte à l'écran, le décor se touche partout.
 */
const props = defineProps<{ world: World; flower: string | null; wide: boolean }>();
const emit = defineEmits<{ open: [id: string] }>();
const over = defineModel<string | null>('over', { required: true });

const TURN_PER_PIXEL = 0.0052;
const fingers = new Map<number, { x: number; y: number }>();
let travelled = 0;
/** Numéro de la dernière question « quelle fleur ? » : une réponse en retard ne compte plus. */
let asked = 0;

const under = (event: PointerEvent): Promise<string | null> => props.world.pick(event.clientX, event.clientY);

function grab(event: PointerEvent): void {
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (fingers.size === 1) travelled = 0;
  asked += 1;
  // Au doigt, la fleur s'ouvre dès l'appui : le visiteur sait laquelle il tient avant de lever la main.
  if (event.pointerType !== 'mouse') void show(event);
}

/** Allume la fleur sous ce point. */
async function show(event: PointerEvent): Promise<void> {
  const mine = ++asked;
  const id = await under(event);
  if (mine !== asked || id === over.value) return;
  over.value = id;
  props.world.light(id);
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
    if (before > 8 && after > 8) props.world.orbit(0, 0, before / after);
  } else if (travelled + Math.abs(dx) + Math.abs(dy) > 6) props.world.orbit(-dx * TURN_PER_PIXEL, dy * 0.03);
  travelled += Math.abs(dx) + Math.abs(dy);
  finger.x = event.clientX;
  finger.y = event.clientY;
  if (travelled > 8) leave();
}

async function release(event: PointerEvent): Promise<void> {
  const alone = fingers.delete(event.pointerId) && !fingers.size;
  if (!alone || event.type !== 'pointerup' || travelled > 8) return void (event.pointerType !== 'mouse' && leave());
  const id = await under(event);
  if (id) emit('open', id);
  else leave();
}

function hover(event: PointerEvent): void {
  if (event.pointerType === 'mouse') void show(event);
}

function leave(): void {
  asked += 1;
  if (over.value) props.world.light(null);
  over.value = null;
}

function zoom(event: WheelEvent): void {
  if (props.flower) return;
  event.preventDefault();
  props.world.orbit(0, 0, Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.0016));
}
</script>

<template>
  <div
    class="reach" :class="{ open: flower, pointing: over, wide }" aria-hidden="true"
    @pointerdown="grab" @pointermove="drag" @pointerup="release" @pointercancel="release" @pointerleave="leave" @wheel="zoom"
  />
</template>

<style scoped>
.reach {
  position: fixed;
  inset: 0 0 0 calc(clamp(0rem, 4vw, 4.5rem) + min(29rem, 52vw));
  z-index: 1;
  cursor: grab;
  touch-action: none; /* rien ne défile dessous : le doigt tourne autour de l'arbre dans tous les sens */
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent; /* sinon Android peint toute la zone en bleu à chaque appui : c'est la fleur qui répond */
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

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .reach {
    inset: 0 0 auto;
    height: calc(var(--tree) - 0.5rem);
  }

  .reach.open {
    left: 0;
    height: calc(100dvh - var(--low));
  }
}

/* Sans texte, tout l'écran se prend en main ; la frise et la légende passent devant. */
.reach.wide {
  inset: 0;
  height: auto;
}
</style>
