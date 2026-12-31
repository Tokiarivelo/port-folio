// Se comporte comme un visiteur sur le site produit et vérifie ce qui casse sans bruit : mémoire, pause, navigation, perte du GPU.
//   pnpm visit                     tout, deux parties à la fois
//   pnpm visit parcours retard     une ou plusieurs parties : parcours, qualite, versions, retard, langue, son, partage, survol, large
//   pnpm visit http://localhost:3000   serveur de développement
import { inWorker, launch } from './browser.mjs';
import { serve } from './serve.mjs';

const args = process.argv.slice(2);
const url = args.find((arg) => arg.startsWith('http'));
const PARTS = { qualite, parcours, versions, retard, langue, son, partage, survol, large };
const wanted = args.filter((arg) => arg !== url);
const unknown = wanted.filter((name) => !PARTS[name]);
if (unknown.length) throw new Error(`Partie inconnue : ${unknown.join(', ')}. Choix : ${Object.keys(PARTS).join(', ')}`);

const server = url ? null : await serve('.output/public', 0);
const base = url ?? `http://127.0.0.1:${server.address().port}`;
const browser = await launch();

let failed = false;
const check = (name, ok, detail = '') => {
  failed ||= !ok;
  console.log(`${ok ? 'ok   ' : 'ÉCHEC'} ${name}${detail && ` (${detail})`}`);
};
const appears = (locator, timeout = 8000) => locator.waitFor({ timeout }).then(() => true, () => false);

/** Un visiteur neuf. Palier léger : sans carte graphique, une image en palier haut prend deux secondes et fausse la durée mesurée. */
async function arrive(width, height, before) {
  const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  await before?.(page);
  await page.goto(`${base}/?qualite=performance`);
  return { page, errors, set: (name, value) => page.locator(`input[name="${name}"][value="${value}"]`).check() };
}
const stats = (page) => page.evaluate(() => window.__world.stats());
/** Une durée fixe mesurerait la machine : on attend des images dessinées (trois), donc des textures envoyées au GPU. */
const frames = (page) => page.evaluate(() => window.__world.record(0));
const moves = async (page) => {
  const before = await page.screenshot();
  await page.waitForTimeout(500);
  await frames(page); // immobile, il répond aussitôt
  return !before.equals(await page.screenshot());
};
/** Sur une machine rapide, on arrive ici avant la fin du fondu de la toile : ce n'est pas le décor qui bouge. */
const settled = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((one) => one instanceof CSSTransition).map((one) => one.finished.catch(() => {}))));
/** Passe le récit et ouvre les réglages. Petite fenêtre : ces parties comptent la mémoire, pas les pixels. */
async function settle() {
  const visitor = await arrive(320, 240);
  await visitor.page.getByRole('button', { name: 'Passer' }).click({ timeout: 30000 });
  await visitor.page.getByRole('button', { name: 'Réglages' }).click({ timeout: 10000 });
  return visitor;
}

