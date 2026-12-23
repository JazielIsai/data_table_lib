# Filtros por tipo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Columnas con `filter: 'range' | 'dateRange' | 'options'` que filtran números y fechas por rango y valores por lista, en tabla, galería, datos remotos y vistas guardadas.

**Architecture:** La lógica pura (qué tipo de filtro tiene una columna, si un valor está vacío, si una celda coincide, si un valor es válido para una vista) vive en un módulo nuevo `src/filterValues.js`. `rowModel.filterRows`, `viewState`, `useRemoteRows` y `useRowsQueryState` lo consumen. Un componente nuevo `src/FilterControl.jsx` dibuja el control según el tipo y lo usan `TableGrid` y `GalleryView`.

**Tech Stack:** React 18/19, Vite library build, `node --test` + JSDOM + Testing Library (tests importan `../dist/index.js` o `../src/*.js`), Playwright e2e y stories, TypeScript `tsc --noEmit -p tsconfig.types.json`.

**Spec:** `docs/superpowers/specs/2026-12-23-filtros-por-tipo-design.md`

## Global Constraints

- Sin `filter`, una columna se comporta exactamente como hoy: texto, `Record<string, string>`, mismo marcado (`input.dt-control[type=search]`).
- `filter` implica `filterable`.
- Valores: texto → `string`; `'range'` → `{ min?: number, max?: number }`; `'dateRange'` → `{ min?: 'YYYY-MM-DD', max?: 'YYYY-MM-DD' }`; `'options'` → `Array<string | number | boolean>`.
- Extremos inclusivos; extremo ausente no se aplica; filtro vacío no filtra y su clave se quita del objeto `filters` emitido.
- Con datos remotos (`loadRows` y hooks), cambiar un rango numérico espera 300 ms; opciones y fechas consultan al momento.
- El formato del enlace compartido no cambia de versión (`VERSION = 1`).
- Un proyecto TypeScript que hoy compila sigue compilando: funciones que reciben filtros con sintaxis de método.
- Textos nuevos en es, en, fr y pt; cada control con etiqueta accesible.
- Commits en inglés, sin trailers de co-autor. Docs y UI en español.

## Review Focus

1. Celdas `null`, `''`, `'abc'` o `NaN` en una columna `range` con algún extremo puesto: la fila no pasa; sin extremos, pasa.
2. Fechas con hora (`'2026-12-15T23:30:00'`) y objetos `Date`: cuentan por su día; `max: '2026-12-15'` incluye todo el día 15.
3. Columna `options` sin `options` declaradas y con valores repetidos, `null` y números: la lista muestra cada valor una vez, sin `null`, y elegir `5` encuentra celdas `5` y `'5'`.
4. Un enlace viejo con filtro de texto en una columna que ahora es `range` (forma que no coincide): se descarta sin romper la vista.
5. Tabla controlada sin `onFiltersChange` (sólo lectura): los controles nuevos aparecen deshabilitados, igual que el campo de texto hoy en la galería.

Cada línea tiene su prueba en la tarea que posee el código (Tareas 1, 1, 4, 2 y 4).

---

### Task 1: Lógica de filtros

**Files:**
- Create: `src/filterValues.js`
- Modify: `src/rowModel.js` (`filterRows`)
- Test: `tests/filters.test.mjs` (nuevo; importa de `../src/filterValues.js` y `../src/rowModel.js`)

**Interfaces:**
- Produces:
  - `filterKind(column): 'text' | 'range' | 'dateRange' | 'options' | null` — `null` si la columna no filtra (`!column.filterable && !column.filter`); `'text'` si sólo `filterable`; valor de `filter` si es uno de los tres; un `filter` desconocido cuenta como `'text'`.
  - `isEmptyFilter(value): boolean` — `true` para `null`, `undefined`, `''`, `[]`, objeto sin `min` ni `max` utilizables (`undefined`, `null`, `''`).
  - `matchesFilter(cellValue, filter, column, row): boolean` — aplica las reglas de la tabla «Valores» del spec. `column.filterFn` manda si existe.
  - `cellDay(value): string | null` — `'YYYY-MM-DD'` desde `Date` (fecha local) o texto ISO (10 primeros caracteres si cumplen `^\d{4}-\d{2}-\d{2}`); si no, `null`.
  - `isNumericRange(value): boolean` — objeto (no arreglo) cuyo `min` o `max` es `number`. Lo usan las Tareas 2 y 5.
