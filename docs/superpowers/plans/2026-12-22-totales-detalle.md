# Totales y detalle de filas — plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir a `Table`/`TableEdit` una fila de totales por columna sobre todo lo filtrado y filas expandibles con un detalle libre, para la 2.4.0.

**Architecture:** Los cálculos viven en un módulo puro nuevo (`src/totals.js`). `TableBase` calcula los totales a partir de `processedRows` y los pasa a `TableGrid`, que pinta un `<tfoot>` fijo. El estado de las filas abiertas vive en un hook nuevo (`src/useExpandedRows.js`). `useVirtualRows` pasa a virtualizar elementos (filas y detalles abiertos) en vez de filas. Excel e impresión reciben una fila de totales ya calculada.

**Tech Stack:** React 18/19, Vite, `@tanstack/react-virtual`, `node:test` + Testing Library + jsdom, Playwright, Storybook 11.

**Spec:** `docs/superpowers/specs/2026-12-22-totales-detalle-design.md`

## Global Constraints

- Sin dependencias nuevas en `dependencies`.
- Todas las props nuevas son opcionales; sin ellas, el HTML de la tabla no cambia (las pruebas actuales siguen pasando sin tocarlas).
- Textos nuevos en es, en, pt y fr, con las mismas claves y tipos (lo exige `tests/locales.test.mjs`).
- Los totales cubren las filas filtradas de todas las páginas, nunca sólo la página.
- Sólo `manualPagination` o datos remotos (`loadRows`, y por tanto `useQueryRows`/`useSwrRows`) impiden sumar en local.
- CSV sin fila de totales. Detalle nunca en galería, impresión ni exportaciones.
- Commits sin `Co-Authored-By` ni otras líneas de atribución. Mensajes de commit en inglés, como los actuales.
- Pruebas unitarias: `perl -e 'alarm 280; exec @ARGV' npm test`. Las de `tests/*.test.mjs` importan `../dist/index.js`, así que `npm test` recompila primero.

## Review Focus

1. Valores como `"12.5"`, `""`, `null`, `"N/A"` y `NaN` mezclados en una columna con `sum`/`avg`: deben contar los numéricos y saltar el resto — prueba en la Tarea 1.
2. Tabla con `manualFiltering` pero sin `manualPagination`: debe sumar en local y no avisar; con `manualPagination` y sin `totals`, celda vacía y un solo aviso — prueba en la Tarea 2.
3. Columna con `total` oculta por el usuario y columnas fijadas: el pie no muestra la oculta y las fijadas llevan las mismas clases que el cuerpo — prueba en la Tarea 2.
4. Una fila abierta desaparece de `rows` (borrada o filtrada en el servidor): se olvida, y `onExpandedChange` no se llama por ello — prueba en la Tarea 4.
5. Flechas dentro de un `<textarea>` o `<input>` del detalle en `TableEdit`: no deben mover el foco a otra celda — prueba en la Tarea 5.

---

### Task 1: Cálculo de totales

**Files:**
- Create: `src/totals.js`
- Test: `tests/totals.test.mjs` (nuevo; importa de `../src/totals.js` como hace `tests/print.test.mjs` con `printText`)

**Interfaces:**
- Produces:
  - `aggregate(kind, rows, field): unknown` — `kind` es `'sum'|'avg'|'count'|'min'|'max'` o función `(values, rows) => unknown`. Devuelve `null` cuando no hay valores que agregar.
  - `columnTotals(rows, columns, { serverTotals, localAllowed }): Record<string, unknown>` — una entrada por columna con `total` o con clave en `serverTotals`. Si `localAllowed` es falso, las columnas con `total` sin `serverTotals[field]` quedan fuera. `serverTotals` gana sobre el cálculo local sólo cuando se pasa explícitamente (la Tarea 3 decide qué pasar al exportar).
  - `formatTotal(value, column, locale): ReactNode | string` — `column.formatTotal(value)` si existe; números con `new Intl.NumberFormat(locale).format`; `null`/`undefined` → `''`; otros valores → `String(value)`.
  - `hasTotals(columns, serverTotals): boolean`.

- [ ] **Step 1: Write the failing tests**

