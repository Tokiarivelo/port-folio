<script setup lang="ts">
import { categories, flowersOf, person, type Category } from '~/data/portfolio';

const groups = (Object.keys(categories) as Category[]).map((id) => ({ id, label: categories[id].label, items: flowersOf(id) }));
</script>

<template>
  <main class="home">
    <header>
      <h1><span v-for="part in person.name.split(' ')" :key="part">{{ part }} </span></h1>
      <p class="role">{{ person.role }}</p>
      <p>{{ person.intro }}</p>
    </header>

    <nav aria-label="Contenu du portfolio">
      <details v-for="group in groups" :key="group.id" name="almanach" :data-category="group.id">
        <summary>
          <CategoryGlyph :category="group.id" />
          <span>{{ group.label }}</span>
          <span class="count">{{ group.items.length }}</span>
        </summary>
        <ul>
          <li v-for="flower in group.items" :key="flower.id">
            <NuxtLink :to="`/fleur/${flower.id}`">{{ flower.title }}</NuxtLink>
          </li>
        </ul>
      </details>
    </nav>

    <footer>
      <a :href="`mailto:${person.email}`" class="button">M’écrire</a>
      <a v-for="link in person.links" :key="link.url" :href="link.url">{{ link.label }}</a>
      <NuxtLink to="/parcours">Tout lire sur une page</NuxtLink>
    </footer>
  </main>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: clamp(1.25rem, 3vh, 2.25rem);
  justify-content: center;
  width: min(29rem, 100%);
  min-height: 100svh;
  margin-left: clamp(0rem, 4vw, 4.5rem);
  padding: 2rem var(--gutter);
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
  gap: 0.75rem 1.25rem;
  align-items: center;
}

@media (max-width: 47.99rem) {
  .home {
    justify-content: flex-start;
    margin-left: 0;
    padding-top: 46svh;
  }
}
</style>
