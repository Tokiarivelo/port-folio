// L'interface se lit et se manie partout : largeurs de téléphone, cibles au doigt, contraste sur les vraies images, clavier, zoom à 200 %.
//   pnpm run access            tout (6 min en rendu logiciel)
//   pnpm run access clavier    une partie : accueil, film, large, fiche, parcours, mesure, anglais, sans3d, versions, clavier. Elles sont indépendantes : on peut les lancer ensemble.
// Mouvement réduit : le décor est une image fixe, donc la mesure est la même à chaque passage.
import { launch, withoutWebgl } from './browser.mjs';
import { serve } from './serve.mjs';

const SCREENS = [
  { id: 'téléphone 390', width: 390, height: 844, touch: true },
  { id: 'petit 320', width: 320, height: 568, touch: true },
  { id: 'couché 844', width: 844, height: 390, touch: true },
  { id: 'couché 667', width: 667, height: 375, touch: true },
  // Un téléphone en « version pour ordinateur » : 980 px de large, quoi que dise la page.
  { id: 'ordi. 980', width: 980, height: 1982, touch: true },
  { id: 'tablette 768', width: 768, height: 1024, touch: true },
  { id: 'bureau 1280', width: 1280, height: 800 },
  // Un petit portable, barres du navigateur déduites : la hauteur utile la plus basse qu'on rencontre couramment.
  { id: 'portable 1366', width: 1366, height: 641 },
  // Un navigateur zoomé à 200 % donne à la page la moitié de sa largeur : c'est la même chose, vue de la page.
  { id: 'zoom 200 %', width: 640, height: 400 },
];
const PAGES = { accueil: ['/', '/?recit=5'], fiche: ['/fleur/mitsinjo-grid'], parcours: ['/parcours'], mesure: ['/?mesure'], anglais: ['/en', '/en/fleur/hairun-fullstack', '/en/parcours'] };
const isHome = (path) => path === '/' || path === '/en';
const parts = process.argv.slice(2);
const wants = (part) => !parts.length || parts.includes(part);

const server = await serve('.output/public', 0);
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
let failed = false;
const report = (name, problems, detail = '') => {
  failed ||= problems.length > 0;
  console.log(`${problems.length ? 'ÉCHEC' : 'ok   '} ${name}${detail && ` (${detail})`}`);
  for (const problem of [...new Set(problems)].slice(0, 12)) console.log(`        ${problem}`);
};

async function open(screen, path, flat = false) {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, isMobile: !!screen.touch, hasTouch: !!screen.touch, reducedMotion: 'reduce' });
  if (flat) await withoutWebgl(context);
  const page = await context.newPage();
  await page.goto(`${base}${path}${path.includes('?') ? '&' : '?'}qualite=performance`);
  if (flat) {
    await page.getByText('Décor animé indisponible').waitFor();
    return page;
  }
  await page.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 60000 });
  if (path.includes('mesure')) await page.locator('.gauge').waitFor();
  await page.evaluate(() => window.__world.record(0)); // le contraste se mesure sur le décor, pas sur l'image d'attente
  await page.waitForTimeout(300);
  return page;
}

