import { flowers } from './app/data/portfolio';

// Site 100 % statique (docs/decisions.md, D1) : `nuxt generate` écrit du HTML complet, sans serveur ni API.
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/eslint'],
  devtools: { enabled: false },
  typescript: { strict: true },
  css: [
    '@fontsource-variable/alegreya/index.css',
    '@fontsource/alegreya-sans/latin-400.css',
    '@fontsource/alegreya-sans/latin-700.css',
    '~/assets/main.css',
  ],
  app: {
    head: {
      htmlAttrs: { lang: 'fr' },
      viewport: 'width=device-width, initial-scale=1, viewport-fit=cover',
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/icone.svg' }],
      meta: [
        { name: 'theme-color', content: '#07111f' },
        { name: 'color-scheme', content: 'dark' },
      ],
    },
  },
  nitro: {
    compressPublicAssets: { gzip: true, brotli: true },
    prerender: {
      // Page de secours pour site à une page : l'hébergeur la servirait en « 200 » à la place du 404.
      ignore: ['/200.html'],
      crawlLinks: true,
      failOnError: true,
      routes: ['/', '/parcours', ...flowers.map(({ id }) => `/fleur/${id}`)],
    },
  },
  hooks: {
    // Le moteur 3D se charge quand la page est prête (WorldStage), jamais par anticipation : il pèse plus que tout le reste.
    'build:manifest': (manifest) => {
      for (const item of Object.values(manifest)) if (item.isDynamicEntry) item.prefetch = false;
    },
  },
  vite: { build: { target: 'es2022' } },
});
