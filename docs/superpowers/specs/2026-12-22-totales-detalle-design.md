# Totales por columna y filas con detalle

## Para qué

Las tablas de administración (pedidos, ventas, inventario) casi siempre necesitan dos cosas que la librería no tiene:

1. **Un total al pie** de las columnas numéricas («Total · 24 pedidos · $18,420.50») que siga a la búsqueda y los filtros.
2. **Ver más de una fila sin salir de la tabla**: abrir un pedido para ver sus productos, su historial o notas, debajo de la fila.

Éxito: quien usa la librería añade `total: 'sum'` a una columna y `renderDetail` a la tabla, y obtiene ambas cosas funcionando con paginación, virtualización, selección, edición, teclado, temas, idiomas y exportación, sin configurar nada más. Saldrá en la versión 2.4.0, con un ejemplo «Pedidos» en la página pública.

## Objetivos

- Totales por columna: suma, promedio, conteo, mínimo, máximo o una función propia.
- Los totales cubren **todas las filas filtradas**, de todas las páginas (decisión de Jaziel). No hay subtotal por página.
- Con datos del servidor, la aplicación pasa los totales que calcula su API.
- Filas expandibles con un detalle libre (cualquier JSX), montado sólo al abrirse.
- Accesible con teclado y lector de pantalla; traducido a es, en, pt y fr.

## Fuera de alcance

- Agrupar filas con subtotales por grupo (será otro trabajo; reutilizará los cálculos de totales).
- Subtotales por página.
- Detalle en la galería, en la impresión o en las exportaciones.
- Formato general de números en las celdas (sigue siendo `renderCell`).
- Filas hijas con las mismas columnas (árbol). El detalle es contenido libre.

## Lo que sería un fracaso aunque funcione

- Que abrir un detalle con virtualización haga saltar el desplazamiento o deje huecos.
- Que las flechas del teclado entre celdas se rompan o caigan en la fila de detalle.
- Que el total muestre la suma de la página creyendo que es la de todo.
- Que un CSV exportado no se pueda volver a importar por llevar una fila de totales.
- Romper cualquier prop existente: todo es opcional y sin cambios para quien no lo use.

## Enfoques considerados

1. **Dentro de la tabla actual** (elegido). Se añade al flujo existente (`rowModel` → `TableBase` → `TableGrid`), sin dependencias nuevas. Aprovecha lo que ya hacen los filtros, la virtualización, la exportación y los idiomas.
2. **Reescribir el núcleo sobre TanStack Table**, que trae agregaciones y expansión. Descartado: es un cambio enorme, añade una dependencia al paquete y arriesga todo lo que ya funciona.
3. **Componentes aparte** (`<TableFooter>`, `<ExpandableTable>`). Descartado: duplicaría lógica y no se integraría con exportación, virtualización ni vistas guardadas.

## Diseño

### Totales

Columna:

```ts
total?: 'sum' | 'avg' | 'count' | 'min' | 'max'
  | ((values: unknown[], rows: Row[]) => unknown);
formatTotal?: (value: unknown) => ReactNode;
```

Tabla:

```ts
/** Con datos del servidor: totales por campo calculados por tu API. Ganan sobre el cálculo local. */
totals?: Record<string, unknown>;
/** Texto de la primera celda del pie. Por defecto words.totalLabel(count). */
totalLabel?: ReactNode | ((count: number) => ReactNode);
```

Reglas:

- Se calculan sobre las filas filtradas y ordenadas (`processedRows`), antes de paginar. `manualFiltering` y `manualSorting` solos no cambian nada: `rows` sigue teniendo todas las filas filtradas y la suma local es correcta. Sólo con `manualPagination` o datos remotos (`loadRows`, `useQueryRows`, `useSwrRows`) la tabla tiene una página: ahí, si una columna tiene `total` y no hay `totals[field]`, no se muestra un total engañoso; la celda queda vacía y en desarrollo se avisa una vez por consola de que hay que pasar `totals`.
- `totals[field]` basta por sí solo: una columna sin `total` muestra el valor que llegue del servidor. Así basta con pasar lo que devuelve la API.
- `sum`, `avg`, `min` y `max` usan sólo valores numéricos finitos (los strings numéricos como `"12.5"` también cuentan); ignoran vacíos y texto. `avg` sin valores da vacío, no `NaN`. `count` cuenta las filas con valor no vacío.
- Formato por defecto: números con `Intl.NumberFormat` del idioma activo (los enteros salen sin decimales, así que `count` y los totales del servidor no necesitan saber su tipo); cualquier otro valor, como texto. `formatTotal` lo sustituye en pantalla y al imprimir.
- Se muestra en un `<tfoot>` con una sola fila, fija al pie del área de desplazamiento (`position: sticky; bottom: 0`), con las mismas columnas fijadas (`pinned`) que el cuerpo y alineada a la derecha en columnas de totales. La primera celda visible que no tiene total muestra la etiqueta («Total · 24 filas»); si todas las columnas tienen total, la etiqueta va en la celda de selección o se omite y queda como nombre accesible del pie.
- El pie no aparece si ninguna columna visible tiene `total` y no hay `totals`; tampoco mientras carga ni con la tabla vacía.
- En `TableEdit` con `editMode="save"` el total usa las filas guardadas, no los borradores. En modo inmediato las filas cambian por `onChange` y el total se actualiza solo.
- Columnas ocultas por el usuario no muestran total.
- Galería: no muestra totales.

