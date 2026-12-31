<script setup lang="ts">
import { ArrowLeft, ArrowRight, Lock } from '@lucide/vue';
import { categories } from '~/data/portfolio';

const { flowerById, flowersOf, labels, to, ui } = useWords();
const flower = flowerById(String(useRoute().params.id));
if (!flower) throw createError({ status: 404, statusText: 'Cette fleur n’existe pas', fatal: true });

const siblings = flowersOf(flower.category);
const rank = siblings.indexOf(flower);
const near = (step: number) => siblings[(rank + step + siblings.length) % siblings.length]!;
const [previous, next] = [near(-1), near(1)];

useHead({ title: flower.title });
useSeoMeta({ description: flower.summary });

const frame = useTemplateRef('frame');
const page = useTemplateRef('page');
const middle = useTemplateRef('middle');
const heading = useTemplateRef('heading');
const { choose } = useVisitor();

/** Les trois hauteurs de la fiche, en défilement de son cadre : le titre seul, la moitié de l'écran, tout l'écran. Sur grand écran, toutes valent 0. */
const heights = (): number[] => [0, middle.value?.offsetTop ?? 0, page.value?.offsetTop ?? 0];
const smooth = (): ScrollBehavior => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth');
const narrow = (): boolean => middle.value?.offsetParent !== null;

function pull(): void {
  frame.value?.scrollTo({ top: heights().find((top) => top > frame.value!.scrollTop + 8) ?? 0, behavior: smooth() });
}

onMounted(() => {
  choose(flower.id);
  // Arrivée par un lien partagé : la fiche monte sous les yeux. Depuis l'arbre, la transition s'en charge.
  const arriving = useNuxtApp().isHydrating === true;
  if (narrow()) frame.value?.scrollTo({ top: heights()[1], behavior: arriving ? smooth() : 'instant' });
  heading.value?.focus({ preventScroll: true }); // les flèches et la barre d'espace défilent dans la fiche
});
</script>

<template>
  <main ref="frame" class="flower" :style="{ '--tint': categories[flower.category].color }">
    <div class="room" aria-hidden="true"><span ref="middle" class="middle" /></div>
    <article ref="page" class="paper page">
      <SpeciesPlate :category="flower.category" class="plate" />
      <div class="bar">
        <button type="button" class="handle" :aria-label="ui.height" @click="pull" />
        <NuxtLink :to="to('/')" class="back tap with-icon"><ArrowLeft />{{ ui.back }}</NuxtLink>
      </div>
      <div class="body scroll">
        <p class="category"><CategoryGlyph :category="flower.category" /> {{ ui.rank(labels[flower.category], rank + 1, siblings.length) }}</p>
        <h1 ref="heading" tabindex="-1">{{ flower.title }}</h1>
        <p class="summary">{{ flower.summary }}</p>
        <img v-if="flower.image" :src="`/images/projets/${flower.image.file}`" :alt="flower.image.alt" width="1200" height="750" decoding="async">
        <ul v-if="flower.details.length" class="details">
          <li v-for="detail in flower.details" :key="detail">{{ detail }}</li>
        </ul>
        <dl v-if="flower.role || flower.period || flower.tech.length">
          <template v-if="flower.role"><dt>{{ ui.role }}</dt><dd>{{ flower.role }}</dd></template>
          <template v-if="flower.period"><dt>{{ ui.period }}</dt><dd>{{ flower.period }}</dd></template>
          <template v-if="flower.tech.length"><dt>{{ ui.tools }}</dt><dd>{{ flower.tech.join(', ') }}</dd></template>
        </dl>
        <p v-if="flower.restricted" class="private with-icon"><Lock />{{ ui.restricted }}</p>
        <p v-if="flower.links" class="links">
          <a v-for="(link, index) in flower.links" :key="link.url" class="tap with-icon" :href="link.url" :class="{ button: index === 0 }"><LinkIcon :url="link.url" />{{ link.label }}</a>
        </p>
        <nav v-if="siblings.length > 1" :aria-label="ui.neighbours">
          <NuxtLink v-if="siblings.length > 2" :to="to(`/fleur/${previous.id}`)"><span class="with-icon"><ArrowLeft />{{ ui.previous }}</span>{{ previous.title }}</NuxtLink>
          <NuxtLink :to="to(`/fleur/${next.id}`)" class="next"><span class="with-icon">{{ ui.next }}<ArrowRight /></span>{{ next.title }}</NuxtLink>
        </nav>
        <p class="language"><LangLink /></p>
      </div>
    </article>
  </main>
</template>

<style scoped>
.flower {
  width: min(var(--sheet), 100%);
  height: 100dvh;
  margin-left: var(--edge);
  padding-block: clamp(0.6rem, 4svh, 2.5rem);
}

/* À côté du décor, la feuille de papier ne bouge pas : le texte défile dedans, sous « Retour à l'accueil » qui reste là. */
.page {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  padding: clamp(0.5rem, 2svh, 1.25rem) 0.5rem 0.5rem;
  overflow: hidden;
  view-transition-name: fiche;
}

