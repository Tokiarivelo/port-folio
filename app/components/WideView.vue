<script setup lang="ts">
import { ArrowLeft, BookOpen } from '@lucide/vue';
import { journey, type Flower } from '~/data/portfolio';
import type { Words } from '~/data/ui';
import type { Pointed } from '~/engine/host';

/**
 * L'arbre en plein écran, sans les textes de la page : la frise en bas et, devant une fleur, sa légende courte avec de quoi lire la suite.
 * `spot` : où est la fleur à l'écran ; le moteur ne le dit qu'une fois la caméra arrivée. `still` : décor figé, les lumières de la frise ne bougent plus.
 */
const props = defineProps<{ id: string | null; spot: Pointed | null; still: boolean; words: Pick<Words, 'flowers' | 'kinds' | 'lang' | 'ui'> }>();
const emit = defineEmits<{ go: [id: string]; read: []; back: [] }>();

/** Le résumé seul : la fiche est à un appui. */
const flower = computed<Flower | undefined>(() => {
  const found = props.words.flowers.find(({ id }) => id === props.id);
  return found && { ...found, details: [] };
});
</script>

<template>
  <div class="wide" :class="{ still }">
    <Transition name="caption">
      <FlowerCaption v-if="flower && spot?.reached && spot.id === id" :key="flower.id" :flower="flower" :kind="words.kinds[flower.category]" :x="`${spot.x}px`" :y="`${spot.y}px`" :side="1">
        <p class="do">
          <button type="button" class="with-icon" @click="emit('read')"><BookOpen />{{ words.ui.read }}</button>
          <button type="button" class="with-icon back" @click="emit('back')"><ArrowLeft />{{ words.ui.overview }}</button>
        </p>
      </FlowerCaption>
    </Transition>
    <JourneyLine :stop="id ? journey.indexOf(id) : -1" :words="words" lively @go="emit('go', $event)" />
  </div>
</template>

<style scoped>
.wide {
  position: fixed;
  inset: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
}

.still .line :deep(*),
.still .line :deep(*)::before,
.still .line :deep(*)::after {
  animation: none;
  transition: none;
}

.do {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 0.75rem;
  margin-top: 0.8rem;
  font-size: 0.9375rem;
  pointer-events: auto;
}

.do button {
  padding-inline: 0.8rem;
}

.do .back {
  padding-inline: 0.2rem;
  border-color: transparent;
  background: none;
}

/* Image debout : la légende se rapproche de la fleur, pour finir au-dessus de la frise. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .wide .caption {
    --drop: clamp(1.6rem, 24svh - 6.6rem, 6.9rem);
  }
}

/* Petits téléphones : les deux boutons restent côte à côte. */
@media (max-width: 22rem), (max-height: 26rem) {
  .do {
    gap: 0.4rem;
  }

  .do button {
    padding-inline: 0.6rem;
  }

  .do .back {
    padding-inline: 0;
  }
}

/* Petit téléphone couché : le titre et les boutons suffisent. */
@media (min-aspect-ratio: 23/20) and (max-width: 46rem) and (max-height: 26rem) {
  .wide .caption {
    --long: 4rem;
  }

  .wide :deep(.text) {
    display: none;
  }
}
</style>
