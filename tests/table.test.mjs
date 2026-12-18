import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { JSDOM } from 'jsdom';
import { filterRows, sortRows, paginateRows } from '../src/rowModel.js';
import { toCsv } from '../src/csv.js';
import { decodeView, encodeView, loadSavedViews, normalizeView, readViewParam, saveSavedViews,
  upsertSavedView, withViewParam } from '../src/viewState.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/'
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, within, fireEvent, waitFor, cleanup } =
  await import('@testing-library/react');
// Load the bundle after jsdom: TanStack Virtual imports react-dom, whose React 18
// input-event detection is fixed when the module is first evaluated.
const { Table: TableEsm, TableEdit: TableEditEsm, toCsv: toCsvEsm } =
  await import('../dist/index.js');
afterEach(cleanup);

const require = createRequire(import.meta.url);
const { Table, TableEdit, toCsv: toCsvCjs } = require('../dist/index.cjs');

test('exports ESM and CommonJS components', () => {
  for (const component of [TableEsm, TableEditEsm, Table, TableEdit]) {
    assert.equal(typeof component, 'function');
  }
  assert.equal(toCsvEsm([{ name: 'Ana' }], [{ field: 'name' }]),
    toCsvCjs([{ name: 'Ana' }], [{ field: 'name' }]));
});

test('CSV escapes quotes, newlines and spreadsheet formulas', () => {
  const csv = toCsv([{ name: '=SUM(1,2)', note: 'A "quote"\nand more' }],
    [{ field: 'name', headerName: 'Name' }, { field: 'note', headerName: 'Note' }]);
  assert.equal(csv, '\uFEFF"Name","Note"\r\n"\'=SUM(1,2)","A ""quote""\nand more"\r\n');
});

test('shared views reject oversized or malformed input before decoding', () => {
  assert.equal(decodeView('A'.repeat(8193)), null);
  assert.equal(decodeView('abc!'), null);
  window.localStorage.setItem('views-oversized', ' '.repeat(262145));
  assert.deepEqual(loadSavedViews('views-oversized'), []);
  window.localStorage.removeItem('views-oversized');
});

test('column width supports keyboard, controlled state and local preferences', () => {
  const columns = [{ field: 'name', headerName: 'Nombre', width: 150, minWidth: 100, maxWidth: 200 }];
  const changes = [];
  const props = { columns, rows: [{ id: 1, name: 'Ana' }], resizableColumns: true,
    columnWidths: { name: 150 }, onColumnWidthsChange: (widths) => changes.push(widths) };
  const { rerender, unmount } = render(React.createElement(Table, props));
  const handle = screen.getByRole('separator', { name: 'Cambiar ancho de Nombre' });
  fireEvent.keyDown(handle, { key: 'ArrowRight', shiftKey: true });
  assert.deepEqual(changes, [{ name: 175 }]);
  rerender(React.createElement(Table, { ...props, columnWidths: changes[0] }));
  assert.equal(screen.getByRole('separator').getAttribute('aria-valuenow'), '175');
  unmount();
  render(React.createElement(Table, { columns, rows: [{ id: 1, name: 'Ana' }],
    resizableColumns: true, columnPreferencesKey: 'test-widths' }));
  fireEvent.keyDown(screen.getByRole('separator'), { key: 'ArrowRight' });
  assert.equal(screen.getByRole('separator').getAttribute('aria-valuenow'), '160');
  cleanup();
  render(React.createElement(Table, { columns, rows: [{ id: 1, name: 'Ana' }],
    resizableColumns: true, columnPreferencesKey: 'test-widths' }));
  assert.equal(screen.getByRole('separator').getAttribute('aria-valuenow'), '160');
  window.localStorage.removeItem('test-widths');
});

test('dragging a column edge commits a clamped width', () => {
  const changes = [];
  render(React.createElement(Table, {
    columns: [{ field: 'name', headerName: 'Nombre', minWidth: 100, maxWidth: 210 }],
    rows: [{ id: 1, name: 'Ana' }], resizableColumns: true,
    onColumnWidthsChange: (widths) => changes.push(widths)
  }));
  const handle = screen.getByRole('separator');
  handle.parentElement.getBoundingClientRect = () => ({ width: 160 });
  fireEvent.pointerDown(handle, { button: 0, clientX: 20 });
  fireEvent.pointerMove(window, { clientX: 100 });
  fireEvent.pointerUp(window);
  assert.deepEqual(changes, [{ name: 210 }]);
  assert.equal(handle.getAttribute('aria-valuenow'), '210');
});

