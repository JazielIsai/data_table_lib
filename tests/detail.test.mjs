import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';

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

// jsdom cannot print.
const frameWindow = Object.getOwnPropertyDescriptor(window.HTMLIFrameElement.prototype, 'contentWindow');
Object.defineProperty(window.HTMLIFrameElement.prototype, 'contentWindow', { configurable: true,
  get() {
    const view = frameWindow.get.call(this);
    if (view) view.print = () => {};
    return view;
  } });

const people = [{ id: 1, name: 'Ana' }, { id: 2, name: 'Luis' }, { id: 3, name: 'Marta' }];
const columns = [{ field: 'name', headerName: 'Nombre' }];
const detail = (row) => h('p', null, `Detalle ${row.name}`);
const toggle = (id) => screen.getByRole('button', { name: new RegExp(`detalle de la fila ${id}$`) });

test('a toggle opens a full-width detail below its row, mounted only when open', () => {
  let mounted = 0;
  const Detail = ({ row }) => { mounted += 1; return h('p', null, `Detalle ${row.name}`); };
  render(h(Table, { rows: people.slice(0, 2), columns, renderDetail: (row) => h(Detail, { row }) }));
  assert.equal(mounted, 0);
  const button = screen.getByRole('button', { name: 'Mostrar detalle de la fila 1' });
  assert.equal(button.getAttribute('aria-expanded'), 'false');
  fireEvent.click(button);
  assert.equal(button.getAttribute('aria-expanded'), 'true');
  assert.equal(button.getAttribute('aria-label'), 'Ocultar detalle de la fila 1');
  const target = document.getElementById(button.getAttribute('aria-controls'));
  const detailRow = target.closest('tr');
  assert.ok(detailRow.classList.contains('dt-detail-row'));
  assert.ok(detailRow.previousElementSibling.contains(button));
  assert.equal(target.closest('td').colSpan, 2);
  assert.equal(screen.getByText('Detalle Ana').closest('tr'), detailRow);
  assert.equal(screen.getByRole('columnheader', { name: 'Detalle' }).tagName, 'TH');
  fireEvent.click(button);
  assert.equal(document.querySelector('.dt-detail-row'), null);
});

test('several rows open at once', () => {
  render(h(Table, { rows: people, columns, renderDetail: detail }));
  fireEvent.click(toggle(1));
  fireEvent.click(toggle(2));
  assert.equal(document.querySelectorAll('.dt-detail-row').length, 2);
  assert.deepEqual([...document.querySelectorAll('tbody tr')].map((row) => row.className.includes('dt-detail-row')),
    [false, true, false, true, false]);
});

test('paging away and back keeps a detail open', () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `P${index + 1}` }));
  render(h(Table, { rows, columns, renderDetail: detail, paginationEnabled: true }));
  fireEvent.click(toggle(2));
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  assert.equal(screen.queryByText('Detalle P2'), null);
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  assert.ok(screen.getByText('Detalle P2'));
});

test('controlled ids, onExpandedChange and canExpand', () => {
  const calls = [];
  const props = { rows: people, columns, renderDetail: detail, expandedRowIds: [2],
    onExpandedChange: (ids) => calls.push(ids), canExpand: (row) => row.id !== 3 };
  const { rerender } = render(h(Table, props));
  assert.ok(screen.getByText('Detalle Luis'));
  fireEvent.click(toggle(1));
  assert.deepEqual(calls, [[2, 1]]);
  assert.equal(screen.queryByText('Detalle Ana'), null, 'waits for the parent');
  rerender(h(Table, { ...props, expandedRowIds: [2, 1] }));
  assert.ok(screen.getByText('Detalle Ana'));
  assert.equal(screen.queryByRole('button', { name: /fila 3$/ }), null);
  assert.equal(document.querySelectorAll('tbody tr:not(.dt-detail-row)')[2].cells.length, 2, 'empty cell kept');
});

