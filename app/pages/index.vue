<script setup lang="ts">
import { Download, FileText, Mail } from '@lucide/vue';
import { cvOf } from '~/data/lang';
import { categories, type Category } from '~/data/portfolio';

const { flowersOf, labels, lang, person, to, ui } = useWords();
const groups = (Object.keys(categories) as Category[]).map((id) => ({ id, label: labels[id], items: flowersOf(id) }));

// Au retour d'une fleur, la liste se rouvre à sa page, et le clavier reprend là où il était.
const { last } = useVisitor();
const reopened = groups.find(({ items }) => items.some(({ id }) => id === last.value))?.id;
onMounted(() => {
  if (reopened && !useNuxtApp().isHydrating) document.querySelector<HTMLElement>(`.home a[href="${to(`/fleur/${last.value}`)}"]`)?.focus({ preventScroll: true });
});
</script>

<template>
  <main class="home">
    <header>
      <h1><span v-for="part in person.name.split(' ')" :key="part">{{ part }} </span></h1>
      <p class="role">{{ person.role }}</p>
      <p>{{ person.intro }}</p>
    </header>

    <nav :aria-label="ui.nav">
      <details v-for="group in groups" :key="group.id" name="almanach" :data-category="group.id" :open="group.id === reopened">
        <summary>
          <CategoryGlyph :category="group.id" />
          <span>{{ group.label }}</span>
          <span class="count">{{ group.items.length }}</span>
        </summary>
        <ul>
          <li v-for="flower in group.items" :key="flower.id">
            <NuxtLink :to="to(`/fleur/${flower.id}`)">{{ flower.title }}</NuxtLink>
          </li>
        </ul>
      </details>
    </nav>

    <footer>
      <a :href="`mailto:${person.email}`" class="button"><Mail />{{ ui.write }}</a>
      <a :href="cvOf(lang)" download class="button plain"><Download />{{ ui.cv }}</a>
      <span class="brands"><a v-for="link in person.links" :key="link.url" class="icon tip" :href="link.url" :aria-label="link.label"><LinkIcon :url="link.url" /><span>{{ link.label }}</span></a></span>
      <NuxtLink :to="to('/parcours')" class="tap with-icon"><FileText />{{ ui.readAll }}</NuxtLink>
      <LangLink />
    </footer>
  </main>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: clamp(1.25rem, 3vh, 2.25rem);
  justify-content: center;
  width: min(29rem, 52vw);
  min-height: 100svh;
  margin-left: clamp(0rem, 4vw, 4.5rem);
  view-transition-name: accueil;
  padding: 2rem var(--gutter);
}

/* Pendant le film, la page s'efface. Elle reste en place pour le clavier et le lecteur d'écran : y entrer la fait revenir. */
.home {
  transition: opacity 0.7s var(--ease-out);
}

:global(html.film .home:not(:focus-within)) {
  opacity: 0;
  pointer-events: none;
}

h1 span {
  display: block;
}

.role {
  margin-top: 0.9rem;
  color: var(--warm);
  font-size: 1.25rem;
}

header p + p {
  margin-top: 0.6rem;
}

details {
  border-top: 1px solid var(--line);
}

details:last-child {
  border-bottom: 1px solid var(--line);
}

summary {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  min-height: 2.75rem;
  font-family: var(--serif);
  font-size: 1.1875rem;
  cursor: pointer;
  list-style: none;
}

summary::-webkit-details-marker {
  display: none;
}

summary:hover,
details[open] summary {
  color: var(--warm);
}

.count {
  margin-left: auto;
  color: var(--moon);
  font-family: var(--sans);
  font-size: 0.9375rem;
  font-variant-numeric: tabular-nums;
}

ul {
  columns: 2;
  column-gap: 1.5rem;
  padding: 0.1rem 0 0.9rem 2.125rem;
}

li {
  break-inside: avoid;
}

li a {
  display: block;
  padding: 0.3rem 0;
  line-height: 1.25;
}

footer {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
}

/* Ensemble à la ligne, le premier logo au bord du texte. */
.brands {
  display: inline-flex;
  margin-left: -0.75rem;
}

.brands span {
  display: none;
}

/* Sans survol, pas d'infobulle : le nom s'écrit à côté du logo. */
@media (hover: none) {
  .brands .icon {
    display: inline-flex;
    gap: 0.5em;
    width: auto;
    padding: 0 0.75rem;
  }

  .brands span {
    display: inline;
  }
}

/*
 * À côté du décor, l'accueil tient dans l'écran d'un ordinateur portable : il se resserre avec la hauteur, puis c'est la liste qui défile, jamais la page.
 * Sous 34rem de haut (téléphone couché, zoom à 200 %), tout ne tient plus : la page défile.
 */
@media (min-aspect-ratio: 23/20) and (min-width: 35rem) and (min-height: 34rem) {
  .home {
    gap: clamp(0.8rem, 2.8svh, 2.25rem);
    height: 100svh;
    min-height: 0;
    padding-block: clamp(0.9rem, 3svh, 2rem);
  }

  h1 {
    font-size: clamp(2.1rem, min(4.6vw, 6.9svh), 4rem);
  }

  header,
  footer {
    flex: none;
  }

  /* La marge négative laisse la place au contour du clavier, que le défilement couperait. */
  nav {
    min-height: 6rem;
    margin-inline: -0.4rem;
    padding: 0.3rem 0.4rem;
    overflow-y: auto;
    overscroll-behavior: contain;
    scrollbar-color: var(--line) transparent;
    scrollbar-width: thin;
  }
}

@media (min-aspect-ratio: 23/20) and (min-width: 35rem) and (min-height: 34rem) and (max-height: 60rem) {
  .role {
    margin-top: 0.4rem;
    font-size: 1.125rem;
  }

  header p + p {
    margin-top: 0.3rem;
    line-height: 1.4;
  }

  footer {
    row-gap: 0.25rem;
  }

  /* À la souris seulement : au doigt, une ligne garde ses 44 px. */
  @media (pointer: fine) {
    summary {
      min-height: clamp(2rem, 5.9svh, 2.75rem);
    }

    li a {
      padding-block: 0.15rem;
    }
  }

  /* Une liste ouverte prend la place de la présentation : on vient de la lire. */
  .home:has(details[open]) header p + p {
    display: none;
  }
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem), (pointer: coarse) {
  li a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
  }
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .home {
    justify-content: flex-start;
    width: min(34rem, 100%);
    margin-inline: auto;
    padding-top: 46svh;
    /* Le papier monte avec le texte : en défilant, la liste ne passe jamais à nu sur les feuilles. */
    background: linear-gradient(transparent 38svh, rgb(7 17 31 / 0.55) 46svh, rgb(7 17 31 / 0.93) 58svh);
  }
}
</style>
