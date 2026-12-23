import type { TableRow, TableRowsQuery, TableRowsResult, TableSort, TablePagination } from './index';

export interface TableRowsHookOptions {
  /** Rows per page at the start. Defaults to 10. */
  pageSize?: number;
  search?: string;
  filters?: Record<string, string>;
  sort?: TableSort | null;
}
export type TableRowsFetcher<Row extends TableRow> =
  (query: TableRowsQuery, context: { signal: AbortSignal }) => Promise<TableRowsResult<Row>>;
/** Spread into `<Table>` or `<TableEdit>`. */
export interface TableRowsHookResult<Row extends TableRow> {
  rows: Row[];
  rowCount: number;
  /** The `totals` of the API answer, when it sends them. */
  totals?: Record<string, unknown>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  onRetry?: () => void;
  search: string;
  onSearchChange: (search: string) => void;
  filters: Record<string, string>;
  onFiltersChange: (filters: Record<string, string>) => void;
  sort: TableSort | null;
  onSortChange: (sort: TableSort | null) => void;
  pagination: TablePagination;
  onPaginationChange: (pagination: TablePagination) => void;
  paginationEnabled: true;
  manualPagination: true;
  manualFiltering: true;
  manualSorting: true;
}
