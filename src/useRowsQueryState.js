import { useEffect, useState } from 'react';
import { typingKey } from './filterValues.js';

const SEARCH_DELAY = 300;

/**
 * Search, filters, sort and page for a table whose rows come from a cache library.
 * The search box and number ranges show every key at once; the query only sees them after a short pause.
 */
export function useRowsQueryState({ pageSize = 10, search: initialSearch = '', filters: initialFilters = {},
  sort: initialSort = null } = {}) {
  const [search, setSearch] = useState(initialSearch);
  const [settledSearch, setSettledSearch] = useState(initialSearch);
  const [filters, setFilters] = useState(initialFilters);
  const [settledFilters, setSettledFilters] = useState(initialFilters);
  const [sort, setSort] = useState(initialSort);
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize });

  useEffect(() => {
    if (search === settledSearch) return undefined;
    const timer = setTimeout(() => setSettledSearch(search), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [search, settledSearch]);

  // Number ranges are typed like the search, so they wait too; other filters apply at once.
  useEffect(() => {
    if (filters === settledFilters) return undefined;
    if (typingKey('', filters) === typingKey('', settledFilters)) {
      setSettledFilters(filters);
      return undefined;
    }
    const timer = setTimeout(() => setSettledFilters(filters), SEARCH_DELAY);
    return () => clearTimeout(timer);
  }, [filters, settledFilters]);

  const query = { search: settledSearch, filters: settledFilters, sort, pageIndex: pagination.pageIndex,
    pageSize: pagination.pageSize };
  const tableProps = {
    search, onSearchChange: setSearch,
    filters, onFiltersChange: setFilters,
    sort, onSortChange: setSort,
    pagination, onPaginationChange: setPagination,
    paginationEnabled: true, manualPagination: true, manualFiltering: true, manualSorting: true
  };
  return { query, tableProps };
}

/** Turns what a cache library holds into the table's rows, loading and error props. */
export function rowsProps(tableProps, { data, waiting, fetching, error, retry }) {
  const rows = Array.isArray(data?.rows) ? data.rows : [];
  const total = Number(data?.total);
  return {
    ...tableProps,
    rows,
    rowCount: data?.total != null && Number.isFinite(total) ? total : rows.length,
    ...(data?.totals ? { totals: data.totals } : {}),
    loading: Boolean(waiting && !data),
    refreshing: Boolean(fetching && data),
    error: error ? (error.message || String(error)) : null,
    onRetry: error ? retry : undefined
  };
}
