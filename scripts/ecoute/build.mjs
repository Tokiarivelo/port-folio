// Le son avant le site : une page d'écoute dans build/ecoute, à publier comme artefact, et des mesures.
//   pnpm son            page et mesures (niveaux en dB, écrêtage, silence après un arrêt)
//   pnpm son --wav      garde aussi chaque extrait dans build/son
/* global Son -- le module à mesurer, posé dans la page */
import { copyFileSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { launch } from '../browser.mjs';

const OUT = 'build/ecoute';
mkdirSync(OUT, { recursive: true });
await build({ entryPoints: ['scripts/ecoute/page.ts'], bundle: true, format: 'iife', target: 'es2022', outfile: `${OUT}/page.js` });
for (const [from, to] of [['scripts/ecoute/index.html', 'index.html'], ['public/nuit.webp', 'nuit.webp'], ['public/aube.webp', 'aube.webp']]) copyFileSync(from, `${OUT}/${to}`);

const bundle = (contents) => build({ stdin: { contents, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, minify: true, format: 'iife', globalName: 'Son', target: 'es2022', write: false });
const { outputFiles: [{ text }] } = await bundle(`export { createSound } from './app/sound/synth'; export { NOTES } from './app/sound/score'; export { STORY_END } from './app/engine/timeline';`);
console.log(`${OUT} : page ${(statSync(`${OUT}/page.js`).size / 1024).toFixed(0)} Ko ; le son seul ${(gzipSync(text).length / 1024).toFixed(1)} Ko compressés`);

const browser = await launch();
const page = await browser.newPage();
await page.addScriptTag({ content: text });
/** Extraits rendus hors temps réel, donc en une fraction de leur durée. */
const { ready, heard: measured } = await page.evaluate(async (keep) => {
  const RATE = 48000;
  const db = (x) => 20 * Math.log10(Math.max(x, 1e-6));
  async function render(name, seconds, { parts = [], act = () => {}, steps = [] }) {
    const context = new OfflineAudioContext(2, seconds * RATE, RATE);
    const sound = await Son.createSound(context, 1);
    for (const part of ['water', 'wind', 'insects']) sound.parts[part].value = parts.includes(part) ? 1 : 0;
    for (const at of steps) void context.suspend(at).then(() => { act(sound, at); void context.resume(); });
    const buffer = await context.startRendering();
    const [left, right] = [buffer.getChannelData(0), buffer.getChannelData(1)];
    let peak = 0;
    const seconds10 = [];
    for (let from = 0; from < left.length; from += RATE / 2) {
      let sum = 0;
      for (let i = from; i < Math.min(left.length, from + RATE / 2); i += 1) {
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        sum += (left[i] ** 2 + right[i] ** 2) / 2;
      }
      seconds10.push(db(Math.sqrt(sum / (RATE / 2))));
    }
    let wav = null;
    if (keep) {
      const samples = new Int16Array(left.length * 2);
      for (let i = 0; i < left.length; i += 1) [samples[2 * i], samples[2 * i + 1]] = [left[i] * 32767, right[i] * 32767];
      const url = await new Promise((done) => { const reader = new FileReader(); reader.onload = () => done(reader.result); reader.readAsDataURL(new Blob([samples])); });
      wav = url.split(',')[1];
    }
    const settled = seconds10.slice(6);
    return { name, peak: db(peak), mean: 10 * Math.log10(settled.reduce((a, x) => a + 10 ** (x / 10), 0) / settled.length), quiet: Math.min(...settled), loud: Math.max(...settled), last: seconds10.at(-1), wav };
  }
  const every = (from, to) => Array.from({ length: Math.round((to - from) * 10) }, (_, i) => from + (i + 1) / 10);
  const all = ['water', 'wind', 'insects'];
  const notes = Object.keys(Son.NOTES);
  /** Le plus long moment où la page ne répond pas : la préparation est découpée. */
  let longest = 0;
  const watch = new PerformanceObserver((list) => { for (const { duration } of list.getEntries()) longest = Math.max(longest, duration); });
  watch.observe({ entryTypes: ['longtask'] });
  const started = performance.now();
  const first = await Son.createSound(new OfflineAudioContext(2, RATE, RATE), 1);
  const prepared = performance.now() - started;
  const before = performance.now();
  first.story(1);
  const ready = { prepared, bed: performance.now() - before, longest: 0 };
  await new Promise((done) => { setTimeout(done, 100); });
  ready.longest = longest;
  watch.disconnect();
  return { ready, heard: await Promise.all([
    render('eau', 30, { parts: ['water'] }), render('vent', 30, { parts: ['wind'] }), render('insectes', 30, { parts: ['insects'] }), render('ambiance', 60, { parts: all }),
    render('tintements', 14, { steps: notes.map((_, i) => 3 + 2 * i), act: (sound, at) => sound.chime(notes[(at - 3) / 2]) }),
    render('croissance', Math.ceil(Son.STORY_END) + 6, { steps: every(2, Son.STORY_END + 4), act: (sound, at) => sound.story(at > Son.STORY_END + 2 ? null : at - 2) }),
    render('passer', 14, { steps: every(2, 13), act: (sound, at) => sound.story(at > 8 ? null : at + 5) }),
  ]) };
}, process.argv.includes('--wav'));
await browser.close();

console.log(`Préparation : ${ready.prepared.toFixed(0)} ms en tout, ${ready.longest ? `${ready.longest.toFixed(0)} ms` : 'moins de 50 ms'} d'affilée ; ${ready.bed.toFixed(0)} ms de plus pour la croissance`);
console.log('\nVolume au maximum, en dB       moyenne  creux  fort   crête   fin');
for (const { name, peak, mean, quiet, loud, last, wav } of measured) {
  console.log(`${name.padEnd(28)} ${[mean, quiet, loud, peak, last].map((x) => x.toFixed(0).padStart(6)).join(' ')}`);
  if (!wav) continue;
  mkdirSync('build/son', { recursive: true });
  const data = Buffer.from(wav, 'base64');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(48000, 24); head.writeUInt32LE(192000, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(`build/son/${name}.wav`, Buffer.concat([head, data]));
}
const bad = measured.filter(({ name, peak, last, mean }) => peak > -3 || !Number.isFinite(mean) || (['croissance', 'passer'].includes(name) && last > -70));
if (bad.length) console.log(`\nÉCHEC : ${bad.map(({ name }) => name).join(', ')} (crête au-dessus de -3 dB, ou bruit qui reste après l'arrêt)`);
process.exit(bad.length ? 1 : 0);
