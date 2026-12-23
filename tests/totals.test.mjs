import test from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, columnTotals, formatTotal, hasTotals } from '../src/totals.js';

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
