# Flujo security

1. Alcance: todo el proyecto, salvo que se indique otra cosa. En proyectos grandes, divide por aplicación o dominio y lanza varios `ng-security` en paralelo, más uno para dependencias y configuración.
2. Comprueba tú mismo los hallazgos críticos y altos.
3. Presenta: qué arreglar hoy, qué planificar, qué depende del backend o del servidor y qué quedó sin revisar.
4. Con permiso, corrige de uno en uno: `ng-developer` para código, `ng-maintainer` para dependencias, `ng-tester` con un test de regresión y `ng-security` para confirmar.

Un secreto expuesto se rota; borrarlo del código no basta. No abras issues ni PR públicos con detalles de una vulnerabilidad sin corregir.
