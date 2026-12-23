import { useEffect, useRef, useState } from 'react';
import { typingKey } from './filterValues.js';

const SEARCH_DELAY = 300;

const resultRows = (result) => Array.isArray(result?.rows) ? result.rows : [];
const resultTotal = (result) => Number.isFinite(Number(result?.total)) && result?.total !== null
  ? Number(result.total) : resultRows(result).length;

/**
 * Loads one page from `loadRows({ search, filters, sort, pageIndex, pageSize }, { signal })`.
 * Typing waits a moment; every new query cancels the one before, and late answers are ignored.
 */
export function useRemoteRows({ loadRows, refreshKey, search, filters, sort, pageIndex, pageSize, words }) {
  const enabled = typeof loadRows === 'function';
  const [data, setData] = useState({ rows: [], total: 0, loaded: false });
  const [status, setStatus] = useState({ loading: enabled, error: null });
  const [attempt, setAttempt] = useState(0);
  const latestLoadRows = useRef(loadRows);
  latestLoadRows.current = loadRows;
  const fetchedTyping = useRef(typingKey(search, filters));
  const request = useRef(0);
  const query = { search: search ?? '', filters: filters ?? {}, sort: sort ?? null, pageIndex, pageSize };
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    if (!enabled) return undefined;
    const controller = new AbortController();
    const id = ++request.current;
    // Only typing (search, number ranges) waits; paging, sorting, other filters and retries ask right away.
    const typing = typingKey(query.search, query.filters);
    const delay = fetchedTyping.current === typing ? 0 : SEARCH_DELAY;
    const timer = setTimeout(() => {
      fetchedTyping.current = typing;
      setStatus({ loading: true, error: null });
      Promise.resolve()
        .then(() => latestLoadRows.current(query, { signal: controller.signal }))
        .then((result) => {
          if (id !== request.current) return;
          setData({ rows: resultRows(result), total: resultTotal(result), totals: result?.totals, loaded: true });
          setStatus({ loading: false, error: null });
        })
        .catch((cause) => {
          if (id !== request.current || controller.signal.aborted) return;
          setStatus({ loading: false, error: cause?.message || words.loadError });
        });
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, queryKey, refreshKey, attempt]);

  /** Every filtered row, for CSV export; it does not change what the table shows. */
  const fetchAll = async () => {
    const result = await latestLoadRows.current({ ...query, pageIndex: 0,
      pageSize: Math.max(1, data.total) }, { signal: new AbortController().signal });
    return resultRows(result);
  };

  return {
    enabled,
    rows: data.rows,
    total: data.total,
    totals: data.totals,
    loading: enabled && status.loading && !data.loaded,
    refreshing: enabled && status.loading && data.loaded,
    error: enabled ? status.error : null,
    retry: () => setAttempt((count) => count + 1),
    fetchAll
  };
}
