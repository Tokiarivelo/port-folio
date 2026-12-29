// Mesures de performance sur le site produit (phase 11). Chaque partie est indépendante et tient en moins d'une minute.
//   pnpm mesure                    tout
//   pnpm mesure croissance video   une ou plusieurs parties
//   pnpm mesure croissance --palier high --version 5    un seul cas
//   pnpm mesure veille --minutes 10    le même décor ouvert plus longtemps
//   pnpm mesure chargement --fil page    le moteur dans la page, comme sur un navigateur qui ne sait pas dessiner dans un worker
//   pnpm mesure --url http://…     une autre copie du site
// Sans carte graphique, les images par seconde d'ici ne disent rien d'un téléphone : ouvrir le site avec `?mesure` sur l'appareil.
import { inWorker, launch } from './browser.mjs';
import { serve } from './serve.mjs';
import { pixelRatioFor } from '../app/engine/quality.ts';

const args = process.argv.slice(2);
const pull = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const url = pull('--url', null);
const thread = pull('--fil', 'worker');
const minutes = Number(pull('--minutes', '0.7'));
const only = { tier: pull('--palier', null), version: pull('--version', null) };
const PARTS = { croissance, video, poids, veille, chargement };
const unknown = args.filter((name) => !PARTS[name]);
if (unknown.length) throw new Error(`Partie inconnue : ${unknown.join(', ')}. Choix : ${Object.keys(PARTS).join(', ')}`);
const wanted = Object.keys(PARTS).filter((name) => !args.length || args.includes(name));

const MB = 1024 * 1024;
const LIMITS = { triangles: 500_000, calls: 100, video: 200, transfer: 5, text: 1500, reaction: 200 };
/** Réseau de Lighthouse mobile, la « 4G lente » : 1,6 Mbit/s, 150 ms d'aller-retour. Et un processeur quatre fois plus lent. */
const SLOW_4G = { offline: false, latency: 150, downloadThroughput: (1.6 * MB) / 8, uploadThroughput: (0.75 * MB) / 8 };
const CPU = 4;
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

const server = url ? null : await serve('.output/public', 0);
const base = url ?? `http://127.0.0.1:${server.address().port}`;
const browser = await launch();
let failed = false;
const report = (part, name, ok, detail) => {
  failed ||= !ok;
  console.log(`${ok ? 'ok   ' : 'TROP '} ${part.padEnd(10)} ${name.padEnd(30)} ${detail}`);
};
const ready = (page) => page.waitForFunction(() => window.__world?.stats().tree && window.__world.stats().calls > 0, null, { timeout: 60000 });

// Ce qui se compte (triangles, mémoire) se compte moteur dans la page, `fil=page` : c'est le même, et on le voit mieux.

