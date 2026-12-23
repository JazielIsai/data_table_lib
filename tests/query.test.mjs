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
const { render, screen, fireEvent, waitFor, cleanup, act } = await import('@testing-library/react');
const { Table } = await import('../dist/index.js');
const { useQueryRows } = await import('../dist/query.js');
const { useSwrRows } = await import('../dist/swr.js');
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
const { SWRConfig, useSWRConfig } = await import('swr');
afterEach(cleanup);

const h = React.createElement;
const people = Array.from({ length: 25 }, (_, index) => ({ id: index + 1, name: `Persona ${index + 1}` }));
const columns = [{ field: 'name', headerName: 'Nombre' }];
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A fake server that records every query it receives. */
function server({ total = true, delay = 0 } = {}) {
  const calls = [];
  const load = async (query) => {
    calls.push(query);
    if (delay) await sleep(delay);
    if (server.fail) { server.fail = false; throw new Error('Sin conexión'); }
    const matching = people.filter((row) => row.name.toLowerCase().includes(query.search.toLowerCase()));
    const rows = matching.slice(query.pageIndex * query.pageSize, (query.pageIndex + 1) * query.pageSize);
    return total ? { rows, total: matching.length } : { rows };
  };
  return { calls, load };
}

const names = () => screen.queryAllByRole('cell').map((cell) => cell.textContent);
const next = () => fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
const previous = () => fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));

const adapters = {
  query: (load, options = {}) => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    function View() {
      const table = useQueryRows({ queryKey: ['people'], queryFn: load,
        queryOptions: { staleTime: 60000 }, ...options });
      return h(Table, { columns, ...table, searchable: true });
    }
    render(h(QueryClientProvider, { client }, h(View)));
    return { refresh: () => client.invalidateQueries({ queryKey: ['people'] }) };
  },
  swr: (load, options = {}) => {
    let refresh;
    function View() {
      const { mutate } = useSWRConfig();
      refresh = () => mutate(() => true);
      const table = useSwrRows({ key: ['people'], fetcher: load,
        swrOptions: { dedupingInterval: 2000, shouldRetryOnError: false, revalidateOnFocus: false },
        ...options });
      return h(Table, { columns, ...table, searchable: true });
    }
    render(h(SWRConfig, { value: { provider: () => new Map() } }, h(View)));
    return { refresh: () => refresh() };
  }
};

test('the core bundle does not load TanStack Query or SWR', async () => {
  for (const file of ['index.js', 'index.cjs']) {
    const code = await readFile(new URL(`../dist/${file}`, import.meta.url), 'utf8');
    assert.ok(!code.includes('@tanstack/react-query') && !/["']swr["']/.test(code), file);
  }
});

for (const [name, mount] of Object.entries(adapters)) {
  test(`${name}: loads a page, shows the total and serves a seen page from the cache`, async () => {
    const { calls, load } = server();
    mount(load);
    await waitFor(() => assert.equal(names()[0], 'Persona 1'));
    assert.ok(screen.getByText('1–10 de 25'));
    next();
    await waitFor(() => assert.equal(names()[0], 'Persona 11'));
    previous();
    assert.equal(names()[0], 'Persona 1', 'the seen page shows at once');
    await sleep(20);
    assert.equal(calls.length, 2);
  });

  test(`${name}: keeps the previous page visible and busy while the next one loads`, async () => {
    const { load } = server({ delay: 80 });
    mount(load);
    await waitFor(() => assert.equal(names()[0], 'Persona 1'));
    next();
    await waitFor(() => assert.equal(screen.getByRole('table').getAttribute('aria-busy'), 'true'));
    assert.equal(names()[0], 'Persona 1');
    await waitFor(() => assert.equal(names()[0], 'Persona 11'));
  });

  test(`${name}: typing quickly asks once, after the pause`, async () => {
    const { calls, load } = server();
    mount(load);
    await waitFor(() => assert.equal(names()[0], 'Persona 1'));
    const box = screen.getByRole('searchbox', { name: 'Buscar en la tabla' });
    for (const value of ['p', 'pe', 'persona 2']) fireEvent.change(box, { target: { value } });
    assert.equal(box.value, 'persona 2');
    await waitFor(() => assert.equal(names()[0], 'Persona 2'), { timeout: 1500 });
    assert.deepEqual(calls.map((call) => call.search), ['', 'persona 2']);
  });

  test(`${name}: an error offers a retry and the retry asks again`, async () => {
    const { calls, load } = server();
    server.fail = true;
    mount(load);
    const button = await screen.findByRole('button', { name: 'Reintentar' });
    assert.ok(screen.getByText('Sin conexión'));
    fireEvent.click(button);
    await waitFor(() => assert.equal(names()[0], 'Persona 1'));
    assert.equal(calls.length, 2);
  });

  test(`${name}: refreshing the cache from outside reloads the table`, async () => {
    const { calls, load } = server();
    const { refresh } = mount(load);
    await waitFor(() => assert.equal(names()[0], 'Persona 1'));
    await act(async () => { await refresh(); });
    await waitFor(() => assert.equal(calls.length, 2));
  });

  test(`${name}: without a total the count is the rows received`, async () => {
    const { load } = server({ total: false });
    mount(load, { pageSize: 25 });
    await waitFor(() => assert.ok(screen.getByText('1–25 de 25')));
  });
}

test('query: a search on a later page goes back to the first page', async () => {
  const { calls, load } = server();
  adapters.query(load);
  await waitFor(() => assert.equal(names()[0], 'Persona 1'));
  next();
  await waitFor(() => assert.equal(names()[0], 'Persona 11'));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar en la tabla' }), { target: { value: 'persona 2' } });
  await waitFor(() => assert.equal(names()[0], 'Persona 2'), { timeout: 1500 });
  assert.deepEqual(calls.at(-1), { search: 'persona 2', filters: {}, sort: null, pageIndex: 0, pageSize: 10 });
});

for (const [name, adapter] of Object.entries(adapters)) {
  test(`${name}: totals in the API answer reach the footer`, async () => {
    adapter(async (query) => ({ rows: people.slice(0, query.pageSize), total: 25, totals: { name: 'Equipo de 25' } }));
    await waitFor(() => assert.match(document.querySelector('tfoot')?.textContent ?? '', /Equipo de 25/));
  });
}

test('query: typing a number range waits; choosing an option does not', async () => {
  const seen = [];
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  const rangeColumns = [{ field: 'name', headerName: 'Nombre' },
    { field: 'id', headerName: 'ID', filter: 'range' },
    { field: 'kind', headerName: 'Tipo', filter: 'options', options: [{ value: 'a', label: 'A' }] }];
  function View() {
    const table = useQueryRows({ queryKey: ['typed'], queryFn: async (query) => {
      seen.push(query.filters); return { rows: people.slice(0, 3), total: 3 };
    } });
    return h(Table, { columns: rangeColumns, ...table });
  }
  render(h(QueryClientProvider, { client }, h(View)));
  await waitFor(() => assert.equal(seen.length, 1));
  fireEvent.change(screen.getByLabelText('Filtrar ID: Mín.'), { target: { value: '5' } });
  await sleep(100);
  assert.equal(seen.length, 1);
  await waitFor(() => assert.deepEqual(seen.at(-1), { id: { min: 5 } }), { timeout: 1500 });
  fireEvent.click(screen.getByLabelText(/^Filtrar Tipo:/));
  fireEvent.click(screen.getByRole('checkbox', { name: 'A' }));
  await sleep(50);
  assert.deepEqual(seen.at(-1), { id: { min: 5 }, kind: ['a'] });
});
