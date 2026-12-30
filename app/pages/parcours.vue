<script setup lang="ts">
import { ArrowLeft, Download, Mail, Scale } from '@lucide/vue';
import { cvOf } from '~/data/lang';
import type { Category } from '~/data/portfolio';

// La version complète en texte : pour lire vite, imprimer, ou se passer du décor.
const order: readonly Category[] = ['experience', 'projet', 'competence', 'creation', 'parcours'];
const { flowersOf, labels, lang, person, to, ui } = useWords();
useHead({ title: ui.fullPage });

const sheet = useTemplateRef('sheet');
onMounted(() => {
  // La page ne défile pas, cette feuille si : elle prend le clavier, et au retour d'une fleur elle se rouvre à la même ligne.
  sheet.value?.focus({ preventScroll: true });
  sheet.value?.querySelector(`a[href="${history.state?.forward}"]`)?.scrollIntoView({ block: 'center' });
});
</script>

<template>
  <main ref="sheet" class="sheet scroll" tabindex="-1">
    <p class="top"><NuxtLink :to="to('/')" class="tap with-icon"><ArrowLeft />{{ ui.back }}</NuxtLink> <LangLink /></p>
    <h1>{{ person.name }}</h1>
    <p>{{ person.role }}, {{ person.place }}</p>
    <p><a :href="`mailto:${person.email}`" class="tap with-icon"><Mail />{{ person.email }}</a></p>
    <section class="cv">
      <h2>{{ ui.cvTitle }}</h2>
      <p>{{ ui.cvNote }}</p>
      <a :href="cvOf(lang)" download class="button"><Download />{{ ui.cv }}</a>
    </section>
    <section v-for="category in order" :key="category">
      <h2><CategoryGlyph :category="category" /> {{ labels[category] }}</h2>
      <article v-for="flower in flowersOf(category)" :key="flower.id">
        <h3><NuxtLink :to="to(`/fleur/${flower.id}`)" class="tap">{{ flower.title }}</NuxtLink></h3>
        <p>{{ flower.summary }}</p>
        <p v-if="flower.period" class="muted">{{ flower.period }}</p>
        <p v-if="flower.tech.length" class="muted">{{ flower.tech.join(', ') }}</p>
      </article>
    </section>
    <section>
      <h2>{{ ui.languages }}</h2>
      <p>{{ person.languages.join(', ') }}</p>
    </section>
    <!-- Un fichier écrit à la génération (modules/publication.ts), pas une page. -->
    <p class="legal"><a href="/licences.txt" class="tap with-icon"><Scale />{{ ui.licences }}</a></p>
  </main>
</template>

<style scoped>
.sheet {
  height: 100dvh;
  padding: clamp(1.5rem, 5vh, 4rem) max(var(--gutter), (100% - 46rem) / 2) 6rem;
  background: rgb(7 17 31 / 0.88);
}

.sheet:focus {
  outline: none;
}

.top {
  display: flex;
  gap: 1.25rem;
  justify-content: space-between;
}

/* Image debout : la barre reste en haut pendant la lecture, et laisse sa place à l'engrenage des réglages. */
@media (max-aspect-ratio: 23/20), (max-width: 34.99rem) {
  .sheet {
    padding-top: 0;
  }

  .top {
    position: sticky;
    top: 0;
    z-index: 1;
    align-items: center;
    min-height: 4.25rem;
    margin-inline: calc(-1 * var(--gutter));
    padding: max(0.25rem, env(safe-area-inset-top)) 5rem 0.25rem var(--gutter);
    background: linear-gradient(var(--night) 78%, transparent);
  }
}

.cv .button {
  margin-top: 1rem;
}

.legal {
  margin-top: 3rem;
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