/** Triangles et appels de dessin tout au long du récit, ombre redessinée comprise : c'est là qu'est le pic. */
async function croissance() {
  const jobs = [];
  for (const version of ['5', '4', '3', '2', '1']) for (const tier of ['high', 'balanced']) if ((only.tier ?? tier) === tier && (only.version ?? version) === version) jobs.push([tier, version]);
  const one = async ([tier, version]) => {
    // Petite fenêtre : le nombre de triangles n'en dépend pas, la durée si.
    const page = await browser.newPage({ viewport: { width: 320, height: 200 }, reducedMotion: 'reduce' });
    await page.goto(`${base}/?qualite=${tier}&version=${version}&t=12&recit=0&fil=page`);
    await ready(page);
    const peak = await page.evaluate(() => {
      const worst = { triangles: 0, calls: 0, at: 0 };
      const look = (second) => {
        window.__world.tellAt(second);
        const { triangles, calls } = window.__world.stats();
        if (triangles > worst.triangles) Object.assign(worst, { triangles, at: second });
        worst.calls = Math.max(worst.calls, calls);
      };
      // Large d'abord, puis serré autour du pire instant : une image coûte cher sans carte graphique.
      for (const second of [1, 5, 8, 11, 15, 22, 30, 37, 44, 52, 59, 64, 67, 70, 71.5, 73, 75.4]) look(second);
      const near = worst.at;
      for (const second of [near - 0.6, near + 0.5]) look(second);
      return worst;
    });
    await page.close();
    report('croissance', `${tier}, version ${version}`, peak.triangles <= LIMITS.triangles && peak.calls <= LIMITS.calls, `${(peak.triangles / 1000).toFixed(0)}k triangles à ${peak.at} s, ${peak.calls} appels`);
  };
  await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

/** Compte chaque texture, cible et tampon créés, avec leur format : la seule mesure de mémoire vidéo que le web permette. */
const countVideoMemory = () => {
  const gl = WebGL2RenderingContext.prototype;
  const BYTES = {
    0x8051: 4, 0x8058: 4, 0x8C43: 4, 0x8229: 1, 0x822B: 2, 0x881A: 8, 0x881B: 6, 0x8814: 16, 0x822D: 2, 0x822E: 4, 0x822F: 4, 0x8230: 8, 0x8C3A: 4, 0x8C3D: 4,
    0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x1908: 4, 0x1907: 4, 0x8D70: 16, 0x8D76: 8, 0x8D7C: 4, 0x8236: 4, 0x823C: 8,
  };
  const sizes = new Map();
  const unknown = new Set();
  const bound = {};
  let unit = 0;
  const per = (format) => { if (!(format in BYTES)) unknown.add(`0x${format.toString(16)}`); return BYTES[format] ?? 4; };
  const wrap = (name, before) => { const real = gl[name]; gl[name] = function (...given) { before(...given); return real.apply(this, given); }; };
  const CUBE = 0x8513;
  const slot = (target) => `${unit}:${target >= 0x8515 && target <= 0x851A ? CUBE : target}`;
  const names = new Map();
  const put = (thing, key, bytes, name) => { if (!thing) return; if (name && !names.has(thing)) names.set(thing, name); const levels = sizes.get(thing) ?? new Map(); levels.set(key, bytes); sizes.set(thing, levels); };
  wrap('activeTexture', (which) => { unit = which; });
  wrap('bindTexture', (target, texture) => { bound[`${unit}:${target}`] = texture; });
  wrap('bindRenderbuffer', (target, buffer) => { bound.render = buffer; });
  wrap('bindBuffer', (target, buffer) => { bound[`b${target}`] = buffer; });
  wrap('texStorage2D', (target, levels, format, width, height) => {
    let bytes = 0;
    for (let i = 0; i < levels; i += 1) bytes += Math.max(1, width >> i) * Math.max(1, height >> i) * per(format);
    put(bound[slot(target)], 'all', bytes * (target === CUBE ? 6 : 1), `${target === CUBE ? 'cube ' : ''}${width}×${height} 0x${format.toString(16)}`);
  });
  wrap('texImage2D', (target, level, format, ...rest) => {
    const source = rest.length >= 6 ? { width: rest[0], height: rest[1] } : rest[2];
    put(bound[slot(target)], `${target}/${level}`, (source?.width ?? 0) * (source?.height ?? 0) * per(format), `${source?.width}×${source?.height} 0x${format.toString(16)}`);
  });
  wrap('generateMipmap', (target) => { const levels = bound[slot(target)] && sizes.get(bound[slot(target)]); if (levels && !levels.has('all')) levels.set('mip', [...levels].reduce((sum, [key, bytes]) => sum + (key === 'mip' ? 0 : bytes), 0) / 3); });
  wrap('renderbufferStorage', (target, format, width, height) => put(bound.render, 'all', width * height * per(format)));
  wrap('renderbufferStorageMultisample', (target, samples, format, width, height) => put(bound.render, 'all', width * height * per(format) * Math.max(1, samples), `${width}×${height} ×${samples} 0x${format.toString(16)}`));
  wrap('bufferData', (target, data) => put(bound[`b${target}`], 'all', typeof data === 'number' ? data : data?.byteLength ?? 0));
  for (const name of ['deleteTexture', 'deleteBuffer', 'deleteRenderbuffer']) wrap(name, (thing) => sizes.delete(thing));
  window.__video = () => {
    const canvas = document.querySelector('canvas');
    // L'écran lui-même : l'image affichée et la suivante, plus quatre échantillons de couleur et de profondeur s'il est lissé.
    const total = { textures: 0, tampons: 0, cibles: 0, ecran: canvas.width * canvas.height * (canvas.getContext('webgl2').getContextAttributes().antialias ? 40 : 8) };
    for (const [thing, levels] of sizes) for (const bytes of levels.values()) total[thing instanceof WebGLTexture ? 'textures' : thing instanceof WebGLBuffer ? 'tampons' : 'cibles'] += bytes;
    const big = [...sizes].map(([thing, levels]) => [[...levels.values()].reduce((a, b) => a + b, 0), names.get(thing) ?? '']).sort((a, b) => b[0] - a[0]).slice(0, 10);
    return { total, big, unknown: [...unknown] };
  };
};

/**
 * Ce qui dépend de l'écran grandit avec le nombre de pixels, le reste non : deux petites fenêtres donnent les deux parts,
 * et la vraie taille s'en déduit. Dessiner en grand sans carte graphique prendrait une minute par cas.
 */
async function video() {
  const jobs = [
    ['ordinateur, high', 'high', 1600, 900, 1], ['écran dense, high', 'high', 1600, 900, 2], ['écran dense, balanced', 'balanced', 1600, 900, 2],
    ['téléphone, balanced', 'balanced', 390, 844, 3], ['téléphone, performance', 'performance', 390, 844, 3],
  ].filter(([, tier]) => (only.tier ?? tier) === tier);
  const one = async ([name, tier, width, height, screen]) => {
    const ratio = pixelRatioFor({ tier, scale: 1 }, width, height, screen);
    const page = await browser.newPage({ viewport: { width: Math.round(width / 5), height: Math.round(height / 5) }, reducedMotion: 'reduce' });
    await page.addInitScript(countVideoMemory);
    await page.goto(`${base}/?qualite=${tier}&t=12&fil=page`);
    await ready(page);
    const read = () => page.evaluate(() => { const { width: w, height: h } = document.querySelector('canvas'); return { ...window.__video(), pixels: w * h }; });
    const small = await read();
    await page.setViewportSize({ width: Math.round(width / 2.5), height: Math.round(height / 2.5) });
    await page.waitForFunction((before) => { const { width: w, height: h } = document.querySelector('canvas'); return w * h > before * 3; }, small.pixels);
    const large = await read();
    const total = {};
    for (const key of Object.keys(small.total)) total[key] = small.total[key] + ((large.total[key] - small.total[key]) / (large.pixels - small.pixels)) * (width * height * ratio ** 2 - small.pixels);
    const sum = Object.values(total).reduce((a, b) => a + b, 0) / MB;
    report('video', name, sum <= LIMITS.video, `${sum.toFixed(0)} Mo (${Object.entries(total).map(([key, bytes]) => `${key} ${(bytes / MB).toFixed(0)}`).join(', ')})${large.unknown.length ? ` formats inconnus ${large.unknown}` : ''}`);
    if (only.tier) for (const [bytes, what] of large.big) console.log(`        ${(bytes / MB).toFixed(1).padStart(6)} Mo  ${what}`); // les plus gros, dans la petite fenêtre
    await page.close();
  };
  await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); }));
}