```js
test('sum, avg, min and max use only finite numbers, numeric strings included', () => {
  const rows = [{ a: 10 }, { a: '12.5' }, { a: '' }, { a: null }, { a: 'N/A' }, { a: NaN }, { a: -2.5 }];
  assert.equal(aggregate('sum', rows, 'a'), 20);
  assert.equal(aggregate('avg', rows, 'a'), 20 / 3);
  assert.equal(aggregate('min', rows, 'a'), -2.5);
  assert.equal(aggregate('max', rows, 'a'), 12.5);
});
test('count counts non-empty values; avg of nothing is null, not NaN', () => {
  const rows = [{ a: 0 }, { a: '' }, { a: null }, { a: 'x' }, {}];
  assert.equal(aggregate('count', rows, 'a'), 2);
  assert.equal(aggregate('avg', [{ a: 'x' }], 'a'), null);
  assert.equal(aggregate('sum', [], 'a'), null);
});
test('a custom total gets the values and the rows', () => {
  const rows = [{ a: 1, b: 2 }, { a: 3, b: 4 }];
  assert.equal(aggregate((values, all) => values.join('+') + '/' + all.length, rows, 'a'), '1+3/2');
});
test('columnTotals: server values fill columns, local sums only when allowed', () => {
  const columns = [{ field: 'a', total: 'sum' }, { field: 'b', total: 'sum' }, { field: 'c' }];
  const rows = [{ a: 1, b: 2 }, { a: 3, b: 4 }];
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: true }), { a: 4, b: 6 });
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: false, serverTotals: { a: 99, c: 7 } }), { a: 99, c: 7 });
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: true, serverTotals: { a: 99 } }), { a: 99, b: 6 });
});
test('formatTotal uses the column formatter, then the locale', () => {
  assert.equal(formatTotal(1234.5, {}, 'es'), new Intl.NumberFormat('es').format(1234.5));
  assert.equal(formatTotal(3, { formatTotal: (v) => `$${v}` }, 'en'), '$3');
  assert.equal(formatTotal(null, {}, 'es'), '');
  assert.equal(formatTotal('ok', {}, 'es'), 'ok');
});
```

- [ ] **Step 2:** `node --test tests/totals.test.mjs` → FAIL (módulo no existe).
- [ ] **Step 3:** Implementar `src/totals.js` con las firmas de arriba. Un valor es numérico si es `number` finito o un string no vacío cuyo `Number(value)` es finito; vacío es `null`, `undefined` o `''` tras `trim`.
- [ ] **Step 4:** `node --test tests/totals.test.mjs` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: total calculations"` (con `src/totals.js` y la prueba).

### Task 2: Fila de totales en la tabla

**Files:**
- Modify: `src/TableBase.jsx` (props `totals`, `totalLabel`; calcular y pasar a `TableGrid`), `src/TableGrid.jsx` (`<tfoot>`), `src/locales.js`, `src/locales/pt.js`, `src/locales/fr.js` (`totalLabel`), `src/table.css`, `src/classNames.js` si hace falta, `src/index.d.ts`
- Test: `tests/totals.test.mjs` (render con `../dist/index.js`, mismo arranque de jsdom que `tests/print.test.mjs`)

**Interfaces:**
- Consumes: `columnTotals`, `formatTotal`, `hasTotals` (Tarea 1).
- Produces:
  - Props de tabla `totals?: Record<string, unknown>`, `totalLabel?: ReactNode | ((count: number) => ReactNode)`; columna `total?`, `formatTotal?` (tipos como en el diseño).
  - `words.totalLabel(count)`: es `Total · 1 fila` / `Total · 24 filas`; en `Total · 1 row` / `Total · 24 rows`; pt `Total · 1 linha` / `… linhas`; fr `Total · 1 ligne` / `… lignes`.
  - `classNames.footer?: string`.
  - En `TableBase`: `const totalsByField = columnTotals(processedRows, columns, { serverTotals: totals, localAllowed: !manualPagination })` y `processedRows.length` (o `total` en modo manual) como `count` de la etiqueta. Las Tareas 3 y 6 lo reutilizan.

- [ ] **Step 1: Write the failing tests**

