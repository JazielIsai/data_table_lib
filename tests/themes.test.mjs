import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import React from 'react';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, cleanup } = await import('@testing-library/react');
const { Table } = await import('../dist/index.js');
afterEach(cleanup);
const h = React.createElement;

const rows = [{ id: 1, name: 'Ana', score: 3 }, { id: 2, name: 'Luis', score: 9 }];
const columns = [{ field: 'name', headerName: 'Nombre' }, { field: 'score', headerName: 'Puntos' }];

test('classNames reach the structure; row and cell accept functions', () => {
  const { container } = render(h(Table, { rows, columns, searchable: true, paginationEnabled: true,
    className: 'mine', classNames: { root: 'rounded-xl', toolbar: 'gap-4', table: 'text-sm',
      headerCell: (column) => `th-${column.field}`, row: (row, index) => index === 1 ? 'bg-muted' : '',
      cell: (row, column) => column.field === 'score' && row.score > 5 ? 'font-bold' : undefined,
      pagination: 'border-t' } }));
  const root = container.querySelector('.dt-container');
  assert.equal(root.className, 'dt-container mine rounded-xl');
  assert.ok(container.querySelector('.dt-toolbar.gap-4'));
  assert.ok(container.querySelector('table.dt-table.text-sm'));
  assert.deepEqual([...container.querySelectorAll('thead tr:first-child th')].map((cell) => cell.className),
    ['th-name', 'th-score']);
  const [first, second] = container.querySelectorAll('tbody tr');
  assert.equal(first.getAttribute('class'), null, 'empty class is left out');
  assert.equal(second.className, 'bg-muted');
  assert.equal(second.querySelectorAll('td')[1].className, 'font-bold');
  assert.ok(container.querySelector('.dt-pagination.border-t'));
});

test('colorScheme sets the scheme the styles read; anything else means auto', () => {
  for (const [given, expected] of [[undefined, 'auto'], ['dark', 'dark'], ['light', 'light'], ['sepia', 'auto']]) {
    const { container, unmount } = render(h(Table, { rows, columns, colorScheme: given }));
    assert.equal(container.querySelector('.dt-container').dataset.dtScheme, expected);
    unmount();
  }
});

test('the base styles keep no fixed colors outside the variable definitions', async () => {
  const css = await readFile(new URL('../src/table.css', import.meta.url), 'utf8');
  const body = css.replace(/@supports not \(color: light-dark[\s\S]*?\n}\n/, '');
  const stray = body.split('\n').filter((line) => /#[0-9a-f]{3,8}\b/i.test(line) && !/^\s*--dt-/.test(line));
  assert.deepEqual(stray, []);
});

test('themes map every color variable and ship in the package', async () => {
  const needed = ['--dt-surface', '--dt-surface-hover', '--dt-text', '--dt-secondary', '--dt-separator',
    '--dt-accent', '--dt-on-accent', '--dt-danger', '--dt-danger-text', '--dt-danger-surface', '--dt-radius', '--dt-font'];
  for (const name of ['shadcn', 'shadcn-v3', 'tailwind']) {
    const css = await readFile(new URL(`../dist/themes/${name}.css`, import.meta.url), 'utf8');
    for (const variable of needed) assert.match(css, new RegExp(`${variable}:`), `${name} ${variable}`);
  }
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.exports['./themes/*'], './dist/themes/*');
});
