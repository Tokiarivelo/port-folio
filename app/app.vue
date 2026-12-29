<script setup lang="ts">
import { inLang } from '~/data/lang';
import { SITE } from '~/data/site';

const words = useLiveWords();
const route = useRoute();
const address = (lang: 'fr' | 'en'): string => SITE + inLang(lang, route.path);

// Suit le visiteur d'une page à l'autre : un téléphone partage l'adresse de référence, pas celle de la barre.
useHead({
  htmlAttrs: { lang: () => words.value.lang },
  titleTemplate: (title) => (title ? `${title} · ${words.value.person.name}` : `${words.value.person.name} · ${words.value.person.role}`),
  link: [
    { rel: 'canonical', href: () => address(words.value.lang) },
    { rel: 'alternate', hreflang: 'fr', href: () => address('fr') },
    { rel: 'alternate', hreflang: 'en', href: () => address('en') },
    { rel: 'alternate', hreflang: 'x-default', href: () => address('fr') },
  ],
});
useSeoMeta({ description: () => words.value.person.intro });

// Lu seulement par les moteurs de recherche et les messageries, dans le HTML : rien de tout cela ne part dans le JavaScript.
if (import.meta.server) {
  const { flowerById, flowersOf, lang, page, person, to } = words.value;
  const flower = flowerById(page.split('/')[2] ?? '');
  const title = flower?.title ?? person.name;
  const image = `${SITE}/partage/${lang}/${flower?.id ?? 'accueil'}.jpg`;
  useSeoMeta({
    ogType: 'website', ogUrl: address(lang), ogSiteName: person.name, ogTitle: title, ogDescription: flower?.summary ?? person.intro,
    ogLocale: lang === 'fr' ? 'fr_FR' : 'en_GB', ogLocaleAlternate: lang === 'fr' ? 'en_GB' : 'fr_FR',
    ogImage: image, ogImageType: 'image/jpeg', ogImageWidth: 1200, ogImageHeight: 630, ogImageAlt: `${title}. ${flower?.summary ?? person.role}`,
    twitterCard: 'summary_large_image',
  });
  if (!flower) {
    useHead({
      script: [{
        type: 'application/ld+json',
        innerHTML: JSON.stringify({
          '@context': 'https://schema.org',
          '@type': 'ProfilePage',
          url: address(lang),
          inLanguage: lang,
          mainEntity: {
            '@type': 'Person',
            '@id': `${SITE}/#personne`,
            name: person.name,
            jobTitle: person.role,
            description: person.intro,
            url: SITE + to('/'),
            image: `${SITE}/partage/${lang}/accueil.jpg`,
            email: `mailto:${person.email}`,
            address: { '@type': 'PostalAddress', addressLocality: 'Antananarivo', addressCountry: 'MG' },
            sameAs: person.links.map(({ url }) => url),
            worksFor: { '@type': 'Organization', name: 'Hairun' },
            alumniOf: { '@type': 'CollegeOrUniversity', name: flowersOf('parcours')[0]?.summary },
            knowsLanguage: ['mg', 'fr', 'en'],
            knowsAbout: flowersOf('competence').map((skill) => skill.title),
          },
        }),
      }],
    });
  }
}
</script>

<template>
  <NuxtRouteAnnouncer />
  <WorldStage />
  <NuxtPage />
</template>