```js
test('the footer sums every filtered row, not just the page, and follows the search', async () => {
  const rows = Array.from({ length: 25 }, (_, i) => ({ id: i + 1, name: i < 5 ? 'Ana' : 'Luis', amount: 10 }));
  render(h(Table, { rows, columns: [{ field: 'name' }, { field: 'amount', total: 'sum' }],
    searchable: true, paginationEnabled: true }));
  const foot = document.querySelector('tfoot.dt-footer');
  assert.match(foot.textContent, /Total · 25 filas/);
  assert.match(foot.textContent, /250/);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ana' } });
  await waitFor(() => assert.match(foot.textContent, /Total · 5 filas.*50/s));
});
test('no footer without totals, while loading or when empty', () => {
  const { rerender } = render(h(Table, { rows: [{ id: 1, a: 1 }], columns: [{ field: 'a' }] }));
  assert.equal(document.querySelector('tfoot'), null);
  rerender(h(Table, { rows: [], columns: [{ field: 'a', total: 'sum' }] }));
  assert.equal(document.querySelector('tfoot'), null);
  rerender(h(Table, { loading: true, rows: [{ id: 1, a: 1 }], columns: [{ field: 'a', total: 'sum' }] }));
  assert.equal(document.querySelector('tfoot'), null);
});
test('manualFiltering still sums locally; manualPagination needs totals and warns once', () => {
  const warn = mock.method(console, 'warn', () => {});
  const columns = [{ field: 'name' }, { field: 'a', total: 'sum' }];
  const rows = [{ id: 1, name: 'x', a: 2 }, { id: 2, name: 'y', a: 3 }];
  const { rerender } = render(h(Table, { rows, columns, manualFiltering: true }));
  assert.match(document.querySelector('tfoot').textContent, /5/);
  assert.equal(warn.mock.callCount(), 0);
  rerender(h(Table, { rows, columns, manualPagination: true, rowCount: 40, paginationEnabled: true }));
  assert.equal(document.querySelector('tfoot td.dt-total').textContent, '');
  rerender(h(Table, { rows: [...rows], columns, manualPagination: true, rowCount: 40, paginationEnabled: true }));
  assert.equal(warn.mock.callCount(), 1);
  rerender(h(Table, { rows, columns, manualPagination: true, rowCount: 40, paginationEnabled: true, totals: { a: 120 } }));
  assert.match(document.querySelector('tfoot').textContent, /Total · 40 filas.*120/s);
  warn.mock.restore();
});
test('hidden columns have no total; pinned columns keep their classes; label sits in the first column without a total', () => {
  render(h(Table, { rows: [{ id: 1, n: 'x', a: 1, b: 2 }], resizableColumns: true, selectable: true,
    columns: [{ field: 'n', pinned: 'left' }, { field: 'a', total: 'sum', hidden: true }, { field: 'b', total: 'sum', pinned: 'right' }] }));
  const cells = [...document.querySelectorAll('tfoot td, tfoot th')];
  assert.equal(cells.length, 3); // selección, n, b
  assert.match(cells[1].textContent, /Total/);
  assert.ok(cells[2].classList.contains('dt-pinned-right'));
});
test('totalLabel, formatTotal and server-only totals', () => {
  render(h(Table, { rows: [{ id: 1, a: 1500 }], totals: { b: 'n/d' }, totalLabel: (n) => `Suma (${n})`,
    columns: [{ field: 'x' }, { field: 'a', total: 'sum', formatTotal: (v) => `$${v}` }, { field: 'b' }] }));
  const text = document.querySelector('tfoot').textContent;
  assert.match(text, /Suma \(1\)/); assert.match(text, /\$1500/); assert.match(text, /n\/d/);
});
test('save mode totals use saved rows, not drafts', async () => {
  render(h(TableEdit, { editMode: 'save', onSave: () => {}, rows: [{ id: 1, n: 'x', a: 1 }],
    columns: [{ field: 'n', editable: false }, { field: 'a', type: 'number', total: 'sum' }] }));
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '9' } });
  assert.match(document.querySelector('tfoot').textContent, /1/);
  assert.doesNotMatch(document.querySelector('tfoot td.dt-total').textContent, /9/);
});
```

Añadir también `totalLabel` a la lista que `tests/locales.test.mjs` ya revisa (no hace falta tocarla: compara claves).

