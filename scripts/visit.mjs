// Se comporte comme un visiteur sur le site produit et vérifie ce qui casse sans bruit : mémoire, pause, navigation, perte du GPU.
//   pnpm visit            site produit        pnpm visit http://localhost:3000   serveur de développement
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';

const url = process.argv[2];
const server = url ? null : await serve('.output/public', 0);
const base = url ?? `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1200, height: 750 } })).newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

let failed = false;
const check = (name, ok, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${name}${detail && ` (${detail})`}`);
};
const stats = () => page.evaluate(() => window.__world.stats());
/** Une durée fixe mesurerait la machine : on attend des images dessinées, donc des textures envoyées au GPU. */
const frames = (count) => page.evaluate((left) => new Promise((done) => {
  const step = () => { left -= 1; if (left < 0) done(); else requestAnimationFrame(step); };
  step();
}), count);
const moves = async () => {
  const before = await page.screenshot();
  await page.waitForTimeout(500);
  return !before.equals(await page.screenshot());
};

// Palier léger au départ : sans carte graphique, une image en palier haut prend deux secondes et fausse la durée mesurée.
await page.goto(`${base}/?qualite=performance`);
const waiting = () => page.evaluate(() => getComputedStyle(document.querySelector('.stage')).backgroundImage);
check('première visite : l’image d’attente est l’île nue, pas l’arbre adulte', (await waiting()).includes('aube.webp'));
await page.waitForFunction(() => window.__world, null, { timeout: 30000 });

// Première visite : l'arbre pousse. On met en pause, on reprend, on passe.
await page.getByRole('button', { name: 'Pause' }).click();
check('« Pause » propose de reprendre', await page.getByRole('button', { name: 'Reprendre' }).isVisible());
await page.getByRole('button', { name: 'Reprendre' }).click();
const asked = Date.now();
await page.keyboard.press('Escape');
await page.getByRole('button', { name: 'Figer' }).waitFor({ timeout: 8000 });
check('Échap passe la croissance', Date.now() - asked < 4000, `${Date.now() - asked} ms sur cette machine`);
check('l’arbre grand, l’image de fond redevient la sienne', (await waiting()).includes('nuit.webp'));
check('la croissance ne se joue qu’une fois', await page.evaluate(() => localStorage.getItem('world-tree.croissance') !== null));

const quality = page.locator('.controls select.quality');
const rounds = [];
for (let round = 0; round < 3; round += 1) {
  const textures = [];
  for (const tier of ['high', 'performance', 'balanced']) {
    await quality.selectOption(tier);
    await page.waitForFunction((wanted) => window.__world.stats().tier === wanted, tier);
    await page.waitForTimeout(450);
    await frames(3);
    textures.push((await stats()).textures);
  }
  rounds.push(textures.join('/'));
}
check('changer de qualité ne perd pas de mémoire', new Set(rounds).size === 1, `textures ${rounds.join(', ')}`);

await quality.selectOption('high');
await quality.selectOption('performance');
await page.waitForTimeout(1200);
check('deux changements rapprochés gardent le dernier', (await stats()).tier === 'performance');

const version = page.getByLabel('Version du décor');
const kinds = [];
for (let round = 0; round < 2; round += 1) {
  for (const id of ['bonsai', 'cosmos']) {
    await version.selectOption(id);
    await page.waitForFunction(() => !document.querySelector('.controls select').disabled, null, { timeout: 30000 });
    await frames(3);
    kinds.push((await stats()).textures);
  }
}
check('changer de version ne perd pas de mémoire', kinds[0] === kinds[2] && kinds[1] === kinds[3], `textures ${kinds.join(', ')}`);

await page.getByRole('button', { name: 'Figer' }).click();
await page.waitForTimeout(200);
check('« Figer » arrête le décor', !(await moves()));
await page.getByRole('button', { name: 'Animer' }).click();
check('« Animer » le relance', await moves());

await page.evaluate(() => { window.__same = window.__world; });
await page.getByText('Projets', { exact: true }).click();
await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
await page.waitForURL('**/fleur/melodiscape');
check('ouvrir une fleur garde le même décor', await page.evaluate(() => window.__same === window.__world && document.querySelectorAll('canvas').length === 1));
await page.goBack();
await page.waitForFunction(() => location.pathname === '/' && document.querySelector('.home'));
check('le bouton Retour revient à l’arbre', true);

await page.evaluate(() => {
  const lost = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
  lost.loseContext();
  setTimeout(() => lost.restoreContext(), 300);
});
await page.waitForTimeout(2500);
check('le décor revient après une perte du GPU', await moves());
check('aucune erreur dans la console', errors.length === 0, errors.join(' | ').slice(0, 300));

// En dernier : le navigateur note lui-même la réponse 404 dans la console.
if (!base.includes('localhost')) {
  const missing = await page.goto(`${base}/fleur/nexiste-pas`);
  const told = await page.getByRole('heading', { name: 'Rien ne pousse ici' }).waitFor({ timeout: 8000 }).then(() => true, () => false);
  check('une adresse inconnue répond 404 et le dit', missing.status() === 404 && told, `statut ${missing.status()}`);
}

await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