async function parcours() {
  // Le contexte graphique du décor, pour le lui retirer plus loin : le dernier créé, après celui de l'essai.
  const { page, errors } = await arrive(880, 550, (fresh) => inWorker(fresh, () => {
    const real = OffscreenCanvas.prototype.getContext;
    OffscreenCanvas.prototype.getContext = function (kind, ...rest) {
      const context = real.call(this, kind, ...rest);
      if (kind === 'webgl2') self.__gl = context;
      return context;
    };
  }));
  const waiting = () => page.evaluate(() => getComputedStyle(document.querySelector('.stage')).backgroundImage);
  check('première visite : l’image d’attente est l’île nue, pas l’arbre adulte', (await waiting()).includes('aube.webp'));
  await page.waitForFunction(() => window.__world, null, { timeout: 30000 });

  // Première visite : l'arbre pousse. On met en pause, on reprend, on passe. Le worker répond entre deux images, longues sans carte graphique.
  await page.getByRole('button', { name: 'Pause' }).click();
  check('« Pause » propose de reprendre', await appears(page.getByRole('button', { name: 'Reprendre' }), 3000));
  await page.getByRole('button', { name: 'Reprendre' }).click();
  const asked = Date.now();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Réglages' }).waitFor({ timeout: 8000 });
  check('Échap passe la croissance', Date.now() - asked < 4000, `${Date.now() - asked} ms sur cette machine`);
  check('l’arbre grand, l’image de fond redevient la sienne', (await waiting()).includes('nuit.webp'));
  check('la croissance ne se joue qu’une fois', await page.evaluate(() => localStorage.getItem('world-tree.croissance') !== null));
  check('sans choix fait, une ligne invite à ouvrir une fleur', await page.locator('.hint').isVisible());

  await page.getByRole('button', { name: 'Réglages' }).click();
  const animated = page.getByLabel('Décor animé');
  await animated.uncheck();
  await settled(page);
  await frames(page);
  check('« Décor animé » décoché arrête le décor', !(await moves(page)));
  await animated.check();
  await frames(page);
  check('coché, il le relance', await moves(page));
  await page.keyboard.press('Escape');
  check('Échap ferme les réglages sans quitter la page', await page.locator(':popover-open').count() === 0 && page.url().includes('/?'));

  await page.evaluate(() => { window.__same = window.__world; });
  await page.getByText('Projets', { exact: true }).click();
  await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
  await page.waitForURL('**/fleur/melodiscape*');
  check('ouvrir une fleur garde le même décor', await page.evaluate(() => window.__same === window.__world && document.querySelectorAll('canvas').length === 1));
  check('le clavier arrive sur le titre de la fiche', await page.evaluate(() => document.activeElement?.tagName === 'H1'));
  check('l’invitation a disparu pour de bon', await page.evaluate(() => localStorage.getItem('world-tree.fleur') !== null) && await page.locator('.hint').count() === 0);
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/' && document.querySelector('.home'));
  await page.waitForFunction(() => document.activeElement?.getAttribute('href') === '/fleur/melodiscape', null, { timeout: 5000 }).catch(() => {});
  check('le bouton Retour revient à l’arbre, sur la fleur quittée', await page.evaluate(() => document.activeElement?.getAttribute('href') === '/fleur/melodiscape'));

  const thread = page.workers()[0];
  check('le décor tourne hors du fil de la page', Boolean(thread));
  await thread.evaluate(() => {
    const lost = self.__gl.getExtension('WEBGL_lose_context');
    lost.loseContext();
    setTimeout(() => lost.restoreContext(), 300);
  });
  await page.waitForTimeout(1000);
  await frames(page); // le décor se reconstruit : on attend ses images, pas une durée
  check('le décor revient après une perte du GPU', await moves(page));
  check('aucune erreur dans la console du parcours', errors.length === 0, errors.join(' | ').slice(0, 300));

  // En dernier : le navigateur note lui-même la réponse 404 dans la console.
  if (!base.includes('localhost')) {
    const missing = await page.goto(`${base}/fleur/nexiste-pas`);
    const told = await appears(page.getByRole('heading', { name: 'Page introuvable' }));
    check('une adresse inconnue répond 404 et le dit', missing.status() === 404 && told, `statut ${missing.status()}`);
  }
  await page.context().close();
}

