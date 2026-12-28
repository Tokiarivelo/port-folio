// Contrôle du rendu dans un vrai navigateur : images, erreurs de console, appels de dessin, images par seconde.
//   pnpm look                    toutes les vues sur le site produit (.output/public)
//   pnpm look bureau             une seule
//   pnpm look --url http://localhost:3000 bureau      sur le serveur de développement
//   pnpm look --poster           refait l'image fixe public/nuit.webp
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, toWebp } from './browser.mjs';
import { serve } from './serve.mjs';

const OUT = 'tests/visual/out';
// Avertissement du pilote de test, sans effet sur le rendu.
const IGNORED = /KHR_parallel_shader_compile/;
const LIMITS = { calls: 100, triangles: 500_000 };
const VIEWS = [
  { id: 'bureau', path: '/?qualite=high&t=12', width: 1600, height: 900 },
  { id: 'equilibre', path: '/?qualite=balanced&t=12', width: 1440, height: 900 },
  { id: 'leger', path: '/?qualite=performance&t=12', width: 1280, height: 800 },
  { id: 'telephone', path: '/?qualite=balanced&t=12', width: 390, height: 844, mobile: true },
  { id: 'fleur', path: '/fleur/mitsinjo-grid?qualite=balanced&t=12', width: 1440, height: 900 },
  { id: 'sans-webgl', path: '/', width: 1440, height: 900, noWebgl: true },
  { id: 'calme', path: '/?qualite=balanced', width: 1440, height: 900, calm: true },
  { id: 'texte', path: '/parcours?qualite=performance&t=12', width: 1280, height: 800 },
];

/** Le bouton est bien ce que touche un doigt posé dessus. */
const reachable = (page) => page.evaluate(() => {
  const button = document.querySelector('.controls button');
  const { x, y, width, height } = button.getBoundingClientRect();
  return document.elementFromPoint(x + width / 2, y + height / 2) === button;
});

/** Médiane de 60 images en régime établi : le démarrage (compilation des shaders) ne compte pas. */
const frameTime = (page) => page.evaluate(() => new Promise((done) => {
  const deltas = [];
  let last = 0;
  const step = (now) => {
    if (last) deltas.push(now - last);
    last = now;
    if (deltas.length < 60) requestAnimationFrame(step);
    else done(deltas.sort((a, b) => a - b)[30]);
  };
  requestAnimationFrame(step);
}));

/** Deux captures espacées sont identiques si rien ne bouge. */
async function frozen(page) {
  const before = await page.screenshot();
  await page.waitForTimeout(700);
  return before.equals(await page.screenshot());
}

const args = process.argv.slice(2);
const at = args.indexOf('--url');
const url = at >= 0 ? args.splice(at, 2)[1] : null;
const poster = args.includes('--poster');
const views = poster
  ? [{ id: 'poster', path: '/?qualite=high&t=12', width: 1600, height: 900, bare: true }]
  : VIEWS.filter(({ id }) => !args.length || args.includes(id));

mkdirSync(OUT, { recursive: true });
const server = url ? null : await serve('.output/public', 0);
const base = url ?? `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
let failed = false;

for (const view of views) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, isMobile: view.mobile, hasTouch: view.mobile, deviceScaleFactor: view.mobile ? 2 : 1, reducedMotion: view.calm ? 'reduce' : 'no-preference' });
  if (view.noWebgl) await context.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  const page = await context.newPage();
  const errors = [];
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !IGNORED.test(message.text())) errors.push(message.text().slice(0, 400)); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + view.path, { waitUntil: 'load' });
  const ready = !view.noWebgl && await page.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 40000 }).then(() => true, () => false);
  await page.addStyleTag({ content: '.stage canvas { transition: none !important }' });
  await page.waitForTimeout(1200);
  if (view.bare) await page.addStyleTag({ content: '#__nuxt > :not(.stage), .controls { display: none !important } .stage::after { display: none }' });
  const png = await page.screenshot({ path: `${OUT}/${view.id}.png` });
  const stats = ready ? await page.evaluate(() => window.__world.stats()) : null;
  const ms = ready ? await frameTime(page) : 0;
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  const problems = [
    !ready && !view.noWebgl && 'le décor ne s’affiche pas',
    view.calm && !(await frozen(page)) && 'le décor bouge en mouvement réduit',
    wide && 'défilement horizontal',
    ready && !view.bare && !(await reachable(page)) && 'les commandes du décor sont recouvertes',
    stats?.calls > LIMITS.calls && `trop d’appels de dessin (${stats.calls})`,
    stats?.triangles > LIMITS.triangles && `trop de triangles (${stats.triangles})`,
    ...(view.noWebgl ? errors.filter((text) => !/WebGL|Décor 3D indisponible/.test(text)) : errors),
  ].filter(Boolean);
  failed ||= problems.length > 0;
  console.log(`${problems.length ? 'ÉCHEC' : 'ok   '} ${view.id.padEnd(10)} ${stats ? `${stats.tier} ×${stats.scale}  ${stats.calls} appels  ${(stats.triangles / 1000).toFixed(0)}k triangles  ${ms.toFixed(1)} ms` : ''}`);
  for (const problem of problems) console.log(`        ${problem}`);
  if (poster && ready) {
    const webp = await toWebp(browser, png, { width: 1280, quality: 0.7 });
    writeFileSync('public/nuit.webp', webp);
    console.log(`        public/nuit.webp ${(webp.length / 1024).toFixed(0)} Ko`);
  }
  await context.close();
}
await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
