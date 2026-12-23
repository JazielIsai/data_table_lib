# Filtros por tipo

Aprobado el 2026-12-23.

## Intención

Hoy cada filtro de columna es un texto que se busca dentro de la celda: escribir `10` encuentra 10, 100 y 310. En tablas de trabajo real (pedidos, facturas, inventario) hace falta filtrar números por rango, fechas por rango y columnas con valores fijos por una lista. Esta versión añade esos tres filtros sin cambiar nada para quien ya usa los filtros de texto.

## Objetivos

- `filter: 'range'` en una columna: dos campos numéricos, «mín.» y «máx.».
- `filter: 'dateRange'`: dos campos de fecha, «desde» y «hasta».
- `filter: 'options'`: un botón que abre una lista con casillas. Usa `column.options` (`[{ value, label }]`); si la columna no tiene, usa los valores distintos de las filas cargadas, ordenados. En columnas `checkbox` y `switch` las opciones son Sí / No (`true` / `false`).
- `filter` implica `filterable`; no hace falta poner ambos.
- Cada filtro activo tiene un botón «×» para limpiarlo.
- Los mismos controles en la tabla (fila de filtros) y en la galería.
- Funciona con datos locales, `manualFiltering`, `loadRows`, `useQueryRows` y `useSwrRows`.
- Vistas guardadas y enlaces compartidos conservan los filtros nuevos.
- Textos en los cuatro idiomas (es, en, fr, pt) y etiquetas accesibles en cada control.

## No objetivos

- Operadores a elegir («mayor que», «distinto de»).
- Combinar condiciones con O.
- Elegir el filtro automáticamente a partir de `type`.

## Anti-objetivos

- Que una tabla existente cambie de comportamiento sin tocar su código. Sin `filter`, todo sigue igual: texto, `Record<string, string>`, mismo marcado.
- Que un proyecto TypeScript que hoy compila deje de compilar al actualizar.

## Enfoques considerados

1. **Elegir el filtro por `type`** (número → rango, fecha → rango, select → opciones). Cero configuración, pero cambia el valor que reciben `loadRows` y `onFiltersChange` para columnas que hoy filtran por texto: rompe APIs existentes sin aviso. Descartado.
2. **Pedirlo de forma explícita con `filter`** en la columna. Un prop más, pero nada cambia hasta que alguien lo pide. **Elegido por el usuario.**
3. **Sólo `filterFn` + render propio del control.** Máxima libertad, pero cada app reharía lo mismo. Descartado.

## Valores

| `filter` | Valor guardado | Coincide cuando |
| --- | --- | --- |
| *(sin)* | `string` | como hoy |
| `'range'` | `{ min?: number, max?: number }` | `min <= valor <= max` |
| `'dateRange'` | `{ min?: 'YYYY-MM-DD', max?: 'YYYY-MM-DD' }` | el día de la celda está entre `min` y `max` |
| `'options'` | `Array<string \| number \| boolean>` | el valor de la celda está en la lista |

Reglas:
- Los extremos cuentan. Falta un extremo → sólo se aplica el otro.
- Filtro vacío (`{}`, ambos extremos vacíos, `[]`) → no filtra y la clave se quita del objeto `filters` que se emite.
- Rango numérico: la celda se convierte con `Number`; si no da un número finito (incluido `null`), la fila no pasa mientras haya algún extremo.
- Rango de fechas: el día de la celda sale de un `Date` (fecha local) o de un texto ISO (`'2026-12-01'` o `'2026-12-01T10:00…'`, se toman los 10 primeros caracteres). Una celda sin fecha válida no pasa. Se compara como texto `YYYY-MM-DD`.
- Opciones: se compara `String(valor)` con `String(opción)`. Si la celda es un arreglo (`checkbox-group`), pasa si alguno de sus valores está en la lista.
- `filterFn`, si existe, sigue mandando y recibe el valor nuevo tal cual.

## Datos del servidor

`loadRows`, los hooks y `onFiltersChange` reciben los valores de la tabla tal cual (objetos y arreglos). Con datos remotos, escribir en un campo de rango espera 300 ms antes de consultar, igual que la búsqueda; elegir una opción o una fecha consulta al momento. Con datos remotos y sin `options`, la lista sólo puede mostrar los valores de la página cargada: el README recomienda declarar `options`. El README trae un ejemplo de cómo enviar rangos y listas en la URL.

## Vistas y enlaces

`compactView` y `normalizeView` aceptan los valores nuevos cuando su forma coincide con el `filter` de la columna (rango con números finitos, fechas `YYYY-MM-DD`, arreglo de primitivos) y descartan los que no. Los filtros de texto siguen como hoy. El formato del enlace no cambia de versión: los enlaces viejos siguen funcionando.

## Compatibilidad de tipos

- Nuevo tipo exportado `FilterValue = string | { min?: number | string; max?: number | string } | Array<string | number | boolean>`.
- `filters` pasa a `Record<string, FilterValue>`.
- Las funciones que reciben filtros (`filterFn`, `onFiltersChange`, `loadRows`, `queryFn`/`fetcher`, `csvExport.onExport`) se declaran con sintaxis de método para que una función existente tipada con `string` siga compilando.
- Prueba de tipos que demuestre que el código de hoy compila.

## Decisiones dejadas al constructor (mis decisiones, marcadas así)

- Marcado y estilo del menú de opciones: reutilizar el patrón de menú emergente que ya usa la librería (panel de columnas / vistas), con cierre por Escape y al hacer clic fuera.
- Texto del botón de opciones: «Todos» sin selección, el nombre de la opción si hay una, «N seleccionadas» si hay varias.
- Los campos del rango aceptan valores parciales mientras se escribe; un `min` mayor que `max` simplemente no da filas (sin corregir).
- Ejemplo en `examples/` (pedidos: monto por rango, fecha por rango, estado por opciones), historia de Storybook y demo del sitio.
