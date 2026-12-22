#!/usr/bin/env node
// Instala ng-crew (agentes de Claude Code para Angular) en un proyecto.
//
//   node install.mjs <ruta-del-proyecto> [--dry-run] [--force]
//
// No sobrescribe archivos que hayas modificado salvo con --force, y fusiona
// .mcp.json y .claude/settings.json con lo que ya tengas.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const self = fileURLToPath(import.meta.url);
const flags = new Set(process.argv.slice(2).filter((a) => a.startsWith('--')));
const target = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '.');
const dryRun = flags.has('--dry-run');
const unknown = [...flags].filter((f) => !['--dry-run', '--force'].includes(f));

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}
if (unknown.length) fail(`Opción desconocida: ${unknown.join(', ')}`);
if (!existsSync(join(target, 'angular.json'))) {
  fail(`No hay angular.json en ${target}. Para un proyecto nuevo, ejecuta antes "npx @angular/cli new <nombre>".`);
}

// En el gist los archivos van al final de este mismo script, línea a línea y
// legibles; en el repositorio se leen de template/, donde claude/ y mcp.json van
// sin punto para que no actúen como configuración activa de este repositorio.
const installedName = (name) => name.replace(/^(claude\/|mcp\.json$)/, '.$1');
function loadFiles() {
  const template = join(dirname(self), 'template');
  const files = new Map();
  if (existsSync(template)) {
    (function walk(dir) {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (name !== '.DS_Store') files.set(installedName(relative(template, path).split(sep).join('/')), readFileSync(path, 'utf8'));
      }
    })(template);
    return files;
  }
  let current = null;
  for (const line of readFileSync(self, 'utf8').split(/\r?\n/)) {
    if (line.startsWith('//@ ')) files.set((current = line.slice(4)), '');
    else if (current && line.startsWith('//|')) files.set(current, `${files.get(current)}${line.slice(3)}\n`);
  }
  return files;
}

function mergeSettings(mine, theirs) {
  const merged = structuredClone(mine);
  merged.permissions ??= {};
  for (const [kind, rules] of Object.entries(theirs.permissions)) {
    merged.permissions[kind] = [...new Set([...(merged.permissions[kind] ?? []), ...rules])];
  }
  merged.hooks ??= {};
  for (const [event, groups] of Object.entries(theirs.hooks)) {
    // Quita solo la versión anterior de nuestro hook para no duplicarlo.
    const others = (merged.hooks[event] ?? []).filter((group) => !JSON.stringify(group).includes('hooks/ng-guard.mjs'));
    merged.hooks[event] = [...others, ...groups];
  }
  return merged;
}

const mergers = {
  '.mcp.json': (mine, theirs) => ({ ...mine, mcpServers: { ...mine.mcpServers, ...theirs.mcpServers } }),
  '.claude/settings.json': mergeSettings,
};

const files = loadFiles();
if (files.size === 0) fail('No se encontraron los archivos a instalar.');

// Se calcula todo antes de escribir: si algo falla, el proyecto queda intacto.
const plan = [];
for (const [name, content] of files) {
  const path = join(target, name);
  if (!existsSync(path)) {
    plan.push({ name, path, content, action: 'crear' });
    continue;
  }
  const current = readFileSync(path, 'utf8');
  if (mergers[name]) {
    let mine;
    try {
      mine = JSON.parse(current);
    } catch {
      fail(`${name} no es JSON válido (¿tiene comentarios?). Corrígelo y repite; no se ha cambiado nada.`);
    }
    const next = mergers[name](mine, JSON.parse(content));
    const same = JSON.stringify(next) === JSON.stringify(mine);
    plan.push({ name, path, content: `${JSON.stringify(next, null, 2)}\n`, action: same ? 'igual' : 'fusionar' });
  } else if (current === content) plan.push({ name, action: 'igual' });
  else plan.push({ name, path, content, action: flags.has('--force') ? 'reemplazar' : 'omitir' });
}

for (const { name, path, content, action } of plan) {
  console.log(`${action.padEnd(10)} ${name}`);
  if (dryRun || action === 'igual' || action === 'omitir') continue;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

if (plan.some((p) => p.action === 'omitir')) {
  console.log('\nHay archivos distintos a los de ng-crew que no se han tocado. Usa --force para reemplazarlos.');
}
console.log(
  dryRun
    ? '\nSimulación: no se ha escrito nada.'
    : `\nListo. Ahora:\n  cd ${target}\n  claude\n  /mcp        aprueba y comprueba "angular-cli"\n  /ng init    detecta o propone la arquitectura`,
);
