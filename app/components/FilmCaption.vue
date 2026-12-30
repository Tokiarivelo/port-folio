<script setup lang="ts">
import { journey, type Flower } from '~/data/portfolio';
import type { Words } from '~/data/ui';
import { filmShift } from '~/engine/camera';
import type { Cue } from '~/engine/host';

/**
 * Le film d'ouverture, côté page : la légende de la fleur qui s'ouvre, et la frise des années, où l'on peut choisir une étape.
 * La légende est du décor (`aria-hidden`) : les mêmes textes sont dans la liste de l'accueil et sur chaque fiche.
 */
const props = defineProps<{ cue: Cue; paused: boolean; words: Pick<Words, 'flowers' | 'kinds' | 'lang' | 'ui'> }>();
const emit = defineEmits<{ go: [id: string] }>();

const flowerById = (id: string | undefined): Flower | undefined => props.words.flowers.find((one) => one.id === id);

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
  <div class="film" :class="{ paused }">
    <Transition name="caption">
      <FlowerCaption v-if="flower" :key="flower.id" aria-hidden="true" :flower="flower" :kind="words.kinds[flower.category]" :x="spot.x" :y="spot.y" :side="cue.side" />
    </Transition>
    <JourneyLine v-if="cue.stop >= 0" :stop="cue.stop" :words="words" @go="emit('go', $event)" />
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
</style>
