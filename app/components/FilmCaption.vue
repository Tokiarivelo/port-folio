<script setup lang="ts">
import { categories, journey, type Flower } from '~/data/portfolio';
import type { Words } from '~/data/ui';
import { filmShift } from '~/engine/camera';
import type { Cue } from '~/engine/host';

/**
 * Le film d'ouverture, côté page : la légende de la fleur qui s'ouvre, reliée à elle par un trait, et la frise des années.
 * Tout est décor (`aria-hidden`) : les mêmes textes sont dans la liste de l'accueil et sur chaque fiche.
 */
const props = defineProps<{ cue: Cue; paused: boolean; words: Pick<Words, 'flowers' | 'kinds'> }>();

const flowerById = (id: string | undefined): Flower | undefined => props.words.flowers.find((one) => one.id === id);
const year = (id: string): string => flowerById(id)?.period?.match(/\d{4}/)?.[0] ?? '';
const years = computed(() => journey.map(year));

const flower = computed(() => (props.cue.shown ? flowerById(journey[props.cue.stop]) : undefined));
/** « Janvier 2018 à octobre 2019 » → « 2018 à 2019 » : le mois est sur la fiche. De même en anglais. */
const span = computed(() => flower.value?.period?.replace(/(^|\s)(?!depuis|since)\p{L}{3,} (?=\d{4})/giu, '$1'));

/** Le résumé d'une expérience n'est qu'un lieu : on y ajoute ce qu'on y a fait. */
const text = computed(() => {
  const { category, summary = '', details = [] } = flower.value ?? {};
  return category === 'experience' && details[0] ? `${summary}. ${details[0]}` : summary;
});

/** Où se tient la fleur, en part de l'image : la caméra la garde là pendant tout le plan. */
const spot = ref({ x: 50, y: 50 });
const place = (): void => {
  const [x, y] = filmShift(innerWidth, innerHeight, props.cue.side);
  spot.value = { x: 50 - x * 100, y: 50 - y * 100 };
};
watch(() => props.cue, place, { immediate: true });
onMounted(() => addEventListener('resize', place));
onBeforeUnmount(() => removeEventListener('resize', place));

/** Le texte tient sa place dès le début, lettre par lettre : rien ne bouge pendant qu'il s'écrit. Un mot ne se coupe jamais. */
const cut = (sentence: string): { letters: string[]; from: number }[] => {
  let from = 0;
  return sentence.split(' ').map((word) => {
    const at = from;
    from += word.length + 1;
    return { letters: [...word], from: at };
  });
};
</script>

<template>
  <div class="film" :class="{ paused }" aria-hidden="true" :style="{ '--x': `${spot.x}%`, '--y': `${spot.y}%` }">
    <Transition name="caption">
      <div v-if="flower" :key="flower.id" class="caption" :class="cue.side < 0 ? 'left' : 'right'" :style="{ '--tint': categories[flower.category].color }">
        <span class="ring" />
        <span class="lead" />
        <div class="panel">
          <span class="tab" />
          <p class="kind"><CategoryGlyph :category="flower.category" /> {{ words.kinds[flower.category] }}<span v-if="span">{{ span }}</span></p>
          <p class="title"><template v-for="({ letters, from }, w) in cut(flower.title)" :key="w"><span class="word"><i v-for="(letter, i) in letters" :key="i" :style="{ '--n': from + i }">{{ letter }}</i></span>{{ ' ' }}</template></p>
          <p class="text"><template v-for="({ letters, from }, w) in cut(text)" :key="w"><span class="word"><i v-for="(letter, i) in letters" :key="i" :style="{ '--n': from + i }">{{ letter }}</i></span>{{ ' ' }}</template></p>
        </div>
      </div>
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

/* Repère, trait, cadre, puis texte : chaque pièce part de la fleur et amène la suivante. */
.ring {
  position: absolute;
  top: var(--y);
  left: var(--x);
  width: 1.1rem;
  height: 1.1rem;
  border: 2px solid var(--tint);
  border-radius: 50%;
  box-shadow: 0 0 0.8rem var(--tint);
  translate: -50% -50%;
  animation: aim 0.32s var(--ease-out) both;
}

.ring::after {
  content: '';
  position: absolute;
  inset: 0.2rem;
  border-radius: 50%;
  background: var(--tint);
}

/* Un coude à 45°, puis à plat jusqu'au cadre. */
.lead {
  --long: clamp(6rem, 13vw, 13rem);

  position: absolute;
  top: calc(var(--y) - 3.5rem);
  left: calc(var(--x) + 0.5rem);
  width: var(--long);
  height: 3.1rem;
  background: var(--tint);
  clip-path: polygon(0 100%, 3rem 0, 100% 0, 100% 1.5px, calc(3rem + 1px) 1.5px, 2px 100%);
  animation: draw 0.3s 0.14s var(--ease-out) both;
}

.left .lead {
  left: auto;
  right: calc(100% - var(--x) + 0.5rem);
  scale: -1 1;
}

.panel {
  --cut: 0.9rem;

  position: absolute;
  top: calc(var(--y) - 5.6rem);
  left: calc(var(--x) + 0.5rem + clamp(6rem, 13vw, 13rem));
  width: min(25rem, 100% - var(--x) - clamp(6rem, 13vw, 13rem) - 2rem);
  padding: 1.1rem 1.4rem 1.25rem;
  color: var(--text);
  animation: unfold 0.36s 0.34s var(--ease-out) both;
}

.left .panel {
  left: auto;
  right: calc(100% - var(--x) + 0.5rem + clamp(6rem, 13vw, 13rem));
  width: min(25rem, var(--x) - clamp(6rem, 13vw, 13rem) - 2rem);
}

