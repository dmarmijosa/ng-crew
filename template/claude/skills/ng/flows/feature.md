# Flujo feature

La persona solo describe lo que quiere; el patrón lo pone el blueprint.

1. **Preparar.** Revisa `git status`. Si hay cambios ajenos sin confirmar, pregunta. Si la rama es la principal, crea `feat/<nombre>` o `fix/<nombre>`.
2. **Diseñar.** `ng-architect`, modo DISEÑAR. Muestra el plan en breve y sigue, salvo que haya un motivo para preguntar.
3. **Implementar.** `ng-developer` con el diseño completo y los archivos que debe imitar.
4. **Probar.** `ng-tester` con los criterios de aceptación. En una corrección, el test que reproduce el fallo va **antes** del paso 3; si la feature incluye una corrección, encárgalo aparte antes de implementar.
5. **Revisar.** `ng-reviewer` y `ng-security` en paralelo sobre los cambios. Si el cambio toca plantillas o estilos y existe `docs/design/design.json`, también `ng-visual-tester`; añade antes a ese archivo las rutas nuevas.
6. **Corregir.** Comprueba tú mismo cada hallazgo. Los `BLOQUEANTE`, `IMPORTANTE`, `CRÍTICO`, `ALTO` y los `MEDIO` que introduce el cambio vuelven a `ng-developer`; repite 4 y 5 solo sobre lo corregido.
7. **Cerrar.** Resume y ofrece `/ng pr`.

Cambio trivial (texto, estilo, una línea): salta el paso 2 y usa solo `ng-reviewer` en el 5.