- [ ] **Step 2:** `perl -e 'alarm 280; exec @ARGV' npm test` → FAIL en las pruebas nuevas.
- [ ] **Step 3:** Implementar. Reglas que las pruebas no fijan:
  - `<tfoot className={joinClasses('dt-footer', classNames.footer)}>` con una `<tr>`; celdas `<td>` (`className="dt-total"` en columnas con total o valor de servidor), mismas `pinClass`/`pinStyle` que el cuerpo, celda vacía para selección (o con la etiqueta si todas las columnas tienen total) y para acciones.
  - CSS: `.dt-footer td { position: sticky; bottom: 0; background: var(--dt-surface); font-weight: 600; border-top: 1px solid var(--dt-separator); }` y `.dt-total { text-align: right; font-variant-numeric: tabular-nums; }`; las celdas fijadas mantienen su `z-index`.
  - El aviso: `console.warn` una sola vez por instancia (un `useRef`), con texto en inglés que nombra la prop `totals`.
  - `aria-rowcount` con virtualización pasa a contar la fila del pie (+1).
- [ ] **Step 4:** `npm test` → PASS, incluidas `locales` y `themes`.
- [ ] **Step 5: Commit** `git commit -m "feat: column totals in a sticky footer"`.

### Task 3: Totales en Excel e impresión

**Files:**
- Modify: `src/TableBase.jsx` (`exportCsv`), `src/useCsvExport.js`, `src/xlsx.js` (`toXlsx`, `sheetXml`), `src/xlsx.d.ts`, `src/PrintFrame.jsx`, `src/index.d.ts` (contexto de `onExport`)
- Test: `tests/print.test.mjs`, y la prueba de Excel existente que lea la hoja (buscar `toXlsx` en `tests/*.test.mjs`)

**Interfaces:**
- Consumes: `columnTotals`, `formatTotal` (Tarea 1); `totalsByField` (Tarea 2).
- Produces:
  - `toXlsx(rows, columns, { sheetName?, totalsRow? })` donde `totalsRow?: Record<string, unknown>` y `totalLabel?: string`; los totales van en una última fila en negrita (estilo de encabezado), números como celda numérica, el resto como texto; la etiqueta en la primera columna sin total.
  - Print job con `totalsRow?: Record<string, unknown>` y `totalLabel?: ReactNode`.
  - Contexto de `onExport` con `totals: Record<string, unknown>`.
  - Regla en `runExport`: después de resolver las filas que salen (incluidas `remote.fetchAll` y las que devuelve `onExport`), `columnTotals(exportedRows, columns, { localAllowed: true, serverTotals: scope === 'filtered' ? onlyServerOnlyColumns : undefined })`, donde `onlyServerOnlyColumns` son los `totals` de columnas sin `total`.

- [ ] **Step 1: Write the failing tests**

```js
test('Excel adds a bold totals row with numbers, label in the first column without a total', async () => {
  const blob = toXlsx([{ n: 'a', v: 2 }, { n: 'b', v: 3 }],
    [{ field: 'n' }, { field: 'v', total: 'sum' }], { totalsRow: { v: 5 }, totalLabel: 'Total · 2 filas' });
  const sheet = await sheetText(blob); // helper existente o lectura con readXlsx
  assert.match(sheet, /<row r="4">.*Total · 2 filas.*<c r="B4"[^>]*><v>5<\/v>/s);
});
test('printing ends with the totals of the printed rows; CSV has none', async () => {
  // Tabla con csvExport { formats: ['csv','print'], scope: 'selected' }, dos de tres filas seleccionadas,
  // columna amount total 'sum' con formatTotal: imprime una última fila con la suma de las dos seleccionadas
  // ya formateada, en <tfoot>; toCsv de las mismas filas no contiene 'Total'.
});
test('onExport receives the totals of the exported rows', async () => {
  // onExport: (rows, context) => { seen = context.totals } con scope 'page' y totals de servidor:
  // seen es la suma local de la página, no el valor del servidor.
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar. En impresión, el pie es `<tfoot><tr class="dt-print-total">` con `font-weight: 600; border-top: 1pt solid #333`, mismas clases numéricas que el cuerpo, y `formatTotal` aplicado.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: totals in Excel and print exports"`.

### Task 4: Filas con detalle

**Files:**
- Create: `src/useExpandedRows.js`
- Modify: `src/TableBase.jsx`, `src/TableGrid.jsx`, `src/locales.js`, `src/locales/pt.js`, `src/locales/fr.js`, `src/table.css`, `src/index.d.ts`
- Test: `tests/detail.test.mjs` (nuevo, mismo arranque que `tests/print.test.mjs`)