- `filterRows(rows, columns, search, filters)` mantiene su firma; para cada filtro no vacío llama `matchesFilter`.

- [ ] **Step 1: Write the failing tests** en `tests/filters.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { filterKind, isEmptyFilter, matchesFilter, cellDay } from '../src/filterValues.js';
import { filterRows } from '../src/rowModel.js';

const amount = { field: 'amount', filter: 'range' };
const date = { field: 'date', filter: 'dateRange' };
const status = { field: 'status', filter: 'options' };

test('filterKind reads filter and filterable', () => {
  assert.equal(filterKind({ field: 'a' }), null);
  assert.equal(filterKind({ field: 'a', filterable: true }), 'text');
  assert.equal(filterKind(amount), 'range');
  assert.equal(filterKind({ field: 'a', filter: 'nope' }), 'text');
});

test('empty filters', () => {
  for (const value of [undefined, null, '', [], {}, { min: '', max: null }]) assert.ok(isEmptyFilter(value));
  for (const value of ['a', [1], { min: 0 }, { max: '2026-01-01' }]) assert.ok(!isEmptyFilter(value));
});

test('number range is inclusive, one-sided and rejects non numbers', () => {
  assert.ok(matchesFilter(100, { min: 100, max: 500 }, amount));
  assert.ok(matchesFilter('500', { min: 100, max: 500 }, amount));
  assert.ok(!matchesFilter(501, { min: 100, max: 500 }, amount));
  assert.ok(matchesFilter(9999, { min: 100 }, amount));
  assert.ok(!matchesFilter(50, { min: 100 }, amount));
  for (const value of [null, '', 'abc', NaN]) assert.ok(!matchesFilter(value, { max: 10 }, amount), String(value));
});

test('date range counts whole days from strings and dates', () => {
  const december = { min: '2026-12-01', max: '2026-12-15' };
  assert.ok(matchesFilter('2026-12-15T23:30:00', december, date));
  assert.ok(matchesFilter(new Date(2026, 11, 1, 0, 5), december, date));
  assert.ok(!matchesFilter('2026-12-16', december, date));
  assert.ok(!matchesFilter('pronto', december, date));
  assert.equal(cellDay(null), null);
});

test('options compare as text and match any value of an array cell', () => {
  assert.ok(matchesFilter('5', [5], status));
  assert.ok(matchesFilter(true, [true], status));
  assert.ok(!matchesFilter(false, [true], status));
  assert.ok(matchesFilter(['email', 'sms'], ['sms'], status));
  assert.ok(!matchesFilter(null, ['Pagado'], status));
});

test('filterFn still decides and receives the new value', () => {
  const seen = [];
  const column = { ...amount, filterFn: (value, filter) => { seen.push(filter); return true; } };
  assert.ok(matchesFilter('x', { min: 1 }, column, {}));
  assert.deepEqual(seen, [{ min: 1 }]);
});

test('filterRows combines typed filters and ignores empty ones', () => {
  const rows = [
    { amount: 120, date: '2026-12-02', status: 'Pagado' },
    { amount: 80, date: '2026-12-02', status: 'Pagado' },
    { amount: 300, date: '2026-11-30', status: 'Pendiente' }
  ];
  const result = filterRows(rows, [amount, date, status], '',
    { amount: { min: 100 }, date: { min: '2026-12-01' }, status: [] });
  assert.deepEqual(result, [rows[0]]);
});
```

- [ ] **Step 2: Run to verify it fails**
Run: `node --test tests/filters.test.mjs`
Expected: FAIL, `Cannot find module '../src/filterValues.js'`.

- [ ] **Step 3: Implement `src/filterValues.js` and wire `filterRows`.** Text filters keep using today's `cellText(...).includes(...)`; move nothing else.

- [ ] **Step 4: Run** `node --test tests/filters.test.mjs tests/table.test.mjs` (después de `npm run build`).
Expected: PASS.

- [ ] **Step 5: Commit** `feat: typed filter matching for ranges, dates and options`

