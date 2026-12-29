// Petit serveur statique (avec brotli) pour regarder le site produit : node scripts/serve.mjs [dossier] [port]
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Les en-têtes de l'hébergeur, lus dans vercel.json : un contrôle local voit la même politique de sécurité que le site en ligne.
const RULES = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers.map(({ source, headers }) => ({ source: new RegExp(`^${source}$`), headers }));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };

export function serve(folder, port) {
  const root = resolve(folder);
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname));
    let file = join(root, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    const found = file.startsWith(root) && existsSync(file);
    if (!found) file = join(root, '404.html');
    const headers = { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' };
    for (const rule of RULES) if (rule.source.test(path)) for (const { key, value } of rule.headers) headers[key.toLowerCase()] = value;
    if (request.headers['accept-encoding']?.includes('br') && existsSync(`${file}.br`)) {
      file += '.br';
      headers['content-encoding'] = 'br';
    }
    response.writeHead(found ? 200 : 404, headers);
    createReadStream(file).on('error', () => response.end()).pipe(response);
  });
  return new Promise((done) => { server.listen(port, '127.0.0.1', () => done(server)); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[3] ?? 4173);
  await serve(process.argv[2] ?? '.output/public', port);
  console.log(`http://127.0.0.1:${port}`);
}
