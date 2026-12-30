<script setup lang="ts">
import { captionOf } from '~/data/caption';
import { categories, type Flower } from '~/data/portfolio';

/**
 * La légende d'une fleur, reliée à elle par un trait : celle du film d'ouverture, et la même au survol (`brief`), plus vive et plus petite.
 * Les textes sont du décor (`aria-hidden`), lettre par lettre ; ce que la page glisse dedans (`slot`) se lit et se touche.
 * `x`, `y` : où se tient la fleur. `side` : -1, la légende est à sa gauche. `low` : la fleur est en haut de l'écran, la légende passe dessous.
 */
const props = defineProps<{ flower: Flower; kind: string; x: string; y: string; side: number; brief?: boolean; low?: boolean }>();

/** « Janvier 2018 à octobre 2019 » → « 2018 à 2019 » : le mois est sur la fiche. De même en anglais. */
const span = computed(() => props.flower.period?.replace(/(^|\s)(?!depuis|since)\p{L}{3,} (?=\d{4})/giu, '$1'));

/** Le texte tient sa place dès le début, lettre par lettre : rien ne bouge pendant qu'il s'écrit. Un mot ne se coupe jamais. */
const cut = (sentence: string): { letters: string[]; from: number }[] => {
  let from = 0;
  return sentence.split(' ').map((word) => {
    const at = from;
    from += word.length + 1;
    return { letters: [...word], from: at };
  });
};
const lines = computed(() => [{ name: 'title', words: cut(props.flower.title) }, { name: 'text', words: cut(captionOf(props.flower)) }]);
</script>

<template>
  <div class="caption" :class="[side < 0 ? 'left' : 'right', { brief, low }]" :style="{ '--x': x, '--y': y, '--tint': categories[flower.category].color }">
    <span class="ring" />
    <span class="lead" />
    <div class="panel">
      <span class="tab" />
      <p class="kind" aria-hidden="true"><CategoryGlyph :category="flower.category" /> {{ kind }}<span v-if="span">{{ span }}</span></p>
      <p v-for="line in lines" :key="line.name" :class="line.name" aria-hidden="true"><template v-for="({ letters, from }, w) in line.words" :key="w"><span class="word"><i v-for="(letter, i) in letters" :key="i" :style="{ '--n': from + i }">{{ letter }}</i></span>{{ ' ' }}</template></p>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.caption {
  --long: clamp(6rem, 13vw, 13rem);
  --panel: 25rem;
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
  left: calc(var(--x) + 0.5rem + var(--long));
  width: min(var(--panel), 100% - var(--x) - var(--long) - 2rem);
  padding: 1.1rem 1.4rem 1.25rem;
  color: var(--text);
  animation: unfold 0.36s 0.34s var(--ease-out) both;
}

.left .panel {
  left: auto;
  right: calc(100% - var(--x) + 0.5rem + var(--long));
  width: min(var(--panel), var(--x) - var(--long) - 2rem);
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

/* Au survol : la même légende, qui arrive avant qu'on l'attende et laisse voir l'arbre. */
.brief {
  --long: 4.5rem;
  --panel: var(--room, 20rem);
}

.brief .ring {
  animation-duration: 0.18s;
}

.brief .lead {
  animation-duration: 0.14s;
  animation-delay: 0.06s;
}

.brief .panel {
  padding: 0.8rem 1.15rem 0.95rem;
  animation-duration: 0.22s;
  animation-delay: 0.12s;
}

.brief .kind,
.brief .tab::before,
.brief .tab::after {
  animation-duration: 0.24s;
  animation-delay: 0.2s;
}

.brief .title {
  margin-top: 0.15rem;
  font-size: 1.45rem;
}

.brief .text {
  margin-top: 0.25rem;
  font-size: 1rem;
}

.brief .title i {
  --from: 0.2s;
  --pace: 0.008s;
}

.brief .text i {
  --from: 0.28s;
  --pace: 0.003s;
}

/* La fleur touche presque le haut de l'écran : le trait descend, et le cadre avec lui. */
.low .lead {
  top: calc(var(--y) + 0.4rem);
  scale: 1 -1;
}

.low.left .lead {
  scale: -1 -1;
}

.low .panel {
  top: calc(var(--y) + 1.4rem);
}

@media (prefers-reduced-motion: reduce) {
  .caption *,
  .caption *::before,
  .caption *::after {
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

/* Image debout : la fleur est en haut, sa légende dessous, sur toute la largeur. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .caption {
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
</style>