---

### Task 2: Vistas guardadas y enlaces

**Files:**
- Modify: `src/viewState.js` (`compactView`, `normalizeView`)
- Test: `tests/filters.test.mjs`

**Interfaces:**
- Consumes: `filterKind`, `isEmptyFilter` (Task 1).
- Produces: `isValidFilterValue(kind, value): boolean` en `src/filterValues.js` — `'text'`: string; `'range'`: objeto con `min`/`max` ausentes o números finitos; `'dateRange'`: ausentes o textos `^\d{4}-\d{2}-\d{2}$`; `'options'`: arreglo de string/number/boolean.

`compactView` conserva cualquier filtro no vacío que sea string, arreglo de primitivos u objeto plano (sin columnas a mano). `normalizeView` conserva sólo los que pasan `isValidFilterValue(filterKind(column), value)`.

- [ ] **Step 1: Write the failing tests**

```js
import { encodeView, decodeView, normalizeView } from '../src/viewState.js';

test('typed filters survive a shared link', () => {
  const filters = { amount: { min: 100, max: 500 }, date: { min: '2026-12-01' }, status: ['Pagado', 'Enviado'] };
  assert.deepEqual(decodeView(encodeView({ filters })).filters, filters);
  assert.equal(decodeView(encodeView({ filters: { status: [] } })).filters, undefined);
});

test('normalizeView drops filters whose shape no longer fits the column', () => {
  const columns = [amount, date, status, { field: 'name', filterable: true }];
  const view = normalizeView({ filters: {
    amount: '100', date: { min: '1/12/2026' }, status: [{}], name: 'ana', gone: 'x'
  } }, columns);
  assert.deepEqual(view.filters, { name: 'ana' });
  assert.deepEqual(normalizeView({ filters: { amount: { min: 1 }, status: [true] } }, columns).filters,
    { amount: { min: 1 }, status: [true] });
});
```

- [ ] **Step 2: Run** `node --test tests/filters.test.mjs` — Expected: FAIL in both new tests.
- [ ] **Step 3: Implement** `isValidFilterValue` and the two changes. `VERSION` stays `1`.
- [ ] **Step 4: Run** `npm run build && node --test tests/filters.test.mjs tests/table.test.mjs` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: keep typed filters in saved views and shared links`

---

### Task 3: Tipos

**Files:**
- Modify: `src/index.d.ts`, `src/rows-hooks.d.ts`, `src/query.d.ts`, `src/swr.d.ts` (donde aparezca `Record<string, string>` de filtros)
- Test: `tests/types.tsx`

**Interfaces:**
- Produces (exportados desde `index.d.ts`):
  - `type FilterKind = 'range' | 'dateRange' | 'options'`
  - `type FilterValue = string | { min?: number | string; max?: number | string } | Array<string | number | boolean>`
  - `type Filters = Record<string, FilterValue>`
  - `ColumnDef.filter?: FilterKind`
  - `filterFn?(value: unknown, filter: FilterValue, row: Row): boolean;` (sintaxis de método)
  - `onFiltersChange?(filters: Filters): void;`, `loadRows?(query, options): …`, `csvExport.onExport?(…)`, `queryFn`/`fetcher` con sintaxis de método. Todo campo `filters` de consultas y props pasa a `Filters`.

- [ ] **Step 1: Write the failing type test** en `tests/types.tsx`:

```tsx
// Today's code keeps compiling.
const legacyFilter = (value: unknown, filter: string) => String(value).includes(filter);
const legacyChange = (filters: Record<string, string>) => filters;
<Table columns={[{ field: 'a', filterable: true, filterFn: legacyFilter }]} rows={[]}
  filters={{ a: 'x' }} onFiltersChange={legacyChange} />;
// New filters.
const typed: Filters = { amount: { min: 1 }, date: { max: '2026-12-31' }, status: ['Pagado', true] };
<Table columns={[{ field: 'amount', filter: 'range' }, { field: 'status', filter: 'options' }]}
  rows={[]} filters={typed} />;