Exportación:

- **Excel e impresión**: añaden una última fila de totales calculada sobre las filas que realmente salen: las de `scope` (todo lo filtrado, la página o la selección), las que trae `remote.fetchAll` en datos remotos, o las que devuelve `onExport` si devuelve filas. Como esas filas están completas, la suma local es exacta y gana sobre `totals`.
- `totals` del servidor sólo se usan para columnas sin `total` (no hay nada que calcular) y únicamente cuando lo exportado son las filas filtradas.
- En Excel, un total numérico es una celda numérica; cualquier otro valor va como texto. `formatTotal` no se aplica en Excel, porque devuelve JSX; sí al imprimir, donde va en negrita con borde superior.
- La etiqueta («Total · 24 filas») va en la primera columna exportada que no tenga total. Si todas tienen total, no se escribe.
- **CSV**: sin fila de totales.
- `onExport` recibe `totals` en su contexto.

### Detalle de filas

Tabla:

```ts
renderDetail?: (row: Row, rowIndex: number) => ReactNode;
canExpand?: (row: Row) => boolean;            // por defecto todas
expandedRowIds?: Array<string | number>;       // controlado
defaultExpandedRowIds?: Array<string | number>;
onExpandedChange?: (ids: Array<string | number>) => void;
```

- Con `renderDetail`, la tabla añade una columna estrecha al inicio (después de la selección, fijada si la selección lo está) con un botón por fila: flecha ▸/▾, `aria-expanded`, `aria-controls` hacia el detalle y nombre `words.expandRow(id)` / `words.collapseRow(id)`. Filas con `canExpand` falso tienen la celda vacía.
- El detalle es un `<tr class="dt-detail-row">` justo después de su fila, con un `<td colSpan>` de todo el ancho. El contenido se monta sólo cuando está abierto, así que puede cargar sus propios datos.
- Varias filas pueden estar abiertas a la vez. Los ids abiertos se guardan como en la selección (strings de `getRowId`); filas que dejan de existir se olvidan sin avisar. Como en la selección, las filas sin `id` ni `getRowId` usan su posición en la página, así que el detalle abierto queda en esa posición al cambiar de página; el README recomienda dar un `id`.
- Cambiar de página, buscar u ordenar **no** cierra los detalles: al volver, siguen abiertos.
- **Virtualización**: el virtualizador cuenta elementos, no filas: cada fila y cada detalle abierto es un elemento medido con `measureElement`, para que el desplazamiento siga siendo correcto con alturas variables.
- **Teclado entre celdas** (`cellNavigation`): las flechas saltan el detalle; el botón de expandir es una celda navegable más. Dentro del detalle el foco es normal (Tab).
- Clic en la fila no expande; sólo el botón, para no chocar con inputs editables.
- `aria-rowcount`/`aria-rowindex` siguen contando sólo filas de datos.
- No aparece en galería, impresión ni exportaciones. Las vistas guardadas no incluyen qué filas están abiertas.

### Idiomas

Nuevas palabras en es, en, pt y fr:

- `totalLabel: (count) => 'Total · 24 filas'` (con singular/plural).
- `expandRow: (id) => 'Mostrar detalle de la fila 12'`, `collapseRow: (id) => 'Ocultar detalle de la fila 12'`.
- `detailColumn: 'Detalle'` (nombre accesible del encabezado de la columna de flechas).

### Estilo

Clases `.dt-footer`, `.dt-total`, `.dt-expand`, `.dt-detail-row`, `.dt-detail` con variables de tema existentes; los temas de shadcn y Tailwind no necesitan cambios si usan esas variables. Nuevos huecos en `classNames`: `footer`, `detailRow`.

### Tipos, documentación y ejemplo

- `index.d.ts` con todo lo anterior.
- README: sección «Totales y detalle de filas» en español.
- Ejemplo `examples/OrdersExample.jsx` («Pedidos»: totales de importe y número de productos, detalle con las líneas del pedido) en `npm run examples` y en la página pública como demo número doce, añadido al final.
- Storybook: historias de totales, totales del servidor, detalle y detalle con virtualización.

## Decidido por Jaziel

- Construir totales y detalle juntos, para la 2.4.0.
- Los totales cubren todo lo filtrado, no sólo la página.

## Llamadas mías (revísalas)

- Enfoque dentro de la tabla actual, sin dependencias.
- Excel e impresión llevan totales; CSV no.
- Varios detalles abiertos a la vez; cambiar de página no los cierra.
- Sólo el botón expande, no el clic en la fila.
- Con datos del servidor sin `totals`, la celda queda vacía en vez de sumar la página. `manualFiltering` y `manualSorting` solos siguen sumando en local.
- `totals` del servidor basta, aunque la columna no tenga `total`.
- Al exportar, el total se calcula sobre las filas que salen. `formatTotal` no se aplica en Excel.
- Las filas sin `id` se comportan como en la selección.

## Para quien lo construya

- Pruebas: unitarias de cálculo (`sum`/`avg`/`count`/`min`/`max`, valores vacíos y texto, función propia, `totals` del servidor), de render (pie, etiqueta, columnas fijadas, ocultas, edición con borradores), del detalle (controlado y no controlado, `canExpand`, teclado, virtualización), de exportación a Excel e impresión; e2e del ejemplo y axe en claro y oscuro.
- La forma de integrar el detalle con el virtualizador y el pie fijo con la tabla de anchos ajustables queda a su criterio, respetando las reglas de arriba.
