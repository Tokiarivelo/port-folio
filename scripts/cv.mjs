// Le CV à télécharger, en français et en anglais, tiré des mêmes textes que le site : public/cv/*.pdf
//   pnpm cv
// Comme le site, il ne porte ni téléphone ni adresse postale (docs/decisions.md, D10).
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import { launch } from './browser.mjs';
import { readWords, sign } from './words.mjs';

/** Les mots que seul le CV emploie. */
const OWN = {
  fr: { main: 'Projets principaux', more: 'Autres projets', private: 'privé', site: 'Portfolio' },
  en: { main: 'Main projects', more: 'Other projects', private: 'private', site: 'Portfolio' },
};
const font = (path) => `url(data:font/woff2;base64,${readFileSync(`node_modules/${path}`).toString('base64')}) format('woff2')`;
const FONTS = `
  @font-face { font-family: Titre; font-weight: 400 900; src: ${font('@fontsource-variable/alegreya/files/alegreya-latin-wght-normal.woff2')} }
  @font-face { font-family: Texte; font-weight: 400; src: ${font('@fontsource/alegreya-sans/files/alegreya-sans-latin-400-normal.woff2')} }
  @font-face { font-family: Texte; font-weight: 700; src: ${font('@fontsource/alegreya-sans/files/alegreya-sans-latin-700-normal.woff2')} }`;
const STYLE = `${FONTS}
  @page { size: A4; margin: 12mm 15mm 10mm }
  * { box-sizing: border-box; margin: 0; padding: 0 }
  body { color: #1b2a3f; font: 9.8pt/1.36 Texte; -webkit-print-color-adjust: exact }
  h1, h2, h3 { font-family: Titre; font-weight: 600; line-height: 1.1; color: #0d1c33 }
  h1 { font-size: 25pt; letter-spacing: -0.01em }
  h2 { margin: 4.8mm 0 2mm; padding-bottom: 1.2mm; border-bottom: 0.5pt solid #c9a24a; font-size: 14.5pt; break-after: avoid }
  h3 { font-size: 11.8pt }
  a { color: inherit; text-decoration: underline; text-decoration-color: #c9a24a; text-underline-offset: 1.5pt }
  .role { margin-top: 1.4mm; color: #7a5a12; font-size: 12.5pt }
  .contact { display: flex; flex-wrap: wrap; gap: 0.6mm 5mm; margin-top: 2.4mm; color: #44566e }
  .intro { margin-top: 3.4mm; font-size: 11pt }
  article { break-inside: avoid; margin-top: 2.5mm }
  .page { break-before: page; line-height: 1.3 }
  .page h2:first-child { margin-top: 0 }
  h2 + article { margin-top: 0 }
  strong { color: #0d1c33 }
  .head { display: flex; gap: 5mm; justify-content: space-between; align-items: baseline }
  .when { flex: none; color: #44566e }
  .where, .tech { color: #44566e }
  ul { margin: 0.8mm 0 0.6mm 4mm }
  .links { display: flex; flex-wrap: wrap; gap: 0 5mm }
  .foot { display: flex; gap: 5mm; justify-content: space-between }
  .foot .links { flex: none }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 1.9mm 8mm; font-size: 9.3pt; line-height: 1.27 }
  .grid article { margin: 0 }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 1mm 6mm }
  dt { font-weight: 700 }
  .kind { color: #44566e; font: 400 9.6pt Texte }`;

const safe = (text) => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const plain = (url) => url.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
const link = (url, label = plain(url)) => `<a href="${safe(url)}">${safe(label)}</a>`;

function page({ lang, person, labels, flowers }, site) {
  const own = OWN[lang];
  const of = (category) => flowers.filter((flower) => flower.category === category);
  const tech = (flower) => (flower.tech.length ? `<p class="tech">${safe(flower.tech.join(' · '))}</p>` : '');
  const list = (flower) => (flower.details.length ? `<ul>${flower.details.map((one) => `<li>${safe(one)}</li>`).join('')}</ul>` : '');
  const links = (flower) => (flower.links ? `<p class="links">${flower.links.map(({ label, url }) => link(url, label)).join('')}</p>` : '');
  const [main, more] = [flowers.filter(({ featured }) => featured), [...of('projet'), ...of('creation')].filter(({ featured }) => !featured)];
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8"><title>CV · ${safe(person.name)}</title><style>${STYLE}</style></head><body>
<header><h1>${safe(person.name)}</h1><p class="role">${safe(person.role)}</p>
<p class="contact"><span>${safe(person.place)}</span>${link(`mailto:${person.email}`, person.email)}${person.links.map(({ url }) => link(url)).join('')}${link(site + (lang === 'fr' ? '' : `/${lang}`))}</p>
<p class="intro">${safe(person.intro)}</p></header>
<section><h2>${safe(labels.experience)}</h2>${of('experience').map((job) => `<article><div class="head"><h3>${safe(job.title)}</h3><span class="when">${safe(job.period)}</span></div><p class="where">${safe(job.summary)}</p>${list(job)}${tech(job)}</article>`).join('')}</section>
<section><h2>${safe(labels.competence)}</h2><dl>${of('competence').map((skill) => `<dt>${safe(skill.title)}</dt><dd>${safe(skill.tech.join(', '))}</dd>`).join('')}</dl></section>
<section><h2>${safe(labels.parcours)}</h2>${of('parcours').map((one) => `<article><div class="head"><p><strong>${safe(one.title)}</strong>, <span class="where">${safe(one.summary)}</span></p><span class="when">${safe(one.period)}</span></div></article>`).join('')}</section>
<section><h2>${lang === 'fr' ? 'Langues' : 'Languages'}</h2><p>${safe(person.languages.join(', '))}</p></section>
<section class="page"><h2>${safe(own.main)}</h2>${main.map((one) => `<article><div class="head"><h3>${safe(one.title)}</h3><span class="when">${safe(one.period)}</span></div><p>${safe(one.summary)}</p><p class="where">${safe(one.role)}</p>${list(one)}<div class="foot">${tech(one)}${links(one)}</div></article>`).join('')}</section>
<section><h2>${safe(own.more)}</h2><div class="grid">${more.map((one) => `<article><div class="head"><h3>${one.links ? link(one.links[0].url, one.title) : safe(one.title)}${one.restricted ? ` <span class="kind">(${own.private})</span>` : ''}</h3>${one.period ? `<span class="when">${safe(one.period)}</span>` : ''}</div><p>${safe(one.summary)}</p>${tech(one)}</article>`).join('')}</div></section>
</body></html>`;
}

const { french, english, SITE, cvOf } = await readWords();
mkdirSync('public/cv', { recursive: true });
const browser = await launch({ gpu: false });
await Promise.all([french, english].map(async (words) => {
  const html = page(words, SITE);
  if (/\+261|\b03[2-8][ .]?\d{2}[ .]?\d{3}/.test(html)) throw new Error('Un numéro de téléphone est dans le CV.');
  const sheet = await browser.newPage();
  await sheet.setContent(html);
  await sheet.evaluate(() => document.fonts.ready);
  const path = `public${cvOf(words.lang)}`;
  const pdf = await sheet.pdf({ path, preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
  const count = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  if (count !== 2) throw new Error(`${path} : ${count} pages au lieu de deux, le contenu a grandi. Raccourcir, ou resserrer STYLE.`);
  console.log(`ok    ${path} : 2 pages, ${(statSync(path).size / 1024).toFixed(0)} Ko`);
}));
await browser.close();
sign('cv', [french, english]);
