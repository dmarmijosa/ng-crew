#!/usr/bin/env node
// Hook PreToolUse: límites que no dependen de que el modelo obedezca el prompt.
// Es una red de seguridad, no un sandbox: protege además tus ramas en GitHub.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';

const PROTECTED = new Set(['main', 'master', 'develop', 'production']);
// Agentes que no escriben código. Los que tienen carpeta solo pueden escribir en ella.
const READ_ONLY = new Set([
  'ng-architect',
  'ng-reviewer',
  'ng-security',
  'ng-design-lead',
  'ng-styles',
  'ng-color',
  'ng-responsive',
  'ng-visual-tester',
]);
const WRITE_DIR = { 'ng-architect': 'docs/architecture', 'ng-design-lead': 'docs/design' };
// Solo uno a la vez puede usar check-ui: comparte servidor y carpeta de capturas.
const UI_AGENTS = new Set(['ng-visual-tester', 'ng-design-lead']);
// Scripts del kit que pueden ejecutar, y quién puede aceptar deuda con cada uno.
const SCRIPTS = {
  '.claude/ng-crew/check-architecture.mjs': 'ng-architect',
  '.claude/ng-crew/check-ui.mjs': 'ng-design-lead',
  '.claude/ng-crew/style-inventory.mjs': null,
};

function block(reason) {
  console.error(`[ng-guard] ${reason}`);
  process.exit(2);
}

let event;
try {
  event = JSON.parse(readFileSync(0, 'utf8'));
} catch {
  block('Entrada del hook ilegible; se bloquea por precaución.');
}
const { tool_name: tool, tool_input: input = {}, agent_type: agent } = event;
const cwd = event.cwd ?? process.cwd();
const projectDir = process.env.CLAUDE_PROJECT_DIR ?? cwd;
const isEnvFile = (path) => /(^|[/\\=:])\.env(\.(?!example\b|sample\b|template\b)[\w.-]+)?$/.test(path);

if (/^mcp__angular-cli__run_target$/.test(tool) && /deploy/i.test(String(input.target))) {
  block('Los despliegues los lanza una persona, no un agente.');
}

if (/^mcp__playwright__browser_navigate$/.test(tool)) {
  let host;
  try {
    host = new URL(input.url).hostname;
  } catch {}
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) block('El navegador de pruebas solo abre la aplicación local.');
}

if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const path = String(input.file_path ?? input.notebook_path ?? '');
  if (isEnvFile(path)) block('Los archivos .env no se modifican desde los agentes.');
  if (WRITE_DIR[agent]) {
    const inside = relative(resolve(projectDir, WRITE_DIR[agent]), resolve(cwd, path));
    if (inside === '..' || inside.startsWith(`..${sep}`) || isAbsolute(inside)) {
      block(`${agent} solo puede escribir en ${WRITE_DIR[agent]}/.`);
    }
  } else if (READ_ONLY.has(agent)) {
    block(`${agent} es de solo lectura.`);
  }
}

if (tool === 'Bash') checkBash(String(input.command ?? ''));
process.exit(0);

// Separa en órdenes respetando comillas. "special" = sustituciones o redirecciones.
function parse(command) {
  const commands = [[]];
  let word = '';
  let open = false;
  let quote = null;
  let special = false;
  const endWord = () => {
    if (open) commands.at(-1).push(word);
    word = '';
    open = false;
  };
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (quote) {
      if (c === quote) quote = null;
      else if (quote === '"' && c === '\\' && i + 1 < command.length) word += command[++i];
      else {
        if (quote === '"' && (c === '`' || (c === '$' && command[i + 1] === '('))) special = true;
        word += c;
      }
    } else if (c === '"' || c === "'") {
      quote = c;
      open = true;
    } else if (c === '\\' && i + 1 < command.length) {
      if (command[++i] !== '\n') {
        word += command[i];
        open = true;
      }
    } else if (';&|\n()'.includes(c)) {
      endWord();
      commands.push([]);
    } else if (/\s/.test(c)) endWord();
    else {
      if (c === '<' || c === '>' || c === '`' || (c === '$' && command[i + 1] === '(')) special = true;
      word += c;
      open = true;
    }
  }
  endWord();
  return { commands: commands.filter((words) => words.length), special };
}

