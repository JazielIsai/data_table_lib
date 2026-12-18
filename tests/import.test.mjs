import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import React from 'react';
import { JSDOM } from 'jsdom';
import { z } from 'zod';
import { parseCsv } from '../src/csvParse.js';
import { toCsv } from '../src/csv.js';
import { toXlsx, fromXlsx } from '../src/xlsx.js';
import { matchColumns, convertValue, prepareRows } from '../src/importRows.js';
import { localeLabels } from '../src/locales.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const dialog = window.HTMLDialogElement.prototype;
dialog.showModal = function () { this.open = true; };
dialog.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
const { render, screen, fireEvent, waitFor, within, cleanup } = await import('@testing-library/react');
const { Table, TableEdit } = await import('../dist/index.js');
afterEach(cleanup);

const h = React.createElement;
const words = localeLabels.es;
const fixture = async (name) => new Blob([await readFile(new URL(`./fixtures/${name}`, import.meta.url))]);

test('CSV: semicolons, quotes with line breaks, BOM, tabs and blank lines', () => {
  assert.deepEqual(parseCsv('\uFEFFNombre;Precio;Nota\r\n"Ana";12,5;"línea\n""dos"""\r\n\r\nLuis;;x\r\n'),
    [['Nombre', 'Precio', 'Nota'], ['Ana', '12,5', 'línea\n"dos"'], ['Luis', '', 'x']]);
  assert.deepEqual(parseCsv('a\tb\n1\t2'), [['a', 'b'], ['1', '2']]);
  assert.deepEqual(parseCsv('a,b\n"x,y",2'), [['a', 'b'], ['x,y', '2']]);
});

test('CSV: our own export reads back the same, formula guard included', () => {
  const columns = [{ field: 'name', headerName: 'Nombre' }, { field: 'note', headerName: 'Nota' }];
  const rows = [{ name: '=SUM(1,2)', note: 'A "quote"\nand more' }, { name: '-5', note: '@x' }];
  assert.deepEqual(parseCsv(toCsv(rows, columns)),
    [['Nombre', 'Nota'], ['=SUM(1,2)', 'A "quote"\nand more'], ['-5', '@x']]);
});

test('Excel: reads a compressed workbook written by openpyxl, first sheet only', async () => {
  const rows = await fromXlsx(await fixture('openpyxl-products.xlsx'));
  assert.deepEqual(rows[0], ['Producto', 'Precio', 'Llegada', 'Activo', 'Categoría']);
  assert.equal(rows[1][0], 'Lámpara');
  assert.equal(rows[1][1], 45.5);
  assert.ok(rows[1][2] instanceof Date);
  assert.equal(rows[1][2].toDateString(), new Date(2026, 2, 9).toDateString());
  assert.equal(rows[2][2].getHours(), 14, 'custom date format with time');
  assert.equal(rows[2][0], 'Silla "Eames"');
  assert.equal(rows[1][3], true);
  assert.deepEqual(rows[3], ['Mesa & banco', 'n/d', null, null, 'hogar'], 'blank row dropped');
  assert.equal(rows.length, 4);
  const mac = await fromXlsx(await fixture('openpyxl-1904.xlsx'));
  assert.equal(mac[1][0].toDateString(), new Date(2026, 0, 2).toDateString(), '1904 date system');
});

test('Excel: our own file reads back with its types', async () => {
  const rows = await fromXlsx(toXlsx([{ a: 'x & y', b: 2, c: new Date(2026, 0, 2, 9, 5), d: false }],
    [{ field: 'a' }, { field: 'b' }, { field: 'c' }, { field: 'd' }]));
  assert.deepEqual(rows[0], ['a', 'b', 'c', 'd']);
  assert.equal(rows[1][0], 'x & y');
  assert.equal(rows[1][2].getMinutes(), 5);
  assert.equal(rows[1][3], false);
});

const columns = [
  { field: 'name', headerName: 'Producto', type: 'text' },
  { field: 'price', headerName: 'Precio', type: 'number' },
  { field: 'arrival', headerName: 'Llegada', type: 'date' },
  { field: 'active', headerName: 'Activo', type: 'switch' },
  { field: 'category', headerName: 'Categoría', type: 'select',
    options: [{ value: 'home', label: 'Hogar' }, { value: 'office', label: 'Oficina' }] },
  { field: 'edit', type: 'button', headerName: 'Editar' }
];

test('columns match by name or field without accents, once each, never buttons', () => {
  assert.deepEqual(matchColumns(['PRODUCTO', 'categoria', 'price', 'Producto', 'Editar', ''], columns),
    ['name', 'category', 'price', '', '', '']);
});

