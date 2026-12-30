// Rassemble le moteur et ses fichiers dans build/artefact : une page autonome, à publier comme artefact pour regarder le décor.
//   pnpm artefact
import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { compileScript, compileStyle, parse } from 'vue/compiler-sfc';

/** Les légendes, au film et au survol, sont les composants du site : ce petit lecteur de `.vue` évite d'embarquer Nuxt. Il fait les imports que Nuxt devine. */
const vue = {
  name: 'vue',
  setup(it) {
    it.onResolve({ filter: /^~\// }, ({ path }) => it.resolve(`./${path.slice(2)}`, { resolveDir: resolve('app'), kind: 'import-statement' }));
    it.onLoad({ filter: /\.vue$/ }, ({ path }) => {
      const id = path.replace(/\W/g, '').slice(-12);
      const file = readFileSync(path, 'utf8');
      const used = ['CategoryGlyph', 'FlowerCaption', 'JourneyLine'].filter((name) => file.includes(`<${name}`)).map((name) => `import ${name} from '~/components/${name}.vue';`).join('');
      const source = file.replace('<script setup lang="ts">', `<script setup lang="ts">\nimport { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue';${used}`);
      const { descriptor } = parse(source, { filename: path });
      const { content } = compileScript(descriptor, { id, inlineTemplate: true, genDefaultAs: 'component' });
      const css = descriptor.styles.map((style) => compileStyle({ id: `data-v-${id}`, filename: path, source: style.content, scoped: style.scoped }).code).join('\n');
      const style = css && `document.head.append(Object.assign(document.createElement('style'), { textContent: ${JSON.stringify(css)} }));`;
      return { loader: 'ts', resolveDir: resolve(path, '..'), contents: `${content}\ncomponent.__scopeId = 'data-v-${id}';${style}\nexport default component;` };
    });
  },
};

const OUT = 'build/artefact';
mkdirSync(OUT, { recursive: true });
await build({ entryPoints: ['scripts/artefact/demo.ts'], bundle: true, format: 'esm', target: 'es2022', minify: true, plugins: [vue], define: { __VUE_OPTIONS_API__: 'false', __VUE_PROD_DEVTOOLS__: 'false', __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false', 'process.env.NODE_ENV': '"production"' }, outfile: `${OUT}/demo.js` });
for (const [from, to] of [['scripts/artefact/index.html', 'index.html'], ['public/nuages.webp', 'nuages.webp'], ['public/textures/ecorce.webp', 'ecorce.webp'], ...['arbre', 'canopee', 'glycine', 'bonsai', 'lucioles'].map((name) => [`public/models/${name}.glb`, `${name}.glb`])]) copyFileSync(from, `${OUT}/${to}`);
console.log(`${OUT} : moteur ${(statSync(`${OUT}/demo.js`).size / 1024).toFixed(0)} Ko`);