test('CSV export scopes filtered rows and delegates remote export', async () => {
  const calls = [];
  render(React.createElement(Table, {
    columns: [{ field: 'name', headerName: 'Nombre' }],
    rows: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Luis' }],
    searchable: true, csvExport: { filename: 'personas.csv',
      onExport: (rows, context) => calls.push({ rows, context }) }
  }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
  assert.deepEqual(calls[0].rows.map((row) => row.name), ['Ana']);
  assert.equal(calls[0].context.scope, 'filtered');
  assert.equal(calls[0].context.columns[0].field, 'name');
  await waitFor(() => assert.ok(screen.getByRole('button', { name: 'Exportar CSV' })));
});

test('pinned columns stay at the edges with selection and actions', () => {
  render(React.createElement(Table, {
    columns: [
      { field: 'middle', headerName: 'Medio', width: 120 },
      { field: 'right', headerName: 'Derecha', pinned: 'right', width: 100 },
      { field: 'left', headerName: 'Izquierda', pinned: 'left', width: 150 }
    ],
    rows: [{ id: 1, middle: 'M', left: 'I', right: 'D' }],
    resizableColumns: true, selectable: true, pinActions: true,
    actions: [{ label: 'Ver' }]
  }));
  const headers = screen.getAllByRole('columnheader');
  assert.deepEqual(headers.map((header) => header.textContent), ['', 'Izquierda', 'Medio', 'Derecha', 'Acciones']);
  assert.equal(headers[1].style.left, '42px');
  assert.equal(headers[3].style.right, '160px');
  assert.equal(headers[4].style.right, '0px');
  fireEvent.keyDown(within(headers[1]).getByRole('separator'), { key: 'ArrowRight' });
  assert.equal(headers[1].style.left, '42px');
  assert.equal(screen.getByRole('cell', { name: 'I' }).style.left, '42px');
});

test('remote export reports progress and failures', async () => {
  let rejectExport;
  render(React.createElement(Table, {
    columns: [{ field: 'name' }], rows: [{ id: 1, name: 'Ana' }],
    csvExport: { onExport: () => new Promise((_resolve, reject) => { rejectExport = reject; }) }
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
  assert.equal(screen.getByRole('button', { name: 'Exportando…' }).disabled, true);
  rejectExport(new Error('Servidor no disponible'));
  await waitFor(() => assert.equal(screen.getByRole('alert').textContent, 'Servidor no disponible'));
  assert.equal(screen.getByRole('button', { name: 'Exportar CSV' }).disabled, false);
});

test('remote export downloads a returned Blob with its chosen filename', async () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const originalClick = dom.window.HTMLAnchorElement.prototype.click;
  const downloads = [];
  URL.createObjectURL = () => 'blob:csv-test';
  URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () {
    downloads.push({ href: this.href, filename: this.download });
  };
  try {
    render(React.createElement(Table, {
      columns: [{ field: 'name' }], rows: [{ id: 1, name: 'Ana' }],
      csvExport: { onExport: async () => ({ blob: new Blob(['name\nAna']), filename: 'servidor.csv' }) }
    }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => assert.equal(downloads.length, 1));
    assert.equal(downloads[0].filename, 'servidor.csv');
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    dom.window.HTMLAnchorElement.prototype.click = originalClick;
  }
});

test('image presentation can be configured and changed by the viewer', () => {
  const columns = [
    { field: 'photo', headerName: 'Foto', type: 'image', searchable: false },
    { field: 'name', headerName: 'Nombre' }
  ];
  const rows = [{ id: 1, name: 'Ana', photo: { src: '/ana.jpg', alt: 'Retrato de Ana' } }];
  const views = [];
  const props = { columns, rows, allowImageViewChange: true, onImageViewChange: (view) => views.push(view) };
  const { rerender } = render(React.createElement(Table, { ...props, imageView: 'avatar' }));
  assert.match(screen.getByRole('img', { name: 'Retrato de Ana' }).className, /dt-image-avatar/);
  fireEvent.change(screen.getByRole('combobox', { name: 'Vista de fotos' }),
    { target: { value: 'large' } });
  assert.deepEqual(views, ['large']);
  rerender(React.createElement(Table, { ...props, imageView: 'large' }));
  assert.match(screen.getByRole('img', { name: 'Retrato de Ana' }).className, /dt-image-large/);
  rerender(React.createElement(Table, { ...props, imageView: 'hidden' }));
  assert.equal(screen.queryByRole('img'), null);
  assert.equal(screen.queryByRole('columnheader', { name: 'Foto' }), null);
  assert.ok(screen.getByRole('combobox', { name: 'Vista de fotos' }));
});

test('missing images show a fallback and icon-only actions remain accessible', () => {
  let opened = '';
  render(React.createElement(Table, {
    columns: [{ field: 'photo', headerName: 'Foto', type: 'image' }],
    rows: [{ id: 1, name: 'Ana', photo: '/missing.jpg' }],
    actions: [{ label: 'Ver perfil', iconName: 'view', iconOnly: true,
      onClick: (row) => { opened = row.name; } }]
  }));
  fireEvent.error(screen.getByRole('img', { name: 'Foto de Ana' }));
  assert.ok(screen.getByText('Sin foto'));
  fireEvent.click(screen.getByRole('button', { name: 'Ver perfil' }));
  assert.equal(opened, 'Ana');
});

test('image columns search their alt text only when explicitly enabled', () => {
  const rows = [{ id: 1, name: 'Ana', photo: { src: '/ana.jpg', alt: 'Retrato de Ana' } }];
  const columns = [{ field: 'photo', type: 'image' }, { field: 'name' }];
  assert.equal(filterRows(rows, columns, 'retrato', {}).length, 0);
  assert.equal(filterRows(rows, [{ ...columns[0], searchable: true }, columns[1]], 'retrato', {}).length, 1);
  assert.equal(filterRows(rows, columns, '', { photo: 'retrato' }).length, 1);
});

test('viewer can reorder and hide columns while locked columns stay visible', () => {
  const columns = [
    { field: 'name', headerName: 'Nombre', hideable: false },
    { field: 'team', headerName: 'Equipo' },
    { field: 'status', headerName: 'Estado' }
  ];
  render(React.createElement(Table, {
    columns, rows: [{ id: 1, name: 'Ana', team: 'Diseño', status: 'Activa' }],
    allowColumnCustomization: true, searchable: true
  }));
  fireEvent.click(screen.getByText('Columnas', { selector: 'summary' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mover Estado a la izquierda' }));
  assert.deepEqual(screen.getAllByRole('columnheader').map((header) => header.textContent),
    ['Nombre', 'Estado', 'Equipo']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Equipo' }));
  assert.equal(screen.queryByRole('columnheader', { name: 'Equipo' }), null);
  assert.equal(screen.getByRole('checkbox', { name: 'Nombre' }).disabled, true);
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }),
    { target: { value: 'Diseño' } });
  assert.ok(screen.getByText('No hay datos'));
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }));
  assert.deepEqual(screen.getAllByRole('columnheader').map((header) => header.textContent),
    ['Nombre', 'Equipo', 'Estado']);
});

test('permanently hidden columns do not appear in customization or block moving neighbors', () => {
  render(React.createElement(Table, {
    columns: [{ field: 'name', headerName: 'Nombre' },
      { field: 'secret', headerName: 'Secreto', hidden: true },
      { field: 'team', headerName: 'Equipo' }],
    rows: [{ id: 1, name: 'Ana', secret: 'privado', team: 'Diseño' }],
    allowColumnCustomization: true
  }));
  fireEvent.click(screen.getByText('Columnas', { selector: 'summary' }));
  assert.equal(screen.queryByRole('checkbox', { name: 'Secreto' }), null);
  assert.equal(screen.queryByRole('columnheader', { name: 'Secreto' }), null);
  fireEvent.click(screen.getByRole('button', { name: 'Mover Equipo a la izquierda' }));
  assert.deepEqual(screen.getAllByRole('columnheader').map((header) => header.textContent),
    ['Equipo', 'Nombre']);
});

test('column preferences are restored by storage key and new columns are appended', () => {
  window.localStorage.clear();
  const columns = [{ field: 'name', headerName: 'Nombre' },
    { field: 'team', headerName: 'Equipo' }];
  const props = { columns, rows: [{ id: 1, name: 'Ana', team: 'Diseño' }],
    allowColumnCustomization: true, columnPreferencesKey: 'test-columns' };
  const { unmount } = render(React.createElement(Table, props));
  fireEvent.click(screen.getByText('Columnas', { selector: 'summary' }));
  fireEvent.click(screen.getByRole('button', { name: 'Mover Equipo a la izquierda' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Nombre' }));
  unmount();
  render(React.createElement(Table, { ...props, columns: [...columns,
    { field: 'status', headerName: 'Estado' }] }));
  assert.deepEqual(screen.getAllByRole('columnheader').map((header) => header.textContent),
    ['Equipo', 'Estado']);
  window.localStorage.clear();
});

test('photo viewer opens a dialog, moves between images, and custom click overrides it', () => {
  const prototype = window.HTMLDialogElement.prototype;
  const originalShow = prototype.showModal;
  const originalClose = prototype.close;
  prototype.showModal = function () { this.open = true; };
  prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
  try {
    const columns = [{ field: 'photo', headerName: 'Foto', type: 'image', previewable: true }];
    const rows = [{ id: 1, name: 'Ana', photo: { src: '/ana.jpg', alt: 'Retrato de Ana' } },
      { id: 2, name: 'Luis', photo: { src: '/luis.jpg', alt: 'Retrato de Luis' } }];
    const { unmount } = render(React.createElement(Table, { columns, rows }));
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar Retrato de Ana' }));
    assert.ok(within(screen.getByRole('dialog')).getByRole('img', { name: 'Retrato de Ana' }));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente foto' }));
    assert.ok(within(screen.getByRole('dialog')).getByRole('img', { name: 'Retrato de Luis' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar foto' }));
    assert.equal(screen.queryByRole('dialog'), null);
    unmount();
    let clicked = '';
    render(React.createElement(Table, { rows, columns: [{ ...columns[0],
      onImageClick: (_value, row) => { clicked = row.name; } }] }));
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar Retrato de Ana' }));
    assert.equal(clicked, 'Ana');
    assert.equal(screen.queryByRole('dialog'), null);
  } finally {
    prototype.showModal = originalShow;
    prototype.close = originalClose;
  }
});

test('gallery shares search, pagination, selection and row actions with the table', () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({
    id: index + 1, name: `Persona ${index + 1}`, team: 'Diseño',
    photo: { src: `/photo-${index + 1}.jpg`, alt: `Retrato ${index + 1}` }
  }));
  let opened = '';
  render(React.createElement(Table, {
    caption: 'Personas', rows,
    columns: [{ field: 'photo', type: 'image' }, { field: 'name', headerName: 'Nombre' },
      { field: 'team', headerName: 'Equipo' }],
    defaultLayout: 'gallery', allowLayoutChange: true,
    gallery: { imageField: 'photo', titleField: 'name', descriptionField: 'team' },
    searchable: true, paginationEnabled: true, selectable: true,
    actions: [{ label: 'Ver', onClick: (row) => { opened = row.name; } }]
  }));
  const gallery = screen.getByRole('region', { name: 'Personas' });
  assert.equal(within(gallery).getAllByRole('article').length, 10);
  assert.ok(within(gallery).getByRole('heading', { name: 'Persona 1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  assert.ok(within(gallery).getByRole('heading', { name: 'Persona 11' }));
  fireEvent.click(within(gallery).getByRole('checkbox', { name: 'Seleccionar fila 11' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }),
    { target: { value: 'Persona 2' } });
  assert.equal(within(gallery).getAllByRole('article').length, 1);
  fireEvent.click(within(gallery).getByRole('button', { name: 'Ver' }));
  assert.equal(opened, 'Persona 2');
  fireEvent.click(screen.getByRole('button', { name: 'Tabla' }));
  assert.ok(screen.getByRole('table', { name: 'Personas' }));
  fireEvent.click(screen.getByRole('button', { name: 'Galería' }));
  assert.ok(screen.getByRole('region', { name: 'Personas' }));
});

test('controlled gallery layout reports changes and respects the supplied view', () => {
  const changes = [];
  const props = {
    columns: [{ field: 'photo', type: 'image' }, { field: 'name' }],
    rows: [{ id: 1, name: 'Ana', photo: '/ana.jpg' }],
    layout: 'table', onLayoutChange: (value) => changes.push(value), allowLayoutChange: true
  };
  const { rerender } = render(React.createElement(Table, props));
  fireEvent.click(screen.getByRole('button', { name: 'Galería' }));
  assert.deepEqual(changes, ['gallery']);
  assert.ok(screen.getByRole('table'));
  rerender(React.createElement(Table, { ...props, layout: 'gallery' }));
  assert.ok(screen.getByRole('region', { name: 'Galería de fotos' }));
});

test('gallery sorting, filtering and bulk actions use the current rows', () => {
  const rows = [
    { id: 1, name: 'Ana', team: 'Diseño', photo: '/ana.jpg' },
    { id: 2, name: 'Luis', team: 'Desarrollo', photo: '/luis.jpg' },
    { id: 3, name: 'Marta', team: 'Diseño', photo: '/marta.jpg' }
  ];
  let received;
  render(React.createElement(Table, {
    rows, columns: [
      { field: 'photo', type: 'image' },
      { field: 'name', headerName: 'Nombre', sortable: true },
      { field: 'team', headerName: 'Equipo', filterable: true }
    ], defaultLayout: 'gallery', selectable: true,
    bulkActions: [{ label: 'Procesar', onClick: (loaded, ids) => {
      received = { loaded: loaded.map((row) => row.name), ids };
    } }]
  }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }),
    { target: { value: 'name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Orden descendente' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar Equipo' }),
    { target: { value: 'Diseño' } });
  assert.deepEqual(screen.getAllByRole('article').map((article) => article.getAttribute('aria-label')),
    ['Marta', 'Ana']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar página' }));
  assert.ok(screen.getByRole('toolbar', { name: 'Acciones de selección' }));
  fireEvent.click(screen.getByRole('button', { name: 'Procesar' }));
  assert.deepEqual(received, { loaded: ['Ana', 'Marta'], ids: [3, 1] });
  fireEvent.click(screen.getByRole('button', { name: 'Limpiar selección' }));
  assert.equal(screen.queryByRole('toolbar', { name: 'Acciones de selección' }), null);
  fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por' }),
    { target: { value: '' } });
  assert.deepEqual(screen.getAllByRole('article').map((article) => article.getAttribute('aria-label')),
    ['Ana', 'Marta']);
});

test('layout preference survives remounting', () => {
  window.localStorage.clear();
  const props = {
    columns: [{ field: 'photo', type: 'image' }, { field: 'name' }],
    rows: [{ id: 1, name: 'Ana', photo: '/ana.jpg' }],
    defaultLayout: 'gallery', allowLayoutChange: true,
    layoutPreferencesKey: 'test-layout'
  };
  const { unmount } = render(React.createElement(Table, props));
  fireEvent.click(screen.getByRole('button', { name: 'Tabla' }));
  unmount();
  render(React.createElement(Table, props));
  assert.ok(screen.getByRole('table'));
  assert.equal(screen.getByRole('button', { name: 'Tabla' }).getAttribute('aria-pressed'), 'true');
  window.localStorage.clear();
});

test('gallery card options and responsive image sources are rendered', () => {
  render(React.createElement(Table, {
    columns: [{ field: 'photo', type: 'image' }, { field: 'name' }],
    rows: [{ id: 1, name: 'Ana', photo: {
      src: '/ana-400.jpg', srcSet: '/ana-400.jpg 400w, /ana-800.jpg 800w',
      sizes: '(max-width: 600px) 90vw, 240px', width: 800, height: 600,
      alt: 'Retrato de Ana' } }],
    defaultLayout: 'gallery', gallery: {
      aspectRatio: 'portrait', cardSize: 'compact',
      renderDetails: (row) => `Perfil: ${row.name}`
    }
  }));
  const image = screen.getByRole('img', { name: 'Retrato de Ana' });
  assert.equal(image.getAttribute('srcset'), '/ana-400.jpg 400w, /ana-800.jpg 800w');
  assert.equal(image.getAttribute('sizes'), '(max-width: 600px) 90vw, 240px');
  assert.equal(image.getAttribute('width'), '800');
  assert.match(image.parentElement.className, /dt-gallery-media-portrait/);
  assert.match(screen.getByRole('list').className, /dt-gallery-grid-compact/);
  assert.ok(screen.getByText('Perfil: Ana'));
});

test('gallery preserves mixed image proportions by default', () => {
  render(React.createElement(Table, {
    columns: [{ field: 'photo', type: 'image' }, { field: 'name' }],
    rows: [
      { id: 1, name: 'Horizontal', photo: { src: '/wide.jpg', width: 1200, height: 600 } },
      { id: 2, name: 'Vertical', photo: { src: '/tall.jpg', width: 600, height: 1200 } }
    ],
    defaultLayout: 'gallery'
  }));
  const gallery = screen.getByRole('region', { name: 'Galería de fotos' });
  assert.match(within(gallery).getByRole('list').className, /dt-gallery-grid-auto/);
  const images = within(gallery).getAllByRole('img');
  assert.deepEqual(images.map((image) => image.parentElement.className),
    ['dt-gallery-media dt-gallery-media-auto', 'dt-gallery-media dt-gallery-media-auto']);
  assert.deepEqual(images.map((image) => [image.getAttribute('width'), image.getAttribute('height')]),
    [['1200', '600'], ['600', '1200']]);
});

test('renders headers, data, empty state and legacy props', () => {
  const html = renderToStaticMarkup(React.createElement(Table, {
    getColumns: [{ field: 'name', headerName: 'Name' }, { field: 'secret', hidden: true }],
    getRows: [{ id: 1, name: 'Ana', secret: 'private' }],
    getButtons: [{ label: 'View', onClick: () => {} }],
    onCaption: 'People'
  }));
  assert.match(html, /<caption>People<\/caption>/);
  assert.match(html, /<th scope="col">Name<\/th>/);
  assert.match(html, /<td data-label="Name">Ana<\/td>/);
  assert.doesNotMatch(html, /private/);
  assert.match(html, /type="button"/);
  const empty = renderToStaticMarkup(React.createElement(Table, {
    columns: [{ field: 'a' }, { field: 'b' }], rows: [], emptyMessage: 'Nothing here'
  }));
  assert.match(empty, /colSpan="2">Nothing here/);
});

test('filters, sorts and paginates without mutating input', () => {
  const rows = [{ id: 1, name: 'Zoe', score: 0 },
    { id: 2, name: 'Ana', score: 12 }, { id: 3, name: 'Ana', score: null }];
  const columns = [{ field: 'name' }, { field: 'score' }];
  assert.deepEqual(filterRows(rows, columns, 'ana', {}).map((row) => row.id), [2, 3]);
  assert.deepEqual(filterRows(rows, columns, '', { score: '0' }).map((row) => row.id), [1]);
  assert.deepEqual(sortRows(rows, { field: 'score', direction: 'desc' }, columns)
    .map((row) => row.id), [2, 1, 3]);
  assert.deepEqual(paginateRows(rows, 1, 2).map((row) => row.id), [3]);
  assert.equal(rows[0].id, 1);
});

test('search, column filter, sorting and pagination work together', () => {
  const rows = Array.from({ length: 12 }, (_, index) =>
    ({ id: index + 1, name: `Person ${index + 1}`, city: index % 2 ? 'Lima' : 'México' }));
  render(React.createElement(Table, {
    columns: [{ field: 'name', headerName: 'Name', sortable: true, filterable: true },
      { field: 'city', headerName: 'City' }],
    rows, searchable: true, paginationEnabled: true
  }));
  assert.match(screen.getByText('1–10 de 12').textContent, /1–10 de 12/);
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  assert.ok(screen.getByText('Person 11'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }),
    { target: { value: 'Person 2' } });
  assert.ok(screen.getByText('Person 2'));
  assert.ok(screen.getByText('1–1 de 1'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar Name' }),
    { target: { value: 'no match' } });
  assert.ok(screen.getByText('No hay datos'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar Name' }),
    { target: { value: '' } });
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }),
    { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: /Name/ }));
  assert.equal(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort'), 'ascending');
  fireEvent.click(screen.getByRole('button', { name: /Name/ }));
  assert.equal(screen.getByRole('columnheader', { name: /Name/ }).getAttribute('aria-sort'), 'descending');
});

test('selection includes visible page and preserves ids across pages', () => {
  const rows = Array.from({ length: 12 }, (_, index) => ({ id: index + 1, name: `Row ${index + 1}` }));
  const changes = [];
  render(React.createElement(Table, {
    columns: [{ field: 'name' }], rows, selectable: true, paginationEnabled: true,
    onSelectionChange: (ids) => changes.push(ids)
  }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar página' }));
  assert.equal(changes.at(-1).length, 10);
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar fila 11' }));
  assert.equal(changes.at(-1).length, 11);
  assert.ok(changes.at(-1).includes(1));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Seleccionar página' }));
  assert.equal(changes.at(-1).length, 12);
});

test('custom labels and row action callbacks remain accessible', () => {
  const row = { id: 7, name: 'Ana' };
  const received = [];
  render(React.createElement(Table, {
    columns: [{ field: 'name', filterable: true }],
    rows: [row], searchable: true, selectable: true,
    labels: { search: 'Search table', filter: (name) => `Filter ${name}`,
      selectPage: 'Select page', selectRow: (id) => `Select row ${id}` },
    actions: [{ label: 'Open', onClick: (item) => received.push(item) }]
  }));
  assert.ok(screen.getByRole('searchbox', { name: 'Search table' }));
  assert.ok(screen.getByRole('searchbox', { name: 'Filter name' }));
  assert.ok(screen.getByRole('checkbox', { name: 'Select page' }));
  assert.ok(screen.getByRole('checkbox', { name: 'Select row 7' }));
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  assert.equal(received[0], row);
});

test('legacy edit actions receive event before row', () => {
  const row = { id: 1, name: 'Ana' };
  const received = [];
  render(React.createElement(TableEdit, {
    getColumns: [{ field: 'name' }], getRows: [row],
    getButtons: [{ label: 'Legacy', onClick: (event, item) =>
      received.push([event.type, item]) }]
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Legacy' }));
  assert.deepEqual(received[0], ['click', row]);
});

test('manual modes emit changes and leave server rows untouched', () => {
  const sortChanges = [];
  const pageChanges = [];
  render(React.createElement(Table, {
    columns: [{ field: 'name', sortable: true }],
    rows: [{ id: 11, name: 'Zoe' }, { id: 12, name: 'Ana' }],
    sortable: true, searchable: true,
    manualSorting: true, manualFiltering: true, manualPagination: true,
    pagination: { pageIndex: 1, pageSize: 10 }, rowCount: 30,
    onSortChange: (value) => sortChanges.push(value),
    onPaginationChange: (value) => pageChanges.push(value)
  }));
  fireEvent.click(screen.getByRole('button', { name: /name/i }));
  assert.deepEqual(sortChanges.at(-1), { field: 'name', direction: 'asc' });
  assert.ok(screen.getByText('Zoe'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }),
    { target: { value: 'missing' } });
  assert.ok(screen.getByText('Zoe'));
  assert.deepEqual(pageChanges.at(-1), { pageIndex: 0, pageSize: 10 });
  assert.ok(screen.getByText('11–20 de 30'));
});

test('save mode validates, saves a draft and cancels changes', async () => {
  const saved = [];
  const cancelled = [];
  render(React.createElement(TableEdit, {
    columns: [{ field: 'name', headerName: 'Name', type: 'text',
      validate: (value) => String(value).length < 2 ? 'Too short' : null }],
    rows: [{ id: 1, name: 'Ana' }],
    editMode: 'save',
    onSave: async (draft) => saved.push(draft),
    onCancel: (row) => cancelled.push(row)
  }));
  const input = screen.getByRole('textbox', { name: 'Name' });
  fireEvent.change(input, { target: { value: 'A' } });
  assert.ok(screen.getByText('Too short'));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  assert.equal(saved.length, 0);
  fireEvent.change(input, { target: { value: 'Alicia' } });
  assert.equal(screen.queryByText('Too short'), null);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => assert.equal(saved.length, 1));
  assert.equal(saved[0].name, 'Alicia');
  await waitFor(() => assert.equal(screen.queryByRole('button', { name: 'Guardar' }), null));
  fireEvent.change(input, { target: { value: 'Otra' } });
  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  assert.equal(input.value, 'Ana');
  assert.equal(cancelled.length, 1);
});

test('read-only tables show choices and option labels without allowing edits', () => {
  let opened = 0;
  render(React.createElement(Table, {
    columns: [
      { field: 'active', headerName: 'Activo', type: 'checkbox' },
      { field: 'alerts', headerName: 'Avisos', type: 'switch' },
      { field: 'role', headerName: 'Rol', type: 'radio',
        options: [{ value: 'reader', label: 'Lector' }, { value: 'editor', label: 'Editor' }] },
      { field: 'tags', headerName: 'Permisos', type: 'checkbox-group',
        options: [{ value: 1, label: 'Leer' }, { value: 2, label: 'Escribir' }] },
      { field: 'team', headerName: 'Equipo', type: 'select',
        options: [{ value: 'dev', label: 'Desarrollo' }] },
      { field: 'open', type: 'button', label: 'Abrir', onClick: () => { opened += 1; } }
    ],
    rows: [{ id: 1, active: true, alerts: false, role: 'editor', tags: [1], team: 'dev' }]
  }));
  assert.equal(screen.getByRole('checkbox', { name: 'Activo' }).checked, true);
  assert.equal(screen.getByRole('checkbox', { name: 'Activo' }).disabled, true);
  assert.equal(screen.getByRole('switch', { name: 'Avisos' }).disabled, true);
  assert.equal(screen.getByRole('radio', { name: 'Editor' }).checked, true);
  assert.equal(screen.getByRole('radio', { name: 'Editor' }).disabled, true);
  assert.equal(screen.getByRole('checkbox', { name: 'Leer' }).checked, true);
  assert.equal(screen.getByRole('checkbox', { name: 'Escribir' }).disabled, true);
  assert.ok(screen.getByText('Desarrollo'));
  fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
  assert.equal(opened, 1);
});

test('save mode stores boolean, multiple choice and input values in the draft', async () => {
  const saved = [];
  render(React.createElement(TableEdit, {
    columns: [
      { field: 'approved', headerName: 'Aprobado', type: 'checkbox' },
      { field: 'alerts', headerName: 'Avisos', type: 'switch' },
      { field: 'role', headerName: 'Rol', type: 'radio',
        options: [{ value: 'reader', label: 'Lector' }, { value: 'editor', label: 'Editor' }] },
      { field: 'tags', headerName: 'Permisos', type: 'checkbox-group',
        options: [{ value: 1, label: 'Leer' }, { value: 2, label: 'Escribir' }] },
      { field: 'notes', headerName: 'Notas', type: 'textarea', rows: 4 },
      { field: 'email', headerName: 'Correo', type: 'email' },
      { field: 'priority', headerName: 'Prioridad', type: 'range', min: 0, max: 10 },
      { field: 'fixed', headerName: 'Fijo', type: 'text', editable: false }
    ],
    rows: [{ id: 1, approved: false, alerts: false, role: 'reader', tags: [1],
      notes: '', email: '', priority: 3, fixed: 'Sin cambios' }],
    editMode: 'save', onSave: (draft) => saved.push(draft)
  }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Aprobado' }));
  fireEvent.click(screen.getByRole('switch', { name: 'Avisos' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Editor' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Escribir' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Notas' }),
    { target: { value: 'Revisado' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Correo' }),
    { target: { value: 'ana@example.com' } });
  fireEvent.change(screen.getByRole('slider', { name: 'Prioridad' }),
    { target: { value: '7' } });
  assert.ok(screen.getByText('Sin cambios'));
  assert.equal(screen.queryByRole('textbox', { name: 'Fijo' }), null);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => assert.equal(saved.length, 1));
  assert.deepEqual({ approved: saved[0].approved, alerts: saved[0].alerts,
    role: saved[0].role, tags: saved[0].tags, notes: saved[0].notes,
    email: saved[0].email, priority: saved[0].priority },
  { approved: true, alerts: true, role: 'editor', tags: [1, 2], notes: 'Revisado',
    email: 'ana@example.com', priority: '7' });
});

test('immediate mode reports normalized choice values and keeps onChange compatible', () => {
  const values = [];
  const raw = [];
  render(React.createElement(TableEdit, {
    columns: [
      { field: 'active', headerName: 'Activo', type: 'checkbox',
        onValueChange: (value, row) => values.push([value, row.id]) },
      { field: 'tags', headerName: 'Permisos', type: 'checkbox-group',
        options: [{ value: 1, label: 'Leer' }, { value: 2, label: 'Escribir' }],
        onValueChange: (value) => values.push(value) },
      { field: 'role', headerName: 'Rol', type: 'radio',
        options: [{ value: 1, label: 'Lector' }, { value: 2, label: 'Editor' }],
        onValueChange: (value) => values.push(value) },
      { field: 'name', headerName: 'Nombre', type: 'text',
        onChange: (event) => raw.push(event.target.value) }
    ],
    rows: [{ id: 1, active: false, tags: [1], role: 1, name: 'Ana' }]
  }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Activo' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Escribir' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Editor' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nombre' }),
    { target: { value: 'Alicia' } });
  assert.deepEqual(values, [[true, 1], [1, 2], 2]);
  assert.deepEqual(raw, ['Alicia']);
});

test('failed saves keep the draft and show an error for retry', async () => {
  render(React.createElement(TableEdit, {
    columns: [{ field: 'name', type: 'text' }],
    rows: [{ id: 1, name: 'Ana' }],
    editMode: 'save',
    onSave: async () => { throw new Error('Network error'); }
  }));
  fireEvent.change(screen.getByRole('textbox', { name: 'name' }),
    { target: { value: 'Alicia' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => assert.ok(screen.getByRole('alert').textContent.includes('Network error')));
  assert.equal(screen.getByRole('textbox', { name: 'name' }).value, 'Alicia');
  assert.ok(screen.getByRole('button', { name: 'Guardar' }));
});

test('English locale covers controls, images, pagination and label overrides', () => {
  const columns = [
    { field: 'photo', type: 'image', previewable: true },
    { field: 'name', headerName: 'Name' },
    { field: 'active', type: 'checkbox' }
  ];
  const rows = [
    { id: 1, name: 'Ana', active: true, photo: '/ana.jpg' },
    { id: 2, name: 'Luis', active: false, photo: null }
  ];
  render(React.createElement(Table, {
    columns, rows, locale: 'en', searchable: true, paginationEnabled: true,
    pagination: { pageIndex: 0, pageSize: 2 }, allowLayoutChange: true,
    labels: { searchPlaceholder: 'Find people' }
  }));
  assert.equal(document.querySelector('.dt-container').lang, 'en');
  assert.ok(screen.getByPlaceholderText('Find people'));
  assert.ok(screen.getByRole('button', { name: 'Gallery' }));
  assert.ok(screen.getByRole('button', { name: 'Previous' }));
  assert.ok(screen.getByText('1–2 of 2'));
  assert.ok(screen.getByRole('img', { name: 'Photo of Ana' }));
  assert.ok(screen.getByText('No photo'));
  assert.ok(screen.getByText('Yes'));
  assert.ok(screen.getByText('No'));
  fireEvent.click(screen.getByRole('button', { name: 'Gallery' }));
  assert.ok(screen.getByRole('region', { name: 'Photo gallery' }));
  assert.ok(screen.getByRole('button', { name: 'Table' }));
  cleanup();
  render(React.createElement(TableEdit, {
    locale: 'en', columns: [{ field: 'name', headerName: 'Name', type: 'text' }],
    rows: [{ id: 1, name: 'Ana' }], editMode: 'save', onSave: () => {}
  }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }),
    { target: { value: 'Anna' } });
  assert.ok(screen.getByRole('button', { name: 'Save' }));
  assert.ok(screen.getByRole('button', { name: 'Cancel' }));
});

test('loading and errors are announced', () => {
  render(React.createElement(Table, {
    columns: [{ field: 'name' }], rows: [{ id: 1, name: 'Ana' }],
    loading: true, error: 'Falló la carga'
  }));
  assert.ok(screen.getByRole('alert').textContent.includes('Falló'));
  assert.ok(screen.getByRole('status').textContent.includes('Cargando'));
  assert.equal(screen.queryByText('Ana'), null);
  assert.equal(screen.getByRole('table').getAttribute('aria-busy'), 'true');
});

test('views encode to url-safe text and decode back, including accents', () => {
  const view = { search: 'café ñandú 🎉', filters: { team: 'Ventas' },
    sort: { field: 'name', direction: 'desc' }, columnOrder: ['name', 'team'],
    columnVisibility: { team: false }, columnWidths: { name: 200 },
    layout: 'gallery', imageView: 'large' };
  const text = encodeView(view);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeView(text), view);
  assert.equal(encodeView({ search: '', filters: {}, sort: null }), encodeView({}));
});

test('invalid or future view links decode to null', () => {
  for (const text of [undefined, '', '%%%', btoa('nope'), btoa('[1]'),
    btoa(JSON.stringify({ v: 2, search: 'x' }))]) assert.equal(decodeView(text), null);
});

test('views are normalized against the current columns', () => {
  const columns = [{ field: 'photo', type: 'image' },
    { field: 'name', hideable: false, sortable: true, maxWidth: 300 },
    { field: 'team', filterable: true }, { field: 'added' }];
  const view = normalizeView({ columnOrder: ['gone', 'team', 'name'],
    columnVisibility: { name: false, team: false, gone: false },
    columnWidths: { name: 9999, team: 'x', gone: 100 },
    sort: { field: 'team', direction: 'up' }, filters: { team: 'A', gone: 'B', name: 3 },
    layout: 'gallery', imageView: 'huge' }, columns, { sortable: false, galleryAvailable: false });
  assert.deepEqual(view.columnOrder, ['team', 'name', 'photo', 'added']);
  assert.deepEqual(view.columnVisibility, { team: false });
  assert.deepEqual(view.columnWidths, { name: 300 });
  assert.equal(view.sort, null);
  assert.deepEqual(view.filters, { team: 'A' });
  assert.equal(view.layout, 'table');
  assert.equal(view.imageView, undefined);
  assert.equal(normalizeView({ columnVisibility: { photo: false, team: false, added: false } },
    [{ field: 'photo' }, { field: 'team' }, { field: 'added' }],
    { sortable: true, galleryAvailable: true }).columnVisibility, undefined);
});

test('saved views survive bad storage and replace by name', () => {
  window.localStorage.setItem('v-bad', '{oops');
  assert.deepEqual(loadSavedViews('v-bad'), []);
  let views = upsertSavedView([], ' Ventas ', { search: 'a' });
  views = upsertSavedView(views, 'Ventas', { search: 'b' });
  assert.equal(views.length, 1);
  assert.equal(views[0].name, 'Ventas');
  assert.deepEqual(views[0].view, { search: 'b' });
  saveSavedViews('v-ok', views);
  assert.deepEqual(loadSavedViews('v-ok'), views);
  window.localStorage.removeItem('v-bad');
  window.localStorage.removeItem('v-ok');
});

test('view links keep other query params and the hash', () => {
  const href = withViewParam('http://x.test/app?tab=2#top', 'view', encodeView({ search: 'a' }));
  const url = new URL(href);
  assert.equal(url.searchParams.get('tab'), '2');
  assert.equal(url.hash, '#top');
  assert.deepEqual(readViewParam('view', href), { search: 'a' });
  assert.equal(withViewParam(href, 'view', null), 'http://x.test/app?tab=2#top');
  assert.equal(withViewParam(href, 'view', encodeView({})), 'http://x.test/app?tab=2#top');
});

const h = React.createElement;

test('a view link applies on mount and asks manual tables to refetch', () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'ana',
    filters: { team: 'Ventas' }, sort: { field: 'name', direction: 'desc' } }));
  const calls = [];
  render(h(Table, { columns: [{ field: 'name', sortable: true }, { field: 'team', filterable: true }],
    rows: [], searchable: true, shareableViews: true, manualFiltering: true, manualSorting: true,
    onSearchChange: (v) => calls.push(['search', v]),
    onFiltersChange: (v) => calls.push(['filters', v]),
    onSortChange: (v) => calls.push(['sort', v]) }));
  assert.equal(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }).value, 'ana');
  assert.equal(screen.getByRole('searchbox', { name: 'Filtrar team' }).value, 'Ventas');
  assert.deepEqual(calls.sort(), [['filters', { team: 'Ventas' }], ['search', 'ana'],
    ['sort', { field: 'name', direction: 'desc' }]]);
  window.history.replaceState(null, '', '/');
});

test('individual controlled props win over views and read-only pieces are untouched', () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ sort: { field: 'name', direction: 'desc' } }));
  render(h(Table, { columns: [{ field: 'name', sortable: true }], rows: [{ name: 'b' }, { name: 'a' }],
    shareableViews: true, sort: { field: 'name', direction: 'asc' } }));
  assert.deepEqual(screen.getAllByRole('cell').map((c) => c.textContent), ['a', 'b']);
  window.history.replaceState(null, '', '/');
});

test('onViewChange receives the whole view; defaultView seeds state', () => {
  const seen = [];
  render(h(Table, { columns: [{ field: 'name' }, { field: 'team' }], rows: [], searchable: true,
    defaultView: { columnVisibility: { team: false } }, onViewChange: (v) => seen.push(v) }));
  assert.ok(!screen.queryByRole('columnheader', { name: 'team' }), 'team stays hidden');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'x' } });
  assert.equal(seen.at(-1).search, 'x');
  assert.deepEqual(seen.at(-1).columnVisibility, { team: false });
});

test('a controlled view drives uncontrolled pieces', () => {
  render(h(Table, { columns: [{ field: 'name' }], rows: [], searchable: true,
    view: { search: 'luis' }, onViewChange: () => {} }));
  assert.equal(screen.getByRole('searchbox').value, 'luis');
});

test('without shareableViews the url view is ignored', () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'zzz' }));
  render(h(Table, { columns: [{ field: 'name' }], rows: [], searchable: true }));
  assert.equal(screen.getByRole('searchbox').value, '');
  window.history.replaceState(null, '', '/');
});