test('values convert to each column type, or explain why not', () => {
  const by = Object.fromEntries(columns.map((column) => [column.field, column]));
  assert.deepEqual(convertValue('1.234,5', by.price, words), { value: 1234.5 });
  assert.deepEqual(convertValue('1,234.5', by.price, words), { value: 1234.5 });
  assert.deepEqual(convertValue('n/d', by.price, words), { error: 'No es un número' });
  assert.deepEqual(convertValue('18/12/2026', by.arrival, words), { value: '2026-12-18' });
  assert.deepEqual(convertValue('31/02/2026', by.arrival, words), { error: 'Fecha no válida' });
  assert.deepEqual(convertValue('Sí', by.active, words), { value: true });
  assert.deepEqual(convertValue('', by.active, words), { value: false });
  assert.deepEqual(convertValue('quizá', by.active, words), { error: 'Usa sí o no' });
  assert.deepEqual(convertValue('hogar', by.category, words), { value: 'home' });
  assert.deepEqual(convertValue('office', by.category, words), { value: 'office' });
  assert.deepEqual(convertValue('Jardín', by.category, words), { error: 'Opción no válida' });
  assert.deepEqual(convertValue('', by.price, words), { value: undefined });
});

test('rows are checked with column validate and a schema, whose output is kept', async () => {
  const schema = z.object({ name: z.string().min(2, 'Nombre corto'), price: z.number().positive('Precio > 0') });
  const entries = await prepareRows({ words, schema, columns: columns.map((column) => column.field === 'name'
    ? { ...column, validate: (value) => value === 'X' ? 'Sin X' : '' } : column),
  mapping: ['name', 'price'], records: [['Lámpara', '45'], ['X', '1'], ['B', '-2'], ['Mesa', 'n/d']] });
  assert.deepEqual(entries.map((entry) => entry.errors), [{}, { name: 'Sin X' }, { name: 'Nombre corto',
    price: 'Precio > 0' }, { price: 'No es un número' }]);
  assert.deepEqual(entries[0], { line: 2, row: { name: 'Lámpara', price: 45 }, errors: {} });
});

/** Puts a file in the hidden picker, as choosing one does. */
const choose = (container, file) => fireEvent.change(container.querySelector('input[type="file"]'),
  { target: { files: [file] } });

test('importing a CSV previews, lets you remap and adds only valid rows', async () => {
  const added = [];
  const { container } = render(h(Table, { columns, rows: [],
    rowImport: { onImport: (rows, context) => { added.push({ rows, context }); } } }));
  assert.ok(screen.getByRole('button', { name: 'Importar' }));
  choose(container, new window.File(['Producto;Precio;Categoría;Extra\nLámpara;45,5;Hogar;a\nSilla;n/d;Oficina;b\n'],
    'productos.csv', { type: 'text/csv' }));
  const modal = await screen.findByRole('dialog', { name: 'Importar filas' });
  await within(modal).findByText('1 fila válida · 1 con errores');
  assert.ok(within(modal).getByText('Precio: No es un número'));
  assert.equal(within(modal).getByRole('combobox', { name: 'Extra' }).value, '');
  // Stop importing the price column: both rows become valid.
  fireEvent.change(within(modal).getByRole('combobox', { name: 'Precio' }), { target: { value: '' } });
  await within(modal).findByText('2 filas válidas');
  fireEvent.click(within(modal).getByRole('button', { name: 'Agregar 2 filas' }));
  await waitFor(() => assert.equal(added.length, 1));
  assert.deepEqual(added[0].rows, [{ name: 'Lámpara', category: 'home' }, { name: 'Silla', category: 'office' }]);
  assert.equal(added[0].context.fileName, 'productos.csv');
  await waitFor(() => assert.ok(screen.queryByRole('dialog') === null));
});

test('importing Excel uses TableEdit rowSchema, and a failing onImport keeps the dialog open', async () => {
  let attempts = 0;
  const schema = z.object({ price: z.number().max(100, 'Máximo 100') });
  const { container } = render(h(TableEdit, { columns, rows: [], editMode: 'save', rowSchema: schema,
    rowImport: { onImport: () => { attempts += 1; throw new Error('Servidor caído'); } } }));
  choose(container, new window.File([await (await fixture('openpyxl-products.xlsx')).arrayBuffer()], 'p.xlsx'));
  const modal = await screen.findByRole('dialog', { name: 'Importar filas' });
  await within(modal).findByText('1 fila válida · 2 con errores');
  assert.ok(within(modal).getByText('Precio: Máximo 100'));
  fireEvent.click(within(modal).getByRole('button', { name: 'Agregar 1 fila (se omiten 2 con errores)' }));
  await within(modal).findByText('Servidor caído');
  assert.equal(attempts, 1);
  assert.ok(screen.getByRole('dialog'));
});

test('a file that is too big, empty or of another type is explained', async () => {
  const { container } = render(h(Table, { columns, rows: [],
    rowImport: { formats: ['csv'], maxSize: 10, onImport() {} } }));
  choose(container, new window.File(['Producto\nUna lámpara muy larga'], 'a.csv'));
  await screen.findByText('El archivo supera 1 KB.');
  choose(container, new window.File(['Producto\n'], 'b.csv'));
  await screen.findByText('El archivo no tiene filas para importar.');
  choose(container, new window.File(['x'], 'c.xlsx'));
  await screen.findByText('Formato no admitido. Usa CSV o Excel (.xlsx).');
});
