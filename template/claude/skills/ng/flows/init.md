# Flujo init

1. ¿Existe ya `docs/architecture/blueprint.json`? Pregunta si se quiere actualizar y conserva las decisiones previas.
2. Mira si el proyecto es nuevo (solo el esqueleto de `ng new`) o existente.

**Existente:** encarga a `ng-architect` el modo DETECTAR. Muestra patrón, capas, feature de referencia, infracciones registradas como deuda y las tres mejoras con más impacto. Pide que la persona confirme que refleja lo que el equipo quiere: a partir de aquí todo código nuevo lo seguirá.

**Nuevo:** pregunta en un solo mensaje qué hace la aplicación, cuántas personas o equipos trabajarán en ella, si necesita SSR/SEO y si se desplegará por partes. Encarga a `ng-architect` el modo PROPONER. Tras la aprobación, que escriba el blueprint y un ADR `0001`; que diseñe también una feature de referencia mínima; `ng-developer` la implementa y `ng-tester` la prueba. No crees carpetas vacías: cada capa nace con su primer archivo.

Si la aplicación tiene interfaz, ofrece `/ng design init` al terminar.

Mejoras detectadas: se recomiendan, no se aplican en este flujo.