test('viewer saves, applies and deletes named views that persist', () => {
  const props = { columns: [{ field: 'name' }, { field: 'team' }], rows: [], searchable: true,
    viewsKey: 'views-test' };
  const { unmount } = render(h(Table, props));
  assert.equal(screen.getByRole('button', { name: 'Guardar vista' }).disabled, true);
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Nombre de la vista' }), { target: { value: 'Ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar vista' }));
  unmount();
  render(h(Table, props));
  assert.equal(screen.getByRole('searchbox').value, '');
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar Ana' }));
  assert.equal(screen.getByRole('searchbox').value, 'ana');
  assert.equal(screen.getByRole('button', { name: 'Aplicar Ana' }).getAttribute('aria-current'), 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Eliminar Ana' }));
  assert.deepEqual(loadSavedViews('views-test'), []);
  window.localStorage.removeItem('views-test');
});

test('copy link writes the current view and falls back to a visible field', async () => {
  window.history.replaceState(null, '', '/app?tab=2');
  let copied;
  Object.defineProperty(navigator, 'clipboard', { configurable: true,
    value: { writeText: async (t) => { copied = t; } } });
  render(h(Table, { columns: [{ field: 'name' }], rows: [], searchable: true, shareableViews: true }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } });
  fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
  await screen.findByText('Enlace copiado');
  assert.equal(new URL(copied).searchParams.get('tab'), '2');
  assert.deepEqual(readViewParam('view', copied), { search: 'ana' });
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
  assert.equal((await screen.findByRole('textbox', { name: 'Copia este enlace' })).value, copied);
  assert.equal(window.location.search, '?tab=2');
  window.history.replaceState(null, '', '/');
});