test('rows that disappear are forgotten without calling onExpandedChange, and come back open', () => {
  const calls = [];
  const props = { columns, renderDetail: detail, defaultExpandedRowIds: [1, 2], onExpandedChange: (ids) => calls.push(ids) };
  const { rerender } = render(h(Table, { ...props, rows: people }));
  assert.equal(document.querySelectorAll('.dt-detail-row').length, 2);
  rerender(h(Table, { ...props, rows: [people[0], people[2]] }));
  assert.equal(document.querySelectorAll('.dt-detail-row').length, 1);
  assert.deepEqual(calls, []);
  rerender(h(Table, { ...props, rows: people }));
  assert.equal(document.querySelectorAll('.dt-detail-row').length, 2);
});

test('clicking the row does not expand it; the gallery and print leave the detail out', async () => {
  const rows = [{ id: 1, name: 'Ana', photo: 'a.jpg' }];
  const withPhoto = [{ field: 'photo', type: 'image' }, ...columns];
  const { unmount } = render(h(Table, { rows, columns: withPhoto, renderDetail: detail, defaultExpandedRowIds: [1],
    csvExport: { formats: ['print'] } }));
  fireEvent.click(screen.getByText('Ana'));
  assert.ok(screen.getByText('Detalle Ana'), 'still open after a cell click');
  fireEvent.click(screen.getByRole('button', { name: /Imprimir/ }));
  const frame = await waitFor(() => {
    const element = document.querySelector('iframe.dt-print-frame');
    assert.ok(element?.contentDocument.querySelector('tbody'));
    return element;
  });
  assert.doesNotMatch(frame.contentDocument.body.textContent, /Detalle/);
  assert.equal(frame.contentDocument.querySelectorAll('thead th').length, 2, 'no toggle column');
  unmount();
  render(h(Table, { rows, columns: withPhoto, renderDetail: detail, defaultExpandedRowIds: [1], defaultLayout: 'gallery' }));
  assert.equal(document.querySelector('.dt-detail, .dt-expand'), null);
});

test('pinned columns move right of the toggle; selection and actions still line up', () => {
  render(h(Table, { rows: people.slice(0, 1), selectable: true, renderDetail: detail,
    columns: [{ field: 'name', pinned: 'left', width: 100 }, { field: 'id' }], actions: [{ label: 'Ver' }] }));
  const cells = document.querySelectorAll('tbody tr')[0].cells;
  assert.equal(cells.length, 5);
  assert.ok(cells[1].querySelector('.dt-expand'));
  assert.equal(cells[2].style.left, '82px');
  assert.equal(document.querySelectorAll('col').length, 5);
});

test('TableEdit gets toggles too, in every language', () => {
  render(h(TableEdit, { rows: people.slice(0, 1), columns, renderDetail: detail, locale: 'en' }));
  fireEvent.click(screen.getByRole('button', { name: 'Show details of row 1' }));
  assert.ok(screen.getByRole('button', { name: 'Hide details of row 1' }));
});

test('arrow keys skip the detail row, leave its own fields alone and reach the toggle', () => {
  render(h(TableEdit, { rows: people.slice(0, 2), columns: [{ field: 'name', headerName: 'Nombre', type: 'text' }],
    defaultExpandedRowIds: [1], renderDetail: (row) => h('textarea', { 'aria-label': `Notas ${row.name}` }) }));
  const [first, second] = document.querySelectorAll('tbody td[data-dt-col="1"] input');
  first.focus();
  first.setSelectionRange(0, 0);
  fireEvent.keyDown(first, { key: 'ArrowDown' });
  assert.ok(document.activeElement === second, 'down goes past the open detail');
  const notes = screen.getByRole('textbox', { name: 'Notas Ana' });
  notes.focus();
  assert.equal(fireEvent.keyDown(notes, { key: 'ArrowDown' }), true, 'not taken by the table');
  assert.equal(fireEvent.keyDown(notes, { key: 'ArrowLeft' }), true);
  assert.ok(document.activeElement === notes);
  first.focus();
  first.setSelectionRange(0, 0);
  fireEvent.keyDown(first, { key: 'ArrowLeft' });
  assert.ok(document.activeElement === toggle(1), 'the toggle is a cell too');
  fireEvent.keyDown(toggle(1), { key: 'ArrowDown' });
  assert.ok(document.activeElement === toggle(2));
});
