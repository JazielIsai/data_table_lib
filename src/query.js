import { useRef } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { rowsProps, useRowsQueryState } from './useRowsQueryState.js';

/**
 * Loads table pages through TanStack Query. The cache key is `[...queryKey, query]`, so
 * `invalidateQueries({ queryKey })` refreshes the table and pages already seen show at once.
 */
export function useQueryRows({ queryKey, queryFn, queryOptions, ...initial }) {
  const { query, tableProps } = useRowsQueryState(initial);
  const latestQueryFn = useRef(queryFn);
  latestQueryFn.current = queryFn;
  const result = useQuery({
    placeholderData: keepPreviousData,
    ...queryOptions,
    queryKey: [...queryKey, query],
    queryFn: ({ signal }) => latestQueryFn.current(query, { signal })
  });
  return rowsProps(tableProps, { data: result.data, waiting: result.isPending,
    fetching: result.isFetching, error: result.error, retry: () => { result.refetch(); } });
}
