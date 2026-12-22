import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const guard = fileURLToPath(new URL('../template/claude/hooks/ng-guard.mjs', import.meta.url));
const repo = mkdtempSync(join(tmpdir(), 'ng-guard-'));
execFileSync('git', ['init', '-q', '-b', 'main', repo]);
const branch = (name) => execFileSync('git', ['symbolic-ref', 'HEAD', `refs/heads/${name}`], { cwd: repo });

function run(tool_name, tool_input, agent_type) {
  const result = spawnSync('node', [guard], {
    input: JSON.stringify({ tool_name, tool_input, agent_type, cwd: repo }),
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
    encoding: 'utf8',
  });
  assert.ok([0, 2].includes(result.status), result.stderr);
  return result.status === 2;
}
const cases = (tool, key, agent, expected, values) =>
  values.forEach((value) => assert.equal(run(tool, { [key]: value }, agent), expected, `${agent ?? 'principal'}: ${value}`));

test('bloquea push peligrosos, --no-verify, deploy y .env', () => {
  branch('main');
  cases('Bash', 'command', undefined, true, [
    'git push', 'git push origin', 'git push origin HEAD', 'git push -u origin main', 'git push origin feat/a:main',
    'git push origin HEAD:refs/heads/main', 'npm test && git push origin main', 'git -C . push origin master',
    'git push --force origin feat/a', 'git push -f origin feat/a', 'git push origin +feat/a',
    'git commit --no-verify -m x', 'git commit -nm x', 'git commit -n -m x',
    'npx ng deploy', 'ng run app:deploy', 'cat .env', 'cat ./config/.env.production', 'GIT_X=1 git push origin main',
  ]);
});

test('permite el trabajo normal', () => {
  branch('feat/a');
  cases('Bash', 'command', undefined, false, [
    'git push', 'git push -u origin feat/a', 'git push --force-with-lease origin feat/a',
    'git commit -m "docs: explica git push origin main"', 'git commit -am "new"', 'git commit -mnuevo',
    'npm test -- --watch=false', 'cat .env.example', 'npx ng build', 'git log --oneline | head -5',
  ]);
});

test('los agentes de solo lectura no pueden escribir por Bash', () => {
  for (const agent of ['ng-reviewer', 'ng-security', 'ng-architect']) {
    cases('Bash', 'command', agent, true, [
      'echo hola > a.ts', 'rm -rf src', 'npm install x', 'git checkout -- .', 'git diff --output=a', 'npm audit fix',
      'git log | tee a', 'cat $(ls)', 'cat "`ls`"', 'node -e "1"', 'git -c alias.x=!sh x', 'find . -delete', 'git branch -D a',
    ]);
    cases('Bash', 'command', agent, false, [
      'git diff main...HEAD', 'git log --oneline | head -20', 'npm audit --json', 'gh pr diff 12',
      'node .claude/ng-crew/check-architecture.mjs', "grep -rnE 'innerHTML|eval\\(' src", 'git branch --show-current',
    ]);
  }
  const baseline = { command: 'node .claude/ng-crew/check-architecture.mjs --update-baseline' };
  assert.equal(run('Bash', baseline, 'ng-reviewer'), true);
  assert.equal(run('Bash', baseline, 'ng-architect'), false);
});

test('ng-architect solo escribe en docs/architecture', () => {
  cases('Write', 'file_path', 'ng-architect', false, [join(repo, 'docs/architecture/blueprint.json'), 'docs/architecture/decisions/0001-a.md']);
  cases('Write', 'file_path', 'ng-architect', true, [join(repo, 'src/app/app.ts'), 'docs/architecture/../../src/a.ts', '/etc/x', 'docs/architecture-x/a']);
  cases('Edit', 'file_path', 'ng-developer', false, [join(repo, 'src/app/app.ts')]);
  cases('Edit', 'file_path', 'ng-developer', true, [join(repo, '.env')]);
});

test('run_target permite build y bloquea deploy; entrada ilegible se bloquea', () => {
  cases('mcp__angular-cli__run_target', 'target', 'ng-developer', false, ['build', 'test', 'lint']);
  cases('mcp__angular-cli__run_target', 'target', 'ng-developer', true, ['deploy']);
  assert.equal(spawnSync('node', [guard], { input: '{' }).status, 2);
});
