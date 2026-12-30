// Contrôle du rendu dans un vrai navigateur : images, erreurs de console, appels de dessin, images par seconde.
//   pnpm look                    toutes les vues sur le site produit (.output/public)
//   pnpm look bureau             une seule
//   pnpm look --url http://localhost:3000 bureau      sur le serveur de développement
//   pnpm look --recit --version 5        planche de la croissance, une image par seconde (--de 3 --a 9 --pas 0.5 pour un détail, --nom pour l'image)
//   pnpm look --recit --legendes --format 390x844 --palier balanced      la même, avec le texte de la page, sur un téléphone
//   pnpm look --fleurs --version 5       planche des plongées, une par fleur
//   pnpm look --poster           refait les images fixes public/nuit.webp (arbre grand) et public/aube.webp (avant la noix)
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, toWebp, withoutWebgl } from './browser.mjs';
import { serve } from './serve.mjs';

const OUT = 'tests/visual/out';
// Avertissement du pilote de test, sans effet sur le rendu.
const IGNORED = /KHR_parallel_shader_compile|GPU stall due to ReadPixels/;
const LIMITS = { calls: 100, triangles: 500_000 };
const VIEWS = [
  { id: 'bureau', path: '/?qualite=high&t=12', width: 1600, height: 900 },
  { id: 'equilibre', path: '/?qualite=balanced&t=12', width: 1440, height: 900 },
  { id: 'leger', path: '/?qualite=performance&t=12', width: 1280, height: 800 },
  { id: 'portable', path: '/?qualite=balanced&t=12', width: 1366, height: 641 },
  { id: 'survol', path: '/?qualite=balanced&t=12', width: 1366, height: 700, light: 'hairun-lead' },
  { id: 'survol-bonsai', path: '/?qualite=balanced&t=12&version=4', width: 1366, height: 700, light: 'melodiscape' },
  { id: 'derriere', path: '/?qualite=balanced&t=12&oeil=-4,6,-46,0,7,0', width: 1440, height: 900 },
  { id: 'telephone', path: '/?qualite=balanced&t=12', width: 390, height: 844, mobile: true },
  { id: 'fleur', path: '/fleur/mitsinjo-grid?qualite=balanced&t=12', width: 1440, height: 900 },
  { id: 'fleur-tel', path: '/fleur/mitsinjo-grid?qualite=balanced&t=12', width: 390, height: 844, mobile: true },
  { id: 'petit', path: '/?qualite=performance&t=12', width: 320, height: 568, mobile: true },
  { id: 'couche', path: '/fleur/mitsinjo-grid?qualite=performance&t=12', width: 844, height: 390, mobile: true },
  { id: 'tablette', path: '/fleur/melodiscape?qualite=performance&t=12', width: 768, height: 1024, mobile: true },
  { id: 'grand', path: '/?qualite=balanced&t=12', width: 1440, height: 900, large: true },
  { id: 'grand-tel', path: '/?qualite=balanced&t=12', width: 390, height: 844, mobile: true, large: true },
  { id: 'grand-fleur', path: '/fleur/digidom?qualite=balanced&t=12', width: 1440, height: 900, large: true },
  { id: 'grand-fleur-tel', path: '/fleur/digidom?qualite=balanced&t=12', width: 390, height: 844, mobile: true, large: true },
  { id: 'cosmos', path: '/?qualite=high&t=12&version=1', width: 1440, height: 900 },
  { id: 'canopee', path: '/?qualite=high&t=12&version=2', width: 1440, height: 900 },
  { id: 'glycine', path: '/?qualite=high&t=12&version=3', width: 1440, height: 900 },
  { id: 'bonsai', path: '/?qualite=high&t=12&version=4', width: 1440, height: 900 },
  { id: 'mesure', path: '/?qualite=performance&t=12&mesure', width: 390, height: 844, mobile: true },
  { id: 'recit-petit', path: '/?qualite=performance&t=12&recit=5', width: 320, height: 568, mobile: true },
  { id: 'reglages', path: '/?qualite=performance&t=12', width: 1280, height: 800, panel: true },
  { id: 'reglages-tel', path: '/?qualite=performance&t=12', width: 390, height: 844, mobile: true, panel: true },
  { id: 'reglages-couche', path: '/fleur/mitsinjo-grid?qualite=performance&t=12', width: 844, height: 390, mobile: true, panel: true },
  { id: 'sans-webgl', path: '/', width: 1440, height: 900, noWebgl: true },
  { id: 'sans-webgl-tel', path: '/', width: 390, height: 844, mobile: true, noWebgl: true },
  { id: 'calme', path: '/?qualite=balanced', width: 1440, height: 900, calm: true },
  { id: 'anglais', path: '/en?qualite=balanced&t=12', width: 1440, height: 900 },
  { id: 'anglais-tel', path: '/en/fleur/hairun-fullstack?qualite=balanced&t=12', width: 390, height: 844, mobile: true },
  { id: 'texte', path: '/parcours?qualite=performance&t=12', width: 1280, height: 800 },
];

