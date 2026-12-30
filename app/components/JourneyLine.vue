<script setup lang="ts">
import { categories, journey } from '~/data/portfolio';
import type { Words } from '~/data/ui';

/**
 * La frise des années : une encoche par étape du parcours, au bas de l'arbre. Un appui mène à la fleur de cette étape ; la survoler l'allume (`follow`, WorldStage.vue).
 * `stop` : l'étape en cours, -1 si aucune. De vrais liens : ils s'ouvrent aussi dans un onglet, et se parcourent au clavier.
 * `lively` : en plein écran, une petite lumière appelle à chaque étape ; celle en cours devient un cristal, dans la lumière qui parcourt l'arbre pendant le film.
 */
const props = defineProps<{ stop: number; words: Pick<Words, 'flowers' | 'lang' | 'ui'>; lively?: boolean }>();
const emit = defineEmits<{ go: [id: string] }>();

const steps = computed(() => journey.map((id) => {
  const flower = props.words.flowers.find((one) => one.id === id);
  const year = flower?.period?.match(/\d{4}/)?.[0] ?? '';
  return { id, year, tint: flower && categories[flower.category].color, name: `${year}, ${flower?.title}`, href: `${props.words.lang === 'en' ? '/en' : ''}/fleur/${id}` };
}));

/** Écran très étroit : la frise dépasse, et l'étape en cours reste en vue. */
const list = useTemplateRef('list');
const show = (): void => {
  const step = list.value?.querySelectorAll('li')[props.stop] as HTMLElement | undefined;
  if (step) list.value!.scrollTo({ left: step.offsetLeft - (list.value!.clientWidth - step.offsetWidth) / 2, behavior: 'smooth' });
};
watch(() => props.stop, show);
onMounted(show);
</script>

<template>
  <nav class="line" :class="{ lively }" :aria-label="words.ui.timeline">
    <div ref="list" class="years">
      <div class="track" :style="{ '--steps': steps.length, '--at': stop }">
        <ol>
          <li v-for="({ id, year, name, href }, i) in steps" :key="id" :class="{ past: i < stop, now: i === stop }">
            <i v-if="lively && i !== stop" class="spark" :style="{ '--i': i }" />
            <a :href="href" class="tip" :class="{ end: i === steps.length - 1 }" :aria-label="name" :aria-current="i === stop ? 'step' : undefined" @click.exact.prevent="emit('go', id)">
              <span v-if="year !== steps[i - 1]?.year" :class="{ lit: year === steps[stop]?.year }">{{ year }}</span>
            </a>
          </li>
        </ol>
        <template v-if="lively && stop >= 0">
          <i class="run" aria-hidden="true" />
          <div class="walker" :style="{ '--tint': steps[stop]?.tint }" aria-hidden="true">
            <div class="light">
              <div class="gem"><b v-for="n in 8" :key="n" :class="{ low: n > 4 }" :style="{ '--n': n % 4 }" /></div>
              <i v-for="n in 3" :key="n" class="ray" />
            </div>
            <i v-for="n in 6" :key="n" class="dust" :style="{ '--n': n }" />
          </div>
        </template>
      </div>
    </div>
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

.track {
  position: relative;
  min-width: calc(var(--steps) * 2.6rem);
}

ol {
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
    scrollbar-width: none;
  }

  ol {
    font-size: 0.875rem;
  }

  /* Le cadre coupe ce qui dépasse : de la place au-dessus pour la lumière, qui s'y éteint. */
  .lively .years {
    padding-top: 1.1rem;
    mask: linear-gradient(transparent, black 0.7rem);
  }
}

/* Les étapes qui appellent : une lueur qui respire, l'une après l'autre, et une luciole autour de l'encoche. */
.spark {
  position: absolute;
  top: 0.75rem;
  left: 50%;
  width: 0;
  height: 0;
  pointer-events: none;
  animation: turn 5s calc(var(--i) * -1.7s) linear infinite;
}

.spark::before,
.spark::after {
  content: '';
  position: absolute;
  border-radius: 50%;
}

.spark::before {
  inset: -1.15rem;
  background: radial-gradient(closest-side, rgb(255 211 106 / 0.75), rgb(255 180 70 / 0.22) 45%, transparent);
  opacity: 0.35;
  animation: call 3.6s calc(var(--i) * 0.32s) ease-in-out infinite;
}

.spark::after {
  top: -0.72rem;
  left: -0.13rem;
  width: 0.26rem;
  height: 0.26rem;
  background: var(--warm);
  box-shadow: 0 0 0.45rem 0.12rem rgb(255 190 90 / 0.85);
}

/* L'étape en cours : la même lumière que dans l'arbre, qui glisse d'une encoche à l'autre. */
.lively .now a::before {
  opacity: 0;
}

/* Au-dessus de la lumière, pas dessus. */
.lively .tip::after {
  bottom: calc(100% + 1.1rem);
}

.walker {
  position: absolute;
  top: 0.52rem;
  left: 0;
  z-index: 0; /* sous l'année, qui doit rester lisible */
  width: calc(100% / var(--steps));
  height: 0;
  perspective: 12rem;
  pointer-events: none;
  transform: translateX(calc(var(--at) * 100%));
  transition: transform 1.2s cubic-bezier(0.45, 0, 0.15, 1);
}