**Interfaces:**
- Produces:
  - Props `renderDetail?`, `canExpand?`, `expandedRowIds?`, `defaultExpandedRowIds?`, `onExpandedChange?` (tipos del diseño); `classNames.detailRow?: string`.
  - `useExpandedRows({ controlled, defaultIds, onChange, presentIds }): { expandedSet: Set<string>, toggle(id): void }` — `presentIds` son los ids de `rows` en string; los ids ausentes se ignoran al leer, sin llamar a `onChange`.
  - Palabras: `expandRow(id)` es `Mostrar detalle de la fila ${id}` / en `Show details of row ${id}` / pt `Mostrar detalhes da linha ${id}` / fr `Afficher le détail de la ligne ${id}`; `collapseRow(id)` es `Ocultar detalle de la fila ${id}` / `Hide details of row ${id}` / `Ocultar detalhes da linha ${id}` / `Masquer le détail de la ligne ${id}`; `detailColumn`: `Detalle` / `Details` / `Detalhes` / `Détail`.
  - `colSpan` cuenta la columna de expandir.

- [ ] **Step 1: Write the failing tests**

```js
test('a toggle opens a full-width detail below its row, mounted only when open', () => {
  let mounted = 0;
  const Detail = ({ row }) => { mounted += 1; return h('p', null, `Detalle ${row.name}`); };
  render(h(Table, { rows: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Luis' }], columns: [{ field: 'name' }],
    renderDetail: (row) => h(Detail, { row }) }));
  assert.equal(mounted, 0);
  const toggle = screen.getByRole('button', { name: 'Mostrar detalle de la fila 1' });
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  fireEvent.click(toggle);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(toggle.getAccessibleName?.() ?? toggle.getAttribute('aria-label'), 'Ocultar detalle de la fila 1');
  const detail = document.getElementById(toggle.getAttribute('aria-controls'));
  assert.ok(detail.closest('tr').classList.contains('dt-detail-row'));
  assert.equal(detail.closest('tr').previousElementSibling.contains(toggle), true);
  assert.equal(detail.closest('td').colSpan, 2);
  assert.equal(screen.getByText('Detalle Ana').closest('tr'), detail.closest('tr'));
});
test('several rows open at once; changing page keeps them open', () => { /* abrir filas 1 y 2, página siguiente y volver: ambos detalles siguen */ });
test('controlled ids, onExpandedChange and canExpand', () => {
  // expandedRowIds [2] abre la fila 2; clic en la fila 1 llama onExpandedChange([2, 1]) sin abrirla hasta que el padre cambie;
  // canExpand: (row) => row.id !== 3 deja la celda de la fila 3 vacía, sin botón.
});
test('rows that disappear are forgotten without calling onExpandedChange', () => {
  // defaultExpandedRowIds [1, 2]; rerender sin la fila 2: sólo hay un detalle; onExpandedChange no se llamó;
  // rerender con la fila 2 otra vez: el detalle vuelve abierto (el id sigue guardado).
});
test('the detail is not in the gallery, print or exports, and clicking the row does not expand it', () => {
  // Con una fila abierta: clic en una celda de datos no cambia aria-expanded;
  // defaultLayout 'gallery' (columna de imagen) no pinta .dt-detail ni botones de expandir;
  // imprimir pinta sólo filas de datos (sin «Detalle Ana» en el documento del marco);
  // toCsv de la tabla exportada no contiene «Detalle».
});
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar. La columna del botón es `<th scope="col"><span class="dt-visually-hidden">{words.detailColumn}</span></th>`, de 40 px en `colgroup`, fijada a la izquierda tras la selección si `fixedLayout` (desplazar el `left` de las fijadas a la izquierda en 40 px). El botón usa `.dt-expand` con una flecha que gira por CSS (`transform: rotate(90deg)` con `aria-expanded="true"`, sin animación con `prefers-reduced-motion`). El detalle: `<tr className={joinClasses('dt-detail-row', classNames.detailRow)}><td colSpan={colSpan} id=…><div className="dt-detail">…</div></td></tr>`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: expandable row details"`.

### Task 5: Detalle con virtualización y teclado

**Files:**
- Modify: `src/useVirtualRows.js`, `src/TableGrid.jsx`, `src/cellNavigation.js`
- Test: `tests/detail.test.mjs`, `tests/stories/stories.spec.js` (con la historia de la Tarea 6) o `tests/e2e/examples.spec.js`