// @ts-expect-error unknown filter kind
<Table columns={[{ field: 'a', filter: 'between' }]} rows={[]} />;
```

- [ ] **Step 2: Run** `npm run typecheck` — Expected: FAIL (`Filters` no exportado, `filter` no existe).
- [ ] **Step 3: Implement** the declarations above.
- [ ] **Step 4: Run** `npm run typecheck` — Expected: exit 0.
- [ ] **Step 5: Commit** `feat: types for typed filters, compatible with string filters`

---

### Task 4: Controles en tabla y galería

**Files:**
- Create: `src/FilterControl.jsx`
- Modify: `src/TableGrid.jsx` (fila de filtros), `src/GalleryView.jsx`, `src/TableBase.jsx` (`galleryFilterColumns`, `changeFilter`, opciones), `src/locales.js`, `src/locales/fr.js`, `src/locales/pt.js`, `src/index.d.ts` (`TableLabels`), `src/table.css`
- Test: `tests/filters.test.mjs` (render con `../dist/index.js`, mismo arranque JSDOM que `tests/totals.test.mjs`)

**Interfaces:**
- Consumes: `filterKind`, `isEmptyFilter` (Task 1).
- Produces: `FilterControl({ column, kind, value, onChange, options, disabled, words })` — `onChange(next)` recibe el valor nuevo o `undefined` para limpiar.
- `filterOptions(column, rows): Array<{ value, label }>` en `src/filterValues.js`: `column.options` si existen; `checkbox`/`switch` → `[{ value: true, label: words.yes }, { value: false, label: words.no }]` (el llamador pasa `words`: firma `filterOptions(column, rows, words)`); si no, valores distintos de `rows` sin `null`/`undefined`/`''`, ordenados con `Intl.Collator(locale, { numeric: true })`, deduplicados por `String(value)`.
- En `TableBase`, `changeFilter(field, value)` quita la clave si `isEmptyFilter(value)`. Para filtros de texto, el comportamiento actual (guardar `''`) se mantiene: quitar la clave sólo aplica a columnas con `filter`.
- Las opciones derivadas usan `rows` (todas las filas recibidas, no las filtradas).

Textos nuevos (es / en; fr y pt equivalentes): `filterMin: 'Mín.' / 'Min'`, `filterMax: 'Máx.' / 'Max'`, `filterFrom: 'Desde' / 'From'`, `filterTo: 'Hasta' / 'To'`, `filterAll: 'Todos' / 'All'`, `filterSelected: (count) => \`${count} seleccionadas\` / \`${count} selected\``, `clearFilter: (header) => \`Limpiar filtro de ${header}\` / \`Clear ${header} filter\``. Reutiliza `yes` / `no` existentes.

Marcado:
- `range`: dos `input.dt-control[type=number]` con `aria-label` = `${words.filter(header)}: ${words.filterMin}` (y `filterMax`), `placeholder` = `filterMin`/`filterMax`. Un campo vacío quita ese extremo; un número válido se guarda como `number`.
- `dateRange`: dos `input.dt-control[type=date]`, etiquetas con `filterFrom`/`filterTo`.
- `options`: `<details className="dt-filter-options">` con `<summary>` (texto: `filterAll` / etiqueta de la única opción / `filterSelected(n)`, `aria-label` = `words.filter(header)`) y un `<fieldset>` con una casilla por opción. Se cierra con Escape y al hacer clic fuera.
- Botón «×» `button.dt-filter-clear` con `aria-label={words.clearFilter(header)}`, visible sólo si el filtro no está vacío.
- `disabled` cuando los filtros son controlados sin `onFiltersChange`, en tabla y galería.

- [ ] **Step 1: Write the failing tests**

