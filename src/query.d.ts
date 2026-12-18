import type { TableRow } from './index';
import type { TableRowsFetcher, TableRowsHookOptions, TableRowsHookResult } from './rows-hooks';
export type { TableRowsFetcher, TableRowsHookOptions, TableRowsHookResult } from './rows-hooks';

export interface UseQueryRowsOptions<Row extends TableRow> extends TableRowsHookOptions {
  /** The cache key prefix; the table appends its query. */
  queryKey: readonly unknown[];
  queryFn: TableRowsFetcher<Row>;
  /** Extra useQuery options such as staleTime or enabled. */
  queryOptions?: Record<string, unknown>;
}
export function useQueryRows<Row extends TableRow = TableRow>(
  options: UseQueryRowsOptions<Row>): TableRowsHookResult<Row>;
