Pedirle código a una IA es fácil. Que respete la arquitectura de tu proyecto, no tanto.

He creado ng-crew: un orquestador de agentes de Claude Code para Angular, conectado al MCP oficial de Angular.

Lo añades a tu proyecto y ejecutas /ng init. Detecta cómo está construido, qué capas tiene y qué patrones sigue, y lo deja documentado. Si el proyecto es nuevo, propone una arquitectura.

Después solo describes la feature:

/ng añade una página de pedidos con filtro por estado

Y trabajan seis agentes:
→ Arquitecto: la diseña siguiendo el patrón del proyecto
→ Desarrollador: la implementa
→ Tester: comprueba los criterios de aceptación
→ Revisor: busca errores y desviaciones
→ Seguridad: audita XSS, sesión, CSRF, SSR, secretos y dependencias
→ Mantenimiento: actualiza versiones, un paso por PR

Lo que más me interesaba: que las reglas importantes no dependan solo del prompt.
• Un script comprueba que los imports respetan las capas, y sirve también en CI, sin IA.
• Un hook bloquea el push a main, los despliegues y el acceso a .env.
• El PR no se crea sin tu visto bueno.

Lo probé creando una app de pedidos desde cero. Pedí un filtro y una exportación a CSV con una sola frase. El arquitecto y el revisor dieron el diseño por bueno; el agente de seguridad encontró que un nombre de cliente podía colar una fórmula en el CSV. Por eso son agentes separados.

Un detalle que descubrí por el camino: en un proyecto Angular 18 el MCP oficial no arranca, porque la CLI delega en la versión local. Arrancándolo desde fuera del proyecto con --root, funciona con todas sus herramientas y sin tocar dependencias.

Para probarlo en tu proyecto Angular:
npx @dmarmijosa/ng-crew

Es una primera versión, con código abierto y licencia MIT:
https://github.com/dmarmijosa/ng-crew

¿Qué regla de arquitectura se rompe más a menudo en tus proyectos?

#Angular #ClaudeCode #MCP #ArquitecturaDeSoftware #IA
