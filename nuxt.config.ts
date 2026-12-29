import { flowers } from './app/data/portfolio';

/**
 * Avant le premier affichage : si l'arbre va pousser (première visite de l'accueil, mouvement permis), l'image d'attente est l'île nue.
 * Mêmes conditions que `open()` dans WorldStage.vue ; la clé vient de useDecor.ts.
 */
const BEFORE_BIRTH = `try{if(location.pathname==='/'&&!/[?&](t|oeil|recit|mesure)\\b/.test(location.search)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!localStorage.getItem('world-tree.croissance'))document.documentElement.classList.add('a-naitre')}catch(e){}`;

// Site 100 % statique (docs/decisions.md, D1) : `nuxt generate` écrit du HTML complet, sans serveur ni API.
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/eslint'],
  devtools: { enabled: false },
  typescript: { strict: true },
  features: { inlineStyles: true }, // 5 Ko dans la page plutôt qu'un aller-retour de plus avant le premier texte
  experimental: { viewTransition: true }, // sans effet si le navigateur ne sait pas, ou en mouvement réduit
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
      script: [{ innerHTML: BEFORE_BIRTH, tagPosition: 'head' }],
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
  vite: { build: { target: 'es2022' }, worker: { format: 'es' } }, // le worker charge le moteur à la demande, lui aussi
});
