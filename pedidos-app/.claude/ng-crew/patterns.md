# Catálogo de arquitecturas y patrones

En un proyecto existente sirve para **nombrar** lo que hay. En uno nuevo, para elegir la opción más simple que resuelva el problema.

## Arquitectura

| Arquitectura | Encaja cuando | Evítala cuando | Capas típicas |
| --- | --- | --- | --- |
| **Por features** | Una aplicación, un equipo, dominio sencillo. Opción por defecto | Varias áreas de negocio con reglas propias | `core`, `shared`, `features/*` |
| **Dominios verticales** (DDD ligero) | Varias áreas de negocio o equipos | CRUD pequeño | `domains/*/{feature,ui,data,model}`, `shared` |
| **Hexagonal** | Lógica compleja en cliente, backend cambiante, offline | El cliente solo muestra datos | `*/{domain,application,infrastructure,ui}` |
| **Monorepo con librerías** | Varias aplicaciones que comparten código | Una sola aplicación pequeña | `apps/*`, `libs/*` |
| **Microfrontends** | Equipos que **necesitan** desplegar por separado | Solo se busca orden en el código | Shell y remotos; dominios verticales dentro |

Se puede empezar por features y extraer dominios. Empezar con microfrontends rara vez se puede deshacer barato.

Capas para hexagonal dentro de cada dominio:

```json
{ "name": "domain", "path": "src/app/*/domain", "isolated": true, "canImport": [] },
{ "name": "application", "path": "src/app/*/application", "isolated": true, "canImport": ["domain"] },
{ "name": "infrastructure", "path": "src/app/*/infrastructure", "isolated": true, "canImport": ["application", "domain"] },
{ "name": "ui", "path": "src/app/*/ui", "isolated": true, "canImport": ["application", "domain"] }
```

## Estado

Sube de nivel solo cuando el anterior duela: signals en el componente → servicio con signals → store ligero por feature → store global con eventos. No mezcles dos soluciones para lo mismo.

## Patrones de diseño

| Patrón | Problema que resuelve | Señal de que sobra |
| --- | --- | --- |
| Contenedor / presentación | Componentes que mezclan datos y vista | El presentacional tiene un único uso trivial |
| Facade | La vista conoce demasiados servicios | Solo reenvía llamadas a un servicio |
| Repository + Adapter | El DTO del backend se filtra por toda la aplicación | El modelo es idéntico y estable |
| Strategy con `InjectionToken` | Variantes por cliente, entorno o proveedor | Solo hay una implementación prevista |
| Interceptor | Autenticación, errores o trazas repetidos por petición | Afecta a una sola petición |
| Composición con directivas | Comportamiento de interfaz repetido | Se usa una vez |

Un patrón se justifica con un problema presente en el código, no con uno posible.