/** Ce qui dépasse de l'écran, et ce qu'un doigt manquerait. Un lien pris dans une phrase est toléré, comme dans WCAG 2.5.8. */
const layout = (touch) => {
  const problems = [];
  const seen = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && el.getClientRects().length > 0;
  const name = (el) => `${el.tagName.toLowerCase()} « ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40)} »`;
  if (document.documentElement.scrollWidth > innerWidth) problems.push(`défilement horizontal : ${document.documentElement.scrollWidth} px pour ${innerWidth}`);
  // Aucune page ne défile, sur aucun écran (D70) : ce qui est long défile dans son cadre.
  scrollTo(80, 400);
  if (document.documentElement.scrollHeight > innerHeight || scrollX || scrollY) problems.push(`la page défile : ${document.documentElement.scrollHeight} px pour ${innerHeight}`);
  // Le cadre de l'accueil est un dernier recours, pour une fenêtre plus basse que tous les téléphones.
  const home = document.querySelector('.home');
  if (home && seen(home) && innerHeight >= 360 && home.scrollHeight > home.clientHeight + 1) problems.push(`l'accueil ne tient pas dans l'écran : ${home.scrollHeight} px pour ${home.clientHeight}`);
  const [hint, controls] = ['.hint', '.controls button'].map((one) => document.querySelector(one)?.getBoundingClientRect());
  if (hint?.width && controls && hint.right > controls.left && hint.top < controls.bottom && hint.bottom > controls.top) problems.push(`la consigne passe sous les commandes : ${Math.round(hint.right)} px pour ${Math.round(controls.left)}`);
  const list = document.querySelector('.home nav');
  if (list && seen(list) && innerHeight >= 560 && !list.querySelector('details[open]') && list.scrollHeight > list.clientHeight + 1) problems.push('des catégories de l’accueil sont hors de vue');
  for (const el of document.querySelectorAll('h1, h2, h3, p, li, dt, dd, a, button, summary, label, legend')) {
    if (!seen(el) || el.closest('.stage')) continue;
    const box = el.getBoundingClientRect();
    const strip = el.closest('.years'); // sous 352 px, la frise glisse dans son cadre
    const slides = strip && strip.scrollWidth > strip.clientWidth;
    if (!slides && (box.left < -1 || box.right > innerWidth + 1)) problems.push(`coupé au bord : ${name(el)}`);
    if (el.textContent.trim() && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline') problems.push(`texte qui déborde : ${name(el)}`);
  }
  if (touch) for (const el of document.querySelectorAll('a, button, summary, label')) {
    if (!seen(el)) continue;
    const box = el.getBoundingClientRect();
    if (box.height < 43.5) problems.push(`cible de ${Math.round(box.height)} px : ${name(el)}`);
  }
  return problems;
};

/** Chaque texte visible, sa couleur et sa place ; puis les textes s'effacent pour photographier ce qu'il y a derrière. */
const collect = () => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!walker.currentNode.textContent.trim() || !el || el.closest('script, style, noscript') || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const style = getComputedStyle(el);
    const size = parseFloat(style.fontSize);
    for (const { x, y, width, height } of range.getClientRects()) {
      if (width < 4 || y < 0 || x < 0 || y + height > innerHeight || x + width > innerWidth) continue;
      const top = document.elementFromPoint(x + width / 2, y + height / 2);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) continue; // recouvert par un volet
      out.push({ text: walker.currentNode.textContent.trim().slice(0, 40), color: style.color, large: size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700), x, y, width, height });
    }
  }
  return out;
};

const lab = await browser.newPage();
/** Pire contraste de chaque texte : contre le 2 % le plus clair de son fond, car tous nos textes sont clairs. Une luciole compte. */
const contrasts = (png, texts) => lab.evaluate(async ([data, list]) => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ink = canvas.getContext('2d', { willReadFrequently: true });
  ink.drawImage(image, 0, 0);
  const linear = (v) => (v <= 10.31 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  const light = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return list.map(({ x, y, width, height, color, ...rest }) => {
    const { data: px } = ink.getImageData(Math.floor(x), Math.floor(y), Math.ceil(width), Math.ceil(height));
    const back = [];
    for (let i = 0; i < px.length; i += 4) back.push(light(px[i], px[i + 1], px[i + 2]));
    back.sort((a, b) => a - b);
    const [r, g, b] = color.match(/[\d.]+/g).map(Number);
    const [hi, lo] = [light(r, g, b), back[Math.floor(back.length * 0.98)]].sort((a, b2) => b2 - a);
    return { ...rest, ratio: (hi + 0.05) / (lo + 0.05) };
  });
}, [png.toString('base64'), texts]);

/** Le cadre qui défile dans la page ouverte : la feuille du parcours, la fiche, ou la liste de l'accueil. */
const roll = (top) => {
  const frames = [...document.querySelectorAll('.sheet, .flower, .flower .body, .home nav')].filter((el) => el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY === 'auto');
  if (top !== null) frames[0]?.scrollTo({ top, behavior: 'instant' });
  return frames[0]?.scrollHeight ?? innerHeight;
};

async function measure(page, screens = 6) {
  let worst = { ratio: Infinity, text: '' };
  // Rien ne doit bouger entre le relevé et la photo : ni la fiche vers son arrêt, ni une couleur en transition après le retour des textes.
  await page.addStyleTag({ content: '.flower { scroll-snap-type: none !important } *, *::before, *::after { transition: none !important }' });
  const problems = [];
  const height = await page.evaluate(roll, null);
  const step = page.viewportSize().height * 0.8;
  for (let y = 0; y < height && y < step * screens; y += step) {
    await page.evaluate(roll, y);
    await page.waitForTimeout(60);
    const texts = await page.evaluate(collect);
    const hide = await page.addStyleTag({ content: '* { color: transparent !important; text-decoration-color: transparent !important }' });
    // Deux images dessinées : sur une machine chargée, la photo partirait avec les textes encore là, et chacun se verrait sur lui-même.
    await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    const png = await page.screenshot();
    await hide.evaluate((node) => node.remove());
    for (const found of texts.length ? await contrasts(png, texts) : []) {
      if (found.ratio < worst.ratio) worst = found;
      if (found.ratio < (found.large ? 3 : 4.5)) problems.push(`contraste ${found.ratio.toFixed(2)} : « ${found.text} »`);
    }
  }
  return { problems, worst };
}

