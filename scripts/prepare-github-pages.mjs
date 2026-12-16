import { cpSync, mkdirSync, rmSync, copyFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const source = resolve('dist/github');
const target = resolve('docs');

if (!existsSync(resolve(source, 'index.html'))) {
  console.error('dist/github/index.html is missing. Run the Vite GitHub Pages build first.');
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(source, target, { recursive: true });

// GitHub Pages serves 404.html for client-side routes such as /nexo-wave/info.
copyFileSync(resolve(target, 'index.html'), resolve(target, '404.html'));
writeFileSync(resolve(target, '.nojekyll'), '');

console.log('GitHub Pages files copied to docs/.');
