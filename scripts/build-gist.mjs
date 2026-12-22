// Genera gist/ng-crew.mjs: instalador + todos los archivos en un único script legible.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const template = join(root, 'template');
const parts = [readFileSync(join(root, 'install.mjs'), 'utf8').replaceAll('install.mjs', 'ng-crew.mjs').trimEnd(), ''];
(function walk(dir) {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name !== '.DS_Store') {
      parts.push('', `//@ ${relative(template, path).split(sep).join('/').replace(/^(claude\/|mcp\.json$)/, '.$1')}`);
      const lines = readFileSync(path, 'utf8').replace(/\n$/, '').split('\n');
      parts.push(...lines.map((line) => `//|${line}`));
    }
  }
})(template);
mkdirSync(join(root, 'gist'), { recursive: true });
writeFileSync(join(root, 'gist/ng-crew.mjs'), `${parts.join('\n')}\n`);