/** Le bouton est bien ce que touche un doigt posé dessus. */
const reachable = (page) => page.evaluate(() => {
  const button = document.querySelector('.controls button');
  const { x, y, width, height } = button.getBoundingClientRect();
  return document.elementFromPoint(x + width / 2, y + height / 2) === button;
});

/** Durée médiane d'une image du décor en régime établi : la compilation des shaders ne compte pas. Immobile, il n'en dessine aucune. */
const frameTime = (page) => page.evaluate(async () => { const deltas = (await window.__world.record(2000)).sort((a, b) => a - b); return deltas[deltas.length >> 1]; });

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
const captions = args.includes('--legendes');
const format = (() => { const i = args.indexOf('--format'); return i >= 0 ? args.splice(i, 2)[1].split('x').map(Number) : [800, 500]; })();
const pull = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const version = pull('--version', '5');
const label = pull('--nom', version);
const sheetTier = pull('--palier', 'performance'); // des planches seulement ; chaque vue a le sien
const [from, to, step] = [pull('--de', '0'), pull('--a', '75.4'), pull('--pas', '1')].map(Number);
const views = poster
  ? [
      { id: 'poster', path: '/?qualite=high&t=12', width: 1600, height: 900, bare: true, saveAs: 'public/nuit.webp' },
      { id: 'aube', path: '/?qualite=high&t=0&recit=0', width: 1600, height: 900, bare: true, saveAs: 'public/aube.webp' },
    ]
  : VIEWS.filter(({ id }) => !args.length || args.includes(id));

mkdirSync(OUT, { recursive: true });
const server = url ? null : await serve('.output/public', 0);
const base = url ?? `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
let failed = false;

/** Range des images PNG sur une planche numérotée. */
async function sheet(name, shots) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  await page.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${Math.min(5, shots.length)},1fr);align-content:start;gap:4px;background:#000;font:14px sans-serif;color:#fff">${shots.map(([label, png]) => `<figure style="margin:0;position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${png.toString('base64')}"><figcaption style="position:absolute;top:2px;left:4px;background:#000a">${label}</figcaption></figure>`).join('')}`);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  await page.close();
}

async function openSmall(path, calm) {
  const page = await browser.newPage({ viewport: { width: format[0], height: format[1] }, reducedMotion: calm ? 'reduce' : 'no-preference' });
  await page.goto(`${base}${path}${path.includes('?') ? '&' : '?'}qualite=${sheetTier}&version=${version}`, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 60000 });
  await page.addStyleTag({ content: '.stage canvas { transition: none !important }' });
  return page;
}

if (args.includes('--recit')) {
  const shots = [];
  const page = await openSmall('/?t=12&recit=0', true);
  // Le décor seul, ou avec ce que la page écrit dessus (`--legendes`).
  if (!captions) await page.addStyleTag({ content: '#__nuxt > :not(.stage), .controls { display: none !important } .stage::after { display: none }' });
  for (let second = from; second <= to + 1e-6; second += step) {
    await page.evaluate(async (at) => { await window.__world.tellAt(at); await window.__world.record(0); }, second);
    if (captions) await page.waitForTimeout(800); // la page s'efface
    shots.push([`${Number(second.toFixed(2))} s`, await page.screenshot()]);
  }
  await sheet(`recit-${label}`, shots);
  console.log(`ok    planche recit-${label}`);
}
if (args.includes('--fleurs')) {
  const page = await openSmall('/', true);
  const ids = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/fleur/"]')].map((link) => link.getAttribute('href').split('/').pop()))]);
  const lost = [];
  const shots = [];
  await page.addStyleTag({ content: '.home > *, .controls { visibility: hidden }' });
  for (const id of ids) {
    // La fleur doit être au milieu de la partie libre, et répondre au clic à cet endroit.
    const hit = await page.evaluate(async (wanted) => {
      window.__world.focus(wanted);
      await window.__world.record(0);
      const sheet = Math.min(88, Math.max(16, innerWidth * 0.05)) + Math.min(528, innerWidth * 0.54); // la fiche (main.css)
      return await window.__world.pick((sheet + innerWidth) / 2, innerHeight * 0.5) === wanted;
    }, id);
    if (!hit) lost.push(id);
    shots.push([id, await page.screenshot()]);
  }
  await sheet(`fleurs-${version}`, shots);
  failed ||= lost.length > 0;
  console.log(`${lost.length ? 'ÉCHEC' : 'ok   '} planche fleurs-${version} : ${ids.length - lost.length}/${ids.length} fleurs au bon endroit ${lost.join(', ')}`);
}
if (args.includes('--recit') || args.includes('--fleurs')) {
  await browser.close();
  server?.close();
  process.exit(failed ? 1 : 0);
}

