# Arquitectura de pedidos-app

Panel interno para que el personal de la tienda consulte y gestione pedidos. Áreas: pedidos ahora; productos y clientes más adelante. Equipo de 3 personas, un solo despliegue, sin SSR ni SEO.

> Las capas marcadas con (*) aún no existen: se crean con su primer archivo.

## Stack

- Angular 22.3, componentes standalone, sin zone.js y con `OnPush` por defecto.
- TypeScript 6.0. `strict` y `strictTemplates` están activos por defecto aunque no aparezcan en `tsconfig.json`: no los desactives.
- CSS por componente, Vitest con jsdom, Prettier. No hay linter.

## Patrón: por features

Cada área de negocio es una carpeta en `src/app/features/` con sus rutas, modelo, acceso a datos y vista. Es la opción más simple que sirve para una aplicación, un equipo y un dominio que sobre todo muestra datos. Alternativa descartada y señales para cambiar de idea: [ADR 0001](decisions/0001-arquitectura-por-features.md).

## Capas

| Capa     | Ruta                      | Contiene                                                            | Puede importar de      |
| -------- | ------------------------- | ------------------------------------------------------------------- | ---------------------- |
| app      | `src/app`                 | Arranque, `app.config.ts`, rutas raíz y marco visual                | core, features, shared |
| core     | `src/app/core` (*)        | Piezas únicas de toda la aplicación: sesión, interceptores          | shared                 |
| features | `src/app/features/<área>` | Todo lo propio de un área                                           | core, shared           |
| shared   | `src/app/shared` (*)      | Componentes, pipes y tipos sin estado usados por dos o más features | ninguna                |

- Una feature nunca importa de otra. Se enlazan por URL. Si dos necesitan lo mismo, se mueve a `shared` (tipos, interfaz) o a `core` (servicio único).
- `core` y `shared` se crean con su primer archivo, no antes.
- Dentro de una feature no hay subcarpetas hasta que tenga más de una página.

## Convenciones

| Tema        | Regla                                                                                                                                                                                                               | Ejemplo                                    |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Nombres     | Código en inglés, interfaz en español. Archivos y clases sin sufijo `Component` ni `Service`                                                                                                                        | `src/app/app.ts` (`App`)                   |
| Rutas       | Cada feature exporta sus rutas; la raíz las carga con `loadChildren`. Cada página define `title`. Los parámetros llegan como `input()` (`withComponentInputBinding`)                                                | `src/app/features/orders/orders.routes.ts` |
| Modelo      | Un archivo por entidad con tipos y etiquetas                                                                                                                                                                        | `src/app/features/orders/order.ts`         |
| Datos       | Un `<Entidad>Api` por feature con `@Service()`. Solo él conoce URLs. Lecturas con `httpResource`, escrituras con `HttpClient`                                                                                       | `src/app/features/orders/orders-api.ts`    |
| Estado      | Signals en el componente. Se sube a un servicio de la feature solo si lo comparten dos páginas. Sin store global                                                                                                    | `src/app/features/orders/orders-page.ts`   |
| Vista       | Una página enlazada a la ruta. Se extrae un componente presentacional cuando crece o se reutiliza                                                                                                                   | `src/app/features/orders/orders-page.html` |
| Estados     | Toda lectura muestra, en este orden: cargando, error, vacío, datos. `value()` lanza una excepción si hay error: no la leas antes de comprobarlo. En un detalle, "vacío" es "no encontrado" y se distingue del error | `src/app/features/orders/orders-page.html` |
| Errores     | Mensaje comprensible y botón de reintento en la página. Los no capturados, con el listener global                                                                                                                   | `src/app/app.config.ts`                    |
| Formularios | Signal Forms (`@angular/forms/signals`)                                                                                                                                                                             | `src/app/features/orders/orders-page.ts`   |
| Estilos     | Globales y variables en `src/styles.css`; el resto, junto al componente                                                                                                                                             | `src/app/app.css`                          |
| Tests       | `*.spec.ts` junto al archivo. HTTP simulado con `provideHttpClientTesting()`                                                                                                                                        | `src/app/app.spec.ts`                      |

Además: `inject()` en vez de constructor, `@if`/`@for`, sin `any`, HTML semántico y WCAG AA.

## Datos y API

Los datos salen de `public/api/orders.json`, pedido por HTTP como `api/orders.json`. Al llegar la API REST cambia solo `orders-api.ts`. Si el contrato real difiere de `Order`, se convierte ahí con `parse`; no se crea un DTO antes.

`OrdersApi.byId` busca en la lista mientras no haya endpoint de detalle y devuelve `undefined` si el pedido no existe. Con la API REST, el 404 se convierte en `undefined` dentro de `orders-api.ts`.

`httpResource` no valida la forma del JSON: el tipo es una promesa, no una comprobación. Toda lectura de una lista usa `parse` para rechazar lo que no sea un array, y así un cuerpo inesperado acaba en el estado de error. Los campos de cada elemento aún no se validan. Todo lo que hay en `public/` es público en el despliegue: **solo datos ficticios**.

## Feature de referencia

`src/app/features/orders`. Las features nuevas copian su estructura.

## Comandos

- Desarrollo: `npm start`
- Build: `npm run build`
- Tests: `npm test -- --watch=false`
- Formato: `npx prettier --check src`
- Capas: `node .claude/ng-crew/check-architecture.mjs`
- Lint: no configurado.

## Desviaciones conocidas

- `src/main.ts`, generado por `ng new`, no cumple el formato de Prettier.

## Mejoras recomendadas

| Mejora                                                                                            | Impacto | Esfuerzo |
| ------------------------------------------------------------------------------------------------- | ------- | -------- |
| Definir autenticación y permisos antes de usar datos reales; la autorización la aplica el backend | Alto    | Medio    |
| Ejecutar build, tests y comprobación de capas en CI                                               | Alto    | Bajo     |
| Validar en `parse` cada elemento al conectar la API REST                                          | Medio   | Bajo     |
| Mover el foco al navegar entre páginas                                                            | Medio   | Bajo     |
| Añadir angular-eslint con reglas de accesibilidad en plantillas                                   | Medio   | Bajo     |
| Página para rutas desconocidas                                                                    | Bajo    | Bajo     |
