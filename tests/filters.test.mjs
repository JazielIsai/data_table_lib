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

// Controls, rendered from the built library.
import React from 'react';
import { JSDOM } from 'jsdom';
import { afterEach } from 'node:test';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, waitFor, within, cleanup } = await import('@testing-library/react');
const { Table } = await import('../dist/index.js');
afterEach(cleanup);
const h = React.createElement;

const orderRows = [
  { id: 1, amount: 120, date: '2026-12-02', status: 'Pagado', paid: true, photo: '/1.jpg' },
  { id: 2, amount: 80, date: '2026-12-10', status: 'Pendiente', paid: false, photo: '/2.jpg' },
  { id: 3, amount: 300, date: '2026-11-30', status: 'Pagado', paid: true, photo: '/3.jpg' }
];
const orderColumns = [
  { field: 'id', headerName: 'ID' },
  { field: 'amount', headerName: 'Importe', filter: 'range' },
  { field: 'date', headerName: 'Fecha', filter: 'dateRange' },
  { field: 'status', headerName: 'Estado', filter: 'options' },
  { field: 'paid', headerName: 'Cobrado', type: 'checkbox', filter: 'options' }
];
const ids = () => [...document.querySelectorAll('tbody tr')].map((row) => row.cells[0].textContent);

test('range inputs filter and report numbers; clearing removes the key', () => {
  const changes = [];
  render(h(Table, { columns: orderColumns, rows: orderRows, onFiltersChange: (next) => changes.push(next) }));
  fireEvent.change(screen.getByLabelText('Filtrar Importe: Mín.'), { target: { value: '100' } });
  assert.deepEqual(ids(), ['1', '3']);
  assert.deepEqual(changes.at(-1), { amount: { min: 100 } });
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtro de Importe' }));
  assert.deepEqual(ids(), ['1', '2', '3']);
  assert.deepEqual(changes.at(-1), {});
  assert.equal(screen.queryByRole('button', { name: 'Limpiar filtro de Importe' }), null);
});

test('date range and options filter together', () => {
  render(h(Table, { columns: orderColumns, rows: orderRows }));
  fireEvent.change(screen.getByLabelText('Filtrar Fecha: Desde'), { target: { value: '2026-12-01' } });
  fireEvent.click(screen.getByLabelText(/^Filtrar Estado:/));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pagado' }));
  assert.deepEqual(ids(), ['1']);
  assert.match(screen.getByLabelText(/^Filtrar Estado:/).textContent, /Pagado/);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pendiente' }));
  assert.match(screen.getByLabelText(/^Filtrar Estado:/).textContent, /2 seleccionadas/);
  assert.deepEqual(ids(), ['1', '2']);
});

test('options come from declared options, booleans or distinct values', () => {
  render(h(Table, { columns: [...orderColumns, { field: 'n', headerName: 'N', filter: 'options' }],
    rows: orderRows.map((row, index) => ({ ...row, n: [5, '5', null][index] })) }));
  const labels = (name) => [...screen.getByLabelText(new RegExp(`^Filtrar ${name}:`)).closest('details')
    .querySelectorAll('label')].map((label) => label.textContent);
  assert.deepEqual(labels('Cobrado'), ['Sí', 'No']);
  assert.deepEqual(labels('Estado'), ['Pagado', 'Pendiente']);
  assert.deepEqual(labels('N'), ['5']);
  fireEvent.click(within(screen.getByLabelText(/^Filtrar Cobrado:/).closest('details'))
    .getByRole('checkbox', { name: 'No' }));
  assert.deepEqual(ids(), ['2']);
});

test('text filters keep their markup and value', () => {
  const changes = [];
  render(h(Table, { columns: [{ field: 'status', headerName: 'Estado', filterable: true }], rows: orderRows,
    onFiltersChange: (next) => changes.push(next) }));
  const input = screen.getByLabelText('Filtrar Estado');
  assert.equal(input.type, 'search');
  fireEvent.change(input, { target: { value: 'pa' } });
  fireEvent.change(input, { target: { value: '' } });
  assert.deepEqual(changes.at(-1), { status: '' });
});

