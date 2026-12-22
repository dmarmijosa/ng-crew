# Prueba: pedidos-app desde cero

22 de diciembre de 2026 · Angular 22.3 · proyecto creado con `ng new`

**Cómo se hizo.** Cada agente se ejecutó como un subagente aislado con su archivo de instrucciones y el MCP real de Angular. El papel de `/ng` lo hizo Claude siguiendo los flujos a mano, sin el comando dentro de Claude Code.

| Paso | Resultado |
| --- | --- |
| `init` · ng-architect | Arquitectura por features, blueprint y ADR. Descarta dominios verticales por excesivos |
| `init` · ng-developer | Feature de referencia `orders` |
| `init` · ng-tester | 11 tests nuevos. Encuentra un defecto: con una respuesta `null`, la página se queda cargando |
| `feature` · ng-architect | Diseño a partir de "añade a pedidos un filtro por estado y exportación a CSV" |
| `feature` · ng-developer | Implementación sin dependencias ni capas nuevas |
| `feature` · ng-tester | 28 tests nuevos |
| `feature` · ng-reviewer | Aprueba |
| `feature` · ng-security | Encuentra una inyección de fórmulas en el CSV que el diseño y la revisión no vieron |
| Corrección | 5 tests que fallaban antes y pasan después. La aplicó el orquestador, no ng-developer |

**Estado al terminar esa prueba:** 47 tests pasan, build correcto, 0 infracciones de capas. Al añadir a propósito una feature que importaba de otra, el comprobador la rechazó.

**Después** se añadió la página de detalle del pedido (`/orders/:id`), que sigue el mismo patrón. Con ella pasan 68 tests, el build es correcto y sigue habiendo 0 infracciones de capas.

**Coste:** 8 ejecuciones de agentes, unos 960.000 tokens de subagentes en total. Cada una duró entre 40 segundos y 3 minutos y medio.

**Mejoras al kit surgidas de la prueba:** alternativa cuando `search_documentation` no responde, reglas para la primera feature, exportaciones en la auditoría de seguridad, y los hallazgos medios que introduce un cambio también se corrigen.

**Sin probar:** `maintain`, `pr` contra GitHub, un proyecto existente con deuda, y el CSV en Excel.