```js
const rows = [
  { id: 1, amount: 120, date: '2026-12-02', status: 'Pagado', paid: true },
  { id: 2, amount: 80, date: '2026-12-10', status: 'Pendiente', paid: false },
  { id: 3, amount: 300, date: '2026-11-30', status: 'Pagado', paid: true }
];
const columns = [
  { field: 'id', headerName: 'ID' },
  { field: 'amount', headerName: 'Importe', filter: 'range' },
  { field: 'date', headerName: 'Fecha', filter: 'dateRange' },
  { field: 'status', headerName: 'Estado', filter: 'options' },
  { field: 'paid', headerName: 'Cobrado', type: 'checkbox', filter: 'options' }
];
const ids = () => [...document.querySelectorAll('tbody tr')].map((row) => row.cells[0].textContent);

test('range inputs filter and report numbers; clearing removes the key', () => {
  const changes = [];
  render(h(Table, { columns, rows, onFiltersChange: (next) => changes.push(next) }));
  fireEvent.change(screen.getByLabelText('Filtrar Importe: Mín.'), { target: { value: '100' } });
  assert.deepEqual(ids(), ['1', '3']);
  assert.deepEqual(changes.at(-1), { amount: { min: 100 } });
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtro de Importe' }));
  assert.deepEqual(ids(), ['1', '2', '3']);
  assert.deepEqual(changes.at(-1), {});
});

test('date range and options filter together', () => {
  render(h(Table, { columns, rows }));
  fireEvent.change(screen.getByLabelText('Filtrar Fecha: Desde'), { target: { value: '2026-12-01' } });
  fireEvent.click(screen.getByLabelText('Filtrar Estado')); // opens the menu
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pagado' }));
  assert.deepEqual(ids(), ['1']);
  assert.match(screen.getByLabelText('Filtrar Estado').textContent, /Pagado/);
});

test('options come from declared options, booleans or distinct values', () => {
  render(h(Table, { columns: [...columns, { field: 'n', headerName: 'N', filter: 'options' }],
    rows: rows.map((row, index) => ({ ...row, n: [5, '5', null][index] })) }));
  const labels = (name) => [...screen.getByLabelText(`Filtrar ${name}`).closest('details')
    .querySelectorAll('label')].map((label) => label.textContent);
  assert.deepEqual(labels('Cobrado'), ['Sí', 'No']);
  assert.deepEqual(labels('Estado'), ['Pagado', 'Pendiente']);
  assert.deepEqual(labels('N'), ['5']);
});

test('text filters keep their markup and value', () => {
  const changes = [];
  render(h(Table, { columns: [{ field: 'status', headerName: 'Estado', filterable: true }], rows,
    onFiltersChange: (next) => changes.push(next) }));
  const input = screen.getByLabelText('Filtrar Estado');
  assert.equal(input.type, 'search');
  fireEvent.change(input, { target: { value: '' } });
  assert.deepEqual(changes.at(-1), { status: '' });
});

test('read-only filters disable the typed controls in table and gallery', () => {
  render(h(Table, { columns, rows, filters: { amount: { min: 1 } } }));
  assert.ok(screen.getByLabelText('Filtrar Importe: Mín.').disabled);
});
```

(Añade la misma comprobación de deshabilitado en galería con `gallery={{}}` y `layout: 'gallery'`, usando la prop que ya usan las pruebas de galería en `tests/table.test.mjs`.)

- [ ] **Step 2: Run** `npm run build && node --test tests/filters.test.mjs` — Expected: FAIL (no existen los controles).
- [ ] **Step 3: Implement** `FilterControl`, `filterOptions`, los textos y estilos (dos campos en una fila que se apilan cuando la celda es estrecha; menú de opciones sobre la tabla con `z-index` por encima de las columnas fijadas).
- [ ] **Step 4: Run** `npm test` — Expected: PASS, incluido `tests/locales.test.mjs` (mismos textos en los cuatro idiomas).
- [ ] **Step 5: Commit** `feat: range, date and option filter controls`

---

### Task 5: Espera al escribir rangos con datos remotos

**Files:**
- Modify: `src/useRemoteRows.js`, `src/useRowsQueryState.js`
- Test: `tests/filters.test.mjs` (`loadRows` con `mock.timers` o espera real de 350 ms, como las pruebas de búsqueda remota existentes en `tests/table.test.mjs`/`tests/query.test.mjs`)

**Interfaces:**
- Consumes: `isNumericRange` (Task 1).
- Produces: `typingKey(search, filters): string` en `src/filterValues.js` — JSON de la búsqueda y de las entradas de `filters` que cumplen `isNumericRange`. En `useRemoteRows` la espera de 300 ms aplica cuando cambia `typingKey` respecto a la última consulta (hoy: cuando cambia la búsqueda). En `useRowsQueryState`, `query.filters` adopta los filtros nuevos tras 300 ms si cambió una entrada numérica, al momento en otro caso.