/** `flat` : sans WebGL, donc sans réglages, avec la ligne qui le dit. */
async function screen(one, path, flat = false) {
  const page = await open(one, path, flat);
  const problems = await page.evaluate(layout, !!one.touch);
  if (isHome(path)) {
    await page.locator('summary').first().click();
    problems.push(...await page.evaluate(layout, !!one.touch));
  }
  const { problems: pale, worst } = await measure(page);
  problems.push(...pale);
  if (isHome(path) && !flat) {
    await page.evaluate(roll, 0);
    await page.getByRole('button', { name: /^(Réglages|Settings)$/ }).click();
    await page.waitForTimeout(350);
    problems.push(...await page.evaluate(layout, !!one.touch));
  }
  report(`${one.id.padEnd(14)} ${path}${flat ? ' sans 3D' : ''}`, problems, `contraste le plus bas ${worst.ratio.toFixed(1)} : ${worst.text}`);
  await page.context().close();
}

/** Les légendes du film : la plus longue, la plus claire. Entières, lisibles, et sans rien recouvrir. */
async function film(one) {
  const page = await open(one, '/?t=12&recit=0');
  const problems = [];
  let low = { ratio: Infinity, text: '' };
  for (const second of [16, 37.9, 67.5]) {
    await page.evaluate(async (at) => { await window.__world.tellAt(at); await window.__world.record(0); }, second);
    await page.waitForFunction(() => document.querySelectorAll('.film .panel').length === 1); // la légende d'avant met un instant à partir
    await page.waitForTimeout(900); // la page a fini de s'effacer
    problems.push(...await page.evaluate(layout, !!one.touch), ...await page.evaluate((at) => {
      const box = (selector) => document.querySelector(selector).getBoundingClientRect();
      const [panel, years, controls] = ['.film .panel', '.film .years', '.controls'].map(box);
      const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return [
        (panel.left < 0 || panel.right > innerWidth || panel.top < 0 || panel.bottom > innerHeight) && `légende hors de l'écran à ${at} s`,
        over(panel, years) && `la légende couvre la frise à ${at} s`,
        over(panel, controls) && `la légende couvre les commandes à ${at} s`,
        over(years, controls) && `la frise couvre les commandes à ${at} s`,
      ].filter(Boolean);
    }, second));
    const { problems: pale, worst } = await measure(page, 1);
    problems.push(...pale);
    if (worst.ratio < low.ratio) low = worst;
  }
  report(`${one.id.padEnd(14)} film`, problems, `contraste le plus bas ${low.ratio.toFixed(1)} : ${low.text}`);
  await page.context().close();
}

/** L'arbre en plein écran : la frise seule, puis devant deux fleurs, dont celle au titre le plus long. Rien ne se recouvre, et les textes reviennent. */
async function large(one) {
  const page = await open(one, '/');
  const problems = [];
  let low = { ratio: Infinity, text: '' };
  await page.getByRole('button', { name: 'Voir l’arbre en plein écran' }).click();
  for (const id of [null, 'hairun-fullstack', 'digidom']) {
    if (id) {
      await page.locator(`.years a[href="/fleur/${id}"]`).click();
      await page.waitForURL(`**/fleur/${id}*`);
      await page.waitForFunction(() => document.querySelectorAll('.wide .panel').length === 1 && !document.querySelector('.wide .caption-leave-active'));
    }
    await page.mouse.move(2, one.height / 2); // sans l'infobulle de l'étape touchée
    await page.waitForTimeout(700);
    problems.push(...await page.evaluate(layout, !!one.touch), ...await page.evaluate((at) => {
      const box = (selector) => document.querySelector(selector)?.getBoundingClientRect();
      const [panel, years, controls] = ['.wide .panel', '.years', '.controls'].map(box);
      const over = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      return [
        getComputedStyle(document.querySelector('main')).visibility !== 'hidden' && `le texte est encore là (${at})`,
        panel && (panel.left < 0 || panel.right > innerWidth || panel.top < 0 || panel.bottom > innerHeight) && `légende hors de l'écran (${at})`,
        over(panel, years) && `la légende couvre la frise (${at})`,
        over(panel, controls) && `la légende couvre les commandes (${at})`,
        over(years, controls) && `la frise couvre les commandes (${at})`,
      ].filter(Boolean);
    }, id ?? 'arbre'));
    const { problems: pale, worst } = await measure(page, 1);
    problems.push(...pale);
    if (worst.ratio < low.ratio) low = worst;
  }
  await page.getByRole('button', { name: 'Afficher les détails' }).click();
  if (!await page.getByRole('heading', { name: 'Digidom', level: 1 }).isVisible()) problems.push('les textes ne reviennent pas');
  report(`${one.id.padEnd(14)} plein écran`, problems, `contraste le plus bas ${low.ratio.toFixed(1)} : ${low.text}`);
  await page.context().close();
}

