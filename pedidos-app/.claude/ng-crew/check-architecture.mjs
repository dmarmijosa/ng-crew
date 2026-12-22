#!/usr/bin/env node
// Comprueba que los imports respetan las capas de docs/architecture/blueprint.json.
//
//   node .claude/ng-crew/check-architecture.mjs                    falla si hay infracciones nuevas
//   node .claude/ng-crew/check-architecture.mjs --update-baseline  acepta las actuales como deuda conocida
//   node .claude/ng-crew/check-architecture.mjs --json             salida para herramientas
//
// Códigos de salida: 0 correcto, 1 infracciones nuevas, 2 configuración inválida.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, relative, resolve, sep } from 'node:path';

const cwd = process.cwd();
const blueprintPath = join(cwd, 'docs/architecture/blueprint.json');
const baselinePath = join(cwd, 'docs/architecture/baseline.json');
const args = new Set(process.argv.slice(2));
const posix = (path) => path.split(sep).join('/');

function fail(message) {
  console.error(`[ng-crew] ${message}`);
  process.exit(2);
}
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(`No se pudo leer ${posix(relative(cwd, path))}: ${error.message}`);
  }
}

if (!existsSync(blueprintPath)) {
  fail('Falta docs/architecture/blueprint.json. Ejecuta "/ng init" primero.');
}
let ts;
try {
  ts = createRequire(join(cwd, 'package.json'))('typescript');
} catch {
  fail('No se encuentra "typescript" en el proyecto. Instala las dependencias primero.');
}
if (typeof ts.preProcessFile !== 'function') {
  fail('La versión de TypeScript del proyecto no expone la API necesaria (preProcessFile).');
}

const blueprint = readJson(blueprintPath);
if (!Array.isArray(blueprint.layers) || blueprint.layers.length === 0) {
  fail('blueprint.json necesita al menos una entrada en "layers".');
}
const names = new Set(blueprint.layers.map((layer) => layer.name));
if (names.size !== blueprint.layers.length) fail('Hay capas con el nombre repetido.');
const layers = blueprint.layers.map((layer) => {
  if (!layer.name || !layer.path) fail('Cada capa necesita "name" y "path".');
  for (const target of layer.canImport ?? []) {
    if (!names.has(target)) fail(`La capa "${layer.name}" permite "${target}", que no existe.`);
  }
  const segments = layer.path.replace(/^\.\//, '').replace(/\/+$/, '').split('/');
  if (segments.some((s) => s.includes('*') && s !== '*')) {
    fail(`Ruta no admitida: "${layer.path}". "*" solo puede ocupar una carpeta entera.`);
  }
  return { ...layer, segments, canImport: new Set(layer.canImport ?? []) };
});

// La capa más específica gana. "*" captura una carpeta y define la "slice".
function classify(file) {
  const parts = file.split('/');
  let best = null;
  for (const layer of layers) {
    const { segments } = layer;
    if (parts.length <= segments.length) continue;
    if (!segments.every((s, i) => s === '*' || s === parts[i])) continue;
    if (best && best.layer.segments.length >= segments.length) continue;
    const star = segments.lastIndexOf('*');
    best = {
      layer,
      scope: segments.slice(0, star + 1).join('/'),
      slice: star < 0 ? null : parts.slice(0, star + 1).join('/'),
    };
  }
  return best;
}

function violation(from, to) {
  const crossesSlice =
    from.layer.isolated && to.layer.isolated && from.slice && from.scope === to.scope && from.slice !== to.slice;
  if (crossesSlice) return `"${from.slice}" no puede depender de "${to.slice}"`;
  if (from.layer.name !== to.layer.name && !from.layer.canImport.has(to.layer.name)) {
    return `la capa "${from.layer.name}" no puede importar de "${to.layer.name}"`;
  }
  return null;
}

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (/\.ts$/.test(entry.name) && !/\.(d|spec|test|stories)\.ts$/.test(entry.name)) out.push(path);
  }
  return out;
}

const configPath = ['tsconfig.json', 'tsconfig.base.json'].map((f) => join(cwd, f)).find(existsSync);
let options = {};
if (configPath) {
  const { config, error } = ts.readConfigFile(configPath, ts.sys.readFile);
  if (error) fail(`tsconfig inválido: ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`);
  const host = { ...ts.sys, readDirectory: () => [] };
  options = ts.parseJsonConfigFileContent(config, host, cwd).options;
}
const aliases = Object.keys(options.paths ?? {}).map((key) => key.split('*')[0]);
const cache = ts.createModuleResolutionCache(cwd, (f) => f, options);
const mayBeLocal = (specifier) =>
  specifier.startsWith('.') || Boolean(options.baseUrl) || aliases.some((prefix) => specifier.startsWith(prefix));

const roots = new Set(
  layers.map(({ segments }) => {
    const star = segments.indexOf('*');
    return (star < 0 ? segments : segments.slice(0, star)).join('/');
  }),
);
const files = [...new Set([...roots].flatMap((root) => walk(resolve(cwd, root))))].sort();
if (files.length === 0) fail('Ningún archivo coincide con las rutas de las capas. Revisa blueprint.json.');

const found = new Map();
const unclassified = [];
for (const file of files) {
  const name = posix(relative(cwd, file));
  const from = classify(name);
  if (!from) {
    unclassified.push(name);
    continue;
  }
  const { importedFiles } = ts.preProcessFile(readFileSync(file, 'utf8'), true, true);
  for (const { fileName: specifier } of importedFiles) {
    if (!mayBeLocal(specifier)) continue;
    const target = ts.resolveModuleName(specifier, file, options, ts.sys, cache).resolvedModule;
    if (!target || target.isExternalLibraryImport) continue;
    const targetName = posix(relative(cwd, target.resolvedFileName));
    const to = classify(targetName);
    const reason = to && violation(from, to);
    if (reason) found.set(`${name} -> ${targetName}`, reason);
  }
}

if (args.has('--update-baseline')) {
  writeFileSync(baselinePath, `${JSON.stringify({ knownViolations: [...found.keys()].sort() }, null, 2)}\n`);
  console.log(`Deuda registrada en docs/architecture/baseline.json: ${found.size}`);
  process.exit(0);
}

const known = new Set(existsSync(baselinePath) ? readJson(baselinePath).knownViolations : []);
const fresh = [...found].filter(([key]) => !known.has(key)).map(([key, reason]) => ({ import: key, reason }));
const fixed = [...known].filter((key) => !found.has(key));

if (args.has('--json')) {
  console.log(JSON.stringify({ files: files.length, new: fresh, known: found.size - fresh.length, fixed, unclassified }, null, 2));
} else {
  for (const item of fresh) console.log(`✖ ${item.import}\n    ${item.reason}`);
  console.log(
    `${files.length} archivos · ${fresh.length} infracciones nuevas · ${found.size - fresh.length} conocidas · ${fixed.length} ya resueltas`,
  );
  if (fixed.length) console.log('Hay deuda resuelta: usa --update-baseline para retirarla de la lista.');
  if (unclassified.length) console.log(`Sin capa asignada: ${unclassified.length} (p. ej. ${unclassified[0]})`);
}
process.exit(fresh.length ? 1 : 0);
