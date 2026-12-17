# Datos remotos con una función — diseño corto

Fecha: 2026-12-17 · Estado: aprobado en conversación

**Intención.** Conectar una API hoy exige ~40 líneas: ocho estados, un efecto con cancelación y seis props `manual*`/`rowCount`. Debe bastar una función.

## API
```jsx
<Table columns={columns} searchable refreshKey={version}
  loadRows={async ({ search, filters, sort, pageIndex, pageSize }, { signal }) => ({ rows, total })} />
```
- `loadRows(query, { signal })` devuelve `{ rows, total }` (o una promesa). Sin `total`, se usa `rows.length`.
- `refreshKey`: cualquier valor; al cambiar se vuelve a consultar.

## Comportamiento
- Activa paginación y `manualSorting`/`manualFiltering`/`manualPagination`; `rowCount` sale de `total`.
- La consulta usa el estado que la tabla ya resuelve (controlado o interno), así vistas guardadas y enlaces disparan la consulta correcta.
- Escribir en la búsqueda espera 300 ms; otros cambios consultan al momento. La página se reinicia en el mismo paso, así no hay petición intermedia.
- Cada consulta nueva aborta la anterior (`signal`) y se ignoran respuestas tardías.
- Primera carga: mensaje de carga. Después: filas actuales atenuadas (`dt-refreshing`) con `aria-busy`.
- Error: mensaje con botón **Reintentar** (`labels.retry`; mensaje por defecto `labels.loadError`).
- CSV sin `onExport`: alcance `filtered` pide todas las filas filtradas a `loadRows`; `page` y `selected` usan las filas cargadas.
- `TableEdit`: tras un `onSave` correcto se vuelve a consultar la página.
- `loading`/`error` externos se suman. Con `loadRows`, se ignora `rows`.

**No cambia:** nada para quien no usa `loadRows`.

**Pruebas:** espera de búsqueda, respuesta tardía ignorada y señal abortada, error y reintento, `refreshKey`, CSV completo, recarga tras guardar, vista inicial desde enlace; navegador con `RemoteExample` reescrito.