test('syncViewToUrl replaces the url after a pause and reapplies on popstate', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  window.history.replaceState(null, '', '/app?tab=2#top');
  const pushes = [];
  const originalPush = window.history.pushState;
  window.history.pushState = (...args) => pushes.push(args);
  const { unmount } = render(h(Table, { columns: [{ field: 'name' }], rows: [], searchable: true,
    syncViewToUrl: true }));
  const before = window.history.length;
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ana' } });
  assert.equal(readViewParam('view'), null);
  t.mock.timers.tick(300);
  assert.deepEqual(readViewParam('view'), { search: 'ana' });
  assert.equal(new URL(window.location.href).searchParams.get('tab'), '2');
  assert.equal(window.location.hash, '#top');
  assert.equal(window.history.length, before);
  assert.equal(pushes.length, 0);
  window.history.replaceState(null, '', '/app?view=' + encodeView({ search: 'luis' }));
  fireEvent(window, new window.PopStateEvent('popstate'));
  assert.equal(screen.getByRole('searchbox').value, 'luis');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'pendiente' } });
  unmount();
  t.mock.timers.tick(300);
  assert.deepEqual(readViewParam('view'), { search: 'luis' });
  window.history.pushState = originalPush;
  window.history.replaceState(null, '', '/');
});

test('the manual link field does not steal focus while the viewer keeps typing', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  render(h(Table, { columns: [{ field: 'name' }], rows: [], searchable: true, shareableViews: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
  await screen.findByRole('textbox', { name: 'Copia este enlace' });
  const search = screen.getByRole('searchbox');
  search.focus();
  fireEvent.change(search, { target: { value: 'ana' } });
  assert.ok(document.activeElement === search, 'focus stays in the search box');
});

test('saved views follow a change of viewsKey without overwriting the other list', () => {
  saveSavedViews('views-a', upsertSavedView([], 'A', { search: 'a' }));
  saveSavedViews('views-b', upsertSavedView([], 'B', { search: 'b' }));
  const props = { columns: [{ field: 'name' }], rows: [], searchable: true };
  const { rerender } = render(h(Table, { ...props, viewsKey: 'views-a' }));
  rerender(h(Table, { ...props, viewsKey: 'views-b' }));
  assert.ok(screen.queryByRole('button', { name: 'Aplicar B' }), 'shows B views');
  fireEvent.change(screen.getByRole('textbox', { name: 'Nombre de la vista' }), { target: { value: 'Nueva' } });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar vista' }));
  assert.deepEqual(loadSavedViews('views-b').map((v) => v.name), ['B', 'Nueva']);
  assert.deepEqual(loadSavedViews('views-a').map((v) => v.name), ['A']);
  window.localStorage.removeItem('views-a');
  window.localStorage.removeItem('views-b');
});

test('view links leave the rest of the query string exactly as written', () => {
  const href = 'http://x.test/a?q=a%20b&flag&view=list#h';
  assert.equal(withViewParam(href, 'view', null), href);
  assert.equal(withViewParam(href, 'view', encodeView({})), href);
  const plain = 'http://x.test/a?q=a%20b&flag#h';
  const set = withViewParam(plain, 'view', encodeView({ search: 'x' }));
  assert.equal(set, `http://x.test/a?q=a%20b&flag&view=${encodeView({ search: 'x' })}#h`);
  assert.equal(withViewParam(set, 'view', null), plain);
});

test('a link only reports the fields it carries', () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'ana' }));
  const calls = [];
  render(h(Table, { columns: [{ field: 'name', sortable: true }], rows: [], searchable: true,
    shareableViews: true, onSearchChange: (v) => calls.push('search'), onSortChange: () => calls.push('sort'),
    onColumnWidthsChange: () => calls.push('widths'), onLayoutChange: () => calls.push('layout') }));
  assert.deepEqual(calls, ['search']);
  window.history.replaceState(null, '', '/');
});