.walker::before {
  content: '';
  position: absolute;
  top: -1.9rem;
  left: calc(50% - 1.9rem);
  width: 3.8rem;
  height: 3.8rem;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgb(255 225 150 / 0.6), rgb(255 179 66 / 0.24) 42%, transparent);
  animation: glow 2.6s ease-in-out infinite;
}

.light,
.gem {
  position: absolute;
  left: 50%;
  transform-style: preserve-3d;
}

.light {
  scale: 1.2;
  animation: born 0.5s var(--ease-out) backwards;
}

.gem {
  left: 0;
}

/*
 * Un octaèdre : quatre faces en haut, quatre en bas. Leur éclat dépend de l'angle qu'elles font avec la lumière, donc de leur tour.
 * Chacune tourne pour son compte : Safari cache une face vue de dos sans compter la rotation de son parent.
 * Le triangle est un dégradé, pas une découpe : `clip-path` demanderait une passe de dessin par face.
 */
b {
  --lean: 30.7deg;

  position: absolute;
  bottom: 0;
  left: -0.53rem;
  width: 1.06rem; /* un peu plus que la face : sans ce recouvrement, le fond se voit le long des arêtes */
  height: 1rem;
  background: conic-gradient(from 151.6deg at 50% 0, transparent, color-mix(in srgb, var(--tint), white 65%) 0.8deg, var(--tint) 34deg, color-mix(in srgb, var(--tint), black 22%) 56deg, transparent 56.8deg);
  backface-visibility: hidden;
  transform: rotateY(calc(var(--n) * 90deg + 25deg)) translateZ(0.5rem) rotateX(var(--lean));
  transform-origin: 50% 100%;
  animation: spin 5s calc(var(--n) * -1.25s) linear infinite;
}

b.low {
  --lean: -30.7deg;

  top: 0;
  bottom: auto;
  background: conic-gradient(from -28.4deg at 50% 100%, transparent, color-mix(in srgb, var(--tint), black 12%) 0.8deg, color-mix(in srgb, var(--tint), black 58%) 56deg, transparent 56.8deg);
  transform-origin: 50% 0;
}

/* Trois filets, une étincelle en tête, qui tournent autour du cristal comme autour de la branche. */
.ray {
  position: absolute;
  top: -1.45rem;
  left: -1.45rem;
  width: 2.9rem;
  height: 2.9rem;
  rotate: 1 0 0 72deg;
  animation: turn 2.3s linear infinite;
}

.ray:nth-of-type(2) {
  rotate: 1 0.42 0 66deg;
  scale: 0.84;
  animation-duration: 2.9s;
}

.ray:nth-of-type(3) {
  rotate: 1 -0.42 0 66deg;
  scale: 1.14;
  animation-duration: 3.7s;
}

.ray::before,
.ray::after {
  content: '';
  position: absolute;
  border-radius: 50%;
}

.ray::before {
  inset: 0;
  background: conic-gradient(transparent 20%, rgb(87 204 219 / 0.75) 45%, var(--gold) 75%, var(--warm));
  mask: radial-gradient(closest-side, transparent 88%, black 91%, black 97%, transparent);
}

.ray::after {
  top: -0.13rem;
  left: calc(50% - 0.2rem);
  width: 0.4rem;
  height: 0.4rem;
  background: white;
  box-shadow: 0 0 0.6rem 0.2rem rgb(255 211 106 / 0.95);
}

.dust {
  position: absolute;
  left: calc(50% + (var(--n) - 3.5) * 0.3rem);
  width: 0.17rem;
  height: 0.17rem;
  border-radius: 50%;
  background: var(--gold);
  opacity: 0;
  animation: drift 2.4s calc(var(--n) * -0.93s) linear infinite;
}

/* Une étincelle court sur le chemin fait, jusqu'à l'étape en cours. */
.run {
  position: absolute;
  top: calc(0.75rem - 2px);
  left: calc(50% / var(--steps));
  overflow: hidden;
  width: calc(var(--at) * 100% / var(--steps));
  height: 4px;
  pointer-events: none;
}

.run::before {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(to left, transparent, white 0.4rem, var(--gold) 1.1rem, transparent 5rem);
  animation: run 3.2s cubic-bezier(0.4, 0, 0.7, 1) infinite;
}

@media (hover: hover) {
  li:hover .spark::before {
    opacity: 1;
    animation: none;
  }
}

@keyframes turn {
  to {
    transform: rotate(1turn);
  }
}

@keyframes spin {
  from {
    opacity: 0.88;
    transform: rotateY(0) translateZ(0.5rem) rotateX(var(--lean));
  }

  20% {
    opacity: 0.6;
  }

  80% {
    opacity: 1;
  }

  to {
    opacity: 0.88;
    transform: rotateY(1turn) translateZ(0.5rem) rotateX(var(--lean));
  }
}

@keyframes call {
  0%,
  55%,
  100% {
    opacity: 0.35;
    transform: scale(0.7);
  }

  22% {
    opacity: 1;
    transform: scale(1.1);
  }
}

@keyframes glow {
  50% {
    opacity: 0.65;
    transform: scale(0.86);
  }
}

@keyframes born {
  from {
    opacity: 0;
    transform: scale(0);
  }
}

@keyframes drift {
  15% {
    opacity: 1;
  }

  100% {
    opacity: 0;
    transform: translate(calc((var(--n) - 3.5) * 0.35rem), -1.9rem);
  }
}

@keyframes run {
  from {
    transform: translateX(-100%);
  }

  75%,
  100% {
    transform: translateX(5rem);
  }
}
</style>
