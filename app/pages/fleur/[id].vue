<script setup lang="ts">
import { categories, flowerById, flowersOf } from '~/data/portfolio';

const flower = flowerById(String(useRoute().params.id));
if (!flower) throw createError({ status: 404, statusText: 'Cette fleur n’existe pas', fatal: true });

const siblings = flowersOf(flower.category);
const next = siblings[(siblings.indexOf(flower) + 1) % siblings.length];

useHead({ title: flower.title });
useSeoMeta({ description: flower.summary, ogTitle: flower.title, ogDescription: flower.summary });
</script>

<template>
  <main class="flower">
    <NuxtLink to="/" class="back">Retour à l’arbre</NuxtLink>
    <article>
      <p class="category"><CategoryGlyph :category="flower.category" /> {{ categories[flower.category].label }}</p>
      <h1>{{ flower.title }}</h1>
      <p class="summary">{{ flower.summary }}</p>
      <p v-if="flower.role || flower.period" class="facts">{{ [flower.role, flower.period].filter(Boolean).join(' · ') }}</p>
      <img v-if="flower.image" :src="`/images/projets/${flower.image.file}`" :alt="flower.image.alt" width="1200" height="750" decoding="async">
      <ul v-if="flower.details.length" class="details">
        <li v-for="detail in flower.details" :key="detail">{{ detail }}</li>
      </ul>
      <p v-if="flower.tech.length" class="tech">{{ flower.tech.join(', ') }}</p>
      <p v-if="flower.restricted" class="facts">Dépôt privé : le code et les écrans ne sont pas publiés.</p>
      <p v-if="flower.links" class="links">
        <a v-for="(link, index) in flower.links" :key="link.url" :href="link.url" :class="{ button: index === 0 }">{{ link.label }}</a>
      </p>
    </article>
    <NuxtLink v-if="next && next !== flower" :to="`/fleur/${next.id}`" class="next">Suivant : {{ next.title }}</NuxtLink>
  </main>
</template>

<style scoped>
.flower {
  width: min(32rem, 100%);
  min-height: 100svh;
  margin-left: clamp(0rem, 4vw, 4.5rem);
  padding: clamp(1.25rem, 5vh, 3.5rem) var(--gutter);
}

article {
  margin-block: clamp(1.25rem, 4vh, 2.5rem);
}

h1 {
  font-size: clamp(2.25rem, 4.2vw, 3.5rem);
}

.category {
  display: flex;
  gap: 0.6rem;
  align-items: center;
  margin-bottom: 0.5rem;
  color: var(--moon);
}

.summary {
  margin-top: 0.75rem;
  color: var(--warm);
  font-size: 1.25rem;
  line-height: 1.4;
}

.facts,
.tech {
  margin-top: 0.75rem;
  color: var(--moon);
}

img {
  width: 100%;
  height: auto;
  margin-top: 1.5rem;
  border-radius: 6px;
}

.details {
  display: grid;
  gap: 0.6rem;
  margin-top: 1.5rem;
}

.links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1.25rem;
  align-items: center;
  margin-top: 1.5rem;
}

@media (max-width: 47.99rem) {
  .flower {
    margin-left: 0;
  }

  article {
    margin-top: 30svh;
  }
}
</style>