/** Ce que télécharge une première visite, tout compris, et d'où. */
async function poids() {
  const page = await (await browser.newContext(PHONE)).newPage();
  // Les demandes du worker comprises : une session CDP de la page ne les verrait pas.
  const files = [];
  page.on('requestfinished', (request) => files.push(request.sizes().then(({ responseBodySize, responseHeadersSize }) => ({ url: request.url(), bytes: responseBodySize + responseHeadersSize }))));
  await page.goto(base);
  await ready(page);
  const all = (await Promise.all(files)).filter((file) => file.url.startsWith('http'));
  if (!all.some((file) => file.url.endsWith('.glb'))) throw new Error('Le modèle de l’arbre n’est pas compté : la mesure ne voit plus rien.');
  const away = all.filter((file) => !file.url.startsWith(base));
  const sum = all.reduce((total, { bytes }) => total + bytes, 0) / MB;
  report('poids', 'première visite', sum <= LIMITS.transfer, `${sum.toFixed(2)} Mo en ${all.length} fichiers`);
  report('poids', 'rien ne vient d’ailleurs', !away.length, away.map((file) => file.url).join(' ') || 'décodeurs compris');
  for (const { url: from, bytes } of all.sort((a, b) => b.bytes - a.bytes).slice(0, 6)) console.log(`        ${(bytes / 1024).toFixed(0).padStart(6)} Ko  ${new URL(from).pathname}`);
  await page.context().close();
}

/** Le décor ouvert et animé : la mémoire doit rester plate, une fois les ordures ramassées. */
async function veille() {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
  await page.addInitScript(countVideoMemory);
  await page.goto(`${base}/?qualite=performance&fil=page`);
  await ready(page);
  await page.evaluate(() => window.__world.tell('skip'));
  await page.waitForTimeout(4000); // la compilation et la première collecte ne comptent pas
  const client = await page.context().newCDPSession(page);
  await client.send('HeapProfiler.enable');
  const sample = async () => {
    await client.send('HeapProfiler.collectGarbage');
    const { usedSize } = await client.send('Runtime.getHeapUsage');
    const { total, objects } = await page.evaluate(() => ({ total: Object.values(window.__video().total).reduce((a, b) => a + b, 0), objects: window.__world.stats().textures + window.__world.stats().geometries }));
    return { heap: usedSize / MB, video: total / MB, objects };
  };
  await page.evaluate(() => { window.__frames = 0; const count = () => { window.__frames += 1; requestAnimationFrame(count); }; count(); });
  const samples = [await sample()];
  const began = Date.now();
  while (Date.now() - began < minutes * 60_000) {
    await page.waitForTimeout(minutes * 6000);
    samples.push(await sample());
  }
  const [first, last] = [samples[0], samples.at(-1)];
  const frames = await page.evaluate(() => window.__frames);
  const flat = last.heap - first.heap < 1.5 && last.objects === first.objects && Math.abs(last.video - first.video) < 0.5;
  report('veille', `${minutes} min, ${frames} images`, flat, `mémoire ${samples.map(({ heap }) => heap.toFixed(1)).join(' ')} Mo ; vidéo ${first.video.toFixed(0)} → ${last.video.toFixed(0)} Mo ; objets ${first.objects} → ${last.objects}`);
  await page.close();
}

