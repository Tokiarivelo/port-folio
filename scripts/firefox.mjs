// Le site dans le vrai Firefox de l'ordinateur (firefox et geckodriver installés) : ce que `pnpm visit` vérifie dans Chromium, en bref.
//   pnpm firefox             sans fenêtre        pnpm firefox --fenetre    à l'écran, avec la carte graphique
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { serve } from './serve.mjs';

const OUT = 'tests/visual/out';
mkdirSync(OUT, { recursive: true });
const server = await serve('.output/public', 0);
const base = `http://127.0.0.1:${server.address().port}`;
const port = 4400 + (process.pid % 500);
const driver = spawn('geckodriver', ['--port', String(port), '--websocket-port', String(port + 500), '--log', 'fatal'], { stdio: 'ignore' });
const wait = (ms) => new Promise((done) => { setTimeout(done, ms); });
let failed = false;
const check = (name, ok, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${name}${detail && ` (${detail})`}`);
};
async function ask(method, path, body) {
  const answer = await (await fetch(`http://127.0.0.1:${port}${path}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body) })).json();
  if (answer.value?.error) throw new Error(`${answer.value.error} : ${answer.value.message.split('\n')[0]}`);
  return answer.value;
}

let session;
// Interrompu (Ctrl+C, délai dépassé), il ferme quand même son Firefox : geckodriver l'emporte avec lui à la fin de la séance.
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  if (session) await ask('DELETE', `/session/${session.sessionId}`).catch(() => {});
  driver.kill();
  process.exit(1);
});
try {
  for (let i = 0; i < 50; i += 1) { if (await ask('GET', '/status').then(({ ready }) => ready, () => false)) break; await wait(200); }
  const args = process.argv.includes('--fenetre') ? [] : ['-headless'];
  session = await ask('POST', '/session', { capabilities: { alwaysMatch: { browserName: 'firefox', webSocketUrl: true, 'moz:firefoxOptions': { args, prefs: { 'media.volume_scale': '0.0' } } } } });
  const at = `/session/${session.sessionId}`;
  const run = (script, ...rest) => ask('POST', `${at}/execute/sync`, { script: `return (${script}).apply(null, arguments)`, args: rest });
  const until = async (script, timeout = 40000, ...rest) => {
    for (const end = Date.now() + timeout; Date.now() < end; await wait(150)) if (await run(script, ...rest).catch(() => false)) return true;
    return false;
  };
  const click = (text) => run((wanted) => { const found = [...document.querySelectorAll('a, button, summary')].find((el) => (el.getAttribute('aria-label') ?? el.textContent).trim().startsWith(wanted)); found?.click(); return Boolean(found); }, text);
  const photo = async (name) => writeFileSync(`${OUT}/firefox-${name}.png`, Buffer.from(await ask('GET', `${at}/screenshot`), 'base64'));
  const size = (width, height) => ask('POST', `${at}/window/rect`, { width, height });

  // La console : erreurs, avertissements, et tout ce que la politique de sécurité refuserait.
  const errors = [];
  const log = new WebSocket(session.capabilities.webSocketUrl);
  await new Promise((done, fail) => { log.onopen = done; log.onerror = fail; });
  log.onmessage = ({ data }) => { const { method, params } = JSON.parse(data); if (method === 'log.entryAdded' && ['error', 'warn'].includes(params.level)) errors.push(params.text ?? ''); };
  log.send(JSON.stringify({ id: 1, method: 'session.subscribe', params: { events: ['log.entryAdded'] } }));
  await wait(300);
  console.log(`      Firefox ${session.capabilities.browserVersion}${args.length ? ', sans fenêtre' : ''}`);

  await size(1280, 860);
  await ask('POST', `${at}/url`, { url: `${base}/` });
  check('le texte est là', await until(() => document.querySelector('h1')?.textContent.includes('Tokiarivelo')));
  const alive = await until(() => window.__world?.stats().calls > 0);
  check('le décor 3D s’ouvre', alive, alive ? '' : await run(() => document.querySelector('.notice')?.textContent ?? 'aucun message'));
  if (alive) {
    const stats = await run(() => { const { apart, card, tier } = window.__world.stats(); return { apart, card, tier }; });
    console.log(`      moteur ${stats.apart ? 'dans un worker' : 'dans la page'}, qualité ${stats.tier}, ${stats.card}`);
    check('première visite : l’arbre pousse, « Passer » répond', await until(() => window.__world.stats().tree) && await click('Passer') && await until(() => [...document.querySelectorAll('button')].some((el) => el.getAttribute('aria-label') === 'Réglages')));
    await wait(1500);
    await photo('accueil');
    await click('Réglages');
    check('les réglages s’ouvrent', await until(() => Boolean(document.querySelector('#reglages:popover-open')), 3000));
    await wait(400);
    await photo('reglages');
    // Un vrai clic : le son demande un geste, et un script n'en est pas un. On écoute avant le haut-parleur, que ce Firefox garde muet.
    await run(() => {
      const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor(...given) { super(...given); this.meter = new AnalyserNode(this, { fftSize: 8192 }); window.__card = this; } };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...rest) {
        if (this.context.meter && to === this.context.destination) connect.call(this, this.context.meter);
        return connect.call(this, to, ...rest);
      };
    });
    const [box] = Object.values(await ask('POST', `${at}/element`, { using: 'css selector', value: '.sound input[type=checkbox]' }));
    await ask('POST', `${at}/element/${box}/click`, {});
    check('le son se met d’un clic et s’entend', await until(() => {
      if (window.__card?.state !== 'running') return false;
      const samples = new Float32Array(8192);
      window.__card.meter.getFloatTimeDomainData(samples);
      return Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) > 0.003;
    }, 12000));
    await ask('POST', `${at}/element/${box}/click`, {});
    check('décoché, il se tait', await until(() => window.__card.state === 'suspended', 4000));
    const deltas = await ask('POST', `${at}/execute/async`, { script: 'const done = arguments[0]; window.__world.record(4000).then((list) => done([...list]));', args: [] });
    const total = deltas.reduce((sum, ms) => sum + ms, 0);
    console.log(`      ${((1000 * deltas.length) / total).toFixed(0)} images/s en moyenne pendant 4 s`);
    await run(() => document.querySelector('#reglages').hidePopover());
  }
  await click('Projets');
  await click('Melodiscape');
  check('une fleur s’ouvre', await until(() => location.pathname === '/fleur/melodiscape' && document.querySelector('.page h1')?.textContent === 'Melodiscape', 5000));
  await wait(2200);
  await photo('fleur');
  await click('English');
  check('la fiche passe en anglais', await until(() => location.pathname === '/en/fleur/melodiscape' && document.documentElement.lang === 'en' && document.body.textContent.includes('Back to the tree'), 5000));
  await wait(2000); // les préchargements finissent : les couper en changeant de page ferait dire à Nuxt qu'ils ont échoué
  await size(500, 860); // Firefox ne descend pas sous 500 px de fenêtre ; à ce format, la page est celle d'un téléphone
  await ask('POST', `${at}/url`, { url: `${base}/fleur/digidom` });
  check('format téléphone : ni défilement horizontal, ni texte perdu', await until(() => document.querySelector('.page h1')?.textContent === 'Digidom' && document.documentElement.scrollWidth <= innerWidth));
  await until(() => window.__world?.stats().tree);
  await wait(2500);
  await photo('telephone');
  const told = errors.filter((text) => !/WEBGL_debug_renderer_info|WebGL warning/.test(text));
  check('rien dans la console', told.length === 0, [...new Set(told)].join(' | ').slice(0, 600));
  log.close();
} catch (error) {
  check('le contrôle va jusqu’au bout', false, error.message);
} finally {
  if (session) await ask('DELETE', `/session/${session.sessionId}`).catch(() => {});
  driver.kill();
  server.close();
  server.closeAllConnections();
}
process.exit(failed ? 1 : 0);
