#!/usr/bin/env node
// Abre la aplicación con Playwright y comprueba, en cada ruta, ancho y tema de
// docs/design/design.json: desbordes, accesibilidad (axe, WCAG 2.2 AA), foco
// visible y errores de consola. Guarda una captura de cada combinación.
//
//   node .claude/ng-crew/check-ui.mjs                    arranca "ng serve", comprueba y lo cierra
//   node .claude/ng-crew/check-ui.mjs --url http://localhost:4200   usa un servidor ya abierto
//   node .claude/ng-crew/check-ui.mjs --route /orders    solo esa ruta
//   node .claude/ng-crew/check-ui.mjs --update-baseline  acepta los fallos actuales como deuda conocida
//   node .claude/ng-crew/check-ui.mjs --json             salida para herramientas
//
// Códigos de salida: 0 correcto, 1 fallos nuevos, 2 no se pudo comprobar.
// Si el proyecto no tiene playwright y axe-core, los usa con npx sin instalarlos en él.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { delimiter, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const cwd = process.cwd();
const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const option = (flag) => (has(flag) ? args[args.indexOf(flag) + 1] : undefined);
const configPath = join(cwd, 'docs/design/design.json');
const baselinePath = join(cwd, 'docs/design/ui-baseline.json');
const outDir = join(cwd, 'node_modules/.cache/ng-crew/ui');

let server;
function fail(message) {
  server?.kill();
  console.error(`[ng-crew] ${message}`);
  process.exit(2);
}
function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return fail(`No se pudo leer ${relative(cwd, path)}: ${error.message}`);
  }
}

if (!existsSync(configPath)) fail('Falta docs/design/design.json. Ejecuta "/ng design init" primero.');
const config = readJson(configPath);
const routes = option('--route') ? [option('--route')] : config.routes;
if (!Array.isArray(routes) || !routes.length || routes.some((r) => typeof r !== 'string' || !/^\/(?!\/)/.test(r))) {
  fail('"routes" debe ser una lista de rutas que empiecen por "/".');
}
const widths = config.viewports ?? [320, 640, 768, 1280];
if (!Array.isArray(widths) || !widths.length || widths.some((w) => !Number.isInteger(w) || w < 240 || w > 3840)) {
  fail('"viewports" debe ser una lista de anchos en píxeles.');
}
const themes = config.themes ?? [{ name: 'light', colorScheme: 'light' }];
const ignored = config.ignore ?? [];
if (ignored.some((i) => !i.rule || !i.reason)) fail('Cada entrada de "ignore" necesita "rule" y "reason".');

const givenUrl = option('--url');
if (givenUrl && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\/?$/.test(givenUrl)) {
  fail('--url solo admite un servidor local, como http://localhost:4200.');
}

// Primero las dependencias del proyecto; si no, las que npx deja en el PATH.
function load(names) {
  const npx = (process.env.PATH ?? '').split(delimiter).filter((p) => /[\\/]_npx[\\/].*node_modules[\\/]\.bin$/.test(p));
  for (const base of [join(cwd, 'package.json'), ...npx.map((p) => join(p, '../index.js'))]) {
    for (const name of names) {
      try {
        return createRequire(base)(name);
      } catch {}
    }
  }
}
const playwright = load(['playwright', '@playwright/test', 'playwright-core']);
const axe = load(['axe-core']);
if (!playwright || !axe) {
  if (process.env.NG_CREW_UI_CHILD) fail('npx no pudo proporcionar playwright y axe-core. ¿Hay conexión con npm?');
  const windows = process.platform === 'win32';
  const quote = (s) => (windows ? `"${s}"` : s);
  const child = spawnSync(
    windows ? 'npx.cmd' : 'npx',
    ['-y', '-p', 'playwright@1', '-p', 'axe-core@4', 'node', quote(fileURLToPath(import.meta.url)), ...args.map(quote)],
    { cwd, stdio: 'inherit', shell: windows, env: { ...process.env, NG_CREW_UI_CHILD: '1' } },
  );
  process.exit(child.status ?? 2);
}

