<script setup lang="ts">
import { journey } from '~/data/portfolio';
import type { Words } from '~/data/ui';

/**
 * La frise des années : une encoche par étape du parcours, au bas de l'arbre. Un appui mène à la fleur de cette étape ; la survoler l'allume (`follow`, WorldStage.vue).
 * `stop` : l'étape en cours, -1 si aucune. De vrais liens : ils s'ouvrent aussi dans un onglet, et se parcourent au clavier.
 */
const props = defineProps<{ stop: number; words: Pick<Words, 'flowers' | 'lang' | 'ui'> }>();
const emit = defineEmits<{ go: [id: string] }>();

const steps = computed(() => journey.map((id) => {
  const flower = props.words.flowers.find((one) => one.id === id);
  const year = flower?.period?.match(/\d{4}/)?.[0] ?? '';
  return { id, year, name: `${year}, ${flower?.title}`, href: `${props.words.lang === 'en' ? '/en' : ''}/fleur/${id}` };
}));

/** Écran très étroit : la frise dépasse, et l'étape en cours reste en vue. */
const list = useTemplateRef('list');
const show = (): void => {
  const step = list.value?.children[props.stop] as HTMLElement | undefined;
  if (step) list.value!.scrollTo({ left: step.offsetLeft - (list.value!.clientWidth - step.offsetWidth) / 2, behavior: 'smooth' });
};
watch(() => props.stop, show);
onMounted(show);
</script>

<template>
  <nav class="line" :aria-label="words.ui.timeline">
    <ol ref="list" class="years">
      <li v-for="({ id, year, name, href }, i) in steps" :key="id" :class="{ past: i < stop, now: i === stop }">
        <a :href="href" class="tip" :class="{ end: i === steps.length - 1 }" :aria-label="name" :aria-current="i === stop ? 'step' : undefined" @click.exact.prevent="emit('go', id)">
          <span v-if="year !== steps[i - 1]?.year" :class="{ lit: year === steps[stop]?.year }">{{ year }}</span>
        </a>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.line {
  position: absolute;
  bottom: max(0.6rem, env(safe-area-inset-bottom));
  left: 50%;
  width: min(48rem, 100% - 32rem);
  pointer-events: auto;
  translate: -50% 0;
  animation: rise 0.5s var(--ease-out) both;
}

.years {
  display: flex;
  margin: 0;
  padding: 0;
  color: var(--moon);
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
  list-style: none;
}

li {
  position: relative;
  flex: 1 0 2.6rem; /* 44 px : la largeur d'un doigt */
}

/* Le chemin, d'une encoche à la suivante : une moitié dans chaque étape. */
li:not(:first-child)::before,
li:not(:last-child)::after {
  content: '';
  position: absolute;
  top: calc(0.75rem - 1px);
  left: 0;
  width: 50%;
  height: 2px;
  background: rgb(169 200 232 / 0.35);
  transition: background-color 0.4s;
}

li:not(:last-child)::after {
  left: 50%;
}

a {
  position: relative;
  z-index: 1;
  display: block;
  height: 2.9rem;
  text-decoration: none;
  -webkit-tap-highlight-color: transparent; /* l'encoche répond */
}

a::before {
  content: '';
  position: absolute;
  top: 0.45rem;
  left: calc(50% - 0.3rem);
  width: 0.6rem;
  height: 0.6rem;
  background: var(--moon);
  rotate: 45deg;
  scale: 0.8;
  transition: scale 0.3s var(--ease-out), background-color 0.3s;
}

/* `.tip` place l'infobulle au milieu du lien : aux deux bouts, elle sortirait de l'écran. */
li:first-child .tip::after {
  left: 0;
  translate: none;
}

span {
  position: absolute;
  top: 1.35rem;
  left: 50%;
  padding: 0 0.25rem;
  border-radius: 3px;
  background: rgb(7 17 31 / 0.85);
  color: var(--moon);
  line-height: 1.35;
  translate: -50% 0;
  transition: color 0.3s;
}

li.past::before,
li.past::after,
li.now::before {
  background: var(--gold);
}

.past a::before,
.now a::before,
a:focus-visible::before,
a:active::before {
  background: var(--gold);
}

.now a::before,
a:active::before {
  scale: 1.35;
}

.lit {
  color: var(--warm);
}

@media (hover: hover) {
  a:hover::before {
    background: var(--gold);
    scale: 1.35;
  }
}

@media (prefers-reduced-motion: reduce) {
  .line {
    animation: none;
  }
}

@keyframes rise {
  from {
    opacity: 0;
    translate: -50% 1rem;
  }
}

/* Entre le bord et les boutons : au milieu, les années se toucheraient. */
@media (min-aspect-ratio: 23/20) and (max-width: 70rem) {
  .line {
    left: calc(50% - 7.5rem);
    width: calc(100% - 17rem);
  }
}

/* Image debout : la frise prend toute la largeur. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .line {
    left: 50%;
    width: min(48rem, 100%);
  }
}

/* Écran étroit : sans cela, 2018 et 2019 se toucheraient ; et huit doigts n'y tiennent plus, la frise glisse. */
@media (max-width: 26rem) {
  .years {
    overflow: auto hidden;
    overscroll-behavior: contain;
    font-size: 0.875rem;
    scrollbar-width: none;
  }
}
</style>
