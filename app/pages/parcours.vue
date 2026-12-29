<script setup lang="ts">
import { categories, flowersOf, person, type Category } from '~/data/portfolio';

// La version complète en texte : pour lire vite, imprimer, ou se passer du décor.
const order: readonly Category[] = ['experience', 'projet', 'competence', 'creation', 'parcours'];
useHead({ title: 'Parcours complet' });
</script>

<template>
  <main class="sheet">
    <NuxtLink to="/" class="tap">Retour à l’arbre</NuxtLink>
    <h1>{{ person.name }}</h1>
    <p>{{ person.role }}, {{ person.place }}</p>
    <p><a :href="`mailto:${person.email}`" class="tap">{{ person.email }}</a></p>
    <section v-for="category in order" :key="category">
      <h2><CategoryGlyph :category="category" /> {{ categories[category].label }}</h2>
      <article v-for="flower in flowersOf(category)" :key="flower.id">
        <h3><NuxtLink :to="`/fleur/${flower.id}`" class="tap">{{ flower.title }}</NuxtLink></h3>
        <p>{{ flower.summary }}</p>
        <p v-if="flower.period" class="muted">{{ flower.period }}</p>
        <p v-if="flower.tech.length" class="muted">{{ flower.tech.join(', ') }}</p>
      </article>
    </section>
    <section>
      <h2>Langues</h2>
      <p>{{ person.languages.join(', ') }}</p>
    </section>
  </main>
</template>

<style scoped>
.sheet {
  min-height: 100svh;
  padding: clamp(1.5rem, 5vh, 4rem) max(var(--gutter), (100% - 46rem) / 2) 6rem;
  background: rgb(7 17 31 / 0.88);
}

h1 {
  margin-block: 1.5rem 0.75rem;
}

h2 {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  margin-block: 3rem 1rem;
  font-size: 1.75rem;
}

h3 {
  font-size: 1.25rem;
}

article + article {
  margin-top: 1.5rem;
}

.muted {
  color: var(--moon);
}
</style>
