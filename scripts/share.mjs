// L'image que montrent les messageries et les réseaux quand on partage une page : la fleur dans le décor, son nom et ce qu'elle raconte.
//   pnpm partage                    toutes, dans les deux langues, vers public/partage/<langue>/<fleur>.jpg
//   pnpm partage digidom accueil    seulement celles-là
// Lit le site généré : lancer `pnpm build` avant, puis de nouveau après pour que les images y entrent.
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
import { readWords, sign } from './words.mjs';

const OUT = 'public/partage';
const only = process.argv.slice(2);
const server = await serve('.output/public', 0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

const STYLE = `
  #__nuxt > :not(.stage) { display: none !important }
  .stage canvas { transition: none !important }
  .card { position: fixed; inset: 0 auto 0 0; z-index: 9; display: flex; flex-direction: column; justify-content: center; width: 640px; padding: 56px 0 56px 72px }
  .card .kind { display: flex; gap: 14px; align-items: center; color: var(--moon); font-size: 28px }
  .card .kind svg { width: 40px; height: 40px }
  .card h1 { margin-top: 18px; font-size: 76px; line-height: 1 }
  .card .line { margin-top: 22px; color: var(--warm); font-size: 32px; line-height: 1.3; text-wrap: pretty }
  .card .who { margin-top: auto; color: var(--moon); font-size: 25px }
  .card .kind { margin-top: auto }
`;

async function shoot(lang) {
  mkdirSync(`${OUT}/${lang}`, { recursive: true });
  const home = lang === 'fr' ? '/' : `/${lang}`;
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.goto(`${base}${home}?qualite=high&t=12`);
  await page.waitForFunction(() => window.__world?.stats().tree && window.__world.stats().calls > 0, null, { timeout: 60000 });
  await page.addStyleTag({ content: STYLE });
  const links = await page.evaluate(() => [...new Set([...document.querySelectorAll('.home a[href*="/fleur/"]')].map((link) => link.getAttribute('href')))]);
  const sizes = [];
  for (const href of [home, ...links]) {
    const id = href === home ? 'accueil' : href.split('/').pop();
    if (only.length && !only.includes(id)) continue;
    // Les mots viennent de la page elle-même : l'image ne peut pas dire autre chose qu'elle.
    const tall = await page.evaluate(async ([address, flower]) => {
      const source = new DOMParser().parseFromString(await (await fetch(address)).text(), 'text/html');
      const text = (selector) => source.querySelector(selector)?.textContent.trim().replace(/\s+/g, ' ') ?? '';
      document.querySelector('.card')?.remove();
      const card = Object.assign(document.createElement('div'), { className: 'card' });
      const add = (tag, className, content) => card.appendChild(Object.assign(document.createElement(tag), { className, textContent: content }));
      const kind = add('p', 'kind', '');
      if (flower) kind.append(source.querySelector('.category svg'), text('.category').split(',')[0]);
      const title = add('h1', '', '');
      // Le nom se lit sur trois lignes, comme à l'accueil ; « full-stack » ne se coupe pas à son trait d'union.
      const lines = flower ? [text('h1').replaceAll('-', '\u2060-\u2060')] : [...source.querySelectorAll('h1 span')].map((part) => part.textContent.trim());
      title.append(...lines.map((line) => Object.assign(document.createElement('span'), { textContent: line, style: 'display: block' })));
      add('p', 'line', flower ? text('.summary') : text('.role'));
      add('p', 'who', flower ? document.title.split(' · ')[0] : '');
      document.body.append(card);
      for (let size = 76; size > 40 && (title.scrollWidth > title.clientWidth || title.offsetHeight > 250); size -= 4) title.style.fontSize = `${size}px`;
      window.__world.focus(flower);
      await window.__world.record(0);
      return card.scrollHeight > innerHeight;
    }, [href, href === home ? null : id]);
    if (tall) throw new Error(`${lang}/${id} : le texte dépasse de l'image`);
    const path = `${OUT}/${lang}/${id}.jpg`;
    await page.screenshot({ path, type: 'jpeg', quality: 78 });
    sizes.push(statSync(path).size);
  }
  // Une fleur retirée du site n'y laisse pas son image.
  const kept = new Set(['accueil', ...links.map((href) => href.split('/').pop())]);
  for (const file of readdirSync(`${OUT}/${lang}`)) if (!kept.has(file.replace('.jpg', ''))) rmSync(`${OUT}/${lang}/${file}`);
  console.log(`ok    ${lang} : ${sizes.length} images, ${(sizes.reduce((sum, size) => sum + size, 0) / 1024).toFixed(0)} Ko, la plus lourde ${(Math.max(...sizes) / 1024).toFixed(0)} Ko`);
  await page.close();
}

if (!existsSync('.output/public/en/index.html')) throw new Error('Site absent ou ancien : lancer « pnpm build » avant.');
await Promise.all([shoot('fr'), shoot('en')]);
await browser.close();
server.close();
if (!only.length) {
  const { french, english } = await readWords();
  sign('partage', [french, english]);
}
