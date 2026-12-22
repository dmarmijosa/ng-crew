import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const checker = fileURLToPath(new URL('../template/claude/ng-crew/check-architecture.mjs', import.meta.url));
const typescript = dirname(createRequire(import.meta.url).resolve('typescript/package.json'));
const LAYERS = [
  { name: 'app', path: 'src/app', canImport: ['core', 'features', 'shared'] },
  { name: 'core', path: 'src/app/core', canImport: ['shared'] },
  { name: 'features', path: 'src/app/features/*', isolated: true, canImport: ['core', 'shared'] },
  { name: 'shared', path: 'src/app/shared', canImport: [] },
];

function project(files, layers = LAYERS) {
  const dir = mkdtempSync(join(tmpdir(), 'ng-arch-'));
  const all = {
    'package.json': '{}',
    'tsconfig.json': '{ /* comentario */ "compilerOptions": { "moduleResolution": "bundler", "module": "esnext", "paths": { "@core/*": ["./src/app/core/*"], "@features/*": ["./src/app/features/*"] } } }',
    'docs/architecture/blueprint.json': JSON.stringify({ layers }),
    ...files,
  };
  for (const [name, content] of Object.entries(all)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  mkdirSync(join(dir, 'node_modules'));
  symlinkSync(typescript, join(dir, 'node_modules/typescript'), 'junction');
  return (...args) => {
    const r = spawnSync('node', [checker, ...args], { cwd: dir, encoding: 'utf8' });
    return { code: r.status, out: r.stdout, err: r.stderr, dir };
  };
}
const base = {
  'src/app/app.routes.ts': "export const r = [{ loadComponent: () => import('./features/a/a') }];",
  'src/app/core/api.ts': 'export const api = 1;',
  'src/app/shared/ui.ts': 'export const ui = 1;',
  'src/app/features/a/a.ts': "import { api } from '@core/api';\nimport './local';\nexport const a = api;",
  'src/app/features/a/local.ts': "import { ui } from '../../shared/ui';\nexport const l = ui;",
  'src/app/features/b/b.ts': 'export const b = 1;',
};

test('un proyecto que respeta las capas pasa', () => {
  const { code, out } = project(base)();
  assert.equal(code, 0, out);
  assert.match(out, /0 infracciones nuevas/);
});

test('detecta capa prohibida, cruce de slices, alias, import dinámico y re-export', () => {
  const run = project({
    ...base,
    'src/app/shared/bad.ts': "export * from '../core/api';",
    'src/app/core/bad.ts': "export const x = () => import('../features/a/a');",
    'src/app/features/b/bad.ts': "import type { a } from '@features/a/a';\nexport type A = typeof a;",
    'src/app/features/b/ok.ts': "// import '../a/a'\nexport const s = \"import '../a/a'\";",
  });
  const { code, out } = run('--json');
  assert.equal(code, 1);
  assert.deepEqual(JSON.parse(out).new.map((v) => v.import).sort(), [
    'src/app/core/bad.ts -> src/app/features/a/a.ts',
    'src/app/features/b/bad.ts -> src/app/features/a/a.ts',
    'src/app/shared/bad.ts -> src/app/core/api.ts',
  ]);
});

test('el baseline acepta deuda antigua pero no nueva', () => {
  const run = project({ ...base, 'src/app/shared/bad.ts': "export * from '../core/api';" });
  assert.equal(run().code, 1);
  const { dir } = run('--update-baseline');
  assert.equal(run().code, 0);
  writeFileSync(join(dir, 'src/app/core/new.ts'), "export * from '../features/a/a';");
  assert.equal(run().code, 1);
  writeFileSync(join(dir, 'src/app/core/new.ts'), '');
  writeFileSync(join(dir, 'src/app/shared/bad.ts'), '');
  assert.match(run().out, /1 ya resueltas/);
});

test('hexagonal: domain no conoce infrastructure ni otros dominios', () => {
  const layer = (name, canImport) => ({ name, path: `src/app/*/${name}`, isolated: true, canImport });
  const run = project(
    {
      'src/app/orders/domain/order.ts': "import '../infrastructure/http';",
      'src/app/orders/infrastructure/http.ts': "import '../domain/order';",
      'src/app/users/ui/page.ts': "import '../../orders/domain/order';\nimport '../domain/user';",
      'src/app/users/domain/user.ts': 'export {};',
    },
    [layer('domain', []), layer('infrastructure', ['domain']), layer('ui', ['domain'])],
  );
  assert.equal(JSON.parse(run('--json').out).new.length, 2);
});

test('una configuración inválida sale con código 2', () => {
  assert.equal(project(base, [])().code, 2);
  assert.equal(project(base, [{ name: 'x', path: 'src/app', canImport: ['nope'] }])().code, 2);
  assert.equal(project(base, [{ name: 'x', path: 'src/otra' }])().code, 2);
});