**Interfaces:**
- Consumes: `expandedSet` (Tarea 4).
- Produces: `useVirtualRows({ …, expandedSet })` cuyos `renderedRows` son `{ kind: 'row' | 'detail', row, index, item }`; la clave del virtualizador es `id` para filas y `${id}:detail` para detalles; ambos se miden con `measureElement`. `scrollToRow(index)` sigue recibiendo el índice de fila de datos.

- [ ] **Step 1: Write the failing tests**

```js
test('arrow keys skip the detail row and stay inside its own inputs', () => {
  // TableEdit con cellNavigation, filas 1 y 2, renderDetail devuelve un <textarea>; fila 1 abierta.
  // Foco en la celda de la fila 1, ArrowDown → foco en la fila 2 (misma columna).
  // Foco en el textarea del detalle, ArrowDown y ArrowLeft → el foco sigue en el textarea.
  // El botón de expandir es una celda navegable: ArrowLeft desde la primera celda de datos lo enfoca.
});
```

Playwright (historia «Detalle con virtualización», 500 filas, `virtualization: { height: 400 }`):

```js
test('opening details in a virtual table keeps scrolling smooth and in place', async ({ page }) => {
  // abrir la fila 3, desplazar hasta el final: la última fila es visible y el pie de totales también;
  // volver arriba: el detalle de la fila 3 sigue abierto y la fila 3 está justo encima de él.
});
```

- [ ] **Step 2:** Correr → FAIL.
- [ ] **Step 3:** Implementar. `count` del virtualizador = filas de la página + detalles abiertos de esa página. En `cellNavigation`, el detalle no lleva `data-dt-row`, y `handleCellKey` ignora eventos cuyo objetivo esté dentro de `.dt-detail`. La celda del botón lleva `data-dt-col={0}` si no hay selección o desplaza las demás columnas en 1 (elegir uno y mantener las pruebas existentes de navegación verdes).
- [ ] **Step 4:** `npm test` y `PLAYWRIGHT_CHANNEL=chrome npm run test:stories` → PASS.
- [ ] **Step 5: Commit** `git commit -m "feat: row details with virtualization and cell navigation"`.

### Task 6: Ejemplo «Pedidos», historias y documentación

**Files:**
- Create: `examples/OrdersExample.jsx`, historias en `stories/Tabla.stories.jsx` (o un archivo nuevo `stories/Totales.stories.jsx` añadido al orden de `.storybook/main.js`)
- Modify: `examples/main.jsx` (sección `12. Pedidos con totales y detalle`, al final), `site/main.jsx` (demo `orders`, «Doce ejemplos reales para explorar.»), `README.md` (sección «Totales y detalle de filas», «doce ejemplos» y la lista), `examples/README.md`, `tests/e2e/examples.spec.js` (prueba nueva al final, sección `nth(11)`), el `axe.mjs` del scratchpad
- Test: e2e y stories

**Interfaces:**
- Consumes: todo lo anterior.

- [ ] **Step 1:** Escribir la prueba e2e del ejemplo: el pie muestra el total de importes de los 12 pedidos; buscar un cliente cambia el total; abrir el pedido 1042 muestra sus productos; exportar a Excel descarga un archivo cuya última fila es el total (leer con `readXlsx` de `/xlsx`).
- [ ] **Step 2:** Correr → FAIL.
- [ ] **Step 3:** Escribir `OrdersExample.jsx`: 12 pedidos con `id`, `customer`, `status` (filtrable), `items` (array de `{ product, quantity, price }`), `amount` (`total: 'sum'`, `formatTotal` en moneda con `Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })`), `count` de productos (`total: 'sum'`); paginación de 5; `csvExport` con `formats: ['xlsx', 'print']`; `renderDetail` con una lista de productos. Historias: «Totales», «Totales del servidor», «Detalle», «Detalle con virtualización». README: props, reglas del modo servidor, exportación, ejemplo con `useQueryRows` pasando `totals` desde la respuesta.
- [ ] **Step 4:** `npm test`, `PLAYWRIGHT_CHANNEL=chrome npx playwright test`, `PLAYWRIGHT_CHANNEL=chrome npm run test:stories`, `npm run build:site` y axe del sitio en claro, oscuro, escritorio y móvil → todo en verde, 0 avisos.
- [ ] **Step 5: Commit** `git commit -m "docs: orders example with totals and row details"`.
