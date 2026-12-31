import { inLang } from './app/data/lang';
import { flowers } from './app/data/portfolio';

/** Les pages du site, en français ; chacune existe aussi sous `/en`. */
const PAGES = ['/', '/parcours', ...flowers.map(({ id }) => `/fleur/${id}`)];

/**
 * Avant le premier affichage : si l'arbre va pousser (première visite de l'accueil, mouvement permis), l'image d'attente est l'île nue.
 * Mêmes conditions que `open()` dans WorldStage.vue ; la clé vient de useDecor.ts.
 */
const BEFORE_BIRTH = `try{if(/^\\/(en\\/?)?$/.test(location.pathname)&&!/[?&](t|oeil|recit|mesure)\\b/.test(location.search)&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!localStorage.getItem('world-tree.croissance'))document.documentElement.classList.add('a-naitre')}catch(e){}`;

/**
 * Les commentaires et l'indentation d'un shader sont dans une chaîne : le minificateur les y laisse, et ils partaient chez chaque visiteur.
 * Dans le moteur, une ligne qui ferme sa chaîne après `//` est laissée telle quelle. Three écrit ses fins de ligne `\n` en toutes lettres.
 */
const bareShaders = () => ({
  name: 'shaders-sans-superflu',
  enforce: 'pre' as const,
  transform: (code: string, id: string) => {
    const mine = /\/app\/engine\/[^?]+\.ts/.test(id);
    if (!mine && !/\/node_modules\/three\/[^?]+\.js/.test(id)) return undefined;
    const bare = mine ? code.replace(/(^|\s)\/\/(?![^\n]*[`']\s*[:+,;)}])[^`\n]*$/gm, '').replace(/^\/\*\*(?:(?!\*\/)[^`])*\*\/$/gm, '') : code.replace(/(\\n)(?:\\n|\\t| )+/g, '$1');
    return { code: bare.replace(/^[ \t]+/gm, '').replace(/\n{2,}/g, '\n'), map: null };
  },
});

// Site 100 % statique (docs/decisions.md, D1) : `nuxt generate` écrit du HTML complet, sans serveur ni API.
export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  modules: ['@nuxt/eslint'], // et modules/publication.ts, que Nuxt trouve seul
  publication: { pages: PAGES },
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
      routes: PAGES.flatMap((page) => [page, inLang('en', page)]),
    },
  },
  hooks: {
    // Chaque page a sa route anglaise. Pas un `alias` : le routeur le tient pour la même page, et le lien d'une langue à l'autre ne ferait rien.
    'pages:extend': (pages) => {
      pages.push(...pages.map((page) => ({ ...page, name: `en-${page.name}`, path: page.path === '/' ? '/en' : `/en${page.path}` })));
    },
    // Le moteur 3D se charge quand la page est prête (WorldStage), jamais par anticipation : il pèse plus que tout le reste.
    // Sans exception : un morceau qu'il partage avec le panneau de mesure partait sinon chez chaque visiteur.
    'build:manifest': (manifest) => {
      for (const item of Object.values(manifest)) item.prefetch = false;
    },
  },
  vite: { plugins: [bareShaders()], build: { target: 'es2022' }, worker: { format: 'es', plugins: () => [bareShaders()] } }, // le worker charge le moteur à la demande, lui aussi
});
