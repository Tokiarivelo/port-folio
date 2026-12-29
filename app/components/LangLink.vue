<script setup lang="ts">
import { Languages } from '@lucide/vue';

/** La même page dans l'autre langue. Chaque langue s'annonce par son propre nom. */
const { inLang, lang, ui } = useWords();
const other = lang === 'fr' ? 'en' : 'fr';
</script>

<template>
  <NuxtLink :to="inLang(other)" :lang="other" :hreflang="other" class="tap with-icon"><Languages />{{ ui.otherLanguage }}</NuxtLink>
</template>
