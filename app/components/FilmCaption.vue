<script setup lang="ts">
import { journey, type Flower } from '~/data/portfolio';
import type { Words } from '~/data/ui';
import { filmShift } from '~/engine/camera';
import type { Cue } from '~/engine/host';

/**
 * Le film d'ouverture, côté page : la légende de la fleur qui s'ouvre, et la frise des années.
 * Tout est décor (`aria-hidden`) : les mêmes textes sont dans la liste de l'accueil et sur chaque fiche.
 */
const props = defineProps<{ cue: Cue; paused: boolean; words: Pick<Words, 'flowers' | 'kinds'> }>();

const flowerById = (id: string | undefined): Flower | undefined => props.words.flowers.find((one) => one.id === id);
const year = (id: string): string => flowerById(id)?.period?.match(/\d{4}/)?.[0] ?? '';
const years = computed(() => journey.map(year));

const flower = computed(() => (props.cue.shown ? flowerById(journey[props.cue.stop]) : undefined));

/** Où se tient la fleur, en part de l'image : la caméra la garde là pendant tout le plan. */
const spot = ref({ x: '50%', y: '50%' });
const place = (): void => {
  const [x, y] = filmShift(innerWidth, innerHeight, props.cue.side);
  spot.value = { x: `${50 - x * 100}%`, y: `${50 - y * 100}%` };
};
watch(() => props.cue, place, { immediate: true });
onMounted(() => addEventListener('resize', place));
onBeforeUnmount(() => removeEventListener('resize', place));
</script>

<template>
  <div class="film" :class="{ paused }" aria-hidden="true">
    <Transition name="caption">
      <FlowerCaption v-if="flower" :key="flower.id" :flower="flower" :kind="words.kinds[flower.category]" :x="spot.x" :y="spot.y" :side="cue.side" />
    </Transition>
    <ol v-if="cue.stop >= 0" class="years">
      <li v-for="(at, i) in years" :key="i" :class="{ past: i < cue.stop, now: i === cue.stop }"><span v-if="at !== years[i - 1]" :class="{ lit: at === years[cue.stop] }">{{ at }}</span></li>
    </ol>
  </div>
</template>

<style scoped>
.film {
  position: fixed;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}

/* Quelqu'un parcourt la page au clavier : elle est revenue, la légende s'efface devant elle. */
:global(html:has(.home:focus-within) .film) {
  visibility: hidden;
}

.paused :deep(*),
.paused :deep(*)::before,
.paused :deep(*)::after {
  animation-play-state: paused;
}

@media (prefers-reduced-motion: reduce) {
  .years {
    animation: none;
  }
}

/* La frise : une encoche par branche, son année, et le chemin parcouru. */
.years {
  position: absolute;
  bottom: max(1.4rem, env(safe-area-inset-bottom));
  left: 50%;
  display: flex;
  width: min(38rem, 100% - 26rem);
  padding: 0;
  color: var(--moon);
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  list-style: none;
  translate: -50% 0;
  animation: rise 0.5s var(--ease-out) both;
}

.years li {
  position: relative;
  flex: 1;
  height: 2.1rem;
  border-top: 2px solid rgb(169 200 232 / 0.35);
  transition: border-color 0.4s;
}

.years li::before {
  content: '';
  position: absolute;
  top: calc(-0.3rem - 1px);
  left: 0;
  width: 0.6rem;
  height: 0.6rem;
  background: var(--moon);
  rotate: 45deg;
  scale: 0.6;
  transition: scale 0.3s var(--ease-out), background-color 0.3s;
}

.years li:last-child {
  flex: 0 0 0.6rem;
  border-color: transparent;
}

.years span {
  position: absolute;
  top: 0.45rem;
  left: 0.3rem;
  padding: 0 0.25rem;
  border-radius: 3px;
  background: rgb(7 17 31 / 0.62);
  line-height: 1.35;
  translate: -50% 0;
  transition: color 0.3s;
}

.years .past {
  border-top-color: var(--gold);
}

.years .past::before,
.years .now::before {
  background: var(--gold);
}

.years .lit {
  color: var(--warm);
}

.years .now::before {
  scale: 1.25;
}

@keyframes rise {
  from {
    opacity: 0;
    translate: -50% 1rem;
  }
}

/* Image debout : la frise prend toute la largeur. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .years {
    width: calc(100% - 2 * var(--gutter) - 1rem);
  }
}

/* Entre le bord et les boutons : au milieu, les années se toucheraient. */
@media (min-aspect-ratio: 23/20) and (max-width: 56rem) {
  .years {
    left: calc(var(--gutter) + 50% - 7.5rem);
    width: calc(100% - 2 * var(--gutter) - 13rem);
  }
}

/* Écran étroit : sans cela, 2018 et 2019 se toucheraient. */
@media (max-width: 26rem) {
  .years {
    font-size: 0.875rem;
  }
}
</style>