/* Le cadre : un filet aux coins taillés, puis le papier de nuit par-dessus, à un filet près. */
.panel::before,
.panel::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--tint);
  clip-path: polygon(var(--cut) 0, 38% 0, calc(38% + 0.45rem) 0.45rem, calc(100% - var(--cut)) 0.45rem, 100% calc(var(--cut) + 0.45rem), 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 62% 100%, calc(62% - 0.45rem) calc(100% - 0.45rem), var(--cut) calc(100% - 0.45rem), 0 calc(100% - var(--cut) - 0.45rem), 0 var(--cut));
}

.panel::after {
  inset: 1.5px;
  background: linear-gradient(120deg, rgb(12 34 56 / 0.97), rgb(7 17 31 / 0.96));
}

/* Deux languettes pleines dans les creux du cadre, en haut à droite et en bas à gauche : elles clignotent à l'ouverture. */
.tab::before,
.tab::after {
  content: '';
  position: absolute;
  top: 0;
  right: 1.4rem;
  width: 24%;
  height: 0.25rem;
  background: var(--tint);
  transform: skewX(45deg);
  animation: flash 0.42s 0.62s steps(1) both;
}

.tab::after {
  inset: auto auto 0 1.4rem;
}

.kind {
  display: flex;
  gap: 0.5rem;
  align-items: center;
  color: var(--tint);
  font-size: 0.9375rem;
  animation: flash 0.42s 0.5s steps(1) both;
}

.kind span {
  margin-left: auto;
  color: var(--moon);
  font-variant-numeric: tabular-nums;
}

.title {
  margin-top: 0.35rem;
  color: var(--warm);
  font-family: var(--serif);
  font-size: clamp(1.4rem, 2.2vw, 2rem);
  line-height: 1.08;
}

.text {
  margin-top: 0.45rem;
  font-size: 1.0625rem;
  line-height: 1.38;
}

.word {
  display: inline-block;
}

/* La machine à écrire d'un jeu : chaque lettre claque, éclairée une fraction de seconde avant de prendre sa couleur. */
i {
  font-style: normal;
  animation: type 0.16s calc(var(--from) + var(--n) * var(--pace)) steps(2, jump-none) both;
}

.title i {
  --from: 0.56s;
  --pace: 0.024s;
}

.text i {
  --from: 0.86s;
  --pace: 0.009s;
}

.paused *,
.paused *::before,
.paused *::after {
  animation-play-state: paused;
}

/* Quelqu'un parcourt la page au clavier : elle est revenue, la légende s'efface devant elle. */
:global(html:has(.home:focus-within) .film) {
  visibility: hidden;
}

@media (prefers-reduced-motion: reduce) {
  .film *,
  .film *::before,
  .film *::after {
    animation: none;
  }
}

/* Sortie : le texte s'éteint et le cadre se replie vers la fleur. */
.caption-leave-active {
  transition: opacity 0.2s ease-in;
}

.caption-leave-active .panel {
  clip-path: inset(0 100% 0 0);
  transition: clip-path 0.2s ease-in;
}

.caption-leave-active.left .panel {
  clip-path: inset(0 0 0 100%);
}

.caption-leave-to {
  opacity: 0;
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

@keyframes aim {
  from {
    opacity: 0;
    scale: 3.4;
  }
}

@keyframes draw {
  from {
    mask: linear-gradient(90deg, #000, #000) 0 0 / 0% 100% no-repeat;
  }

  to {
    mask: linear-gradient(90deg, #000, #000) 0 0 / 100% 100% no-repeat;
  }
}

@keyframes unfold {
  from {
    opacity: 0;
    clip-path: inset(46% 60% 46% 0);
  }

  60% {
    opacity: 1;
    clip-path: inset(46% 0 46% 0);
  }

  to {
    clip-path: inset(0);
  }
}

@keyframes flash {
  0% {
    opacity: 0;
  }

  25% {
    opacity: 1;
  }

  50% {
    opacity: 0.25;
  }

  75% {
    opacity: 1;
  }
}

@keyframes type {
  from {
    color: transparent;
  }

  50% {
    background: var(--tint);
    color: transparent;
  }
}

@keyframes rise {
  from {
    opacity: 0;
    translate: -50% 1rem;
  }
}

/* Image debout : la fleur est en haut, sa légende dessous, sur toute la largeur. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .film {
    --drop: clamp(3.6rem, 32svh - 7.4rem, 10rem);
  }

  .lead,
  .left .lead {
    top: calc(var(--y) + 0.6rem);
    right: auto;
    left: var(--x);
    width: 1.5px;
    height: var(--drop);
    clip-path: none;
    scale: 1;
    animation-name: drop;
  }

  .panel,
  .left .panel {
    top: calc(var(--y) + 0.6rem + var(--drop));
    right: var(--gutter);
    left: var(--gutter);
    width: auto;
    max-width: 34rem;
    margin-inline: auto;
  }

  .years {
    width: calc(100% - 2 * var(--gutter) - 1rem);
  }

  @keyframes drop {
    from {
      scale: 1 0;
      transform-origin: top;
    }

    to {
      transform-origin: top;
    }
  }
}

/* Petit téléphone : la légende la plus longue tient au-dessus de la frise. */
@media (max-width: 22rem) {
  .panel,
  .left .panel {
    padding: 0.85rem 1rem 1rem;
  }

  .text {
    font-size: 1rem;
    line-height: 1.3;
  }
}

/* Écran bas (téléphone couché) : le cadre reste entier, la frise laisse la place aux boutons. */
@media (min-aspect-ratio: 23/20) and (max-height: 30rem) {
  .panel {
    padding: 0.7rem 1.1rem 0.95rem;
  }

  .text {
    font-size: 1rem;
    line-height: 1.3;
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