/** Le site sans souris, pas à pas. Chaque arrêt doit se voir, et dire ce qu'il est. */
async function keyboard() {
  const page = await open(SCREENS.find(({ id }) => id.startsWith('bureau')), '/');
  const problems = [];
  const here = () => page.evaluate(() => {
    const el = document.activeElement;
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return {
      what: `${el.tagName.toLowerCase()}${el.type ? `[${el.type}]` : ''} « ${(el.getAttribute('aria-label') ?? (el.labels?.[0] ?? el).textContent).trim().replace(/\s+/g, ' ').slice(0, 50)} »`,
      ring: style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2,
      inside: box.bottom > 0 && box.top < innerHeight,
    };
  });
  const say = async (key, ring = true) => {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
    const at = await here();
    if (ring && !at.ring) problems.push(`pas de contour visible : ${at.what}`);
    if (!at.inside) problems.push(`hors de l'écran : ${at.what}`);
    console.log(`        ${key.padEnd(10)} ${at.what}`);
    return at.what;
  };
  const expect = (what, wanted) => { if (!what.includes(wanted)) problems.push(`attendu « ${wanted} », trouvé ${what}`); };
  expect(await say('Tab'), 'plein écran');
  expect(await say('Enter'), 'Afficher les détails');
  expect(await say('Tab'), 'Réglages');
  expect(await say('Tab'), '2013');
  await say('Shift+Tab');
  await say('Shift+Tab');
  expect(await say('Escape'), 'plein écran');
  expect(await say('Tab'), 'Réglages');
  await say('Enter');
  expect(await say('Tab'), 'Légère');
  expect(await say('Tab'), 'Décor animé');
  expect(await say('Tab'), 'Ambiance sonore');
  expect(await say('Tab'), 'Lucioles');
  expect(await say('Escape'), 'Réglages');
  expect(await say('Tab'), 'Projets');
  await say('Enter');
  expect(await say('Tab'), 'Mitsinjo Grid');
  expect(await say('Tab'), 'Melodiscape');
  await page.keyboard.press('Enter');
  await page.waitForURL('**/fleur/melodiscape*');
  await page.waitForTimeout(400);
  const title = await here();
  console.log(`        ${''.padEnd(10)} → ${title.what}, « ${await page.title()} »`);
  expect(title.what, 'Melodiscape');
  await say('Tab');
  await page.keyboard.press('Escape');
  await page.waitForURL(`${base}/**`);
  await page.waitForFunction(() => location.pathname === '/');
  await page.waitForTimeout(400);
  const back = await here();
  console.log(`        ${'Escape'.padEnd(10)} ${back.what}`);
  expect(back.what, 'Melodiscape');
  report('clavier : du premier appui à une fiche, et retour', problems);
  // Ce qu'un lecteur d'écran reçoit : l'arbre d'accessibilité calculé par le navigateur.
  await page.goto(`${base}/fleur/mitsinjo-grid`);
  const tree = await page.locator('main').ariaSnapshot();
  report('structure lue d’une fiche', ['heading "Mitsinjo Grid" [level=1]', 'link "Retour à l’accueil"', 'navigation "Fiches voisines"', 'term', 'img "'].filter((part) => !tree.includes(part)).map((part) => `manque ${part}`));
  if (parts.includes('clavier')) console.log(tree);
  await page.context().close();
}

const jobs = [];
for (const [part, paths] of Object.entries(PAGES)) if (wants(part)) jobs.push(...paths.flatMap((path) => SCREENS.map((one) => () => screen(one, path))));
if (wants('film')) jobs.push(...SCREENS.map((one) => () => film(one)));
if (wants('large')) jobs.push(...SCREENS.map((one) => () => large(one)));
if (wants('sans3d')) jobs.push(...SCREENS.map((one) => () => screen(one, '/', true)));
if (wants('versions')) for (const version of [1, 2, 3, 4]) jobs.push(async () => {
  const page = await open(SCREENS.find(({ id }) => id.startsWith('bureau')), `/?version=${version}`);
  const { problems, worst } = await measure(page);
  report(`version ${version}      /`, problems, `contraste le plus bas ${worst.ratio.toFixed(1)} : ${worst.text}`);
  await page.context().close();
});
// Quatre à la fois : au-delà, le rendu logiciel sature la machine.
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await jobs.shift()(); }));
if (wants('clavier')) await keyboard();

await browser.close();
server.close();
process.exit(failed ? 1 : 0);