- [ ] **Step 1: Write the failing tests**

```js
test('remote tables wait while typing a number range but not for options', async () => {
  const calls = [];
  render(h(Table, { columns, loadRows: async (query) => { calls.push(query.filters); return { rows, total: 3 }; } }));
  await waitFor(() => assert.equal(calls.length, 1));
  fireEvent.change(await screen.findByLabelText('Filtrar Importe: Mín.'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Filtrar Importe: Mín.'), { target: { value: '10' } });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(calls.length, 1);
  await waitFor(() => assert.deepEqual(calls.at(-1), { amount: { min: 10 } }));
  assert.equal(calls.length, 2);
  fireEvent.click(screen.getByLabelText('Filtrar Estado'));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pendiente' }));
  await waitFor(() => assert.equal(calls.length, 3));
});
```

y una prueba equivalente para `useQueryRows` en `tests/query.test.mjs` que compruebe que `query.filters` no cambia a los 100 ms tras teclear un rango y sí tras 350 ms.

- [ ] **Step 2: Run** `npm run build && node --test tests/filters.test.mjs tests/query.test.mjs` — Expected: FAIL (una consulta por tecla).
- [ ] **Step 3: Implement** `typingKey` and both delays.
- [ ] **Step 4: Run** `npm test` — Expected: PASS.
- [ ] **Step 5: Commit** `feat: wait while typing number ranges with remote rows`

---

### Task 6: Documentación, ejemplo, historia y sitio

**Files:**
- Modify: `README.md` (sección nueva «Filtros por tipo» después de «Tabla con datos locales»; fila `filter` en la referencia de columnas; ejemplo de servidor que envía `amount_min`, `amount_max`, `date_from`, `date_to` y `status` repetido con `URLSearchParams`; nota de declarar `options` con datos remotos)
- Modify: `examples/OrdersExample.jsx` — cada pedido gana `date` (`'2026-12-01'` … `'2026-12-12'`, uno por pedido en orden); columnas: `date` (`headerName: 'Fecha'`, `filter: 'dateRange'`, `sortable: true`), `status` pasa a `filter: 'options'` con `options` Pendiente / Enviado / Entregado / Cancelado, `amount` gana `filter: 'range'`. Texto introductorio menciona los filtros.
- Modify: `stories/Totales.stories.jsx` o nuevo `stories/Filtros.stories.jsx` con historia `FiltrosPorTipo` (rango, fechas, opciones).
- Modify: `tests/e2e/examples.spec.js` — prueba nueva en la sección de pedidos.
- Modify: `site/main.jsx` — la descripción del demo `orders` menciona los filtros.

- [ ] **Step 1: Write the failing e2e test**

```js
test('the orders example filters by amount, date and status', async ({ page }) => {
  // Abre la sección de pedidos como la prueba existente de pedidos.
  // Importe mín. 5000 → pedidos 1042, 1043, 1045, 1053.
  // Fecha desde 2026-12-02 → 1043, 1045, 1053 (sigue el mínimo); el pie dice «Total · 3 pedidos».
  // Estado: marcar Enviado → 1045, 1053; dejar sólo Entregado → ninguno, mensaje de tabla vacía.
});
```

Usa las fechas exactas del ejemplo: 1042 → `2026-12-01`, …, 1053 → `2026-12-12`. Importes ≥ 5000: 1042 = 5580, 1043 = 5200, 1045 = 7800, 1053 = 6800.

- [ ] **Step 2: Run** `npm run build && PLAYWRIGHT_CHANNEL=chrome npx playwright test --workers=3 -g "filters by amount"` — Expected: FAIL.
- [ ] **Step 3: Implement** the example, README, story and site text.
- [ ] **Step 4: Run, one at a time:**
  - `npm test` → PASS
  - `PLAYWRIGHT_CHANNEL=chrome npx playwright test --workers=3` → all pass
  - `npx storybook build && npx playwright test --config playwright.stories.config.js` → all pass (axe incluido)
  - `npm run build:site` → exit 0
- [ ] **Step 5: Commit** `docs: typed filters in README, orders example, story and site`
