// Rassemble le moteur et ses fichiers dans build/artefact : une page autonome, à publier comme artefact pour regarder le décor.
//   pnpm artefact
import { copyFileSync, mkdirSync, statSync } from 'node:fs';
import { build } from 'esbuild';

const OUT = 'build/artefact';
mkdirSync(OUT, { recursive: true });
await build({ entryPoints: ['scripts/artefact/demo.ts'], bundle: true, format: 'esm', target: 'es2022', minify: true, outfile: `${OUT}/demo.js` });
for (const [from, to] of [['scripts/artefact/index.html', 'index.html'], ['public/nuages.webp', 'nuages.webp'], ['public/textures/ecorce.webp', 'ecorce.webp'], ...['arbre', 'canopee', 'glycine', 'bonsai', 'lucioles'].map((name) => [`public/models/${name}.glb`, `${name}.glb`])]) copyFileSync(from, `${OUT}/${to}`);
console.log(`${OUT} : moteur ${(statSync(`${OUT}/demo.js`).size / 1024).toFixed(0)} Ko`);
