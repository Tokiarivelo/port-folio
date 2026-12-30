<script setup lang="ts">
import { categories, type Category } from '~/data/portfolio';

// Une silhouette par catégorie : la couleur n'est jamais le seul repère.
const SHAPES: Record<Category, { petals: number; path: string }> = {
  projet: { petals: 5, path: 'M12 11C8.6 8.6 8.8 4 12 1.6 15.2 4 15.4 8.6 12 11Z' },
  experience: { petals: 8, path: 'M12 10.4C10.7 7.6 10.8 4 12 1.4 13.2 4 13.3 7.6 12 10.4Z' },
  competence: { petals: 6, path: 'M12 10.6 9.7 5.4 12 1.4 14.3 5.4Z' },
  creation: { petals: 4, path: 'M12 11C7.4 9 7 3.4 12 2 17 3.4 16.6 9 12 11Z' },
  parcours: { petals: 3, path: 'M12 11.4C8 9 8.4 4.4 12 1.4 15.6 4.4 16 9 12 11.4Z' },
};

const props = defineProps<{ category: Category }>();
const shape = computed(() => SHAPES[props.category]);
</script>

<template>
  <svg viewBox="0 0 24 24" width="1.294rem" height="1.294rem" aria-hidden="true" :style="{ color: categories[category].color }">
    <path v-for="n in shape.petals" :key="n" :d="shape.path" :transform="`rotate(${((n - 1) * 360) / shape.petals} 12 12)`" fill="currentColor" fill-opacity="0.85" />
    <circle cx="12" cy="12" r="1.9" fill="#fff3d6" />
  </svg>
</template>
