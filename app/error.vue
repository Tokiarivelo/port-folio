<script setup lang="ts">
import type { NuxtError } from '#app';

defineProps<{ error: NuxtError }>();
</script>

<template>
  <main class="error">
    <h1>{{ error.status === 404 ? 'Rien ne pousse ici' : 'La page n’a pas pu s’afficher' }}</h1>
    <p>{{ error.status === 404 ? 'Cette adresse ne mène à aucune fleur de l’arbre.' : 'Rechargez la page ; si l’erreur revient, écrivez-moi.' }}</p>
    <a href="/" class="button">Retour à l’arbre</a>
  </main>
</template>

<style scoped>
.error {
  display: grid;
  gap: 1rem;
  align-content: center;
  justify-items: start;
  height: 100dvh;
  overflow: auto;
  padding: var(--gutter);
}
</style>