async function launch() {
  const errors = [];
  for (const channel of [undefined, 'chrome', 'msedge']) {
    try {
      return await playwright.chromium.launch({ channel });
    } catch (error) {
      errors.push(error.message.split('\n')[0]);
    }
  }
  return fail(`No hay navegador disponible. Instala uno con "npx playwright@1 install chromium".\n${errors.join('\n')}`);
}

async function serve() {
  const ng = join(cwd, 'node_modules/@angular/cli/bin/ng.js');
  if (!existsSync(ng)) fail('No se encuentra la CLI de Angular. Instala las dependencias o usa --url.');
  const port = await new Promise((done) => {
    const probe = createServer().listen(0, '127.0.0.1', () => {
      const { port } = probe.address();
      probe.close(() => done(port));
    });
  });
  const project = config.project ? [config.project] : [];
  server = spawn(process.execPath, [ng, 'serve', ...project, '--port', port, '--host', '127.0.0.1', '--live-reload=false'], {
    cwd,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, NG_CLI_ANALYTICS: 'false' },
  });
  let log = '';
  for (const stream of [server.stdout, server.stderr]) stream.on('data', (d) => (log = (log + d).slice(-3000)));
  const url = `http://127.0.0.1:${port}`;
  const limit = Date.now() + 150_000;
  while (Date.now() < limit) {
    if (server.exitCode !== null) fail(`"ng serve" terminó antes de tiempo:\n${log}`);
    try {
      if ((await fetch(url)).ok) return url;
    } catch {}
    await new Promise((done) => setTimeout(done, 400));
  }
  return fail(`"ng serve" no respondió a tiempo:\n${log}`);
}

// --- Funciones que se ejecutan dentro de la página ---
function findOverflow() {
  const width = document.documentElement.clientWidth;
  if (document.documentElement.scrollWidth <= width + 1) return [];
  const name = (el) => {
    const classes = [...el.classList].filter((c) => !/^ng-/.test(c)).slice(0, 2);
    return el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + classes.map((c) => `.${c}`).join('');
  };
  const scrolls = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX)) return true;
    }
    return false;
  };
  const wide = [...document.body.querySelectorAll('*')].filter(
    (el) => el.getBoundingClientRect().right > width + 1 && el.getBoundingClientRect().width > 0 && !scrolls(el),
  );
  // Solo los más internos: sus contenedores se desbordan por ellos.
  const inner = wide.filter((el) => !wide.some((other) => other !== el && el.contains(other))).slice(0, 5);
  const describe = (el) => `${el.parentElement && el.parentElement !== document.body ? `${name(el.parentElement)} > ` : ''}${name(el)}`;
  return inner.length ? [...new Set(inner.map(describe))] : ['document'];
}
async function runAxe() {
  const { violations } = await window.axe.run(document, {
    runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
    rules: { 'target-size': { enabled: true } },
    resultTypes: ['violations'],
  });
  return violations.flatMap((v) =>
    v.nodes.map((n) => ({ rule: v.id, target: n.target.flat(3).join(' '), detail: (n.any[0] ?? n.all[0] ?? n.none[0])?.message ?? v.help })),
  );
}
function describeFocus() {
  const el = document.activeElement;
  if (!el || el === document.body || el.tagName === 'IFRAME') return null;
  const { x, y, width, height } = el.getBoundingClientRect();
  const label = (el.getAttribute('aria-label') ?? el.innerText ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
  window.__ngCrewSeen ??= new Set();
  const seen = window.__ngCrewSeen.has(el);
  window.__ngCrewSeen.add(el);
  return { seen, target: el.tagName.toLowerCase() + (el.id ? `#${el.id}` : '') + (label ? ` "${label}"` : ''), x, y, width, height };
}

// Compara la zona del elemento con y sin foco: sirve para cualquier forma de marcarlo.
async function findInvisibleFocus(page, viewport) {
  const missing = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(describeFocus);
    if (!focus || focus.seen) break;
    const pad = 8;
    const x = Math.max(0, focus.x - pad);
    const y = Math.max(0, focus.y - pad);
    const width = Math.min(viewport.width, focus.x + focus.width + pad) - x;
    const height = Math.min(viewport.height, focus.y + focus.height + pad) - y;
    if (width < 1 || height < 1) continue;
    const clip = { x, y, width, height };
    const on = await page.screenshot({ clip });
    await page.evaluate(() => document.activeElement?.blur());
    const off = await page.screenshot({ clip });
    if (on.equals(off)) missing.push(focus.target);
  }
  return missing;
}

