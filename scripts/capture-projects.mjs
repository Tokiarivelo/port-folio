// Captures des pages PUBLIQUES des projets, vers public/images/projets/*.webp.
//   pnpm captures            toutes        pnpm captures melodiscape   une seule
// Jamais de page derrière une connexion, jamais de saisie dans un formulaire (.claude/rules/contenu.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { launch, toWebp } from './browser.mjs';

const OUT = 'public/images/projets';
const PAGES = [
  { id: 'melodiscape', url: 'https://melodiscape.cloud/play/demo', wait: 14000, skip: 'Passer' },
  { id: 'mitsinjo-grid', url: 'https://mitsinjo-grid.vercel.app/overview', wait: 24000 },
  { id: 'mitsinjo-grid-vr', url: 'https://mitsinjo-grid-vr.vercel.app/overview', wait: 9000 },
];

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const browser = await launch();
let failed = 0;
for (const { id, url, wait, skip } of PAGES.filter((page) => !only.length || only.includes(page.id))) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'fr-FR' });
  const page = await context.newPage();
  try {
    const response = await page.goto(url, { waitUntil: 'load', timeout: 30000 });
    if (!response?.ok()) throw new Error(`HTTP ${response?.status()}`);
    if (skip) {
      // L'accueil cache la scène ; s'il change de libellé, la capture se fait quand même.
      await page.getByRole('button', { name: skip }).click({ timeout: 8000 }).catch(() => console.log(`        bouton « ${skip} » introuvable`));
      await page.keyboard.press('Escape');
    }
    await page.waitForTimeout(wait);
    const webp = await toWebp(browser, await page.screenshot({ timeout: 30000 }), { width: 1200 });
    writeFileSync(`${OUT}/${id}.webp`, webp);
    console.log(`ok    ${id}  ${(webp.length / 1024).toFixed(0)} Ko`);
  } catch (error) {
    failed += 1;
    console.log(`ÉCHEC ${id}  ${error.message.split('\n')[0]}`);
  }
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
