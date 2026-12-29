// Le parcours d'un visiteur dans WebKit, le moteur de Safari, aux formats iPhone et bureau. Images dans tests/visual/out/webkit-*.png.
//   npx playwright-core install webkit     une fois
//   pnpm webkit
// Ce n'est pas un iPhone : ce WebKit pour Linux n'a pas de WebGL dans un worker, le moteur y tourne donc dans la page, comme sur Safari avant 17.
import { mkdirSync } from 'node:fs';
import { devices, webkit } from 'playwright-core';
import { serve } from './serve.mjs';

const OUT = 'tests/visual/out';
mkdirSync(OUT, { recursive: true });
const server = await serve('.output/public', 0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await webkit.launch();
console.log(`      WebKit ${browser.version()}`);
let failed = false;

async function visit(name, options) {
  const page = await (await browser.newContext(options)).newPage();
  const check = (what, ok, detail = '') => {
    failed ||= !ok;
    console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${name.padEnd(7)} ${what}${detail && ` (${detail})`}`);
  };
  const appears = (locator, timeout = 8000) => locator.waitFor({ timeout }).then(() => true, () => false);
  const button = (label) => page.getByRole('button', { name: label });
  const photo = (what) => page.screenshot({ path: `${OUT}/webkit-${name}-${what}.png` });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  try {
    await page.goto(`${base}/?qualite=performance`);
    check('le décor s’ouvre', await page.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 45000 }).then(() => true, () => false));
    await button('Mettre le son').click({ timeout: 10000 });
    check('le son se met pendant la croissance', await appears(button('Couper le son')));
    await button('Passer').click();
    check('« Passer » mène à l’arbre grand', await appears(button('Réglages'), 30000));
    await page.waitForTimeout(1500);
    await photo('accueil');
    await button('Réglages').click();
    check('le volet s’ouvre, le son y est coché', await page.getByLabel('Entendre le lieu').isChecked());
    await page.waitForTimeout(500);
    await photo('reglages');
    await page.keyboard.press('Escape');
    await page.getByText('Projets', { exact: true }).click();
    await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
    check('une fleur s’ouvre', await appears(page.getByRole('heading', { name: 'Melodiscape' })));
    await page.waitForTimeout(2500);
    await photo('fleur');
    await page.getByRole('link', { name: 'English' }).click();
    check('la fiche passe en anglais', await appears(page.getByText('Back to the tree')));
    await page.goBack();
    await page.goBack();
    check('Retour ramène à l’arbre', await page.waitForFunction(() => location.pathname === '/', null, { timeout: 5000 }).then(() => true, () => false));
    check('pas de défilement horizontal', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  } catch (error) {
    check('le contrôle va jusqu’au bout', false, error.message.split('\n')[0]);
  }
  check('rien dans la console', errors.length === 0, [...new Set(errors)].join(' | ').slice(0, 400));
}

await Promise.all([visit('iphone', devices['iPhone 15']), visit('bureau', { viewport: { width: 1280, height: 800 } })]);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