const withDialog = (run) => {
  const prototype = window.HTMLDialogElement.prototype;
  const originalShow = prototype.showModal;
  const originalClose = prototype.close;
  prototype.showModal = function () { this.open = true; };
  prototype.close = function () { this.open = false; this.dispatchEvent(new window.Event('close')); };
  try { run(); } finally {
    prototype.showModal = originalShow;
    prototype.close = originalClose;
  }
};

test('photos show a loading state, fade in once loaded and skip it when cached', () => {
  const columns = [{ field: 'photo', type: 'image' }];
  const rows = [{ id: 1, photo: { src: '/ana.jpg', alt: 'Ana' } }];
  const { rerender } = render(h(Table, { columns, rows }));
  const image = screen.getByRole('img', { name: 'Ana' });
  assert.match(image.className, /dt-image-loading/);
  fireEvent.load(image);
  assert.match(image.className, /dt-image-loaded/);
  assert.doesNotMatch(image.className, /dt-image-loading/);
  rerender(h(Table, { columns, rows: [{ id: 1, photo: { src: '/luis.jpg', alt: 'Ana' } }] }));
  assert.match(screen.getByRole('img', { name: 'Ana' }).className, /dt-image-loading/,
    'a new source starts loading again');
  cleanup();
  const complete = Object.getOwnPropertyDescriptor(window.HTMLImageElement.prototype, 'complete');
  const natural = Object.getOwnPropertyDescriptor(window.HTMLImageElement.prototype, 'naturalWidth');
  Object.defineProperty(window.HTMLImageElement.prototype, 'complete', { get: () => true, configurable: true });
  Object.defineProperty(window.HTMLImageElement.prototype, 'naturalWidth', { get: () => 512, configurable: true });
  try {
    render(h(Table, { columns, rows }));
    const cached = screen.getByRole('img', { name: 'Ana' });
    assert.doesNotMatch(cached.className, /dt-image-load/);
    fireEvent.load(cached);
    assert.doesNotMatch(cached.className, /dt-image-loaded/, 'cached photos do not fade');
  } finally {
    if (complete) Object.defineProperty(window.HTMLImageElement.prototype, 'complete', complete);
    else delete window.HTMLImageElement.prototype.complete;
    if (natural) Object.defineProperty(window.HTMLImageElement.prototype, 'naturalWidth', natural);
    else delete window.HTMLImageElement.prototype.naturalWidth;
  }
});

test('photo viewer walks every filtered row with arrow keys and a counter', () => withDialog(() => {
  const rows = Array.from({ length: 12 }, (_, index) => ({ name: `P${index + 1}`,
    team: index % 2 ? 'B' : 'A', photo: index === 4 ? null : { src: `/p${index + 1}.jpg`, alt: `Foto P${index + 1}` } }));
  render(h(Table, { rows, paginationEnabled: true, pagination: { pageIndex: 0, pageSize: 2 },
    columns: [{ field: 'photo', type: 'image', previewable: true }, { field: 'name' },
      { field: 'team', filterable: true }] }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar team' }), { target: { value: 'A' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar Foto P3' }));
  const dialog = screen.getByRole('dialog');
  assert.ok(within(dialog).getByRole('img', { name: 'Foto P3' }));
  assert.equal(within(dialog).getByText('2 de 5').getAttribute('aria-live'), 'polite',
    'rows without a photo are skipped and rows on other pages are counted');
  fireEvent.keyDown(dialog, { key: 'ArrowRight' });
  assert.ok(within(dialog).getByRole('img', { name: 'Foto P7' }), 'moves past the current page');
  assert.ok(within(dialog).getByText('3 de 5'));
  fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
  fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
  assert.ok(within(dialog).getByRole('img', { name: 'Foto P1' }));
  assert.ok(within(dialog).getByRole('button', { name: 'Anterior foto' }).disabled);
  fireEvent.keyDown(dialog, { key: 'ArrowLeft' });
  assert.ok(within(dialog).getByText('1 de 5'), 'stops at the first photo');
  assert.ok(screen.getByRole('button', { name: 'Ampliar Foto P1' }), 'the table page stays put');
}));

