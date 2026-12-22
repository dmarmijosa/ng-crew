# ng-crew

![Tu proyecto ya tiene un patrón. Que la IA lo siga.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/portada.png)

Un equipo de agentes de [Claude Code](https://code.claude.com/docs) para proyectos Angular. Detecta cómo está construido tu proyecto, lo deja por escrito y hace que cada feature nueva siga ese mismo patrón. Usa el [MCP oficial de Angular](https://angular.dev/ai/mcp).

> **In English:** a team of Claude Code agents for Angular. It learns your project's architecture, writes it down, and builds, tests and reviews every new feature following the same pattern. Prompts are in Spanish; agents reply in your language.

> **Versión temprana (0.1).** Pruébala en una rama y cuéntame qué falla en [issues](https://github.com/dmarmijosa/ng-crew/issues).

```text
/ng añade una página de pedidos con filtro por estado y exportación a CSV
```

## Cómo funciona

![Arquitecto, desarrollador y tester trabajan en orden; después revisan a la vez el revisor y el agente de seguridad. Si hay hallazgos, vuelve al desarrollador. El PR se crea con tu permiso.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/flujo.png)

| Comando | Qué hace |
| --- | --- |
| `/ng init` | Detecta la arquitectura, o propone una si el proyecto es nuevo |
| `/ng <descripción>` | Diseña, implementa, prueba y revisa una feature o corrección |
| `/ng review [PR]` | Revisa cambios locales, una rama o un PR |
| `/ng security` | Audita XSS, sesión, CSRF, CSP, SSR, secretos y dependencias |
| `/ng maintain` | Plan de actualización y deuda; aplica un paso cada vez |
| `/ng pr` | Prepara commits y PR, y lo crea cuando lo apruebas |

## Instalación

Necesitas Claude Code, un proyecto con `angular.json` y una versión de Node compatible con la CLI actual de Angular (para Angular CLI 22: `^22.22.3`, `^24.15.0` o `>=26`). Para crear PR, también [`gh`](https://cli.github.com).

Desde la raíz de tu proyecto Angular:

```bash
npx @dmarmijosa/ng-crew --dry-run   # ver qué haría
npx @dmarmijosa/ng-crew
claude
```

Dentro de Claude Code, aprueba `angular-cli` en `/mcp` y ejecuta `/ng init`. Sin npm, descarga `ng-crew.mjs` del gist, que lo incluye todo, y ejecuta `node ng-crew.mjs .`

Haz commit de `.claude/`, `.mcp.json` y `docs/architecture/`: el resto del equipo tendrá los agentes al clonar el repositorio.

El instalador fusiona tu `.mcp.json` y tu `.claude/settings.json`, y no pisa archivos que hayas cambiado salvo con `--force`. ¿Proyecto nuevo? Ejecuta antes `npx @angular/cli new mi-proyecto`.

## No todo depende del prompt

![Un script rechaza un import entre features y un hook bloquea un push directo a main.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/reglas.png)

- **Capas comprobables.** `/ng init` genera `docs/architecture/blueprint.json` y un script verifica los imports contra él. Puedes usarlo en CI sin IA: `node .claude/ng-crew/check-architecture.mjs`. La deuda que ya existe queda en un baseline; solo falla la nueva.
- **Hook de protección.** Bloquea push a `main`, `master`, `develop` y `production`, push forzado, `--no-verify`, despliegues y acceso a `.env`. Los agentes de revisión no pueden escribir, tampoco por Bash.
- **Tú decides lo que se publica.** El push y la creación del PR piden confirmación.

## MCP de Angular en proyectos antiguos

`npx @angular/cli mcp` delega en la CLI instalada en el proyecto. Probado en diciembre de 2026:

| Proyecto | Comando directo | Con el lanzador de ng-crew |
| --- | --- | --- |
| Angular 22 | 9 herramientas | 9 herramientas |
| Angular 20 | 3 herramientas | 9 herramientas, build incluido |
| Angular 18 | No arranca | 9 herramientas, build incluido |

El lanzador arranca la CLI actual fuera del proyecto y le pasa `--root`, sin tocar tus dependencias. Para fijar una versión: `NG_CREW_CLI=@angular/cli@22`.

## Límites

- El hook es una red de seguridad, no un sandbox. Protege también tus ramas en GitHub.
- La auditoría no sustituye un pentest ni ve tu backend.
- El comprobador revisa imports de TypeScript, no la calidad del diseño. Lee el `tsconfig.json` de la raíz.
- Requiere `angular.json`: los workspaces de Nx sin ese archivo no están soportados.
- Una feature completa usa varios agentes y consume más tokens que un solo prompt.

## Ejemplo

![El revisor aprobó el cambio; el agente de seguridad encontró que un nombre de cliente podía convertirse en una fórmula en el CSV.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/seguridad.png)

[`pedidos-app/`](https://github.com/dmarmijosa/ng-crew/tree/main/pedidos-app) es una aplicación creada desde cero con estos agentes. El resultado de cada paso está en [docs/prueba-pedidos-app.md](https://github.com/dmarmijosa/ng-crew/blob/main/docs/prueba-pedidos-app.md).

## Desarrollo

```bash
npm install && npm test
npm run build:gist     # regenera gist/ng-crew.mjs tras editar template/
```

Proyecto independiente, sin relación con Google, el equipo de Angular ni Anthropic. Licencia MIT.
