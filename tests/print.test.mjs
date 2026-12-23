import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { printText } from '../src/printText.js';
import { localeLabels } from '../src/locales.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, waitFor, cleanup } = await import('@testing-library/react');
const { Table } = await import('../dist/index.js');
afterEach(cleanup);

// jsdom cannot print: every frame window gets a print() that counts calls.
let printed = 0;
const frameWindow = Object.getOwnPropertyDescriptor(window.HTMLIFrameElement.prototype, 'contentWindow');
Object.defineProperty(window.HTMLIFrameElement.prototype, 'contentWindow', { configurable: true,
  get() {
    const view = frameWindow.get.call(this);
    if (view) view.print = () => { printed += 1; };
    return view;
  } });

const h = React.createElement;
const words = localeLabels.es;

test('cells print as people read them', () => {
  const select = { field: 'team', type: 'select', options: [{ value: 'd', label: 'Diseño' }] };
  assert.equal(printText('d', select, words), 'Diseño');
  assert.equal(printText(['d', 'x'], { ...select, type: 'checkbox-group' }, words), 'Diseño, x');
  assert.equal(printText(true, { field: 'a' }, words), 'Sí');
  assert.equal(printText(1234.5, { field: 'p' }, words, 'es'), '1234,5');
  assert.equal(printText(1234.5, { field: 'p' }, words, 'en'), '1,234.5');
  assert.equal(printText('2026-12-18', { field: 'd', type: 'date' }, words, 'es'), '18 dic 2026');
  assert.equal(printText('2026-12-18', { field: 'd' }, words), '2026-12-18', 'plain text stays');
  assert.equal(printText(null, { field: 'x' }, words), '');
  assert.equal(printText({ src: 'a.jpg', alt: 'Foto' }, { field: 'x' }, words), 'Foto');
});

/** Prints from a table and returns the frame's document once print() ran. */
async function printFrom(props) {
  printed = 0;
  const { container } = render(h(Table, props));
  fireEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
  const frame = await waitFor(() => {
    const element = container.querySelector('iframe.dt-print-frame');
    assert.ok(element, 'frame');
    assert.ok(element.contentDocument.querySelector('tbody'), 'document');
    return element;
  });
  await waitFor(() => assert.ok(printed === 1, 'print called'));
  return { frame, doc: frame.contentDocument, container };
}

const columns = [
  { field: 'name', headerName: 'Nombre' },
  { field: 'team', headerName: 'Equipo', type: 'select', options: [{ value: 'd', label: 'Diseño' }] },
  { field: 'score', headerName: 'Puntos', renderCell: (value) => h('strong', null, `${value} pts`) },
  { field: 'edit', type: 'button', headerName: 'Editar' }
];
const rows = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Persona ${index + 1}`, team: 'd', score: index }));

test('printing renders every filtered row, not just the page, in a hidden frame', async () => {
  const { doc, frame, container } = await printFrom({ columns, rows, caption: 'Equipo',
    pagination: { pageSize: 5 }, csvExport: { formats: ['csv', 'print'] } });
  assert.equal(doc.querySelector('h1').textContent, 'Equipo');
  assert.match(doc.querySelector('header p').textContent, /^25 filas · /);
  assert.deepEqual([...doc.querySelectorAll('th')].map((cell) => cell.textContent), ['Nombre', 'Equipo', 'Puntos']);
  assert.equal(doc.querySelectorAll('tbody tr').length, 25);
  assert.equal(doc.querySelector('tbody td:nth-child(2)').textContent, 'Diseño');
  assert.equal(doc.querySelector('tbody td:nth-child(3) strong').textContent, '0 pts', 'renderCell');
  assert.match(doc.querySelector('style').textContent, /size: A4 portrait/);
  assert.equal(doc.documentElement.lang, 'es');
  frame.contentWindow.dispatchEvent(new window.Event('afterprint'));
  await waitFor(() => assert.ok(container.querySelector('iframe') === null, 'frame removed'));
});

test('many columns print in landscape unless told otherwise; title can be set', async () => {
  const wide = Array.from({ length: 7 }, (_, index) => ({ field: `c${index}`, headerName: `C${index}` }));
  const { doc } = await printFrom({ columns: wide, rows: [{ id: 1, c0: 'x' }],
    csvExport: { formats: ['print'], print: { title: 'Reporte' } } });
  assert.match(doc.querySelector('style').textContent, /size: A4 landscape/);
  assert.equal(doc.querySelector('h1').textContent, 'Reporte');
  assert.equal(doc.title, 'Reporte');
  cleanup();
  const forced = await printFrom({ columns: wide, rows: [{ id: 1 }],
    csvExport: { formats: ['print'], print: { orientation: 'portrait' } } });
  assert.match(forced.doc.querySelector('style').textContent, /size: A4 portrait/);
});

test('onExport can return the rows to print', async () => {
  const contexts = [];
  const { doc } = await printFrom({ columns, rows: rows.slice(0, 2), csvExport: { formats: ['print'],
    onExport: (given, context) => { contexts.push(context.format); return [{ name: 'Del servidor', team: 'd', score: 9 }]; } } });
  assert.deepEqual(contexts, ['print']);
  assert.equal(doc.querySelectorAll('tbody tr').length, 1);
  assert.equal(doc.querySelector('tbody td').textContent, 'Del servidor');
});

test('printing ends with the totals of the printed rows, formatted; CSV has none', async () => {
  const columns = [{ field: 'name', headerName: 'Nombre' },
    { field: 'amount', headerName: 'Importe', total: 'sum', formatTotal: (value) => `$${value}` }];
  const rows = [{ id: 1, name: 'A', amount: 10 }, { id: 2, name: 'B', amount: 20 }, { id: 3, name: 'C', amount: 40 }];
  const { doc } = await printFrom({ columns, rows, selectable: true, selectedRowIds: [1, 3],
    onSelectionChange: () => {}, csvExport: { formats: ['csv', 'print'], scope: 'selected' } });
  const foot = doc.querySelector('tfoot tr.dt-print-total');
  assert.deepEqual([...foot.children].map((cell) => cell.textContent), ['Total · 2 filas', '$50']);
  assert.ok(foot.children[1].classList.contains('dt-print-number'));
  assert.match(doc.querySelector('style').textContent, /\.dt-print-total td \{[^}]*font-weight: 600/);
  const { toCsv } = await import('../src/csv.js');
  assert.doesNotMatch(toCsv(rows, columns), /Total/);
});
