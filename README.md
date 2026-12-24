# ng-crew

**[English](#english) · [Español](#español)**

## English

![Your project already has a pattern. Make AI follow it.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/cover.png)

A team of [Claude Code](https://code.claude.com/docs) agents for Angular projects. It works out how your project is built, writes it down, and makes every new feature follow the same pattern. It uses the [official Angular MCP server](https://angular.dev/ai/mcp).

> **Early version (0.2).** Try it on a branch and tell me what breaks in [issues](https://github.com/dmarmijosa/ng-crew/issues). The agents' instructions and the tool messages are in Spanish; the agents are told to answer in your language.

```text
/ng add an orders page with a status filter and CSV export
```

### How it works

![The architect, developer and tester work in turn; then the reviewer and the security agent check the change in parallel. Findings go back to the developer. The PR is created only if you approve.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/flow.png)

| Command | What it does |
| --- | --- |
| `/ng init` | Detects the architecture, or proposes one for a new project |
| `/ng <description>` | Designs, builds, tests and reviews a feature or fix |
| `/ng design` | Analyses styles, colours and responsiveness, checks them with Playwright and applies what you choose |
| `/ng review [PR]` | Reviews local changes, a branch or a PR |
| `/ng security` | Audits XSS, sessions, CSRF, CSP, SSR, secrets and dependencies |
| `/ng maintain` | Plans updates and tech debt; applies one step at a time |
| `/ng pr` | Prepares the commits and the PR, and creates it once you approve |

### Installation

You need Claude Code, a project with an `angular.json`, and a Node version supported by the current Angular CLI (for Angular CLI 22: `^22.22.3`, `^24.15.0` or `>=26`). To create PRs you also need [`gh`](https://cli.github.com).

From the root of your Angular project:

```bash
npx @dmarmijosa/ng-crew --dry-run   # see what it would do
npx @dmarmijosa/ng-crew
claude
```

Inside Claude Code, approve `angular-cli` in `/mcp` and run `/ng init`. Without npm, download [`ng-crew.mjs`](https://github.com/dmarmijosa/ng-crew/blob/main/gist/ng-crew.mjs), a single file with everything in it, and run `node ng-crew.mjs .`

Commit `.claude/`, `.mcp.json` and `docs/architecture/`, and the rest of your team gets the agents when they clone the repository.

The installer merges your existing `.mcp.json` and `.claude/settings.json`, and leaves files you have changed alone unless you pass `--force`. New project? Run `npx @angular/cli new my-project` first.

### The design team

`/ng design` hands over to a second coordinator, `ng-design-lead`, with its own specialists:

| Agent | Looks at |
| --- | --- |
| `ng-styles` | Styling library (Material, PrimeNG, Tailwind, Bootstrap or your own CSS), patterns and duplication |
| `ng-color` | Palette, tokens, contrast and themes |
| `ng-responsive` | Layout at each width, tables, forms, touch and long content |
| `ng-visual-tester` | The running app in a real browser, with Playwright |

- `/ng design init` writes `docs/design/DESIGN.md` and `design.json`, and gives you a plan. Nothing changes until you choose what to apply.
- `/ng design check` only runs the visual check.

The check also works without AI: `node .claude/ng-crew/check-ui.mjs` starts your app, opens each route at each width and theme, and reports overflow, accessibility problems (axe, WCAG 2.2 AA), invisible keyboard focus and console errors. It takes screenshots, keeps a baseline of existing problems, and does not add Playwright to your project. You need Chrome or Edge, or `npx playwright@1 install chromium`.

### Not everything depends on the prompt

![A script rejects an import between features, and a hook blocks a direct push to main.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/rules.png)

- **Layers you can check.** `/ng init` creates `docs/architecture/blueprint.json`, and a script checks your imports against it. It runs in CI without any AI: `node .claude/ng-crew/check-architecture.mjs`. Existing debt goes into a baseline, so only new violations fail.
- **A safety hook.** It blocks pushes to `main`, `master`, `develop` and `production`, forced pushes, `--no-verify`, deployments and access to `.env` files. The review agents cannot write, not even through Bash.
- **You decide what gets published.** Pushing and creating a PR both ask for confirmation.

### The Angular MCP server in older projects

`npx @angular/cli mcp` hands over to the CLI installed in the project. Tested in December 2026:

| Project | Direct command | With the ng-crew launcher |
| --- | --- | --- |
| Angular 22 | 9 tools | 9 tools |
| Angular 20 | 3 tools | 9 tools, build included |
| Angular 18 | Does not start | 9 tools, build included |

The launcher starts the current CLI outside the project and passes it `--root`, without touching your dependencies. To pin a version: `NG_CREW_CLI=@angular/cli@22`.

### Limits

- The hook is a safety net, not a sandbox. Protect your branches on GitHub too.
- The audit does not replace a penetration test and cannot see your backend.
- The checker looks at TypeScript imports, not at design quality. It reads the root `tsconfig.json`.
- It needs an `angular.json`: Nx workspaces without one are not supported.
- The visual check opens routes by URL: pages behind a login and other browsers than Chromium are not covered.
- A full feature runs several agents and uses more tokens than a single prompt.

### Example

![The reviewer approved the change; the security agent found that a customer name could turn into a formula in the CSV.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/security.png)

[`pedidos-app/`](https://github.com/dmarmijosa/ng-crew/tree/main/pedidos-app) is an orders app built from scratch with these agents. The result of each step is in [docs/prueba-pedidos-app.md](https://github.com/dmarmijosa/ng-crew/blob/main/docs/prueba-pedidos-app.md) (in Spanish).

### Development

```bash
npm install && npm test
npm run build:gist     # rebuilds gist/ng-crew.mjs after editing template/
```

Independent project, not affiliated with Google, the Angular team or Anthropic. MIT licensed.

---

## Español

![Tu proyecto ya tiene un patrón. Que la IA lo siga.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/portada.png)

Un equipo de agentes de [Claude Code](https://code.claude.com/docs) para proyectos Angular. Detecta cómo está construido tu proyecto, lo deja por escrito y hace que cada feature nueva siga ese mismo patrón. Usa el [MCP oficial de Angular](https://angular.dev/ai/mcp).

> **Versión temprana (0.2).** Pruébala en una rama y cuéntame qué falla en [issues](https://github.com/dmarmijosa/ng-crew/issues).

```text
/ng añade una página de pedidos con filtro por estado y exportación a CSV
```

### Cómo funciona

![Arquitecto, desarrollador y tester trabajan en orden; después revisan a la vez el revisor y el agente de seguridad. Si hay hallazgos, vuelve al desarrollador. El PR se crea con tu permiso.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/flujo.png)

| Comando | Qué hace |
| --- | --- |
| `/ng init` | Detecta la arquitectura, o propone una si el proyecto es nuevo |
| `/ng <descripción>` | Diseña, implementa, prueba y revisa una feature o corrección |
| `/ng design` | Analiza estilos, colores y responsividad, los comprueba con Playwright y aplica lo que elijas |
| `/ng review [PR]` | Revisa cambios locales, una rama o un PR |
| `/ng security` | Audita XSS, sesión, CSRF, CSP, SSR, secretos y dependencias |
| `/ng maintain` | Plan de actualización y deuda; aplica un paso cada vez |
| `/ng pr` | Prepara commits y PR, y lo crea cuando lo apruebas |

### Instalación

Necesitas Claude Code, un proyecto con `angular.json` y una versión de Node compatible con la CLI actual de Angular (para Angular CLI 22: `^22.22.3`, `^24.15.0` o `>=26`). Para crear PR, también [`gh`](https://cli.github.com).

Desde la raíz de tu proyecto Angular:

```bash
npx @dmarmijosa/ng-crew --dry-run   # ver qué haría
npx @dmarmijosa/ng-crew
claude
```

Dentro de Claude Code, aprueba `angular-cli` en `/mcp` y ejecuta `/ng init`. Sin npm, descarga [`ng-crew.mjs`](https://github.com/dmarmijosa/ng-crew/blob/main/gist/ng-crew.mjs), un único archivo que lo incluye todo, y ejecuta `node ng-crew.mjs .`

Haz commit de `.claude/`, `.mcp.json` y `docs/architecture/`: el resto del equipo tendrá los agentes al clonar el repositorio.

El instalador fusiona tu `.mcp.json` y tu `.claude/settings.json`, y no pisa archivos que hayas cambiado salvo con `--force`. ¿Proyecto nuevo? Ejecuta antes `npx @angular/cli new mi-proyecto`.

### El equipo de diseño

`/ng design` pasa el trabajo a un segundo coordinador, `ng-design-lead`, con sus propios especialistas:

| Agente | Qué mira |
| --- | --- |
| `ng-styles` | Librería de estilos (Material, PrimeNG, Tailwind, Bootstrap o CSS propio), patrones y duplicación |
| `ng-color` | Paleta, tokens, contraste y temas |
| `ng-responsive` | Diseño en cada ancho, tablas, formularios, táctil y contenido largo |
| `ng-visual-tester` | La aplicación en marcha en un navegador real, con Playwright |

- `/ng design init` escribe `docs/design/DESIGN.md` y `design.json`, y te da un plan. No cambia nada hasta que eliges qué aplicar.
- `/ng design check` hace solo la comprobación visual.

La comprobación también funciona sin IA: `node .claude/ng-crew/check-ui.mjs` arranca tu aplicación, abre cada ruta en cada ancho y tema, y avisa de desbordes, problemas de accesibilidad (axe, WCAG 2.2 AA), foco de teclado invisible y errores de consola. Hace capturas, guarda como deuda los problemas que ya existían y no añade Playwright a tu proyecto. Necesitas Chrome o Edge, o `npx playwright@1 install chromium`.

### No todo depende del prompt

![Un script rechaza un import entre features y un hook bloquea un push directo a main.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/reglas.png)

- **Capas comprobables.** `/ng init` genera `docs/architecture/blueprint.json` y un script verifica los imports contra él. Puedes usarlo en CI sin IA: `node .claude/ng-crew/check-architecture.mjs`. La deuda que ya existe queda en un baseline; solo falla la nueva.
- **Hook de protección.** Bloquea push a `main`, `master`, `develop` y `production`, push forzado, `--no-verify`, despliegues y acceso a `.env`. Los agentes de revisión no pueden escribir, tampoco por Bash.
- **Tú decides lo que se publica.** El push y la creación del PR piden confirmación.

### MCP de Angular en proyectos antiguos

`npx @angular/cli mcp` delega en la CLI instalada en el proyecto. Probado en diciembre de 2026:

| Proyecto | Comando directo | Con el lanzador de ng-crew |
| --- | --- | --- |
| Angular 22 | 9 herramientas | 9 herramientas |
| Angular 20 | 3 herramientas | 9 herramientas, build incluido |
| Angular 18 | No arranca | 9 herramientas, build incluido |

El lanzador arranca la CLI actual fuera del proyecto y le pasa `--root`, sin tocar tus dependencias. Para fijar una versión: `NG_CREW_CLI=@angular/cli@22`.

### Límites

- El hook es una red de seguridad, no un sandbox. Protege también tus ramas en GitHub.
- La auditoría no sustituye un pentest ni ve tu backend.
- El comprobador revisa imports de TypeScript, no la calidad del diseño. Lee el `tsconfig.json` de la raíz.
- Requiere `angular.json`: los workspaces de Nx sin ese archivo no están soportados.
- La comprobación visual abre rutas por URL: no cubre páginas con inicio de sesión ni navegadores que no sean Chromium.
- Una feature completa usa varios agentes y consume más tokens que un solo prompt.

### Ejemplo

![El revisor aprobó el cambio; el agente de seguridad encontró que un nombre de cliente podía convertirse en una fórmula en el CSV.](https://raw.githubusercontent.com/dmarmijosa/ng-crew/main/docs/img/seguridad.png)

[`pedidos-app/`](https://github.com/dmarmijosa/ng-crew/tree/main/pedidos-app) es una aplicación creada desde cero con estos agentes. El resultado de cada paso está en [docs/prueba-pedidos-app.md](https://github.com/dmarmijosa/ng-crew/blob/main/docs/prueba-pedidos-app.md).

### Desarrollo

```bash
npm install && npm test
npm run build:gist     # regenera gist/ng-crew.mjs tras editar template/
```

Proyecto independiente, sin relación con Google, el equipo de Angular ni Anthropic. Licencia MIT.
