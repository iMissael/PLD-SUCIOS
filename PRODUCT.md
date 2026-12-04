# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Personal interno de PLD: ADMIN, ANALISTA y CONSULTA.

## Product Purpose

Panel operativo para revisar acreditados y sus datos asociados. La prioridad
confirmada para esta interfaz es consultar acreditados, su nivel de riesgo y
sus detalles rápidamente.

## Positioning

No se ha establecido una diferenciación de producto frente a otras herramientas.

## Operating Context

Uso interno con sesión autenticada. El acceso a pestañas y acciones depende del
rol del usuario.

## Capabilities and Constraints

- Inicio de sesión contra la API NestJS mediante JWT.
- Consulta, alta, edición y eliminación de acreditados; creación de movimientos
  que generan alertas en la Matriz PLD.
- Según rol, consulta y administración de empleados y productos de crédito.
- El rediseño debe conservar las funciones, permisos, pestañas, acciones y
  terminología existentes.
- Las llamadas de datos dependen del servicio API configurado por
  `NEXT_PUBLIC_API_URL`.

## Evidence on Hand

- Implementación web actual en `socios-front/pages/index.js` y
  `socios-front/components/`.
- No se identificaron logotipo ni recursos de marca en el frontend inspeccionado.
- Los datos visibles provienen de la API; no se deben presentar cifras de
  negocio inventadas como métricas reales.

## Product Principles

- Hacer que la revisión de acreditados sea la tarea más rápida de completar.
- Mantener claros los datos de identidad, estatus y riesgo.
- Respetar permisos por rol y no ocultar errores de carga o guardado.
- Conservar los flujos existentes al actualizar la presentación visual.