.body {
  min-height: 0;
  padding: 0 1.75rem 1.75rem;
  /* Le texte s'efface au bord du cadre : on voit qu'il continue. */
  -webkit-mask-image: linear-gradient(transparent, #000 0.75rem, #000 calc(100% - 1.75rem), transparent);
  mask-image: linear-gradient(transparent, #000 0.75rem, #000 calc(100% - 1.75rem), transparent);
}

.room {
  display: none;
}

/* La planche de l'espèce, en filigrane dans le coin : elle passe derrière le titre sans gêner sa lecture. */
.plate {
  position: absolute;
  top: -1.5rem;
  right: -3.5rem;
  width: 19rem;
  color: var(--tint);
  opacity: 0.24;
  stroke-width: 0.9;
  pointer-events: none;
  -webkit-mask-image: linear-gradient(#000 45%, transparent 92%);
  mask-image: linear-gradient(#000 45%, transparent 92%);
}

.page > :not(.plate) {
  position: relative;
}

.bar {
  display: flex;
  align-items: center;
  flex: none;
  min-height: 2.75rem;
  padding-inline: 1.75rem;
}

.back {
  padding-block: 0.6rem;
}

.handle {
  display: none;
}

.category {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  margin-top: clamp(0.75rem, 2.5svh, 1.5rem);
  color: var(--moon);
}

h1 {
  margin-top: 0.5rem;
  font-size: clamp(2.25rem, 4.2vw, 3.25rem);
  overflow-wrap: break-word;
}

h1:focus {
  outline: none;
}

.summary {
  margin-top: 0.75rem;
  color: var(--warm);
  font-size: 1.25rem;
  line-height: 1.4;
}

img {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 1.5rem;
  border-radius: 4px;
}

.details {
  display: grid;
  gap: 0.6rem;
  margin-top: 1.5rem;
}

dl {
  display: grid;
  grid-template-columns: auto 1fr;
  margin-top: 1.5rem;
  border-bottom: 1px solid var(--line);
}

dt,
dd {
  padding-block: 0.6rem;
  border-top: 1px solid var(--line);
}

dt {
  padding-right: 1.5rem;
  color: var(--moon);
  font-family: var(--serif);
}

.private {
  margin-top: 1rem;
  color: var(--moon);
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  align-items: center;
  margin-top: 1.5rem;
}

nav {
  display: flex;
  gap: 1.5rem;
  justify-content: space-between;
  margin-top: 2.25rem;
  font-family: var(--serif);
  font-size: 1.125rem;
  line-height: 1.25;
}

nav span {
  display: flex;
  color: var(--moon);
  font-family: var(--sans);
  font-size: 0.9375rem;
}

nav a {
  padding-block: 0.4rem;
}

.language {
  margin-top: 1.25rem;
}

.next {
  margin-left: auto;
  text-align: right;
}

.next span {
  justify-content: flex-end;
}

/*
 * Téléphone : la fiche est une feuille qu'on tire. C'est le défilement de son cadre qui la porte, avec trois points d'arrêt ;
 * le doigt, la molette, le clavier et le lecteur d'écran marchent donc sans une ligne de code. La poignée remplace la barre de défilement.
 * Le cadre couvre l'écran sans prendre les gestes : au-dessus de la feuille, on touche l'arbre.
 */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .flower {
    width: min(44rem, 100%);
    position: relative;
    z-index: 2;
    margin-inline: auto;
    padding: 0;
    overflow: hidden auto;
    overscroll-behavior: none;
    pointer-events: none;
    scroll-snap-type: y proximity; /* ne retient que si l'on s'arrête tout près : la lecture reste libre */
    scrollbar-width: none;
  }

  .room {
    position: relative;
    display: block;
    height: calc(100dvh - var(--low));
    scroll-snap-align: start;
  }

  .middle {
    position: absolute;
    top: calc(62dvh - var(--low));
    height: 1px;
    scroll-snap-align: start;
  }

  .page {
    display: block;
    min-height: 100dvh;
    max-height: none;
    padding: 0 var(--gutter) max(2.5rem, env(safe-area-inset-bottom));
    overflow: clip;
    pointer-events: auto;
    border-radius: 1.1rem 1.1rem 0 0;
    corner-shape: round;
    scroll-snap-align: start;
  }

  .body {
    padding: 0;
    overflow: visible;
    -webkit-mask-image: none;
    mask-image: none;
  }

  .page::after {
    border-bottom: 0;
    border-radius: 0.8rem 0.8rem 0 0;
    corner-shape: round;
  }

  /* Reste en haut pendant la lecture. À droite, la place de l'engrenage des réglages, fixe sur cette page. */
  .page > .bar {
    position: sticky;
    top: 0;
    z-index: 1;
    min-height: 4.25rem;
    margin-inline: calc(-1 * var(--gutter));
    padding: 0.6rem 5rem 0 var(--gutter);
    background: linear-gradient(var(--deep) 78%, transparent);
  }

  .handle {
    position: absolute;
    top: 0;
    left: 50%;
    display: block;
    width: 6rem;
    height: 2.75rem;
    min-height: 0;
    padding: 0;
    border: 0;
    background: none;
    translate: -50% 0;
  }

  .handle::before {
    content: '';
    position: absolute;
    top: 0.55rem;
    left: 50%;
    width: 2.75rem;
    height: 0.25rem;
    border-radius: 1rem;
    background: var(--moon);
    translate: -50% 0;
  }

  .category {
    margin-top: 0.25rem;
  }

  nav a {
    padding-block: 0.6rem;
  }

  .plate {
    top: 2rem;
    width: 15rem;
  }
}
</style>