const browser = await launch();
const found = new Map();
const shots = [];
try {
  const url = (givenUrl ?? (await serve())).replace(/\/$/, '');
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  for (const theme of themes) {
    for (const width of widths) {
      const viewport = { width, height: width < 600 ? 720 : 900 };
      const context = await browser.newContext({ viewport, colorScheme: theme.colorScheme ?? 'light', reducedMotion: 'reduce' });
      for (const route of routes) {
        const where = `${route} @${width} ${theme.name}`;
        const report = (rule, target, detail) => {
          if (ignored.some((i) => i.rule === rule && (!i.selector || target.includes(i.selector)))) return;
          found.set(`${where} | ${rule} | ${target}`, { route, width, theme: theme.name, rule, target, detail });
        };
        const page = await context.newPage();
        const clean = (text) => text.replaceAll(url, '').split('\n')[0].slice(0, 160);
        page.on('pageerror', (error) => report('error-js', clean(error.message), 'Excepción sin capturar'));
        page.on('console', (m) => m.type() === 'error' && report('error-consola', clean(m.text()), 'Error en la consola'));
        await page.goto(url + route, { waitUntil: 'load' });
        await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        if (theme.htmlClass) await page.evaluate((c) => document.documentElement.classList.add(...c.split(' ')), theme.htmlClass);
        await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
        await page.evaluate(() => document.fonts.ready.then(() => true));

        const path = new URL(page.url()).pathname;
        if (path !== new URL(url + route).pathname) report('redireccion', path, `La ruta termina en ${path}: no se ha comprobado la página pedida`);
        for (const target of await page.evaluate(findOverflow)) report('desborde', target, `Desplazamiento horizontal a ${width} px`);
        await page.evaluate(axe.source);
        for (const v of await page.evaluate(runAxe)) report(v.rule, v.target, v.detail);
        const file = join(outDir, `${`${route}-${width}-${theme.name}`.replace(/[^\w-]+/g, '_').replace(/^_+/, '') || 'inicio'}.png`);
        await page.screenshot({ path: file, fullPage: true });
        shots.push(relative(cwd, file));
        for (const target of await findInvisibleFocus(page, viewport)) report('foco-invisible', target, 'Nada cambia en pantalla al recibir el foco con teclado');
        await page.close();
      }
      await context.close();
    }
  }
} catch (error) {
  await browser.close();
  fail(error.message);
}
await browser.close();
server?.kill();

if (has('--update-baseline')) {
  if (option('--route')) fail('--update-baseline necesita todas las rutas: quita --route.');
  writeFileSync(baselinePath, `${JSON.stringify({ knownIssues: [...found.keys()].sort() }, null, 2)}\n`);
  console.log(`Deuda registrada en docs/design/ui-baseline.json: ${found.size}`);
  process.exit(0);
}
const known = new Set(existsSync(baselinePath) ? readJson(baselinePath).knownIssues : []);
const fresh = [...found].filter(([key]) => !known.has(key)).map(([, issue]) => issue);
const summary = { combinations: shots.length, new: fresh, known: found.size - fresh.length, screenshots: shots };
writeFileSync(join(outDir, 'report.json'), JSON.stringify(summary, null, 2));

if (has('--json')) console.log(JSON.stringify(summary, null, 2));
else {
  const groups = new Map();
  for (const issue of fresh) {
    const key = `${issue.route} · ${issue.rule} · ${issue.target}`;
    const group = groups.get(key) ?? { detail: issue.detail, at: [] };
    group.at.push(`${issue.width} ${issue.theme}`);
    groups.set(key, group);
  }
  for (const [key, { detail, at }] of groups) console.log(`✖ ${key}\n    ${detail.replace(/\s+/g, ' ')} [${at.join(', ')}]`);
  console.log(`${shots.length} combinaciones · ${fresh.length} fallos nuevos · ${known.size ? found.size - fresh.length : 0} conocidos`);
  console.log(`Capturas: ${relative(cwd, outDir)}`);
}
process.exit(fresh.length ? 1 : 0);
