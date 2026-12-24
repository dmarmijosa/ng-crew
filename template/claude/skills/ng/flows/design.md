# Flujo design

`ng-design-lead` coordina a los especialistas; tú hablas con la persona y le pides las decisiones.

1. **Analizar.** Lanza `ng-design-lead` en primer plano:
   - `design init`, o si falta `docs/design/design.json`: modo DETECTAR, aunque la petición sea concreta; inclúyela literal.
   - Una petición concreta ("mejora el móvil", "revisa los colores"): modo ANALIZAR, con la petición literal.
   - `design check`: solo `ng-visual-tester`, y termina en el paso 3 con su informe.
2. **Si devuelve encargos sin lanzar** (no dispone de `Agent`), lánzalos tú en el orden indicado y vuelve a lanzarlo con los resultados para que cierre el plan.
3. **Presentar.** Muestra los fallos, las mejoras y las `DECISIÓN` por separado, con las capturas más útiles. Pide elegir. Los cambios de identidad visual o de librería nunca se dan por aprobados.
4. **Preparar.** Como en el flujo feature: `git status` y rama `style/<nombre>`.
5. **Aplicar.** `ng-design-lead` en modo APLICAR **solo** con los puntos elegidos.
6. **Revisar.** `ng-tester` ejecuta la suite y `ng-reviewer` revisa el diff. Si se tocó HTML, comprueba que los tests siguen buscando por rol y texto.
7. **Cerrar.** Antes y después con medidas, lo no comprobado, y ofrece `/ng pr`.
