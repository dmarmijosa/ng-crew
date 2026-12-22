#!/usr/bin/env node
// Lanza el MCP oficial de Angular (`ng mcp`) apuntando a este proyecto.
//
// Por qué no basta `npx @angular/cli mcp`: la CLI siempre delega en la versión
// instalada en el proyecto. En Angular 18 el comando `mcp` no existe y en
// Angular 20 expone menos herramientas. Arrancando fuera del proyecto y pasando
// `--root`, se usa la CLI actual sin tocar las dependencias del proyecto.
//
// NG_CREW_CLI permite fijar otra versión, p. ej. NG_CREW_CLI=@angular/cli@22
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const cli = process.env.NG_CREW_CLI ?? '@angular/cli@latest';
const windows = process.platform === 'win32';
if (!/^@angular\/cli(@[\w.^~-]+)?$/.test(cli)) {
  console.error('[ng-crew] NG_CREW_CLI debe ser @angular/cli o @angular/cli@<versión>');
  process.exit(1);
}

const child = spawn(
  windows ? 'npx.cmd' : 'npx',
  ['-y', cli, 'mcp', '--root', windows ? `"${root}"` : root, ...process.argv.slice(2)],
  { cwd: tmpdir(), stdio: 'inherit', shell: windows },
);

child.on('error', (error) => {
  console.error(`[ng-crew] No se pudo ejecutar npx: ${error.message}`);
  process.exit(1);
});
child.on('exit', (code) => {
  if (code) {
    console.error(
      `[ng-crew] El MCP de Angular terminó con código ${code}. ` +
        `Node ${process.version}: comprueba que cumple lo que pide ${cli}, ` +
        'o fija otra versión con NG_CREW_CLI.',
    );
  }
  process.exit(code ?? 0);
});
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal));
