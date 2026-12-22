# 0001. Arquitectura por features

- Fecha: 2026-12-22
- Estado: aceptada

## Contexto

Panel interno de pedidos, con productos y clientes previstos. Tres personas, un despliegue, sin SSR ni SEO. Aún no hay backend: los datos salen de un JSON estático que se sustituirá por una API REST. No se conocen reglas de negocio complejas en el cliente.

## Decisión

Una sola aplicación organizada por features, con las capas `app`, `core`, `features/*` y `shared`. Las features están aisladas entre sí y `check-architecture.mjs` lo comprueba.

El cambio de JSON a REST se limita a un servicio de datos por feature. No se añade interfaz de repositorio, facade ni store: hoy habría una sola implementación y una sola página.

## Alternativa descartada

**Dominios verticales** (`domains/*/{feature,ui,data,model}`). Separa mejor las áreas con reglas propias, pero aquí añade cuatro carpetas por área para un dominio que sobre todo muestra datos.

## Consecuencias

- Hay poco que aprender y cada área se localiza en una carpeta.
- Pedidos, productos y clientes están relacionados: habrá presión para importar entre features. Se resuelve enlazando por URL o moviendo lo común a `shared` o `core`.
- `shared` puede crecer sin control. Solo entra lo que ya usan dos features.

## Señales para revisar la decisión

- Una feature acumula reglas de negocio propias o varias páginas con estado compartido: pasar esa área a dominio vertical.
- `shared` o `core` se llenan de conceptos de negocio.
- Un segundo equipo necesita trabajar o desplegar por separado.
