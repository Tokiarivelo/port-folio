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
  <main class="home scroll">
    <header>
      <h1><span v-for="part in person.name.split(' ')" :key="part">{{ `${part} ` }}</span></h1>
      <p class="role">{{ person.role }}</p>
      <p>{{ person.intro }}</p>
    </header>

    <nav class="scroll" :aria-label="ui.nav">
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
  gap: clamp(0.5rem, 2.8svh, 2.25rem);
  justify-content: safe center;
  width: min(29rem, 52vw);
  height: 100dvh;
  margin-left: clamp(0rem, 4vw, 4.5rem);
  view-transition-name: accueil;
  padding: clamp(0.6rem, 3svh, 2rem) var(--gutter);
  container-type: size; /* `rem` y vaut la vraie taille du texte, pas celle du navigateur comme dans `@media` */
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

summary svg {
  flex: none;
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
 * L'accueil tient dans tous les écrans (D70). Il se resserre avec la hauteur, puis c'est la liste qui défile.
 * Dernier recours, sur une fenêtre minuscule ou un texte très grossi : `.home` défile dans son cadre. Jamais la page, et rien n'est coupé.
 */
header,
footer {
  flex: none;
}

/* Une liste ouverte prend la place de la présentation : on vient de la lire. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem), (max-height: 60rem) {
  .home:has(details[open]) header p + p {
    display: none;
  }
}

/* La marge négative laisse la place au contour du clavier, que le défilement couperait. */
nav {
  flex: 0 1 auto;
  min-height: 5.4rem;
  margin-inline: -0.4rem;
  padding: 0.3rem 0.4rem;
}

@media (min-aspect-ratio: 23/20) and (min-width: 35rem) {
  h1 {
    font-size: clamp(1.7rem, min(4.6vw, 6.9svh), 4rem);
  }
}

@media (min-aspect-ratio: 23/20) and (min-width: 35rem) and (max-height: 60rem) {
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

}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem), (pointer: coarse) {
  li a {
    display: flex;
    align-items: center;
    min-height: 2.75rem;
  }
}

/* Peu de hauteur : les catégories vont par deux, et celle qu'on ouvre passe en tête avec sa liste. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem), (max-height: 33.99rem) {
  nav {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 1rem;
    align-content: start;
  }

  summary {
    gap: 0.6rem;
  }

  details:last-child {
    border-bottom: 0;
  }

  /* Cinq catégories : la première prend toute la ligne, il ne reste pas de trou. */
  details[open],
  nav:not(:has([open])) details:first-child {
    grid-column: 1 / -1;
    order: -1;
  }

  /* La dernière ligne s'efface au bord du cadre : on voit que la liste continue. */
  nav:has([open]) {
    padding-bottom: 1.25rem;
    -webkit-mask-image: linear-gradient(#000 calc(100% - 1.75rem), transparent);
    mask-image: linear-gradient(#000 calc(100% - 1.75rem), transparent);
  }

  h1 span:not(:first-child) {
    display: inline;
  }

  .role {
    margin-top: 0.3rem;
    font-size: clamp(0.96rem, 4.2vw, 1.125rem); /* une seule ligne dès 360 px */
  }

  /* Les logos seuls : leur nom reste lu par un lecteur d'écran. */
  .brands .icon {
    width: 2.75rem;
    padding: 0;
    justify-content: center;
  }

  .brands span {
    display: none;
  }

  footer {
    gap: 0.5rem 1.1rem;
    font-size: 0.96875rem;
  }

  .button {
    padding-inline: 0.8rem;
  }

  /*
   * Téléphone : deux boutons d'un bord à l'autre, puis les liens répartis sur la ligne du dessous.
   * Sans leur pictogramme, ils ont la place de respirer : au moins 1rem entre deux, jamais collés.
   */
  @container (max-width: 24rem) {
    footer {
      gap: 0.5rem 1rem;
      justify-content: space-between;
    }

    .button {
      flex: 1 1 42%; /* à deux, ils remplissent la ligne : les logos restent avec les liens */
      justify-content: center;
      padding-inline: 0.5rem;
      white-space: nowrap;
    }

    .brands {
      margin-right: -0.75rem;
    }

    footer .tap :deep(.lucide),
    footer .tap .lucide {
      display: none;
    }
  }

  /* Écran très court : même quand rien n'est ouvert, la liste peut continuer sous le bord. */
  @container (max-height: 21.2rem) {
    nav {
      padding-bottom: 1.25rem;
      -webkit-mask-image: linear-gradient(#000 calc(100% - 1.75rem), transparent);
      mask-image: linear-gradient(#000 calc(100% - 1.75rem), transparent);
    }
  }

  @container (max-width: 19.8rem) {
    .count {
      display: none;
    }
  }

  @container (max-width: 18rem) {
    footer {
      column-gap: 0.7rem;
      font-size: 0.9rem;
    }

    .button {
      flex-basis: auto;
    }

    summary {
      gap: 0.4rem;
      font-size: 1.0625rem;
    }
  }
}

@media (min-aspect-ratio: 23/20) and (min-width: 35rem) and (max-height: 33.99rem) {
  .home {
    padding-inline: 0.75rem 0.25rem;
  }

  .role {
    font-size: 1rem;
  }

  header p + p {
    display: none;
  }
}

@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .home {
    gap: 0.9rem;
    justify-content: flex-start;
    width: 100%;
    margin: 0;
    padding-inline: max(var(--gutter), (100vw - 31.5rem) / 2); /* le voile va d'un bord à l'autre, le texte garde sa mesure */
    padding-top: var(--tree);
    padding-bottom: max(0.75rem, env(safe-area-inset-bottom));
    background: linear-gradient(transparent calc(var(--tree) - 4rem), rgb(7 17 31 / 0.55) var(--tree), rgb(7 17 31 / 0.93) calc(var(--tree) + 6rem));
  }

  /* Le bas de page reste en bas, sous le pouce. */
  footer {
    margin-top: auto;
  }

  @container (max-height: 28.2rem) {
    header p + p {
      display: none;
    }
  }
}
</style>
