<script setup lang="ts">
import { person } from '~/data/portfolio';

useHead({ titleTemplate: (title) => (title ? `${title} · ${person.name}` : `${person.name} · ${person.role}`) });
useSeoMeta({ description: person.intro, ogTitle: person.name, ogDescription: person.intro, ogType: 'website', ogLocale: 'fr_FR' });
</script>

<template>
  <NuxtRouteAnnouncer />
  <WorldStage />
  <NuxtPage />
</template>