function gitParts(words) {
  let i = 1;
  let dir = cwd;
  while (words[i]?.startsWith('-')) {
    if (words[i] === '-C') dir = resolve(dir, words[i + 1] ?? '.');
    i += ['-C', '-c', '--git-dir', '--work-tree'].includes(words[i]) ? 2 : 1;
  }
  return { sub: words[i], rest: words.slice(i + 1), dir };
}

function currentBranch(dir) {
  return spawnSync('git', ['symbolic-ref', '--short', 'HEAD'], { cwd: dir, encoding: 'utf8' }).stdout?.trim();
}

function checkBash(command) {
  const { commands, special } = parse(command);
  if (READ_ONLY.has(agent) && special) {
    block(`${agent} es de solo lectura: sin redirecciones ni sustituciones de comandos.`);
  }
  for (const raw of commands) {
    let words = raw;
    while (/^\w+=/.test(words[0] ?? '')) words = words.slice(1);
    if (!words.length) continue;
    if (words.some(isEnvFile)) block('Los archivos .env no se leen ni se tocan desde los agentes.');
    if (words[0] === 'git') checkGit(words);
    const runner = words[0] === 'npx' || words[0] === 'pnpm' || words[0] === 'yarn' ? words.slice(1) : words;
    if (runner.includes('ng') && (runner.includes('deploy') || runner.some((w) => /^[^:\s]+:deploy(:|$)/.test(w)))) {
      block('Los despliegues los lanza una persona, no un agente.');
    }
    if (READ_ONLY.has(agent) && !allowedReadOnly(raw)) {
      block(`${agent} es de solo lectura; orden no permitida: ${raw.join(' ')}`);
    }
  }
}

function checkGit(words) {
  const { sub, rest, dir } = gitParts(words);
  if (sub === 'commit' && rest.some((w) => w === '--no-verify' || /^-[a-ln-z]*n/.test(w))) {
    block('No se pueden saltar los hooks de git (--no-verify).');
  }
  if (sub !== 'push') return;
  if (rest.some((w) => w === '--force' || w === '--mirror' || w === '--all' || /^-[a-z]*f[a-z]*$/.test(w) || w.startsWith('+'))) {
    block('Push forzado o masivo bloqueado. Usa --force-with-lease en tu rama si hace falta.');
  }
  const positional = [];
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '-o' || rest[i] === '--push-option') i++;
    else if (!rest[i].startsWith('-')) positional.push(rest[i]);
  }
  const refs = positional.slice(1);
  const targets = refs.length ? refs.map((ref) => ref.split(':').at(-1)) : ['HEAD'];
  for (const target of targets) {
    const branch = target === 'HEAD' || target === '@' ? currentBranch(dir) : target.replace(/^refs\/heads\//, '');
    if (PROTECTED.has(branch)) block(`Push directo a "${branch}" bloqueado: abre un pull request.`);
  }
}

function allowedReadOnly(words) {
  const [program, sub, ...rest] = words;
  const args = words.slice(1);
  switch (program) {
    case 'git':
      if (args.some((w) => w.startsWith('--output') || w === '--ext-diff' || w === '--textconv')) return false;
      if (sub === 'branch') return rest.length === 1 && rest[0] === '--show-current';
      return ['diff', 'log', 'show', 'status', 'blame', 'ls-files', 'merge-base', 'rev-parse'].includes(sub);
    case 'npm':
    case 'pnpm':
    case 'yarn':
      if (sub === 'npm') return words[0] === 'yarn' && rest[0] === 'audit';
      return ['audit', 'outdated', 'ls', 'list', 'why'].includes(sub) && !args.some((w) => /^(--)?fix/.test(w));
    case 'gh':
      return sub === 'pr' && ['view', 'diff', 'list', 'checks'].includes(rest[0]);
    case 'node': {
      const script = String(sub).replace(/^\.\//, '');
      if (script.endsWith('/check-ui.mjs') && !UI_AGENTS.has(agent)) return false;
      return Object.hasOwn(SCRIPTS, script) && (!rest.includes('--update-baseline') || SCRIPTS[script] === agent);
    }
    default:
      return ['ls', 'cat', 'head', 'tail', 'wc', 'grep'].includes(program);
  }
}