test('photo viewer works for rows without ids and labels the counter by locale', () => withDialog(() => {
  const rows = [{ photo: { src: '/a.jpg', alt: 'A' } }, { photo: { src: '/b.jpg', alt: 'B' } }];
  render(h(Table, { rows, locale: 'en', columns: [{ field: 'photo', type: 'image', previewable: true }] }));
  fireEvent.click(screen.getByRole('button', { name: 'Enlarge B' }));
  const dialog = screen.getByRole('dialog');
  assert.ok(within(dialog).getByText('2 of 2'));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Previous photo' }));
  assert.ok(within(dialog).getByRole('img', { name: 'A' }));
}));

test('virtualized gallery renders a bounded set of cards and keeps list positions', () => {
  // jsdom has no animation frames; the virtualizer schedules scroll work with them.
  window.requestAnimationFrame ??= (callback) => setTimeout(callback, 0);
  window.cancelAnimationFrame ??= (handle) => clearTimeout(handle);
  // jsdom has no layout either: give the scroll area and cards the sizes a browser would.
  const prototype = window.HTMLElement.prototype;
  const sizes = { clientHeight: 600, clientWidth: 800, offsetHeight: 300 };
  const originals = Object.fromEntries(Object.keys(sizes).map((name) =>
    [name, Object.getOwnPropertyDescriptor(prototype, name)]));
  for (const [name, size] of Object.entries(sizes)) {
    Object.defineProperty(prototype, name, { configurable: true, get() {
      const sized = name === 'offsetHeight' ? this.classList.contains('dt-gallery-item')
        : this.classList.contains('dt-gallery-scroll');
      return sized ? size : originals[name]?.get?.call(this) ?? 0;
    } });
  }
  try {
  const rows = Array.from({ length: 300 }, (_, index) => ({ id: index + 1, name: `Foto ${index + 1}`,
    photo: { src: `/f${index + 1}.jpg`, alt: `Imagen ${index + 1}` } }));
  const columns = [{ field: 'photo', type: 'image' }, { field: 'name', headerName: 'Nombre', filterable: true }];
  render(h(Table, { rows, columns, defaultLayout: 'gallery',
    gallery: { titleField: 'name', virtualization: { height: 600, overscan: 1 } } }));
  const items = screen.getAllByRole('listitem');
  assert.ok(items.length > 0 && items.length < 20, `rendered ${items.length} cards`);
  assert.equal(items[0].getAttribute('aria-setsize'), '300');
  assert.equal(items[0].getAttribute('aria-posinset'), '1');
  assert.ok(document.querySelector('.dt-gallery-scroll'), 'scroll area is present');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar Nombre' }), { target: { value: 'Foto 299' } });
  assert.equal(screen.getAllByRole('listitem').length, 1);
  assert.equal(screen.getByRole('listitem').getAttribute('aria-setsize'), '1');
  cleanup();
  render(h(Table, { rows: rows.slice(0, 30), columns, defaultLayout: 'gallery', gallery: { titleField: 'name' } }));
  assert.equal(screen.getAllByRole('listitem').length, 30, 'gallery without the option renders every card');
  assert.ok(!document.querySelector('.dt-gallery-scroll'));
  assert.ok(!screen.getAllByRole('listitem')[0].hasAttribute('aria-setsize'));
  } finally {
    for (const [name, descriptor] of Object.entries(originals)) {
      if (descriptor) Object.defineProperty(prototype, name, descriptor);
      else delete prototype[name];
    }
  }
});

test('photo viewer stays on the same photo when rows are reloaded', () => withDialog(() => {
  const load = () => [1, 2, 3].map((id) => ({ id, photo: { src: `/${id}.jpg`, alt: `Foto ${id}` } }));
  const columns = [{ field: 'photo', type: 'image', previewable: true }];
  const { rerender } = render(h(Table, { columns, rows: load() }));
  fireEvent.click(screen.getByRole('button', { name: 'Ampliar Foto 2' }));
  rerender(h(Table, { columns, rows: load() }));
  const dialog = screen.getByRole('dialog');
  assert.ok(within(dialog).getByRole('img', { name: 'Foto 2' }));
  assert.ok(within(dialog).getByText('2 de 3'));
}));

