# TanStack Query y SWR para datos remotos

## Por qué
`loadRows` pide cada página otra vez: volver a una página vista espera al servidor y una edición
guardada en otra parte de la app no refresca la tabla. Quien ya usa TanStack Query o SWR quiere que
la tabla use su caché.

## Objetivos
- `useQueryRows` en `@isai_dev/data_table_lib/query` y `useSwrRows` en `@isai_dev/data_table_lib/swr`.
- Páginas vistas al instante desde la caché, refresco en segundo plano, la página anterior visible
  mientras llega la nueva, espera de 300 ms al escribir, error con botón «Reintentar».
- `queryClient.invalidateQueries({ queryKey })` (o `mutate`) refresca la tabla.

## No objetivos
- No cambia `loadRows` ni añade dependencias al núcleo.
- La exportación CSV completa sigue resolviéndose con `csvExport.onExport` (recibe búsqueda, filtros y orden).

## Enfoques
1. **Hook por librería que devuelve props del modo manual** (elegido): no toca `loadRows`, comparte la
   caché de la app y permite invalidar desde fuera.
2. Caché interna en `loadRows`: sin instalar nada, pero no comparte caché con la app; descartado.

## Diseño
```jsx
const table = useQueryRows({ queryKey: ['productos'], queryFn: fetchProductos, pageSize: 20 });
<Table columns={columns} {...table} searchable />
```
- `queryFn(query, { signal })` tiene la misma forma que `loadRows`: recibe `{ search, filters, sort,
  pageIndex, pageSize }` y devuelve `{ rows, total }`.
- La clave de caché es `[...queryKey, query]`. TanStack usa `placeholderData: keepPreviousData`;
  SWR usa `keepPreviousData: true`. Opciones extra pasan con `queryOptions` / `swrOptions`.
- El hook guarda búsqueda, filtros, orden y página, y devuelve `rows`, `rowCount`, `loading`,
  `refreshing`, `error`, `onRetry`, `manualPagination/Filtering/Sorting`, `paginationEnabled` y los
  pares valor/callback controlados. Opciones iniciales: `pageSize`, `search`, `filters`, `sort`.
- Núcleo: dos props nuevas y genéricas para cualquier modo manual. `onRetry` muestra «Reintentar»
  junto a `error`; `refreshing` marca la tabla como ocupada sin ocultar las filas.
- Las librerías son dependencias opcionales (`peerDependenciesMeta`) y externas en el build;
  cada ruta tiene su `.d.ts`.

## Para quien construye
Nombres internos, la forma exacta de los tipos y los ejemplos de la documentación.
