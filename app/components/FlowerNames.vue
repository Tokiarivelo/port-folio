<script setup lang="ts">
import type { Words } from '~/data/ui';
import type { Pointed } from '~/engine/host';

/**
 * Les noms écrits sur l'arbre : la légende de la fleur que le visiteur montre, ou le nom seul de celle qui invite.
 * Décor (`aria-hidden`) : la liste de l'accueil et les fiches disent la même chose. `roomy` : un curseur, et la place d'une légende.
 */
const props = defineProps<{ spot: Pointed | null; roomy: boolean; wide?: boolean; words: Pick<Words, 'flowers' | 'kinds' | 'ui'> }>();
const flower = computed(() => props.words.flowers.find(({ id }) => id === props.spot?.id));
const full = computed(() => props.roomy && props.spot?.asked);

/** Du bord du texte de l'accueil au bord de la page : la légende se place du côté où elle tient, et ne couvre jamais la liste. */
const free = ref<readonly [number, number]>([0, innerWidth]);
const measure = (): void => { free.value = [props.wide ? 0 : document.querySelector('.home')?.getBoundingClientRect().right ?? 0, innerWidth]; };
/** Le trait et ses marges, puis la largeur d'une légende, en pixels. */
const [ARM, PANEL] = [96, 340];
const place = computed(() => {
  const x = props.spot?.x ?? 0;
  const [left, right] = [x - ARM - free.value[0], free.value[1] - x - ARM];
  const side = right >= PANEL || right >= left ? 1 : -1;
  return { side, room: `${Math.round(Math.min(PANEL, Math.max(200, side > 0 ? right : left)))}px` };
});
watch(() => props.wide, measure);
onMounted(() => {
  measure();
  addEventListener('resize', measure);
});
onBeforeUnmount(() => removeEventListener('resize', measure));
</script>

<template>
  <div class="names" aria-hidden="true">
    <Transition name="caption">
      <FlowerCaption
        v-if="spot && flower && full" :key="flower.id" brief :flower="flower" :kind="words.kinds[flower.category]" :x="`${spot.x}px`" :y="`${spot.y}px`"
        :side="place.side" :low="spot.y < 130" :style="{ '--room': place.room }"
      >
        <p class="go">{{ words.ui.open }}</p>
      </FlowerCaption>
    </Transition>
    <Transition name="tag">
      <p v-if="spot && flower && !full" :key="flower.id" class="tag" :style="{ left: `clamp(8.5rem, ${spot.x}px, 100% - 8.5rem)`, '--y': `${spot.y}px` }"><CategoryGlyph :category="flower.category" />{{ flower.title }}</p>
    </Transition>
  </div>
</template>

<style scoped>
.names {
  position: fixed;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  pointer-events: none;
}

.go {
  margin-top: 0.4rem;
  color: var(--gold);
  font-size: 0.9375rem;
}

.go::after {
  content: ' →';
}

/* Le nom de la fleur qui invite, ou de celle que tient le doigt, juste sous elle. */
.tag {
  position: absolute;
  top: var(--y);
  display: flex;
  gap: 0.4rem;
  align-items: center;
  margin-top: 1.7rem;
  padding: 0.15rem 0.6rem;
  border-radius: 4px;
  background: var(--paper);
  color: var(--warm);
  font-family: var(--serif);
  font-size: 0.9375rem;
  white-space: nowrap;
  translate: -50% 0;
}

/* Image debout : la consigne est sous l'arbre, le nom passe donc au-dessus de la fleur. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .tag {
    top: min(var(--y), var(--tree)); /* jamais sur le texte */
    margin-top: -1.5rem;
    translate: -50% -100%;
  }
}

.tag-enter-active,
.tag-leave-active {
  transition: opacity 0.35s var(--ease-out);
}

.tag-enter-from,
.tag-leave-to {
  opacity: 0;
}
</style>
