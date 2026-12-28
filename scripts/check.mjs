// Tout ce qui doit passer avant de livrer. Les contrôles indépendants tournent ensemble, puis le site produit est pesé.
import { spawn } from 'node:child_process';

const run = (name, command) => new Promise((done) => {
  const started = Date.now();
  const child = spawn(command, { shell: true });
  let output = '';
  child.stdout.on('data', (data) => { output += data; });
  child.stderr.on('data', (data) => { output += data; });
  child.on('close', (code) => {
    console.log(`${code ? 'ÉCHEC' : 'ok   '} ${name.padEnd(10)} ${((Date.now() - started) / 1000).toFixed(1)} s`);
    if (code) console.log(output);
    done(code === 0);
  });
});

const quick = await Promise.all([run('types', 'pnpm typecheck'), run('lint', 'pnpm lint'), run('tests', 'pnpm test')]);
const built = quick.every(Boolean) && (await run('site', 'pnpm build')) && (await run('poids', 'pnpm check:bundle'));
process.exit(built ? 0 : 1);
