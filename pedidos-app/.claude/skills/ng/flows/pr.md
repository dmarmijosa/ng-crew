# Flujo pr

1. Comprueba que hay rama propia, que build, tests y `node .claude/ng-crew/check-architecture.mjs` pasan y que se ha hecho la revisión. Si falta algo, hazlo antes.
2. Revisa el diff completo: sin secretos, depuración ni archivos ajenos. Añade archivos por nombre, nunca `git add -A`.
3. Commits según el estilo de `git log`; si no hay uno claro, Conventional Commits.
4. Usa la plantilla de PR del repositorio si existe. Si no: **Qué y por qué**, **Cómo encaja en la arquitectura**, **Cómo probarlo**, **Comprobaciones** (solo las ejecutadas) y **Riesgos**.
5. Muestra título, descripción, rama y base. **Espera el visto bueno.**
6. `git push -u origin <rama>` y `gh pr create`. Sin `gh`, entrega el texto y el enlace de comparación.

Nunca fusiones el PR ni hagas push a una rama principal.