test('read-only filters disable the typed controls in table and gallery', () => {
  const props = { columns: [...orderColumns, { field: 'photo', headerName: 'Foto', type: 'image' }],
    rows: orderRows, filters: { amount: { min: 1 } } };
  render(h(Table, props));
  assert.ok(screen.getByLabelText('Filtrar Importe: Mín.').disabled);
  assert.ok(screen.getByLabelText(/^Filtrar Estado:/).closest('details').querySelector('input').matches(':disabled'));
  cleanup();
  render(h(Table, { ...props, defaultLayout: 'gallery' }));
  assert.ok(screen.getByLabelText('Filtrar Importe: Mín.').disabled);
  assert.ok(screen.getByLabelText('Filtrar Fecha: Desde').disabled);
});

test('remote tables wait while typing a number range but not for options', async () => {
  const calls = [];
  render(h(Table, { columns: orderColumns,
    loadRows: async (query) => { calls.push(query.filters); return { rows: orderRows, total: 3 }; } }));
  await waitFor(() => assert.equal(calls.length, 1));
  fireEvent.change(await screen.findByLabelText('Filtrar Importe: Mín.'), { target: { value: '1' } });
  fireEvent.change(screen.getByLabelText('Filtrar Importe: Mín.'), { target: { value: '10' } });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(calls.length, 1);
  await waitFor(() => assert.deepEqual(calls.at(-1), { amount: { min: 10 } }));
  assert.equal(calls.length, 2);
  fireEvent.click(screen.getByLabelText(/^Filtrar Estado:/));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pendiente' }));
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(calls.length, 3);
  assert.deepEqual(calls.at(-1), { amount: { min: 10 }, status: ['Pendiente'] });
});

// Final review fixes.
test('with remote rows the options list keeps values seen before and the ones chosen', async () => {
  const statusOnly = [{ field: 'id', headerName: 'ID' }, { field: 'status', headerName: 'Estado', filter: 'options' }];
  render(h(Table, { columns: statusOnly, loadRows: async ({ filters }) => {
    const rows = orderRows.filter((row) => !filters.status || filters.status.includes(row.status));
    return { rows, total: rows.length };
  } }));
  await waitFor(() => assert.deepEqual(ids(), ['1', '2', '3']));
  fireEvent.click(screen.getByLabelText(/^Filtrar Estado:/));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Pagado' }));
  await waitFor(() => assert.deepEqual(ids(), ['1', '3']));
  assert.ok(screen.getByRole('checkbox', { name: 'Pendiente' }));
});

test('options are not rebuilt when the table re-renders with the same rows', () => {
  let reads = 0;
  const rows = orderRows.map((row) => {
    const copy = { ...row };
    delete copy.status;
    Object.defineProperty(copy, 'status', { enumerable: true, get: () => { reads += 1; return row.status; } });
    return copy;
  });
  const hiddenStatus = [{ field: 'id', headerName: 'ID' },
    { field: 'status', headerName: 'Estado', filter: 'options', hidden: true }];
  const view = render(h(Table, { columns: hiddenStatus, rows }));
  const before = reads;
  view.rerender(h(Table, { columns: hiddenStatus, rows }));
  assert.equal(reads, before);
});

test('Escape only closes the list when focus is in the filter', () => {
  render(h('div', null, h('button', null, 'Fuera'), h(Table, { columns: orderColumns, rows: orderRows })));
  const summary = screen.getByLabelText(/^Filtrar Estado:/);
  fireEvent.click(summary);
  const outside = screen.getByRole('button', { name: 'Fuera' });
  outside.focus();
  fireEvent.keyDown(outside, { key: 'Escape' });
  assert.ok(document.activeElement === outside, 'focus stays where it was');
  summary.focus();
  fireEvent.keyDown(summary, { key: 'Escape' });
  assert.equal(summary.closest('details').open, false);
});

test('a JSX option label does not leak into the accessible name', () => {
  render(h(Table, { columns: [{ field: 'status', headerName: 'Estado', filter: 'options',
    options: [{ value: 'Pagado', label: h('b', null, 'Pagado') }] }], rows: orderRows,
    filters: { status: ['Pagado'] }, onFiltersChange: () => {} }));
  const name = screen.getByLabelText(/^Filtrar Estado:/).getAttribute('aria-label');
  assert.equal(name, 'Filtrar Estado: Pagado');
});
