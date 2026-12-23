import test, { afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { aggregate, columnTotals, formatTotal, hasTotals } from '../src/totals.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, waitFor, cleanup } = await import('@testing-library/react');
const { Table, TableEdit } = await import('../dist/index.js');
afterEach(cleanup);
const h = React.createElement;
const footer = () => document.querySelector('tfoot.dt-footer');

test('sum, avg, min and max use only finite numbers, numeric strings included', () => {
  const rows = [{ a: 10 }, { a: '12.5' }, { a: '' }, { a: null }, { a: 'N/A' }, { a: NaN }, { a: -2.5 }];
  assert.equal(aggregate('sum', rows, 'a'), 20);
  assert.equal(aggregate('avg', rows, 'a'), 20 / 3);
  assert.equal(aggregate('min', rows, 'a'), -2.5);
  assert.equal(aggregate('max', rows, 'a'), 12.5);
});

test('count counts non-empty values; avg of nothing is null, not NaN', () => {
  const rows = [{ a: 0 }, { a: '' }, { a: null }, { a: 'x' }, {}, { a: '  ' }];
  assert.equal(aggregate('count', rows, 'a'), 2);
  assert.equal(aggregate('avg', [{ a: 'x' }], 'a'), null);
  assert.equal(aggregate('sum', [], 'a'), null);
  assert.equal(aggregate('count', [], 'a'), 0);
});

test('a custom total gets the values and the rows', () => {
  const rows = [{ a: 1, b: 2 }, { a: 3, b: 4 }];
  assert.equal(aggregate((values, all) => values.join('+') + '/' + all.length, rows, 'a'), '1+3/2');
});

test('columnTotals: server values fill columns, local sums only when allowed', () => {
  const columns = [{ field: 'a', total: 'sum' }, { field: 'b', total: 'sum' }, { field: 'c' }];
  const rows = [{ a: 1, b: 2 }, { a: 3, b: 4 }];
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: true }), { a: 4, b: 6 });
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: false, serverTotals: { a: 99, c: 7 } }),
    { a: 99, c: 7 });
  assert.deepEqual(columnTotals(rows, columns, { localAllowed: true, serverTotals: { a: 99 } }), { a: 99, b: 6 });
});

test('formatTotal uses the column formatter, then the locale', () => {
  assert.equal(formatTotal(1234.5, {}, 'es'), new Intl.NumberFormat('es').format(1234.5));
  assert.equal(formatTotal(3, { formatTotal: (value) => `$${value}` }, 'en'), '$3');
  assert.equal(formatTotal(null, {}, 'es'), '');
  assert.equal(formatTotal('ok', {}, 'es'), 'ok');
});

test('hasTotals looks at column totals and server totals', () => {
  assert.equal(hasTotals([{ field: 'a' }], undefined), false);
  assert.equal(hasTotals([{ field: 'a', total: 'sum' }], undefined), true);
  assert.equal(hasTotals([{ field: 'a' }], { a: 1 }), true);
  assert.equal(hasTotals([{ field: 'a' }], {}), false);
});

// ---- The footer ----

test('the footer sums every filtered row, not just the page, and follows the search', async () => {
  const rows = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: index < 5 ? 'Ana' : 'Luis', amount: 10 }));
  render(h(Table, { rows, columns: [{ field: 'name' }, { field: 'amount', total: 'sum' }],
    searchable: true, paginationEnabled: true }));
  assert.match(footer().textContent, /Total · 25 filas/);
  assert.match(footer().textContent, /250/);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ana' } });
  await waitFor(() => assert.match(footer().textContent, /Total · 5 filas.*50/s));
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
  try {
    const columns = [{ field: 'name' }, { field: 'a', total: 'sum' }];
    const rows = [{ id: 1, name: 'x', a: 2 }, { id: 2, name: 'y', a: 3 }];
    const { unmount } = render(h(Table, { rows, columns, manualFiltering: true }));
    assert.match(footer().textContent, /5/);
    assert.equal(warn.mock.callCount(), 0);
    unmount();
    const paged = { columns, manualPagination: true, rowCount: 40, paginationEnabled: true };
    const { rerender } = render(h(Table, { ...paged, rows }));
    assert.equal(document.querySelector('tfoot td.dt-total').textContent, '');
    rerender(h(Table, { ...paged, rows: [...rows] }));
    assert.equal(warn.mock.callCount(), 1);
    assert.match(String(warn.mock.calls[0].arguments[0]), /totals/);
    rerender(h(Table, { ...paged, rows, totals: { a: 120 } }));
    assert.match(footer().textContent, /Total · 40 filas.*120/s);
  } finally {
    warn.mock.restore();
  }
});

test('hidden columns have no total; pinned columns keep their classes; label sits in the first column without a total', () => {
  render(h(Table, { rows: [{ id: 1, n: 'x', a: 1, b: 2 }], selectable: true,
    columns: [{ field: 'n', pinned: 'left' }, { field: 'a', total: 'sum', hidden: true },
      { field: 'b', total: 'sum', pinned: 'right' }] }));
  const cells = [...footer().querySelectorAll('td, th')];
  assert.equal(cells.length, 3);
  assert.match(cells[1].textContent, /Total/);
  assert.ok(cells[1].classList.contains('dt-pinned-left'));
  assert.ok(cells[2].classList.contains('dt-pinned-right'));
  assert.equal(cells[2].textContent, '2');
});

test('totalLabel, formatTotal and server-only totals', () => {
  render(h(Table, { rows: [{ id: 1, a: 1500 }], totals: { b: 'n/d' }, totalLabel: (count) => `Suma (${count})`,
    columns: [{ field: 'x' }, { field: 'a', total: 'sum', formatTotal: (value) => `$${value}` }, { field: 'b' }] }));
  const text = footer().textContent;
  assert.match(text, /Suma \(1\)/);
  assert.match(text, /\$1500/);
  assert.match(text, /n\/d/);
});

test('every column with a total: the label is still the footer name', () => {
  render(h(Table, { rows: [{ id: 1, a: 1 }], columns: [{ field: 'a', total: 'sum' }] }));
  assert.equal(footer().querySelectorAll('td').length, 1);
  assert.match(footer().getAttribute('aria-label') ?? footer().textContent, /Total · 1 fila/);
});

test('save mode totals use saved rows, not drafts', () => {
  render(h(TableEdit, { editMode: 'save', onSave: () => {}, rows: [{ id: 1, n: 'x', a: 1 }],
    columns: [{ field: 'n', editable: false }, { field: 'a', type: 'number', total: 'sum' }] }));
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '9' } });
  assert.equal(document.querySelector('tfoot td.dt-total').textContent, '1');
});
