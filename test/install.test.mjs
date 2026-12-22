import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const temp = () => mkdtempSync(join(tmpdir(), 'ng-install-'));
const angular = () => {
  const dir = temp();
  writeFileSync(join(dir, 'angular.json'), '{}');
  return dir;
};
const run = (script, ...args) => spawnSync('node', [script, ...args], { encoding: 'utf8' });
const install = (...args) => run(join(root, 'install.mjs'), ...args);
const json = (...path) => JSON.parse(readFileSync(join(...path), 'utf8'));

test('rechaza una carpeta que no es Angular y --dry-run no escribe', () => {
  assert.equal(install(temp()).status, 1);
  const dir = angular();
  assert.equal(install(dir, '--dry-run').status, 0);
  assert.equal(existsSync(join(dir, '.claude')), false);
});

test('fusiona la configuración existente, es idempotente y respeta cambios', () => {
  const dir = angular();
  mkdirSync(join(dir, '.claude/agents'), { recursive: true });
  writeFileSync(join(dir, '.mcp.json'), JSON.stringify({ mcpServers: { jira: { command: 'x' } } }));
  writeFileSync(join(dir, '.claude/settings.json'), JSON.stringify({
    model: 'opus',
    permissions: { deny: ['Read(./secreto)'] },
    hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'mio' }] }] },
  }));
  writeFileSync(join(dir, '.claude/agents/ng-tester.md'), 'personalizado');
  assert.equal(install(dir).status, 0);
  const second = install(dir);
  assert.doesNotMatch(second.stdout, /^(crear|fusionar)/m);

  assert.deepEqual(Object.keys(json(dir, '.mcp.json').mcpServers), ['jira', 'angular-cli']);
  const settings = json(dir, '.claude/settings.json');
  assert.equal(settings.model, 'opus');
  assert.ok(settings.permissions.deny.includes('Read(./secreto)'));
  assert.equal(settings.hooks.PreToolUse.length, 2);
  assert.equal(readFileSync(join(dir, '.claude/agents/ng-tester.md'), 'utf8'), 'personalizado');
  install(dir, '--force');
  assert.notEqual(readFileSync(join(dir, '.claude/agents/ng-tester.md'), 'utf8'), 'personalizado');
});

test('con un JSON inválido no cambia nada', () => {
  const dir = angular();
  writeFileSync(join(dir, '.mcp.json'), '{ // x\n}');
  assert.equal(install(dir).status, 1);
  assert.equal(existsSync(join(dir, '.claude')), false);
});

test('el script del gist está al día e instala exactamente lo mismo', () => {
  const before = readFileSync(join(root, 'gist/ng-crew.mjs'), 'utf8');
  const [a, b, alone] = [angular(), angular(), temp()];
  cpSync(join(root, 'gist/ng-crew.mjs'), join(alone, 'ng-crew.mjs'));
  assert.equal(install(a).status, 0);
  assert.equal(run(join(alone, 'ng-crew.mjs'), b).status, 0);
  assert.equal(spawnSync('diff', ['-r', a, b], { encoding: 'utf8' }).stdout, '');
  run(join(root, 'scripts/build-gist.mjs'));
  assert.equal(readFileSync(join(root, 'gist/ng-crew.mjs'), 'utf8'), before, 'ejecuta npm run build:gist');
});
