# Flujo maintain

1. `ng-maintainer` en modo PLAN. Para mejoras de arquitectura, añade `ng-architect` en modo DETECTAR y compara con el blueprint.
2. Presenta la lista: paso, motivo, riesgo, esfuerzo. Pide elegir uno.
3. Rama `chore/<paso>` y `ng-maintainer` en modo APLICAR con **ese** paso.
4. `ng-tester` ejecuta la suite; `ng-reviewer` revisa el diff.
5. Si cambió el patrón o el stack, `ng-architect` actualiza el blueprint y añade un ADR.
6. Resume y ofrece `/ng pr`. Un paso, un PR.
