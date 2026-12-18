import type { TableRow } from './index';
import type { TableRowsFetcher, TableRowsHookOptions, TableRowsHookResult } from './rows-hooks';
export type { TableRowsFetcher, TableRowsHookOptions, TableRowsHookResult } from './rows-hooks';

export interface UseSwrRowsOptions<Row extends TableRow> extends TableRowsHookOptions {
  /** The cache key prefix; the table appends its query. `null` pauses loading. */
  key: string | readonly unknown[] | null;
  fetcher: TableRowsFetcher<Row>;
  /** Extra useSWR options such as dedupingInterval. */
  swrOptions?: Record<string, unknown>;
}
export function useSwrRows<Row extends TableRow = TableRow>(
  options: UseSwrRowsOptions<Row>): TableRowsHookResult<Row>;
