# Prueba: equipo de diseño sobre pedidos-app

23 de diciembre de 2026 · Angular 22 · Playwright y axe-core sin instalar en el proyecto

**Cómo se hizo.** Cada agente se ejecutó aislado con su archivo de instrucciones. El entorno de prueba no permite que un subagente lance a otros, así que se comprobó el plan alternativo: `ng-design-lead` preparó los encargos y el orquestador los lanzó.

| Agente | Resultado |
| --- | --- |
| `check-ui.mjs` | 6 combinaciones, 0 fallos automáticos |
| `ng-visual-tester` | Ve en las capturas lo que el script no detecta: a 320 px, la tabla esconde Fecha, Estado y Total sin apenas avisar |
| `ng-responsive` | Mide tres soluciones y propone filas tipo tarjeta. El problema llega hasta unos 705 px, así que afecta también a 1280 con zoom del 200 % |
| `ng-styles` | Base sana. Foco y botones repetidos deberían ser globales. No hay motivo para una librería |
| `ng-color` | Sin fallos de contraste. Tres tokens cubren todos los usos |

**Mejoras al kit surgidas de la prueba:** solo un agente usa el verificador a la vez (compartían capturas), se comprueba también a 640 px, y el veredicto cuenta lo que se ve, no solo lo que mide el script.

**Sin probar:** `ng-design-lead` lanzando él mismo a sus agentes en Claude Code, el modo APLICAR, las herramientas `browser_*` y proyectos con Material, PrimeNG, Tailwind o Bootstrap.