async function qualite() {
  const { page, errors, set } = await settle();
  const rounds = [];
  for (let round = 0; round < 3; round += 1) {
    const textures = [];
    for (const tier of ['high', 'performance', 'balanced']) {
      await set('qualite', tier);
      await page.waitForFunction((wantedTier) => { const { tier: now, calls } = window.__world.stats(); return now === wantedTier && calls > 0; }, tier);
      await frames(page);
      textures.push((await stats(page)).textures);
    }
    rounds.push(textures.join('/'));
  }
  check('changer de qualité ne perd pas de mémoire', new Set(rounds).size === 1, `textures ${rounds.join(', ')}`);
  await set('qualite', 'high');
  await set('qualite', 'performance');
  await page.waitForTimeout(1200);
  await frames(page);
  check('deux changements rapprochés gardent le dernier', (await stats(page)).tier === 'performance');
  check('aucune erreur dans la console des qualités', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

async function versions() {
  const { page, errors, set } = await settle();
  const kinds = [];
  for (let round = 0; round < 2; round += 1) {
    for (const id of ['bonsai', 'cosmos']) {
      await set('version', id);
      await page.waitForFunction(() => !document.querySelector('.looks').disabled, null, { timeout: 30000 });
      await frames(page);
      const { textures, geometries } = await stats(page);
      kinds.push(`${textures}/${geometries}`);
    }
  }
  check('changer de version ne perd pas de mémoire', kinds[0] === kinds[2] && kinds[1] === kinds[3], `textures/formes ${kinds.join(', ')}`);
  check('aucune erreur dans la console des versions', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

/** Un arbre long à télécharger n'arrête personne : la graine tombe déjà, et « Passer » ou une fleur attendent l'arbre sans se perdre. */
async function retard() {
  const late = async (name, act, landed) => {
    let free;
    const held = new Promise((done) => { free = done; });
    const { page } = await arrive(720, 450, (fresh) => fresh.route('**/models/*.glb', async (route) => { await held; await route.continue(); }));
    await page.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 30000 });
    const alone = !(await stats(page)).tree;
    await act(page);
    free();
    const ok = await page.waitForFunction(() => window.__world.stats().tree, null, { timeout: 20000 }).then(() => landed(page), () => false);
    check(name, alone && ok);
    await page.context().close();
  };
  await late('le récit commence sans attendre l’arbre, qui le rejoint', (page) => page.waitForTimeout(1500), (page) => page.getByRole('button', { name: 'Passer' }).isVisible());
  await late('passer avant l’arrivée de l’arbre mène à l’arbre grand', (page) => page.getByRole('button', { name: 'Passer' }).click(), (page) => appears(page.getByRole('button', { name: 'Réglages' })));
  await late('ouvrir une fleur avant l’arrivée de l’arbre y mène aussi', async (page) => {
    await page.getByText('Projets', { exact: true }).click();
    await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
    await page.waitForURL('**/fleur/melodiscape*');
  }, (page) => page.evaluate(async () => {
    const sheet = Math.min(88, Math.max(16, innerWidth * 0.05)) + Math.min(528, innerWidth * 0.54); // la fiche (main.css) : la fleur est au milieu du reste
    for (let i = 0; i < 20; i += 1) {
      await window.__world.record(300);
      if (await window.__world.pick((sheet + innerWidth) / 2, innerHeight * 0.5) === 'melodiscape') return true;
    }
    return false;
  }));
}

/** Changer de langue ouvre la même page, sans rouvrir le décor ; et la politique de sécurité ne bloque rien, moteur dans la page compris. */
async function langue() {
  const { page, errors } = await arrive(880, 550);
  await page.getByRole('button', { name: 'Passer' }).click({ timeout: 30000 });
  await page.getByRole('button', { name: 'Réglages' }).waitFor({ timeout: 10000 });
  const english = () => page.evaluate(async () => {
    const scripts = performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => /\/_nuxt\/.*\.js/.test(name));
    const texts = await Promise.all([...new Set(scripts)].map(async (name) => (await fetch(name, { cache: 'force-cache' })).text()));
    return texts.filter((text) => text.includes('View the full profile')).length;
  });
  const before = await english();
  await page.evaluate(() => { window.__same = window.__world; });
  await page.getByText('Projets', { exact: true }).click();
  await page.getByRole('link', { name: 'Digidom', exact: true }).click();
  await page.waitForURL('**/fleur/digidom*');
  await page.getByRole('link', { name: 'English' }).click();
  await page.waitForURL('**/en/fleur/digidom*', { timeout: 5000 }).catch(() => {});
  check('« English » ouvre la même fiche en anglais', await appears(page.getByText('Project lead and developer at Hairun')) && await page.evaluate(() => document.documentElement.lang === 'en'));
  check('le décor est resté le même, réglages traduits', await page.evaluate(() => window.__same === window.__world) && await appears(page.getByRole('button', { name: 'Settings' })));
  check('l’anglais ne se télécharge qu’à la demande', before === 0 && await english() === 1);
  check('l’adresse de référence suit la page', await page.evaluate(() => document.querySelector('link[rel=canonical]').href.endsWith('/en/fleur/digidom')));
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => location.pathname === '/en');
  check('Échap revient à l’arbre, en anglais', await appears(page.getByRole('link', { name: 'View the full profile' })));
  await page.getByRole('link', { name: 'Français' }).click();
  check('l’accueil repasse en français', await appears(page.getByRole('link', { name: 'Contact', exact: true })) && new URL(page.url()).pathname === '/');
  await page.getByRole('link', { name: 'English' }).click();
  check('et de nouveau en anglais', await appears(page.getByRole('link', { name: 'Contact me' })) && new URL(page.url()).pathname === '/en');

  // Le CV se télécharge vraiment, et l'engrenage dit son nom au survol comme au clavier.
  const [saved] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Download the CV' }).click()]);
  check('le CV se télécharge, en anglais', saved.suggestedFilename() === 'CV-Andriamandroso-Tokiarivelo-en.pdf' && await saved.failure() === null);
  const gear = page.getByRole('button', { name: 'Settings' });
  const tip = () => gear.evaluate((el) => { const { opacity, content } = getComputedStyle(el, '::after'); return Number(opacity) > 0.9 && content.includes('Settings'); });
  const hidden = !(await tip());
  await gear.hover();
  await page.waitForTimeout(700);
  check('l’engrenage montre son nom au survol', hidden && await tip());
  check('aucune erreur dans la console, politique de sécurité comprise', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();

  // Arrivée directe : le HTML anglais ne doit pas être refait en français au réveil de la page. Moteur dans la page : il suit la politique de celle-ci.
  const { page: direct, errors: faults } = await arrive(880, 550, async (fresh) => { fresh.goto = ((go) => (address) => go.call(fresh, address.replace('/?', '/en/fleur/hairun-lead?fil=page&')))(fresh.goto); });
  await direct.waitForFunction(() => window.__world?.stats().tree, null, { timeout: 40000 });
  check('arrivée directe en anglais, moteur dans la page', await direct.getByRole('heading', { name: 'Lead JavaScript developer' }).isVisible() && faults.length === 0, faults.join(' | ').slice(0, 300));
  const blocked = await direct.evaluate(async () => {
    let seen = '';
    document.addEventListener('securitypolicyviolation', ({ violatedDirective }) => { seen = violatedDirective; });
    document.head.append(Object.assign(document.createElement('script'), { textContent: 'window.__intrus = true' }));
    await new Promise((done) => { setTimeout(done, 100); });
    return !window.__intrus && seen.startsWith('script-src');
  });
  check('un script ajouté à la page est refusé', blocked);
  await direct.context().close();
}

/** Le son : rien avant qu'on le demande, un geste pour commencer, et le silence dès que l'onglet se cache. */
async function son() {
  const asked = [];
  const { page, errors } = await arrive(390, 700, async (fresh) => {
    fresh.on('request', (request) => asked.push(request.url()));
    // On écoute à la sortie : chaque branchement vers le haut-parleur passe aussi par un appareil de mesure.
    await fresh.addInitScript(() => {
      window.__cards = [];
      window.__notes = 0;
      const Real = window.AudioContext;
      window.AudioContext = class extends Real { constructor(...given) { super(...given); this.meter = new AnalyserNode(this, { fftSize: 8192 }); window.__cards.push(this); } };
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...rest) {
        if (to === this.context.destination && this.context.meter) connect.call(this, this.context.meter);
        return connect.call(this, to, ...rest);
      };
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...given) { window.__notes += 1; return start.apply(this, given); };
      let hidden = false;
      Object.defineProperty(document, 'hidden', { get: () => hidden });
      window.__hide = (value) => { hidden = value; document.dispatchEvent(new Event('visibilitychange')); };
    });
  });
  const level = () => page.evaluate(() => {
    const card = window.__cards[0];
    if (!card) return null;
    const samples = new Float32Array(8192);
    card.meter.getFloatTimeDomainData(samples);
    return { state: card.state, db: 20 * Math.log10(Math.max(1e-6, Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length))) };
  });
  const becomes = (state, timeout = 5000) => page.waitForFunction((wantedState) => window.__cards[0]?.state === wantedState, state, { timeout }).then(() => true, () => false);
  const heard = async () => { // un creux entre deux vagues n'est pas un silence : on garde le plus fort
    let best = -120;
    for (let i = 0; i < 8; i += 1) { best = Math.max(best, (await level())?.db ?? -120); await page.waitForTimeout(150); }
    return best;
  };
  const audio = () => page.evaluate(async (urls) => {
    const texts = await Promise.all(urls.map(async (one) => [one, await (await fetch(one, { cache: 'force-cache' })).text()]));
    return texts.filter(([, text]) => text.includes('ConvolverNode')).length;
  }, [...new Set(asked.filter((one) => /\/_nuxt\/.*\.js/.test(one) && !/worker/.test(one)))]);

  await page.getByRole('button', { name: 'Mettre le son' }).waitFor({ timeout: 30000 });
  check('coupé, le son n’est ni téléchargé ni créé', await audio() === 0 && await level() === null);
  await page.getByRole('button', { name: 'Mettre le son' }).click();
  check('pendant la croissance, un bouton le met et propose de le couper', await becomes('running') && await appears(page.getByRole('button', { name: 'Couper le son' }), 3000));
  await page.waitForFunction(() => window.__notes > 0, null, { timeout: 15000 });
  await page.waitForTimeout(1700); // le lieu s'installe
  const place = await heard();
  check('on entend le lieu, à un volume retenu', place > -50 && place < -15, `${place.toFixed(0)} dB au plus fort`);
  await page.evaluate(() => window.__hide(true));
  check('onglet caché : silence', await becomes('suspended'));
  await page.evaluate(() => window.__hide(false));
  check('onglet de retour : il reprend', await becomes('running'));

  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: 'Réglages' }).click({ timeout: 15000 });
  const box = page.getByLabel('Ambiance sonore');
  check('l’engrenage sait que le son est mis', await box.isChecked() && await page.getByLabel('Volume').inputValue() === '60');
  await page.getByLabel('Volume').fill('20');
  await page.waitForTimeout(500);
  const low = await heard();
  check('le volume baisse vraiment', low < place - 10, `${place.toFixed(0)} puis ${low.toFixed(0)} dB`);
  await box.uncheck();
  check('décoché, la carte son s’arrête', await becomes('suspended'));
  await box.check();
  check('recoché, elle repart', await becomes('running'));
  await page.keyboard.press('Escape');
  const before = await page.evaluate(() => window.__notes);
  await page.getByText('Projets', { exact: true }).click();
  await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
  await page.waitForURL('**/fleur/melodiscape*');
  check('ouvrir une fleur tinte', await page.waitForFunction((count) => window.__notes > count, before, { timeout: 3000 }).then(() => true, () => false));

  await page.reload();
  await page.waitForFunction(() => window.__world, null, { timeout: 30000 });
  check('au retour, le son attend un geste', await level() === null);
  await page.locator('h1').click();
  check('le premier geste le remet, au volume choisi', await becomes('running', 8000) && await page.evaluate(() => localStorage.getItem('world-tree.volume')) === '20');
  check('aucune erreur dans la console du son', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

/** L'arbre et la qualité choisis se lisent dans l'adresse, d'une page à l'autre, et l'ouvrir ailleurs rend la même vue. */
async function partage() {
  const { page, errors, set } = await arrive(880, 550);
  await page.getByRole('button', { name: 'Passer' }).click({ timeout: 30000 });
  await page.getByRole('button', { name: 'Réglages' }).click({ timeout: 10000 });
  const query = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(location.search)));
  check('sans choix, l’adresse ne dit pas l’arbre', !('version' in await query()));
  await set('version', 'bonsai');
  await page.waitForFunction(() => window.__world.stats().look === 'bonsai', null, { timeout: 30000 });
  check('choisir un arbre l’écrit dans l’adresse', (await query()).version === 'bonsai');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.getByRole('button', { name: 'Copier le lien' }).click();
  check('le bouton copie ce lien, et le dit', await appears(page.getByRole('button', { name: 'Lien copié' })) && await page.evaluate(async () => await navigator.clipboard.readText() === location.href));
  await page.keyboard.press('Escape');
  await page.getByText('Projets', { exact: true }).click();
  await page.getByRole('link', { name: 'Melodiscape', exact: true }).click();
  await page.waitForURL('**/fleur/melodiscape*');
  await page.waitForTimeout(300);
  const flower = await query();
  check('l’adresse d’une fleur les garde', flower.version === 'bonsai' && flower.qualite === 'performance', JSON.stringify(flower));
  const link = page.url();
  await page.goBack();
  await page.waitForFunction(() => location.pathname === '/');
  await page.waitForTimeout(300);
  check('le bouton Retour aussi', (await query()).version === 'bonsai' && await appears(page.locator('.home')));

  const friend = await (await browser.newContext({ viewport: { width: 480, height: 300 } })).newPage();
  await friend.goto(link);
  await friend.waitForFunction(() => window.__world?.stats().calls > 0, null, { timeout: 30000 });
  const seen = await friend.evaluate(() => ({ ...window.__world.stats(), kept: localStorage.getItem('world-tree.version') }));
  check('un autre visiteur voit le même arbre, la même qualité', seen.look === 'bonsai' && seen.tier === 'performance', `${seen.look}, ${seen.tier}`);
  check('sans que ses propres réglages changent', seen.kept === null);
  await friend.context().close();
  check('aucune erreur dans la console du partage', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

/** Survoler une fleur l'ouvre, écrit sa légende, et un clic mène à sa page. */
async function survol() {
  const { page, errors } = await arrive(1100, 620);
  await page.getByRole('button', { name: 'Passer' }).click({ timeout: 30000 });
  await page.getByRole('button', { name: 'Réglages' }).waitFor({ timeout: 10000 });
  check('des fleurs invitent d’elles-mêmes, à leur nom', await appears(page.locator('.tag'), 12000));
  // Sans carte graphique, une image dure longtemps : on demande où est la fleur, puis on y mène le curseur.
  await page.getByText('Projets', { exact: true }).click();
  await page.getByRole('link', { name: 'Melodiscape', exact: true }).hover();
  check('survoler son nom dans la liste la montre dans l’arbre', await appears(page.locator('.caption .title', { hasText: 'Melodiscape' })));
  const { x, y } = await page.locator('.ring').boundingBox();
  // De la liste à la fleur, la légende se referme puis se rouvre : on attend la seconde, sinon Échap répondrait à la première.
  await page.mouse.move(1090, 300);
  await page.locator('.caption .title', { hasText: 'Melodiscape' }).waitFor({ state: 'detached', timeout: 8000 });
  await page.mouse.move(x + 32, y + 28);
  check('survoler la fleur, même à côté, change le curseur et écrit sa légende', await appears(page.locator('.reach.pointing')) && await appears(page.locator('.caption .title', { hasText: 'Melodiscape' })));
  await page.keyboard.press('Escape');
  check('Échap la referme', await page.locator('.caption').waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false));
  await page.mouse.click(x + 24, y + 22);
  check('un clic ouvre sa page', await page.waitForURL('**/fleur/melodiscape*', { timeout: 8000 }).then(() => true, () => false));
  check('aucune erreur dans la console du survol', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

/** L'arbre en plein écran : une étape choisie pendant le film, la frise, la légende, puis le retour des textes. */
async function large() {
  const { page, errors } = await arrive(1100, 620);
  const main = page.locator('main');
  const panel = (title) => appears(page.locator('.wide .caption .title', { hasText: title }), 15000);
  // Pendant le film : il s'arrête, et l'on arrive devant la fleur sans que les textes reviennent.
  await page.locator('.film .years a[href="/fleur/madamonitor"]').click({ timeout: 60000 });
  check('une étape touchée pendant le film mène à sa fleur', await page.waitForURL('**/fleur/madamonitor*', { timeout: 15000 }).then(() => true, () => false));
  check('la légende s’ouvre une fois la caméra arrivée', await panel('Développeur .NET'));
  check('les textes restent effacés', !(await main.isVisible()));
  await page.locator('.wide .years a[href="/fleur/digidom"]').click();
  check('la frise mène d’une fleur à l’autre', await panel('Digidom') && page.url().includes('/fleur/digidom'));
  check('l’étape en cours est dite', await page.locator('.years [aria-current="step"]').getAttribute('aria-label') === '2019, Digidom');
  await page.goBack();
  check('le bouton Retour revient à la fleur d’avant', await panel('Développeur .NET') && page.url().includes('madamonitor'));
  await page.getByRole('button', { name: 'Lire la fiche' }).click();
  check('« Lire la fiche » ramène les textes, le clavier sur le titre', await main.isVisible() && await page.evaluate(() => document.activeElement?.tagName === 'H1'));
  await page.getByRole('button', { name: 'Voir l’arbre en plein écran' }).click();
  await panel('Développeur .NET');
  await page.getByRole('button', { name: 'Vue d’ensemble' }).click();
  await page.waitForFunction(() => location.pathname === '/');
  check('« Vue d’ensemble » garde le plein écran', !(await main.isVisible()) && await page.locator('.wide .years').isVisible());
  await page.locator('.wide .years a[href="/fleur/melodiscape"]').hover();
  check('survoler une étape allume sa fleur dans l’arbre', await appears(page.locator('.names .title', { hasText: 'Melodiscape' })));
  await page.evaluate(() => {
    window.__opened = 0;
    new MutationObserver((all) => { for (const { addedNodes } of all) for (const node of addedNodes) if (node.classList?.contains('caption')) window.__opened += 1; }).observe(document.querySelector('.wide:has(.years)'), { childList: true });
  });
  await page.locator('.wide .years a[href="/fleur/melodiscape"]').click();
  await panel('Melodiscape');
  check('depuis l’arbre, la légende ne s’ouvre qu’à l’arrivée', await page.evaluate(() => window.__opened) === 1);
  await page.getByRole('button', { name: 'Vue d’ensemble' }).click();
  await page.waitForFunction(() => location.pathname === '/');
  await page.getByRole('button', { name: 'Afficher les détails' }).click();
  check('« Afficher les détails » rend l’accueil', await main.isVisible() && await page.locator('.wide').count() === 0);
  check('aucune erreur dans la console du plein écran', errors.length === 0, errors.join(' | ').slice(0, 300));
  await page.context().close();
}

const jobs = Object.keys(PARTS).filter((name) => !wanted.length || wanted.includes(name));
await Promise.all([0, 1].map(async () => { while (jobs.length) await PARTS[jobs.shift()](); }));
await browser.close();
server?.close();
process.exit(failed ? 1 : 0);