/** Les ordres de dessin ne font rien : calcul, envois et compilation ont lieu, sans le remplissage simulé qui fige la page ici et nulle part ailleurs. */
const muteCard = () => {
  for (const name of ['drawArrays', 'drawArraysInstanced', 'drawElements', 'drawElementsInstanced']) WebGL2RenderingContext.prototype[name] = () => {};
};

/** Première visite d'un téléphone moyen en 4G lente : texte, réaction au doigt pendant le chargement, arrivée du décor. */
async function chargement() {
  const page = await (await browser.newContext(PHONE)).newPage();
  const client = await page.context().newCDPSession(page);
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', SLOW_4G);
  await client.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.addInitScript(muteCard);
  await inWorker(page, muteCard);
  await page.addInitScript(() => {
    const seen = window.__seen = { text: 0, largest: 0, what: '', clicks: 0, taps: [], tasks: [] };
    addEventListener('click', () => { seen.clicks += 1; }, true);
    const watch = (type, each, extra) => new PerformanceObserver((list) => list.getEntries().forEach(each)).observe({ type, buffered: true, ...extra });
    watch('paint', (entry) => { if (entry.name === 'first-contentful-paint') seen.text = entry.startTime; });
    watch('largest-contentful-paint', (entry) => { seen.largest = entry.startTime; seen.what = entry.element?.tagName ?? ''; });
    watch('event', (entry) => { if (entry.name === 'click') seen.taps.push({ at: entry.startTime, wait: entry.processingEnd - entry.startTime, all: entry.duration }); }, { durationThreshold: 16 });
    watch('longtask', (entry) => seen.tasks.push([Math.round(entry.startTime), Math.round(entry.duration)]));
    new MutationObserver(() => {
      if (!seen.scene && document.querySelector('.stage.ready')) seen.scene = performance.now();
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goto(`${base}/${thread === 'page' ? '?fil=page' : ''}`, { waitUntil: 'commit' });
  const summary = page.locator('summary').first();
  await summary.waitFor();
  await page.waitForTimeout(2600); // le navigateur cesse de chercher le plus grand élément au premier appui
  const until = Date.now() + 40_000;
  // Un appui toutes les 600 ms, du premier affichage jusqu'après l'arrivée de l'arbre.
  let grown = 0;
  let sent = 0;
  while (Date.now() < until && (!grown || Date.now() - grown < 1200)) {
    const box = await summary.boundingBox().catch(() => null);
    if (box) {
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      sent += 1;
    }
    await page.waitForTimeout(600);
    if (!grown && await page.evaluate(() => Boolean(window.__world?.stats().tree))) {
      grown = Date.now();
      await page.evaluate(() => { window.__seen.tree = performance.now(); });
    }
  }
  const seen = await page.evaluate(() => window.__seen);
  const s = (ms) => (ms ? `${(ms / 1000).toFixed(2)} s` : 'jamais');
  const worst = seen.taps.reduce((a, b) => (b.wait > a.wait ? b : a), { wait: 0, at: 0, all: 0 });
  report('chargement', 'premier texte', seen.text > 0 && seen.text < LIMITS.text, s(seen.text));
  report('chargement', 'plus grand élément', seen.largest > 0 && seen.largest < LIMITS.text, `${s(seen.largest)} ${seen.what}`);
  report('chargement', 'réaction à un appui', sent > 0 && seen.clicks === sent && worst.wait < LIMITS.reaction, `au pire ${worst.wait.toFixed(0)} ms, à ${s(worst.at)}, ${seen.clicks} appuis reçus sur ${sent}`);
  // Un appui tombe rarement au pire moment : la plus longue tâche dit ce qu'il attendrait s'il y tombait.
  const longest = seen.tasks.reduce((a, b) => (b[1] > a[1] ? b : a), [0, 0]);
  report('chargement', 'plus longue tâche', longest[1] < LIMITS.reaction, `${longest[1]} ms à ${s(longest[0])} ; plus de 100 ms : ${seen.tasks.filter(([, ms]) => ms > 100).map(([at, ms]) => `${ms} à ${s(at)}`).join(', ')}`);
  report('chargement', 'décor vivant', Boolean(seen.scene), `${s(seen.scene)}, arbre à ${s(seen.tree)}`);
  await page.context().close();
}

// Le chargement se mesure seul : un voisin fausserait ses durées. Les autres comptent des choses, ils peuvent se partager la machine.
await Promise.all(wanted.filter((name) => name !== 'chargement').map((name) => PARTS[name]()));
if (wanted.includes('chargement')) await chargement();
await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
