// Lance un Chromium avec le vrai GPU (Vulkan) quand il est là ; partagé par look.mjs et capture-projects.mjs.
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

function findBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const cache = join(homedir(), '.cache/ms-playwright');
  const candidates = existsSync(cache)
    ? readdirSync(cache).sort().reverse().flatMap((dir) => [
        join(cache, dir, 'chrome-headless-shell-linux64/chrome-headless-shell'),
        join(cache, dir, 'chrome-linux64/chrome'),
      ])
    : [];
  const found = candidates.find((file) => existsSync(file));
  if (!found) throw new Error('Aucun Chromium trouvé : lancez « npx playwright install chromium » ou définissez CHROME_PATH.');
  return found;
}

/** `gpu: false` force le rendu logiciel (SwiftShader), utile pour vérifier le palier « performance ». */
export function launch({ gpu = true } = {}) {
  const args = gpu
    ? ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist']
    : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  // Sans haut-parleur, l'horloge du son avance quand même ; avec celui de la machine, elle peut rester figée, et les contrôles s'entendraient.
  return chromium.launch({ executablePath: findBrowser(), args: [...args, '--disable-audio-output'] });
}

/** Encode un PNG en WebP dans la page elle-même : aucune dépendance native à installer. */
export async function toWebp(browser, png, { width, quality = 0.82 }) {
  const page = await browser.newPage();
  try {
    const base64 = await page.evaluate(async ({ data, width, quality }) => {
      const blob = await (await fetch(`data:image/png;base64,${data}`)).blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = Math.round((bitmap.height / bitmap.width) * width);
      const context = canvas.getContext('2d');
      context.imageSmoothingQuality = 'high';
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', quality).split(',')[1];
    }, { data: png.toString('base64'), width, quality });
    return Buffer.from(base64, 'base64');
  } finally {
    await page.close();
  }
}

/** Exécute `before` dans le worker du décor avant son premier script. `addInitScript` ne touche que la page. */
export const inWorker = (target, before) => target.route('**/world.worker*.js', async (route) => {
  const answer = await route.fetch();
  await route.fulfill({ response: answer, headers: { 'content-type': 'text/javascript' }, body: `(${before})();\n${await answer.text()}` });
});

/** Un navigateur qui ne sait pas ouvrir la 3D, ni dans la page ni dans le worker. */
export const withoutWebgl = async (context) => {
  await context.addInitScript(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  await inWorker(context, () => { OffscreenCanvas.prototype.getContext = () => null; });
};
