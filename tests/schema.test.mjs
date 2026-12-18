import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { z } from 'zod';
import * as v from 'valibot';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, waitFor, cleanup } = await import('@testing-library/react');
const { TableEdit } = await import('../dist/index.js');
afterEach(cleanup);

const h = React.createElement;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const rows = [{ id: 7, name: 'Ana', price: '10', start: '2026-01-01', end: '2026-02-01', note: 'abc' }];
const columns = [
  { field: 'name', headerName: 'Nombre', type: 'text' },
  { field: 'price', headerName: 'Precio', type: 'number' },
  { field: 'start', headerName: 'Inicio', type: 'date' },
  { field: 'end', headerName: 'Fin', type: 'date' },
  { field: 'note', headerName: 'Nota', type: 'text' }
];
const schemas = {
  zod: z.object({
    name: z.string().min(2, 'Mínimo 2 letras'),
    price: z.coerce.number().positive('Debe ser mayor que 0'),
    start: z.string(),
    end: z.string(),
    note: z.string().min(3, 'Nota corta')
  }).refine((row) => row.end > row.start, { path: ['end'], message: 'Fin después del inicio' }),
  valibot: v.pipe(v.object({
    name: v.pipe(v.string(), v.minLength(2, 'Mínimo 2 letras')),
    price: v.pipe(v.unknown(), v.transform(Number), v.number(), v.minValue(0.01, 'Debe ser mayor que 0')),
    start: v.string(),
    end: v.string(),
    note: v.pipe(v.string(), v.minLength(3, 'Nota corta'))
  }), v.forward(v.check((row) => row.end > row.start, 'Fin después del inicio'), ['end']))
};

const input = (name) => screen.getAllByLabelText(name)[0];
const change = (name, value) => fireEvent.change(input(name), { target: { value } });
const save = () => fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));
const cancel = () => fireEvent.click(screen.getByRole('button', { name: /Cancelar/ }));
const mount = (rowSchema, props = {}) => {
  const saved = [];
  render(h(TableEdit, { columns, rows, editMode: 'save', rowSchema,
    onSave: (draft) => { saved.push(draft); }, ...props }));
  return saved;
};

for (const [name, schema] of Object.entries(schemas)) {
  test(`${name}: an edited field shows its error; untouched fields stay quiet`, async () => {
    mount(schema);
    change('Nombre', 'A');
    await waitFor(() => assert.ok(screen.getByText('Mínimo 2 letras')));
    assert.equal(input('Nombre').getAttribute('aria-invalid'), 'true');
    assert.ok(screen.queryByText('Nota corta') === null, 'note was not touched');
    change('Nombre', 'Ana María');
    await waitFor(() => assert.ok(screen.queryByText('Mínimo 2 letras') === null));
  });

  test(`${name}: a rule across fields marks the field its path names`, async () => {
    mount(schema);
    change('Fin', '2025-12-01');
    await waitFor(() => assert.ok(screen.getByText('Fin después del inicio')));
  });

  test(`${name}: saving with errors marks every field and does not save`, async () => {
    const saved = mount(schema, { rows: [{ ...rows[0], price: '0' }] });
    change('Nombre', 'Bea');
    save();
    await waitFor(() => assert.ok(screen.getByText('Debe ser mayor que 0')));
    assert.equal(saved.length, 0);
  });

  test(`${name}: onSave gets converted values and keeps fields the schema does not describe`, async () => {
    const saved = mount(schema);
    change('Precio', '12.5');
    save();
    await waitFor(() => assert.equal(saved.length, 1));
    assert.equal(saved[0].price, 12.5);
    assert.equal(saved[0].id, 7);
  });
}

test('an issue without a column shows as a row message on save', async () => {
  const schema = z.object({ note: z.string() }).refine(() => false, { message: 'Fila inválida' });
  const saved = mount(schema);
  change('Nota', 'algo');
  await sleep(20);
  assert.ok(screen.queryByText('Fila inválida') === null, 'not while typing');
  save();
  await waitFor(() => assert.ok(screen.getByRole('alert').textContent.includes('Fila inválida')));
  assert.equal(saved.length, 0);
});

test('an error in a hidden column shows as a row message on save', async () => {
  const saved = mount(schemas.zod, { columnVisibility: { note: false }, rows: [{ ...rows[0], note: 'x' }] });
  change('Nombre', 'Bea');
  save();
  await waitFor(() => assert.ok(screen.getByRole('alert').textContent.includes('Nota: Nota corta')));
  assert.equal(saved.length, 0);
});

test('a late answer from an async schema does not replace a newer one', async () => {
  const schema = { '~standard': { version: 1, vendor: 'test', validate: async (row) => {
    await sleep(row.name === 'A' ? 120 : 10);
    return row.name.length < 2 ? { issues: [{ message: 'Corto', path: [{ key: 'name' }] }] } : { value: row };
  } } };
  mount(schema);
  change('Nombre', 'A');
  change('Nombre', 'Ana');
  await sleep(200);
  assert.ok(screen.queryByText('Corto') === null);
});

test('a schema that throws blocks saving with a row message', async () => {
  const schema = { '~standard': { version: 1, vendor: 'test', validate: () => { throw new Error('Esquema roto'); } } };
  const saved = mount(schema);
  change('Nombre', 'Bea');
  save();
  await waitFor(() => assert.ok(screen.getByRole('alert').textContent.includes('Esquema roto')));
  assert.equal(saved.length, 0);
  assert.ok(input('Nombre'), 'the table is still there');
});

test('cancel clears schema errors and touched fields', async () => {
  mount(schemas.zod);
  change('Nombre', 'A');
  await waitFor(() => assert.ok(screen.getByText('Mínimo 2 letras')));
  cancel();
  assert.ok(screen.queryByText('Mínimo 2 letras') === null);
  change('Precio', '3');
  await sleep(20);
  assert.ok(screen.queryByText('Mínimo 2 letras') === null, 'name is untouched again');
});

test('a column validate message wins over the schema on the same field', async () => {
  mount(schemas.zod, { columns: columns.map((column) => column.field === 'name'
    ? { ...column, validate: (value) => value.length < 2 ? 'Regla de columna' : '' } : column) });
  change('Nombre', 'A');
  await waitFor(() => assert.ok(screen.getByText('Regla de columna')));
  await sleep(20);
  assert.ok(screen.queryByText('Mínimo 2 letras') === null);
});
