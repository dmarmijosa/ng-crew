#!/usr/bin/env node
// Inventario de estilos del proyecto: librerías, tokens, colores, tamaños, breakpoints y deuda.
//
//   node .claude/ng-crew/style-inventory.mjs                      resumen
//   node .claude/ng-crew/style-inventory.mjs --json               todos los datos
//   node .claude/ng-crew/style-inventory.mjs --contrast #333 #fff contraste WCAG de dos colores
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const cwd = process.cwd();
const args = process.argv.slice(2);

const toRgb = (hex) => {
  const full = hex.length < 6 ? [...hex].map((c) => c + c).join('') : hex;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
};
if (args[0] === '--contrast') {
  const colors = args.slice(1, 3).map((c) => /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(c)?.[1]);
  if (colors.length < 2 || colors.some((c) => !c)) {
    console.error('Uso: --contrast #rrggbb #rrggbb (sin transparencia)');
    process.exit(2);
  }
  const [a, b] = colors
    .map((hex) => toRgb(hex).map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .map(([r, g, bl]) => 0.2126 * r + 0.7152 * g + 0.0722 * bl);
  const ratio = Math.floor(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100;
  const mark = (min) => (ratio >= min ? 'cumple' : 'NO cumple');
  console.log(`${ratio}:1 · texto normal AA (4.5) ${mark(4.5)} · texto grande e interfaz AA (3) ${mark(3)} · AAA (7) ${mark(7)}`);
  process.exit(0);
}

const SKIP = new Set(['node_modules', 'dist', 'coverage', 'out-tsc', 'tmp']);
function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.startsWith('.')) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, out);
    else if (/\.(css|scss|sass|less|html|ts)$/.test(entry.name) && !/\.(spec|test|d)\.ts$/.test(entry.name)) out.push(path);
  }
  return out;
}

const pkg = existsSync(join(cwd, 'package.json')) ? JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8')) : {};
const deps = { ...pkg.dependencies, ...pkg.devDependencies };
const KNOWN =
  /^(@angular\/(material|cdk|aria)|primeng|@primeng\/|@primeuix\/|primeflex|primeicons|tailwindcss|@tailwindcss\/|daisyui|bootstrap|@ng-bootstrap\/|ngx-bootstrap|ng-zorro-antd|@ionic\/angular|@taiga-ui\/|@clr\/|@spartan-ng\/|@carbon\/|carbon-components|bulma|@ng-icons\/|@fortawesome\/|lucide-angular|@lucide\/)/;
const libraries = Object.fromEntries(Object.entries(deps).filter(([name]) => KNOWN.test(name)));

const count = () => new Map();
const add = (map, key, file) => {
  const item = map.get(key) ?? { value: key, uses: 0, files: new Set() };
  item.uses++;
  item.files.add(file);
  map.set(key, item);
};
const sorted = (map) =>
  [...map.values()].sort((a, b) => b.uses - a.uses || a.value.localeCompare(b.value)).map((i) => ({ ...i, files: [...i.files] }));

const COLOR = /#[\da-f]{8}\b|#[\da-f]{6}\b|#[\da-f]{3,4}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?:[^()]|\([^()]*\))*\)|(?<![\w-])(?:white|black|gray|grey|red|green|blue|orange|yellow)(?![\w-])/gi;
const normal = (color) => {
  const c = color.toLowerCase().replace(/\s+/g, ' ');
  return /^#[\da-f]{3,4}$/.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c;
};
const literal = count();
const tokenColors = count();
const sizes = { fontSize: count(), spacing: count(), radius: count() };
const queries = count();
const debt = { important: count(), ngDeep: count(), inlineStyle: count(), arbitraryTailwind: count() };
const defined = new Set();
const used = new Map();

