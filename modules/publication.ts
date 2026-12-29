import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineNuxtModule } from 'nuxt/kit';
import { inLang } from '../app/data/lang';
import { SITE } from '../app/data/site';

/**
 * Ce que la génération ajoute au site : la politique de sécurité de chaque page, le plan du site, `robots.txt` et les licences.
 * Les autres en-têtes sont dans `vercel.json`.
 */

/** Scripts écrits dans la page : le navigateur n'exécute que ceux dont l'empreinte est annoncée. Les blocs de données n'en ont pas besoin. */
function fingerprints(html: string): string[] {
  const found: string[] = [];
  for (const [, attributes = '', body = ''] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\bsrc=/.test(attributes) || /type="application\/(ld\+)?json"/.test(attributes) || !body) continue;
    found.push(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  }
  return [...new Set(found)];
}

/**
 * `wasm-unsafe-eval` : le décodeur Meshopt. `blob:` et `data:` : les images que three tire des modèles.
 * Styles : Vue en écrit sur les éléments, et le CSS est dans la page (D42).
 * Écrite dans la page, car les empreintes changent à chaque génération ; `frame-ancestors`, lui, n'y a pas d'effet et reste dans `vercel.json`.
 */
const policy = (html: string): string => [
  `default-src 'self'`,
  `script-src 'self' 'wasm-unsafe-eval' ${fingerprints(html).join(' ')}`,
  `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data: blob:`,
  `connect-src 'self' data: blob:`,
  `worker-src 'self' blob:`,
  `object-src 'none'`,
  `base-uri 'none'`,
  `form-action 'none'`,
].join('; ');

function sitemap(pages: readonly string[]): string {
  const links = (page: string): string => (['fr', 'en'] as const).map((lang) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}${inLang(lang, page)}"/>`).join('');
  const entries = pages.flatMap((page) => (['fr', 'en'] as const).map((lang) => `  <url><loc>${SITE}${inLang(lang, page)}</loc>${links(page)}</url>`));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

/** Le texte de licence de chaque paquet réellement présent dans les fichiers servis : MIT et OFL demandent qu'il les accompagne. */
function licences(folders: ReadonlySet<string>): string {
  const texts = new Map<string, string>();
  const silent: string[] = [];
  for (const folder of [...folders].sort()) {
    const { name, version, license } = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { name: string; version: string; license?: string };
    const file = readdirSync(folder).find((entry) => /^(licen[cs]e|copying)(\.(md|txt))?$/i.test(entry));
    if (!file) silent.push(`${name} ${version} : ${license ?? 'licence non précisée'}`);
    else texts.set(name, `${name} ${version} (${license ?? 'voir le texte'})\n\n${readFileSync(join(folder, file), 'utf8').trim()}`);
  }
  if (!texts.has('three') || !texts.has('meshoptimizer') || ![...texts.keys()].some((name) => name.startsWith('@fontsource'))) throw new Error('Licences : three, meshoptimizer ou les polices manquent, le relevé des paquets ne voit plus tout.');
  const rule = `\n\n${'-'.repeat(72)}\n\n`;
  return `Polices et bibliothèques servies avec ce site, et leurs licences.\nFonts and libraries served with this site, and their licences.${rule}${[...texts.values()].join(rule)}${silent.length ? `${rule}Sans fichier de licence dans leur paquet :\n${silent.join('\n')}` : ''}\n`;
}

export default defineNuxtModule<{ pages: string[] }>({
  meta: { name: 'publication', configKey: 'publication' },
  defaults: { pages: [] },
  setup({ pages }, nuxt) {
    if (nuxt.options.dev) return;
    const packages = new Set<string>();
    const note = (id: string): void => {
      const at = id.replace(/^\0/, '').replace(/\?.*$/, '');
      const folder = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(at)?.[1];
      if (folder && existsSync(join(folder, 'package.json'))) packages.add(folder);
      // three livre le décodeur Meshopt sans sa licence : elle vient du paquet d'origine, présent pour nos outils.
      if (at.includes('/meshopt_decoder')) packages.add(join(nuxt.options.rootDir, 'node_modules/meshoptimizer'));
    };
    nuxt.hook('vite:extendConfig', (config, { isClient }) => {
      if (!isClient) return;
      (config.plugins as unknown[]).push({
        name: 'licences',
        // Les polices n'arrivent que par le CSS : elles ne sont dans aucun morceau de JavaScript.
        transform(_code: string, id: string) { if (id.includes('/@fontsource')) note(id); },
        generateBundle(_options: unknown, bundle: Record<string, { type: string; modules?: Record<string, { renderedLength: number }> }>) {
          for (const chunk of Object.values(bundle)) {
            for (const [id, { renderedLength }] of Object.entries(chunk.modules ?? {})) if (renderedLength > 0) note(id);
          }
        },
      });
    });
    nuxt.hook('nitro:init', (nitro) => {
      nitro.hooks.hook('prerender:generate', (route) => {
        if (!route.contents || !route.fileName?.endsWith('.html')) return;
        if (!route.contents.includes('<meta charset="utf-8">')) throw new Error(`Politique de sécurité : en-tête inattendu dans ${route.route}`);
        // Avant tout script : une politique ne vaut que pour ce qui la suit.
        route.contents = route.contents.replace('<meta charset="utf-8">', `<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy(route.contents)}">`);
      });
      nitro.hooks.hook('prerender:done', () => {
        const write = (name: string, text: string): void => writeFileSync(join(nitro.options.output.publicDir, name), text);
        write('sitemap.xml', sitemap(pages));
        write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
        write('licences.txt', licences(packages));
      });
    });
  },
});
