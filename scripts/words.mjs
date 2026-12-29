// Les textes du site, lus par les outils qui en tirent des fichiers (le CV, les images de partage).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';

/** Empreintes des textes au moment où chaque série de fichiers a été produite ; un test les compare aux textes d'aujourd'hui. */
const STAMPS = 'scripts/produits.json';

export async function readWords() {
  const { outputFiles } = await build({
    stdin: { contents: `export { french } from './app/data/ui'; export { english } from './app/data/en'; export { SITE } from './app/data/site'; export { cvOf } from './app/data/lang'; export { categories } from './app/data/portfolio';`, resolveDir: process.cwd(), loader: 'ts' },
    bundle: true, format: 'esm', write: false, logLevel: 'error',
  });
  return import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
}

export const stampOf = (words) => createHash('sha256').update(JSON.stringify(words.map(({ person, labels, flowers }) => [person, labels, flowers]))).digest('hex').slice(0, 16);

export function sign(name, words) {
  const stamps = existsSync(STAMPS) ? JSON.parse(readFileSync(STAMPS, 'utf8')) : {};
  writeFileSync(STAMPS, `${JSON.stringify({ ...stamps, [name]: stampOf(words) }, null, 2)}\n`);
}