for (const view of views) {
  const context = await browser.newContext({ viewport: { width: view.width, height: view.height }, isMobile: view.mobile, hasTouch: view.mobile, deviceScaleFactor: view.mobile ? 2 : 1, reducedMotion: view.calm ? 'reduce' : 'no-preference' });
  if (view.noWebgl) await withoutWebgl(context);
  const page = await context.newPage();
  const errors = [];
  page.on('console', (message) => { if (['error', 'warning'].includes(message.type()) && !IGNORED.test(message.text())) errors.push(`${message.text().slice(0, 400)} ${message.location().url ?? ""}`); });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(base + view.path, { waitUntil: 'load' });
  const ready = !view.noWebgl && await page.waitForFunction(() => window.__world?.stats().tree && window.__world.stats().calls > 0, null, { timeout: 40000 }).then(() => true, () => false);
  await page.addStyleTag({ content: '.stage canvas { transition: none !important }' });
  await page.waitForTimeout(1200);
  if (ready) await page.evaluate(() => window.__world.record(0)); // la carte rend son image bien après l'ordre de la dessiner
  if (view.light) {
    await page.evaluate(async (id) => { window.__world.light(id); await window.__world.record(1500); }, view.light);
    await page.locator('.caption .panel').waitFor();
    await page.waitForTimeout(900);
  }
  if (view.large) {
    await page.getByRole('button', { name: 'Voir l’arbre en plein écran' }).click();
    if (view.path.startsWith('/fleur')) await page.locator('.wide .panel').waitFor();
    await page.evaluate(() => window.__world.record(2000)); // le sujet a fini de se recentrer
  }
  if (view.bare) await page.addStyleTag({ content: '#__nuxt > :not(.stage), .controls { display: none !important } .stage::after { display: none }' });
  const uncovered = !ready || view.bare || await reachable(page); // avant d'ouvrir le volet, qui couvre tout
  if (view.panel) {
    await page.getByRole('button', { name: 'Réglages' }).click();
    await page.getByLabel('Entendre le lieu').check();
    await page.waitForTimeout(400);
    await page.locator('.sound').scrollIntoViewIfNeeded();
  }
  const png = await page.screenshot({ path: `${OUT}/${view.id}.png` });
  const stats = ready ? await page.evaluate(() => window.__world.stats()) : null;
  const ms = ready && !view.calm ? await frameTime(page) : 0;
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  const problems = [
    !ready && !view.noWebgl && 'le décor ne s’affiche pas',
    view.noWebgl && !(await page.getByText('Décor animé indisponible').isVisible()) && 'rien ne dit que le décor animé est indisponible',
    view.calm && !(await frozen(page)) && 'le décor bouge en mouvement réduit',
    wide && 'défilement horizontal',
    !uncovered && 'les commandes du décor sont recouvertes',
    stats?.calls > LIMITS.calls && `trop d’appels de dessin (${stats.calls})`,
    stats?.triangles > LIMITS.triangles && `trop de triangles (${stats.triangles})`,
    ...(view.noWebgl ? errors.filter((text) => !/WebGL|Décor 3D indisponible/.test(text)) : errors),
  ].filter(Boolean);
  failed ||= problems.length > 0;
  console.log(`${problems.length ? 'ÉCHEC' : 'ok   '} ${view.id.padEnd(10)} ${stats ? `${stats.tier} ×${stats.scale}  ${stats.calls} appels  ${(stats.triangles / 1000).toFixed(0)}k triangles  ${ms.toFixed(1)} ms` : ''}`);
  for (const problem of problems) console.log(`        ${problem}`);
  if (poster && ready) {
    const webp = await toWebp(browser, png, { width: 1280, quality: 0.7 });
    writeFileSync(view.saveAs, webp);
    console.log(`        ${view.saveAs} ${(webp.length / 1024).toFixed(0)} Ko`);
  }
  await context.close();
}
await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
