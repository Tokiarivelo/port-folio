// Budget de poids du site produit (.claude/rules/performance.md). Échoue si une page charge le moteur 3D d'emblée.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = '.output/public';
const KB = 1024;
const BUDGET = { initialJs: 90 * KB, engineJs: 230 * KB, html: 30 * KB, css: 12 * KB, poster: 90 * KB, sound: 8 * KB };

const gzip = (file) => gzipSync(readFileSync(file)).length;
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
const initial = [...new Set([...html.matchAll(/(?:src|href)="(\/_nuxt\/[^"]+\.js)"/g)].map(([, path]) => path))];
const styles = [...new Set([...html.matchAll(/href="(\/_nuxt\/[^"]+\.css)"/g)].map(([, path]) => path))];
const chunks = readdirSync(join(ROOT, '_nuxt')).filter((name) => name.endsWith('.js')).map((name) => `/_nuxt/${name}`);
const hasEngine = (path) => readFileSync(join(ROOT, path), 'utf8').includes('WEBGL_debug_renderer_info') || readFileSync(join(ROOT, path), 'utf8').includes('PMREM');
const sum = (paths) => paths.reduce((total, path) => total + gzip(join(ROOT, path)), 0);

// Le moteur existe deux fois : pour le worker (son entrée va chercher `host-…`), et pour la page si le navigateur ne sait pas faire. Un visiteur n'en télécharge qu'un.
const engines = chunks.filter((path) => !initial.includes(path) && hasEngine(path));
const mine = (path) => sum([path, ...chunks.filter((other) => /\/(post|world\.worker)-/.test(other) && /\/host-/.test(path))]);

/** Le son ne se télécharge que s'il est mis : il a son morceau, reconnu à son écho. */
const sounds = chunks.filter((path) => readFileSync(join(ROOT, path), 'utf8').includes('ConvolverNode'));

const measured = {
  initialJs: sum(initial),
  engineJs: Math.max(0, ...engines.map(mine)),
  html: gzip(join(ROOT, 'index.html')),
  css: sum(styles),
  poster: statSync(join(ROOT, 'nuit.webp')).size,
  sound: sum(sounds),
};

let failed = false;
for (const [name, size] of Object.entries(measured)) {
  const over = size > BUDGET[name];
  failed ||= over;
  console.log(`${over ? 'TROP ' : 'ok   '} ${name.padEnd(10)} ${(size / KB).toFixed(1).padStart(6)} Ko / ${BUDGET[name] / KB}`);
}
const leaked = initial.filter((path) => hasEngine(path) || sounds.includes(path));
if (leaked.length) console.log(`TROP  three ou le son est dans le JavaScript initial : ${leaked.join(', ')}`);
if (!measured.engineJs) console.log('TROP  chunk du moteur introuvable : le contrôle ne voit plus rien');
if (!sounds.length) console.log('TROP  chunk du son introuvable : le contrôle ne voit plus rien');
process.exit(failed || leaked.length || !measured.engineJs || !sounds.length ? 1 : 0);