const people = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Persona ${index + 1}`,
  team: index % 2 ? 'Diseño' : 'Producto' }));
const remoteApi = () => {
  const calls = [];
  const loadRows = async (query, { signal }) => {
    calls.push({ query, signal });
    const matching = people.filter((row) => row.name.includes(query.search)
      && row.team.includes(query.filters.team ?? ''));
    return { rows: matching.slice(query.pageIndex * query.pageSize,
      (query.pageIndex + 1) * query.pageSize), total: matching.length };
  };
  return { calls, loadRows };
};
const remoteColumns = [{ field: 'name', headerName: 'Nombre', sortable: true },
  { field: 'team', headerName: 'Equipo', filterable: true }];

test('loadRows loads each page and handles pagination, sorting and filters', async () => {
  const api = remoteApi();
  render(h(Table, { columns: remoteColumns, loadRows: api.loadRows }));
  assert.ok(screen.getByText('Cargando…'), 'first load shows the loading message');
  await screen.findByText('Persona 1');
  assert.ok(screen.getByText('1–10 de 25'));
  assert.deepEqual(api.calls[0].query, { search: '', filters: {}, sort: null, pageIndex: 0, pageSize: 10 });
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByText('Persona 11');
  assert.ok(!screen.queryByText('Persona 1'), 'shows only the page the API returned');
  fireEvent.click(screen.getByRole('button', { name: /Nombre/ }));
  await waitFor(() => assert.deepEqual(api.calls.at(-1).query.sort, { field: 'name', direction: 'asc' }));
  assert.equal(api.calls.at(-1).query.pageIndex, 0, 'sorting goes back to the first page');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Filtrar Equipo' }), { target: { value: 'Dis' } });
  await waitFor(() => assert.deepEqual(api.calls.at(-1).query.filters, { team: 'Dis' }));
  await screen.findByText('1–10 de 12');
});

test('loadRows waits while typing and ignores answers that arrive late', async () => {
  const calls = [];
  const pending = [];
  const loadRows = (query, { signal }) => new Promise((resolve) => {
    calls.push({ query, signal });
    pending.push(() => resolve({ rows: [{ id: query.search || 'todo', name: `Resultado:${query.search}` }], total: 1 }));
  });
  render(h(Table, { columns: remoteColumns, loadRows, searchable: true }));
  await waitFor(() => assert.equal(calls.length, 1));
  pending[0]();
  await screen.findByText('Resultado:');
  const box = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
  fireEvent.change(box, { target: { value: 'a' } });
  fireEvent.change(box, { target: { value: 'an' } });
  fireEvent.change(box, { target: { value: 'ana' } });
  await new Promise((resolve) => setTimeout(resolve, 100));
  assert.equal(calls.length, 1, 'no request while typing');
  await waitFor(() => assert.equal(calls.length, 2), { timeout: 1000 });
  assert.equal(calls[1].query.search, 'ana');
  fireEvent.change(box, { target: { value: 'luis' } });
  await waitFor(() => assert.equal(calls.length, 3), { timeout: 1000 });
  assert.equal(calls[1].signal.aborted, true, 'the previous request is cancelled');
  pending[2]();
  await screen.findByText('Resultado:luis');
  pending[1]();
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.ok(screen.getByText('Resultado:luis'), 'a late answer does not replace the newer one');
  assert.ok(!screen.queryByText('Resultado:ana'));
});

test('loadRows keeps rows while refreshing, offers retry on errors and reloads on refreshKey', async () => {
  let fail = false;
  let release = null;
  const calls = [];
  const loadRows = async (query) => {
    calls.push(query);
    if (release) await new Promise((resolve) => { const done = release; release = () => { done(); resolve(); }; });
    if (fail) throw new Error('Servidor caído');
    return { rows: people.slice(0, 2), total: 2 };
  };
  const { container, rerender } = render(h(Table, { columns: remoteColumns, loadRows, refreshKey: 1 }));
  await screen.findByText('Persona 1');
  release = () => {};
  rerender(h(Table, { columns: remoteColumns, loadRows, refreshKey: 2 }));
  await waitFor(() => assert.equal(calls.length, 2));
  assert.ok(screen.getByText('Persona 1'), 'rows stay visible while refreshing');
  assert.match(container.firstChild.className, /dt-refreshing/);
  assert.equal(screen.getByRole('table').getAttribute('aria-busy'), 'true');
  release();
  release = null;
  await waitFor(() => assert.doesNotMatch(container.firstChild.className, /dt-refreshing/));
  fail = true;
  rerender(h(Table, { columns: remoteColumns, loadRows, refreshKey: 3 }));
  const alert = await screen.findByRole('alert');
  assert.match(alert.textContent, /Servidor caído/);
  fail = false;
  fireEvent.click(within(alert).getByRole('button', { name: 'Reintentar' }));
  await waitFor(() => assert.ok(!screen.queryByRole('alert')));
  assert.equal(calls.length, 4);
});

test('loadRows exports every filtered row and reloads after a save', async () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const originalClick = dom.window.HTMLAnchorElement.prototype.click;
  let clicks = 0;
  URL.createObjectURL = () => 'blob:csv-test';
  URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () { clicks += 1; };
  try {
    const api = remoteApi();
    render(h(Table, { columns: remoteColumns, loadRows: api.loadRows, csvExport: {} }));
    await screen.findByText('Persona 1');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => assert.equal(clicks, 1));
    assert.deepEqual(api.calls.at(-1).query, { search: '', filters: {}, sort: null, pageIndex: 0, pageSize: 25 });
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    dom.window.HTMLAnchorElement.prototype.click = originalClick;
  }
  cleanup();
  const api = remoteApi();
  const saved = [];
  render(h(TableEdit, { columns: [{ field: 'name', headerName: 'Nombre', type: 'text' }], loadRows: api.loadRows,
    editMode: 'save', onSave: async (draft) => { saved.push(draft.name); } }));
  await screen.findByDisplayValue('Persona 1');
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Nombre' })[0], { target: { value: 'Ana' } });
  const before = api.calls.length;
  fireEvent.click(screen.getAllByRole('button', { name: 'Guardar' })[0]);
  await waitFor(() => assert.equal(api.calls.length, before + 1));
  assert.deepEqual(saved, ['Ana']);
});

test('a shared link sends its search to loadRows on the first request', async () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'Persona 2' }));
  try {
    const api = remoteApi();
    render(h(Table, { columns: remoteColumns, loadRows: api.loadRows, searchable: true, shareableViews: true }));
    await screen.findByText('Persona 2');
    assert.equal(api.calls[0].query.search, 'Persona 2');
    assert.equal(api.calls.length, 1);
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

const keyColumns = [
  { field: 'name', headerName: 'Nombre', type: 'text' },
  { field: 'age', headerName: 'Edad', type: 'number' },
  { field: 'note', headerName: 'Nota', type: 'textarea' },
  { field: 'active', headerName: 'Activo', type: 'checkbox' },
  { field: 'label', headerName: 'Etiqueta', editable: false }
].map((column) => ({ ...column, onValueChange: () => {} }));
const keyRows = [
  { id: 1, name: 'Ana', age: 30, note: '', active: true, label: 'Fija' },
  { id: 2, name: 'Luis', age: 40, note: '', active: false, label: 'Fija' },
  { id: 3, name: 'Marta', age: 50, note: '', active: true, label: 'Fija' }
];

test('arrow keys move between editable cells like a spreadsheet', () => {
  render(h(TableEdit, { columns: keyColumns, rows: keyRows }));
  const names = screen.getAllByRole('textbox', { name: 'Nombre' });
  const ages = screen.getAllByRole('spinbutton', { name: 'Edad' });
  const notes = screen.getAllByRole('textbox', { name: 'Nota' });
  const actives = screen.getAllByRole('checkbox', { name: 'Activo' });
  names[0].focus();
  fireEvent.keyDown(names[0], { key: 'ArrowDown' });
  assert.ok(document.activeElement === names[1], 'down keeps the column');
  fireEvent.keyDown(names[1], { key: 'ArrowUp' });
  assert.ok(document.activeElement === names[0]);
  fireEvent.keyDown(names[0], { key: 'ArrowUp' });
  assert.ok(document.activeElement === names[0], 'stays put on the first row');
  names[0].setSelectionRange(1, 1);
  fireEvent.keyDown(names[0], { key: 'ArrowRight' });
  assert.ok(document.activeElement === names[0], 'right moves the caret while it is inside the text');
  names[0].setSelectionRange(3, 3);
  fireEvent.keyDown(names[0], { key: 'ArrowRight' });
  assert.ok(document.activeElement === ages[0], 'right leaves the text from its end');
  fireEvent.keyDown(ages[0], { key: 'ArrowDown' });
  assert.ok(document.activeElement === ages[0], 'number fields keep their own arrows');
  fireEvent.keyDown(ages[0], { key: 'ArrowRight' });
  assert.ok(document.activeElement === ages[0], 'number fields keep left and right too');
  notes[0].focus();
  fireEvent.keyDown(notes[0], { key: 'ArrowRight' });
  assert.ok(document.activeElement === notes[0], 'text areas keep their own arrows');
  actives[2].focus();
  fireEvent.keyDown(actives[2], { key: 'ArrowDown' });
  assert.ok(document.activeElement === actives[2], 'stays put on the last row');
  fireEvent.keyDown(actives[2], { key: 'ArrowRight' });
  assert.ok(document.activeElement === actives[2], 'read-only cells are skipped, nothing after them');
  fireEvent.keyDown(actives[2], { key: 'ArrowUp' });
  assert.ok(document.activeElement === actives[1]);
  const table = screen.getByRole('table');
  assert.match(document.getElementById(table.getAttribute('aria-describedby')).textContent, /flechas/);
});

test('save mode saves with Ctrl or Cmd plus Enter and discards with Escape', async () => {
  const saved = [];
  let cancelled = 0;
  render(h(TableEdit, { columns: keyColumns, rows: keyRows, editMode: 'save',
    onSave: async (draft) => { saved.push(draft.name); }, onCancel: () => { cancelled += 1; } }));
  const name = () => screen.getAllByRole('textbox', { name: 'Nombre' })[0];
  name().focus();
  fireEvent.keyDown(name(), { key: 'Escape' });
  assert.equal(cancelled, 0, 'nothing to discard without a draft');
  fireEvent.change(name(), { target: { value: 'Ana B' } });
  fireEvent.keyDown(name(), { key: 'Escape' });
  assert.equal(cancelled, 1);
  assert.equal(name().value, 'Ana');
  assert.ok(document.activeElement === name(), 'focus stays in the cell');
  fireEvent.change(name(), { target: { value: 'Ana C' } });
  fireEvent.keyDown(name(), { key: 'Enter', ctrlKey: true });
  await waitFor(() => assert.deepEqual(saved, ['Ana C']));
  fireEvent.change(name(), { target: { value: 'Ana D' } });
  fireEvent.keyDown(name(), { key: 'Enter', metaKey: true });
  await waitFor(() => assert.deepEqual(saved, ['Ana C', 'Ana D']));
  assert.match(document.getElementById(screen.getByRole('table').getAttribute('aria-describedby'))
    .textContent, /Escape/);
});

test('cell navigation can be turned off and is off in read-only tables', () => {
  render(h(TableEdit, { columns: keyColumns, rows: keyRows, cellNavigation: false }));
  const names = screen.getAllByRole('textbox', { name: 'Nombre' });
  names[0].focus();
  fireEvent.keyDown(names[0], { key: 'ArrowDown' });
  assert.ok(document.activeElement === names[0]);
  assert.ok(!screen.getByRole('table').hasAttribute('aria-describedby'));
  cleanup();
  render(h(Table, { columns: keyColumns, rows: keyRows }));
  assert.ok(!screen.getByRole('table').hasAttribute('aria-describedby'));
  assert.ok(!document.querySelector('[data-dt-col]'));
});

const viewPeople = Array.from({ length: 30 }, (_, index) => ({ id: index + 1, name: `P${index + 1}`,
  team: index % 2 ? 'Diseño' : 'Producto' }));
const viewColumns = [{ field: 'name', headerName: 'Nombre', sortable: true },
  { field: 'team', headerName: 'Equipo', filterable: true }];

test('applying a view goes back to the first page with a single pagination change', () => {
  saveSavedViews('views-page', upsertSavedView([], 'Todo', {
    search: 'P', filters: { team: 'Dis' }, sort: { field: 'name', direction: 'desc' } }));
  const pages = [];
  try {
    render(h(Table, { columns: viewColumns, rows: viewPeople, searchable: true, paginationEnabled: true,
      viewsKey: 'views-page', onPaginationChange: (page) => pages.push(page.pageIndex) }));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar Todo' }));
    assert.deepEqual(pages, [1, 0]);
  } finally {
    window.localStorage.removeItem('views-page');
  }
});

test('an #anchor popstate does not undo a change that is not in the URL yet', async () => {
  window.history.replaceState(null, '', '/');
  try {
    render(h(Table, { columns: viewColumns, rows: viewPeople, searchable: true, syncViewToUrl: true }));
    const box = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
    fireEvent.change(box, { target: { value: 'P1' } });
    window.dispatchEvent(new window.PopStateEvent('popstate'));
    await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(box.value, 'P1');
    await waitFor(() => assert.deepEqual(readViewParam('view'), { search: 'P1' }), { timeout: 1000 });
    window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'P2' }));
    window.dispatchEvent(new window.PopStateEvent('popstate'));
    await waitFor(() => assert.equal(box.value, 'P2', 'a different view in the URL is still applied'));
    fireEvent.change(box, { target: { value: '' } });
    await waitFor(() => assert.equal(new URL(window.location.href).searchParams.get('view'), null),
      { timeout: 1000 });
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

test('defaultView does not override column and layout preferences the viewer saved', () => {
  window.localStorage.setItem('cols-saved', JSON.stringify({ order: ['team', 'name'], visibility: {}, widths: {} }));
  try {
    render(h(Table, { columns: viewColumns, rows: viewPeople.slice(0, 2), searchable: true,
      columnPreferencesKey: 'cols-saved',
      defaultView: { columnOrder: ['name', 'team'], search: 'P1' } }));
    assert.deepEqual(screen.getAllByRole('columnheader').map((cell) => cell.textContent.replace(/[↑↓↕]/g, '')),
      ['Equipo', 'Nombre'], 'the saved order wins');
    assert.equal(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }).value, 'P1',
      'the rest of defaultView still applies');
    cleanup();
    render(h(Table, { columns: viewColumns, rows: [], columnPreferencesKey: 'cols-none',
      defaultView: { columnOrder: ['team', 'name'] } }));
    assert.deepEqual(screen.getAllByRole('columnheader').map((cell) => cell.textContent.replace(/[↑↓↕]/g, '')),
      ['Equipo', 'Nombre'], 'without saved preferences defaultView decides');
  } finally {
    window.localStorage.removeItem('cols-saved');
  }
});

test('copying a link twice announces it twice and links skip layout without a gallery', async () => {
  window.history.replaceState(null, '', '/');
  const copied = [];
  Object.defineProperty(navigator, 'clipboard', { configurable: true,
    value: { writeText: async (text) => { copied.push(text); } } });
  try {
    render(h(TableEdit, { columns: [{ field: 'name', type: 'text' }, { field: 'photo', type: 'image' }],
      rows: [], shareableViews: true, defaultLayout: 'gallery' }));
    const status = screen.getByRole('status');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
    await waitFor(() => assert.equal(status.textContent, 'Enlace copiado'));
    const first = status.firstElementChild;
    fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace' }));
    await waitFor(() => assert.equal(copied.length, 2));
    await waitFor(() => assert.ok(status.firstElementChild && status.firstElementChild !== first,
      'a new node is announced again'));
    assert.equal(new URL(copied[0]).searchParams.get('view'), null, 'no layout in the link');
  } finally {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
  }
});

test('a link reports its own view to a controlled view, and read-only sort reports nothing', () => {
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'P3' }));
  const views = [];
  try {
    render(h(Table, { columns: viewColumns, rows: viewPeople, searchable: true, shareableViews: true,
      view: { search: '' }, onViewChange: (view) => views.push(view) }));
    assert.equal(views[0]?.search, 'P3');
  } finally {
    window.history.replaceState(null, '', '/');
  }
  cleanup();
  const reported = [];
  render(h(Table, { columns: viewColumns, rows: viewPeople, sort: { field: 'name', direction: 'asc' },
    onViewChange: (view) => reported.push(view) }));
  fireEvent.click(screen.getByRole('button', { name: /Nombre/ }));
  assert.equal(reported.length, 0);
});

test('Home and End at the edge of a text cell do not scroll the table away', () => {
  render(h(TableEdit, { columns: keyColumns, rows: keyRows }));
  const name = screen.getAllByRole('textbox', { name: 'Nombre' })[0];
  name.focus();
  name.setSelectionRange(3, 3);
  assert.equal(fireEvent.keyDown(name, { key: 'End' }), false, 'End at the end is held back');
  name.setSelectionRange(1, 1);
  assert.equal(fireEvent.keyDown(name, { key: 'End' }), true, 'End still moves the caret');
  name.setSelectionRange(0, 0);
  assert.equal(fireEvent.keyDown(name, { key: 'Home' }), false);
});

test('error with onRetry shows a retry button and refreshing marks the table busy', () => {
  let retried = 0;
  render(h(Table, { columns: [{ field: 'name' }], rows: [{ id: 1, name: 'Ana' }], error: 'Falló',
    onRetry: () => { retried += 1; }, refreshing: true }));
  fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Reintentar' }));
  assert.equal(retried, 1);
  assert.equal(screen.getByRole('table').getAttribute('aria-busy'), 'true');
  assert.ok(screen.getByText('Ana'));
});

test('a virtualized row drawn late gets focus as soon as it appears, unless focus moved away', async () => {
  const { handleCellKey } = await import('../src/cellNavigation.js');
  const originalFrame = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => setTimeout(callback, 16);
  const table = document.createElement('table');
  const body = document.createElement('tbody');
  table.append(body);
  document.body.append(table);
  const addRow = (index) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td data-dt-row="${index}" data-dt-col="1"><input type="text" value="Fila ${index}"></td>`;
    body.append(tr);
    return tr.querySelector('input');
  };
  const press = (input) => {
    const event = new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
    Object.defineProperty(event, 'currentTarget', { value: body });
    Object.defineProperty(event, 'target', { value: input });
    handleCellKey(event, { rowCount: 10, scrollToRow: () => {} });
  };
  try {
    const first = addRow(0);
    first.focus();
    press(first);
    // The row is drawn a while later; focus lands as soon as it appears, with no time budget.
    for (let frame = 0; frame < 5; frame += 1) await new Promise((resolve) => setTimeout(resolve, 20));
    const late = addRow(1);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.ok(document.activeElement === late, 'the late row receives focus');
    press(late);
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    addRow(2);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.ok(document.activeElement === outside, 'a click elsewhere is respected');
    outside.remove();
  } finally {
    table.remove();
    window.requestAnimationFrame = originalFrame;
  }
});