function readCss(css, file) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
  for (const [, q] of clean.matchAll(/@(?:media|container)\s+([^{;]+)/g)) add(queries, q.trim().replace(/\s+/g, ' '), file);
  for (const _ of clean.matchAll(/::ng-deep/g)) add(debt.ngDeep, file, file);
  for (const _ of clean.matchAll(/!important/g)) add(debt.important, file, file);
  for (const [, name, fallback] of clean.matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) if (!fallback) used.set(name, file);
  for (const [, name] of clean.matchAll(/@property\s+(--[\w-]+)/g)) defined.add(name);
  // Declaraciones: "prop: valor" tras inicio, "{", ";" o "}" (vale también para sass sin llaves).
  for (const [, prop, value] of clean.matchAll(/(?:^|[{;}\n])\s*([$@]?[\w-]+)\s*:\s*([^;{}\n]+(?:\n\s+[^;:{}\n]+)*)(?=[;}\n]|$)/g)) {
    const isToken = prop.startsWith('--') || /^[$@]/.test(prop);
    if (prop.startsWith('--')) defined.add(prop);
    for (const [color] of value.replace(/url\([^)]*\)/g, '').matchAll(COLOR)) add(isToken ? tokenColors : literal, normal(color), file);
    if (isToken) continue;
    const lengths = value.match(/-?[\d.]+(?:px|rem|em)\b/g) ?? [];
    if (prop === 'font-size') lengths.forEach((l) => add(sizes.fontSize, l, file));
    if (/^(margin|padding|gap|row-gap|column-gap)/.test(prop)) lengths.forEach((l) => add(sizes.spacing, l, file));
    if (/radius$/.test(prop)) lengths.forEach((l) => add(sizes.radius, l, file));
  }
}
function readTemplate(html, file) {
  for (const [, , css] of html.matchAll(/\sstyle=(["'])(.*?)\1/gs)) {
    add(debt.inlineStyle, file, file);
    readCss(css, file);
  }
  for (const [value] of html.matchAll(/(?<=[\s"'`:])[\w-]+-\[[^\]\s]+\]/g)) {
    add(debt.arbitraryTailwind, value, file);
    for (const [color] of value.matchAll(COLOR)) add(literal, normal(color), file);
  }
}

const files = ['src', 'projects', 'apps', 'libs'].flatMap((dir) => walk(join(cwd, dir)));
for (const path of files) {
  const file = relative(cwd, path).split(sep).join('/');
  const text = readFileSync(path, 'utf8');
  if (path.endsWith('.html')) readTemplate(text, file);
  else if (!path.endsWith('.ts')) readCss(text, file);
  else if (/@Component\s*\(/.test(text)) {
    for (const [, css] of text.matchAll(/\bstyles\s*:\s*\[?\s*`([\s\S]*?)`/g)) readCss(css, file);
    for (const [, html] of text.matchAll(/\btemplate\s*:\s*`([\s\S]*?)`/g)) readTemplate(html, file);
  }
}

// Colores casi iguales: suelen ser el mismo color escrito dos veces.
const hexes = [...new Set([...literal.keys(), ...tokenColors.keys()])].filter((c) => /^#[\da-f]{6}$/.test(c));
const nearDuplicates = hexes.flatMap((a, i) =>
  hexes.slice(i + 1).flatMap((b) => {
    const [x, y] = [toRgb(a.slice(1)), toRgb(b.slice(1))];
    return Math.hypot(...x.map((v, k) => v - y[k])) <= 12 ? [[a, b]] : [];
  }),
);
// Las variables de una librería (p. ej. --mat-sys-*) las define ella, no el proyecto.
const undefinedVariables = [...used].filter(([name]) => !defined.has(name)).map(([name, file]) => ({ name, file }));

const result = {
  libraries,
  files: files.length,
  tokens: [...defined].sort(),
  colors: { literal: sorted(literal), inTokens: sorted(tokenColors), nearDuplicates },
  fontSizes: sorted(sizes.fontSize),
  spacing: sorted(sizes.spacing),
  radii: sorted(sizes.radius),
  queries: sorted(queries),
  debt: Object.fromEntries(Object.entries(debt).map(([k, v]) => [k, sorted(v)])),
  undefinedVariables,
};
if (args.includes('--json')) console.log(JSON.stringify(result, null, 2));
else {
  const top = (list, n = 12) =>
    list.length ? list.slice(0, n).map((i) => `${i.value} ×${i.uses}`).join(', ') + (list.length > n ? ` … (+${list.length - n})` : '') : 'ninguno';
  const total = (list) => list.reduce((sum, i) => sum + i.uses, 0);
  console.log(`Librerías: ${Object.entries(libraries).map(([n, v]) => `${n}@${v}`).join(', ') || 'ninguna conocida'}
Archivos revisados: ${files.length}
Tokens CSS definidos: ${result.tokens.length}
Colores en tokens: ${top(result.colors.inTokens)}
Colores escritos a mano: ${top(result.colors.literal)}
Casi duplicados: ${nearDuplicates.map((p) => p.join(' ≈ ')).join(', ') || 'ninguno'}
Tamaños de letra: ${top(result.fontSizes)}
Espaciados: ${top(result.spacing)}
Radios: ${top(result.radii)}
Media/container queries: ${top(result.queries)}
!important: ${total(result.debt.important)} · ::ng-deep: ${total(result.debt.ngDeep)} · style="" en línea: ${total(result.debt.inlineStyle)} · Tailwind arbitrario: ${total(result.debt.arbitraryTailwind)}
Variables sin definición propia: ${undefinedVariables.map((v) => v.name).slice(0, 12).join(', ') || 'ninguna'}`);
}
