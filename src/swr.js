import { useRef } from 'react';
import useSWR from 'swr';
import { rowsProps, useRowsQueryState } from './useRowsQueryState.js';

/**
 * Loads table pages through SWR. The cache key is `[...key, query]`, so `mutate` on a key that
 * starts with yours refreshes the table and pages already seen show at once.
 */
export function useSwrRows({ key, fetcher, swrOptions, ...initial }) {
  const { query, tableProps } = useRowsQueryState(initial);
  const latestFetcher = useRef(fetcher);
  latestFetcher.current = fetcher;
  const cacheKey = key == null ? null : [...(Array.isArray(key) ? key : [key]), query];
  const result = useSWR(cacheKey,
    // SWR cannot cancel a request; the signal is there so the same function works with loadRows.
    (current) => latestFetcher.current(current[current.length - 1], { signal: new AbortController().signal }),
    { keepPreviousData: true, ...swrOptions });
  return rowsProps(tableProps, { data: result.data, waiting: result.isLoading,
    fetching: result.isValidating, error: result.error, retry: () => { result.mutate(); } });
}