function RouterTable({ initial = null, writes, external }) {
  const [value, setValue] = React.useState(initial);
  external.set = setValue;
  return h(Table, { columns: viewColumns, rows: viewPeople, searchable: true,
    syncViewToUrl: { value, onChange: (next) => { writes.push(next); setValue(next); } } });
}

test('a router-owned URL view is read from value and written through onChange', async () => {
  window.history.replaceState(null, '', '/app?tab=1');
  const writes = [];
  const external = {};
  render(h(RouterTable, { initial: encodeView({ search: 'P3' }), writes, external }));
  const box = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
  assert.equal(box.value, 'P3');
  fireEvent.change(box, { target: { value: 'P1' } });
  fireEvent.change(box, { target: { value: 'P12' } });
  await waitFor(() => assert.equal(writes.length, 1), { timeout: 1000 });
  assert.deepEqual(decodeView(writes[0]), { search: 'P12' });
  assert.equal(window.location.href, 'http://localhost/app?tab=1', 'the table leaves history alone');
  await new Promise((resolve) => setTimeout(resolve, 350));
  assert.equal(writes.length, 1, 'its own write does not come back as a change');
  assert.equal(box.value, 'P12');
  fireEvent.change(box, { target: { value: '' } });
  await waitFor(() => assert.equal(writes.at(-1), null), { timeout: 1000 });
  window.history.replaceState(null, '', '/');
});

test('a router-owned URL view applies outside changes and ignores popstate', async () => {
  window.history.replaceState(null, '', '/');
  const writes = [];
  const external = {};
  render(h(RouterTable, { writes, external }));
  const box = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
  React.act(() => external.set(encodeView({ search: 'P7' })));
  await waitFor(() => assert.equal(box.value, 'P7'));
  window.history.replaceState(null, '', '/?view=' + encodeView({ search: 'P9' }));
  window.dispatchEvent(new window.PopStateEvent('popstate'));
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(box.value, 'P7', 'popstate is the router\u2019s business');
  React.act(() => external.set(null));
  await waitFor(() => assert.equal(box.value, ''));
  await new Promise((resolve) => setTimeout(resolve, 350));
  assert.equal(writes.length, 0, 'outside changes are not written back');
  window.history.replaceState(null, '', '/');
});

test('withView sets or removes the view and keeps other parameters', () => {
  const { withView } = require('../dist/index.cjs');
  const encoded = encodeView({ search: 'ana' });
  const set = withView(new URLSearchParams('tab=2&view=old'), encoded);
  assert.equal(set.get('tab'), '2');
  assert.equal(set.get('view'), encoded);
  assert.equal(withView('tab=2&view=old', null).toString(), 'tab=2');
  assert.equal(withView('v=x', encoded, 'v').get('v'), encoded);
});

test('with React Router the view survives the app changing other search parameters', async () => {
  const { BrowserRouter, useSearchParams } = await import('react-router');
  const { withView } = require('../dist/index.cjs');
  window.history.replaceState(null, '', '/catalogo?tab=1');
  let setTab;
  function Page() {
    const [params, setParams] = useSearchParams();
    setTab = (tab) => setParams((prev) => { const next = new URLSearchParams(prev); next.set('tab', tab); return next; });
    return h(Table, { columns: viewColumns, rows: viewPeople, searchable: true,
      syncViewToUrl: { value: params.get('view'),
        onChange: (view) => setParams((prev) => withView(prev, view), { replace: true }) } });
  }
  try {
    render(h(BrowserRouter, null, h(Page)));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }), { target: { value: 'P2' } });
    await waitFor(() => assert.deepEqual(readViewParam('view'), { search: 'P2' }), { timeout: 1000 });
    React.act(() => setTab('2'));
    const url = new URL(window.location.href);
    assert.equal(url.searchParams.get('tab'), '2');
    assert.deepEqual(readViewParam('view'), { search: 'P2' }, 'the app\u2019s own change keeps the view');
    assert.equal(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }).value, 'P2');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

/** Reads a stored zip into { name: text } without any library. */
function readStoredZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = {};
  let offset = 0;
  while (view.getUint32(offset, true) === 0x04034b50) {
    assert.equal(view.getUint16(offset + 8, true), 0, 'stored entry');
    const size = view.getUint32(offset + 18, true);
    const nameLength = view.getUint16(offset + 26, true);
    const name = new TextDecoder().decode(bytes.subarray(offset + 30, offset + 30 + nameLength));
    const start = offset + 30 + nameLength;
    files[name] = new TextDecoder().decode(bytes.subarray(start, start + size));
    offset = start + size;
  }
  return files;
}

async function captureDownloads(run) {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;
  const originalClick = dom.window.HTMLAnchorElement.prototype.click;
  const blobs = [];
  const downloads = [];
  URL.createObjectURL = (blob) => { blobs.push(blob); return `blob:${blobs.length}`; };
  URL.revokeObjectURL = () => {};
  dom.window.HTMLAnchorElement.prototype.click = function () {
    downloads.push({ filename: this.download, blob: blobs[Number(this.href.split(':').at(-1)) - 1] });
  };
  try {
    await run(downloads);
  } finally {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    dom.window.HTMLAnchorElement.prototype.click = originalClick;
  }
}

test('Excel export writes typed cells, keeps formulas as text and names the file .xlsx', async () => {
  await captureDownloads(async (downloads) => {
    render(h(Table, { columns: [{ field: 'name', headerName: 'Nombre' }, { field: 'price', headerName: 'Precio' },
      { field: 'qty', headerName: 'Cantidad', type: 'number' }, { field: 'day', headerName: 'Día', type: 'date' },
      { field: 'ok', headerName: 'Activo' }],
    rows: [{ id: 1, name: '=SUM(1,2) & <b>', price: 12.5, qty: '3', day: '2026-12-18', ok: true }],
    csvExport: { formats: ['csv', 'xlsx'], filename: 'ventas.csv', sheetName: 'Ventas' } }));
    assert.ok(screen.getByRole('button', { name: 'Exportar CSV' }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    await waitFor(() => assert.equal(downloads.length, 1));
    assert.equal(downloads[0].filename, 'ventas.xlsx');
    assert.equal(downloads[0].blob.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    const files = readStoredZip(new Uint8Array(await downloads[0].blob.arrayBuffer()));
    assert.ok(files['xl/workbook.xml'].includes('name="Ventas"'));
    const sheet = files['xl/worksheets/sheet1.xml'];
    assert.ok(sheet.includes('<c r="A1" t="inlineStr" s="1"><is><t xml:space="preserve">Nombre</t>'), 'bold header');
    assert.ok(sheet.includes('state="frozen"'));
    assert.ok(sheet.includes('<t xml:space="preserve">=SUM(1,2) &amp; &lt;b&gt;</t>'), 'formula stays text');
    assert.ok(sheet.includes('<c r="B2"><v>12.5</v></c>'));
    assert.ok(sheet.includes('<c r="C2"><v>3</v></c>'), 'numeric text in a number column');
    assert.ok(sheet.includes('<c r="D2" s="2"><v>46374</v></c>'), '2026-12-18 as an Excel date');
    assert.ok(sheet.includes('<c r="E2" t="b"><v>1</v></c>'));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => assert.equal(downloads.length, 2));
    assert.equal(downloads[1].filename, 'ventas.csv');
  });
});

test('onExport learns the format, and a returned filename is kept as given', async () => {
  await captureDownloads(async (downloads) => {
    const formats = [];
    render(h(Table, { columns: [{ field: 'name' }], rows: [{ id: 1, name: 'Ana' }],
      csvExport: { formats: ['xlsx'], filename: 'datos', onExport: (rows, context) => {
        formats.push(context.format);
        return context.format === 'xlsx' ? new Blob(['x']) : undefined;
      } } }));
    assert.equal(screen.queryByRole('button', { name: 'Exportar CSV' }), null);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar Excel' }));
    await waitFor(() => assert.equal(downloads.length, 1));
    assert.deepEqual(formats, ['xlsx']);
    assert.equal(downloads[0].filename, 'datos.xlsx');
  });
  cleanup();
  await captureDownloads(async (downloads) => {
    render(h(Table, { columns: [{ field: 'name' }], rows: [], csvExport: { onExport: () =>
      ({ blob: new Blob(['x']), filename: 'informe.pdf' }) } }));
    fireEvent.click(screen.getByRole('button', { name: 'Exportar CSV' }));
    await waitFor(() => assert.equal(downloads[0]?.filename, 'informe.pdf'));
  });
});

test('the core bundle loads the Excel writer only on demand', async () => {
  const { readFile } = await import('node:fs/promises');
  const core = await readFile(new URL('../dist/index.js', import.meta.url), 'utf8');
  assert.ok(!core.includes('spreadsheetml.styles'), 'writer is not in the core');
  const { toXlsx } = require('../dist/xlsx.cjs');
  assert.ok(toXlsx([], []) instanceof Blob);
});
