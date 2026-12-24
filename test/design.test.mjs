import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const kit = (name) => fileURLToPath(new URL(`../template/claude/ng-crew/${name}`, import.meta.url));
const resolvePackage = (name) => dirname(createRequire(import.meta.url).resolve(`${name}/package.json`));

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), 'ng-design-'));
  for (const [name, content] of Object.entries({ 'package.json': '{}', ...files })) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), typeof content === 'string' ? content : JSON.stringify(content));
  }
  return dir;
}

test('el inventario separa tokens de valores a mano y encuentra la deuda', () => {
  const dir = project({
    'package.json': { dependencies: { '@angular/material': '^20.0.0', rxjs: '7' }, devDependencies: { tailwindcss: '^4' } },
    'src/styles.scss': ':root { --brand: #1D4ED8; --gap: 8px }\n$danger: #c00;\n// color: #123456\n/* color: #654321 */\n',
    'src/app/a.css':
      'a { color: #fff; background: url(x.svg#abc123); padding: 8px 1rem !important }\na:hover { color: var(--brand); border-color: var(--nope); outline-color: var(--x, red) }\n:host ::ng-deep b { color: #1d4ed9; font-size: 13px }\n@media (max-width: 600px) { a { color: #ffffff } }',
    'src/app/a.html': '<p style="color: #00f">x</p><p class="p-2 bg-[#abcdef] md:w-[13px]">y</p>',
    'src/app/a.ts': "@Component({ selector: 'a', styles: `b { color: rgb(1 2 3) }` }) class A {}\nconst issue = '#424242';",
    'src/app/a.spec.ts': "@Component({ styles: `b { color: #999999 }` }) class B {}",
  });
  const run = spawnSync('node', [kit('style-inventory.mjs'), '--json'], { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const r = JSON.parse(run.stdout);
  const uses = Object.fromEntries(r.colors.literal.map((c) => [c.value, c.uses]));
  assert.deepEqual(Object.keys(r.libraries), ['@angular/material', 'tailwindcss']);
  assert.deepEqual(uses, { '#ffffff': 2, red: 1, '#1d4ed9': 1, '#0000ff': 1, '#abcdef': 1, 'rgb(1 2 3)': 1 });
  assert.deepEqual(r.colors.inTokens.map((c) => c.value).sort(), ['#1d4ed8', '#cc0000']);
  assert.deepEqual(r.colors.nearDuplicates, [['#1d4ed9', '#1d4ed8']]);
  assert.deepEqual(r.undefinedVariables.map((v) => v.name), ['--nope']);
  assert.deepEqual(r.queries.map((q) => q.value), ['(max-width: 600px)']);
  assert.deepEqual([r.debt.important, r.debt.ngDeep, r.debt.inlineStyle, r.debt.arbitraryTailwind].map((d) => d.length), [1, 1, 1, 2]);
});

test('el contraste coincide con valores conocidos de WCAG', () => {
  const contrast = (...c) => spawnSync('node', [kit('style-inventory.mjs'), '--contrast', ...c], { encoding: 'utf8' });
  assert.match(contrast('#000', '#fff').stdout, /^21:1/);
  assert.match(contrast('#777777', '#ffffff').stdout, /^4\.47:1 .*\(4\.5\) NO cumple/);
  assert.match(contrast('#767676', '#ffffff').stdout, /^4\.54:1 .*\(4\.5\) cumple/);
  assert.equal(contrast('#fff').status, 2);
  assert.equal(contrast('red', '#fff').status, 2);
});

const page = (body, css = '') =>
  `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width"><title>t</title><link rel="icon" href="data:,"><style>${css}</style></head><body><main><h1>Hola</h1>${body}</main></body></html>`;
const PAGES = {
  '/bien': page('<button>Uno</button><div style="overflow-x:auto" tabindex="0" role="region" aria-label="t"><div style="width:900px">ancho pero con desplazamiento</div></div>'),
  '/mal': page(
    '<p class="gris">texto</p><div class="caja"><div class="ancho">x</div></div><button class="sin-foco">Dos</button><input><script>console.error("fallo propio")</script>',
    '.gris{color:#aaa}.ancho{width:700px}.sin-foco:focus{outline:none}',
  ),
  '/oscuro': page('<p>texto</p>', 'body{background:#fff;color:#111}@media(prefers-color-scheme:dark){body{background:#222;color:#333}}'),
};
let server;
let url;
before(async () => {
  server = createServer((req, res) => {
    if (req.url === '/privado') return res.writeHead(302, { location: '/bien' }).end();
    res.writeHead(200, { 'content-type': 'text/html' }).end(PAGES[req.url] ?? page(''));
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  url = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

// Asíncrono: el servidor de prueba vive en este mismo proceso.
function checkUi(design, ...args) {
  const dir = typeof design === 'string' ? design : project({ 'docs/design/design.json': design });
  if (!existsSync(join(dir, 'node_modules'))) {
    mkdirSync(join(dir, 'node_modules'));
    for (const name of ['playwright', 'axe-core']) symlinkSync(resolvePackage(name), join(dir, 'node_modules', name), 'junction');
  }
  return new Promise((done) => {
    const child = spawn('node', [kit('check-ui.mjs'), '--url', url, ...args], { cwd: dir });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += d));
    child.stderr.on('data', (d) => (err += d));
    child.on('close', (code) => done({ code, out, err, dir }));
  });
}

test('check-ui: acepta una página correcta y detecta cada tipo de fallo', async (t) => {
  const good = await checkUi({ routes: ['/bien'], viewports: [320] });
  if (/No hay navegador/.test(good.err)) return t.skip('sin navegador');
  assert.equal(good.code, 0, good.out + good.err);

  const bad = await checkUi({ routes: ['/mal', '/privado'], viewports: [320, 1280] }, '--json');
  assert.equal(bad.code, 1, bad.err);
  const issues = JSON.parse(bad.out).new.map((i) => `${i.route} ${i.width} ${i.rule} ${i.target}`);
  for (const expected of [
    '/mal 320 desborde div.caja > div.ancho',
    '/mal 320 color-contrast p',
    '/mal 320 label input',
    '/mal 1280 foco-invisible button "Dos"',
    '/mal 1280 error-consola fallo propio',
    '/privado 320 redireccion /bien',
  ]) assert.ok(issues.includes(expected), `falta "${expected}" en:\n${issues.join('\n')}`);
  assert.ok(!issues.some((i) => /1280 desborde/.test(i)));
  assert.ok(!issues.some((i) => /foco-invisible input/.test(i)));
  for (const shot of JSON.parse(bad.out).screenshots) assert.ok(existsSync(join(bad.dir, shot)));
});

test('check-ui: temas, baseline e ignore', async (t) => {
  const themes = [{ name: 'light', colorScheme: 'light' }, { name: 'dark', colorScheme: 'dark' }];
  const dark = await checkUi({ routes: ['/oscuro'], viewports: [768], themes }, '--json');
  if (/No hay navegador/.test(dark.err)) return t.skip('sin navegador');
  assert.deepEqual([...new Set(JSON.parse(dark.out).new.map((i) => `${i.theme} ${i.rule}`))], ['dark color-contrast']);

  assert.equal((await checkUi(dark.dir, '--update-baseline')).code, 0);
  assert.equal((await checkUi(dark.dir)).code, 0);
  writeFileSync(join(dark.dir, 'docs/design/design.json'), JSON.stringify({ routes: ['/oscuro', '/mal'], viewports: [768], themes }));
  assert.equal((await checkUi(dark.dir)).code, 1);

  const ignore = [{ rule: 'color-contrast', reason: 'prueba' }];
  assert.equal((await checkUi({ routes: ['/oscuro'], viewports: [768], themes, ignore })).code, 0);
});

test('check-ui: configuración inválida o servidor ajeno terminan con código 2', () => {
  const run = (design, ...args) =>
    spawnSync('node', [kit('check-ui.mjs'), ...args], { cwd: project(design ? { 'docs/design/design.json': design } : {}), encoding: 'utf8' });
  assert.equal(run(null).status, 2);
  assert.equal(run({ routes: [] }).status, 2);
  assert.equal(run({ routes: ['//evil.com'] }).status, 2);
  assert.equal(run({ routes: ['/'], ignore: [{ rule: 'x' }] }).status, 2);
  assert.equal(run({ routes: ['/'] }, '--url', 'https://example.com').status, 2);
  assert.equal(run({ routes: ['/'] }, '--url', 'http://localhost:1@example.com').status, 2);
});
