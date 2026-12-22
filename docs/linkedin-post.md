🇪🇸 Pedirle código a una IA es fácil. Que respete la arquitectura de tu proyecto, no tanto.

He creado ng-crew: agentes de Claude Code para Angular, conectados al MCP oficial de Angular.

Detectan cómo está construido tu proyecto y lo documentan. Después solo describes la feature:

/ng añade un filtro por estado y exportación a CSV

Un arquitecto la diseña, un desarrollador la implementa, un tester la prueba y dos agentes la revisan: uno busca errores y otro, ataques.

Y hay reglas que no dependen del prompt:
• Un script comprueba las capas, también en CI y sin IA.
• Un hook bloquea el push a main y los despliegues.
• El PR no se crea sin tu visto bueno.

En la prueba, el revisor aprobó esa exportación. El agente de seguridad vio que el nombre de un cliente podía colar una fórmula en el CSV. Por eso son agentes separados.

Es una primera versión, de código abierto:
npx @dmarmijosa/ng-crew

¿Qué regla de arquitectura se rompe más en tus proyectos?

———

🇬🇧 Asking AI for code is easy. Getting it to respect your project's architecture is harder.

I built ng-crew: Claude Code agents for Angular, connected to the official Angular MCP server.

They work out how your project is built and write it down. Then you just describe the feature:

/ng add a status filter and CSV export

An architect designs it, a developer builds it, a tester tests it, and two agents review it: one looks for bugs, the other for attacks.

And some rules don't depend on the prompt:
• A script checks the layers, in CI too, with no AI.
• A hook blocks pushes to main and deployments.
• No PR is created without your approval.

In my test, the reviewer approved that export. The security agent saw that a customer's name could slip a formula into the CSV. That's why they are separate agents.

It's an early, open source version:
npx @dmarmijosa/ng-crew

Which architecture rule gets broken most in your projects?

https://github.com/dmarmijosa/ng-crew

#Angular #ClaudeCode #Claude #MCP #AIAgents #AgentesIA #TypeScript #Frontend #WebDevelopment #DesarrolloWeb #SoftwareArchitecture #ArquitecturaDeSoftware #CodeReview #CyberSecurity #OpenSource #DevTools #IA
