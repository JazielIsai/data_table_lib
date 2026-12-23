import { useMemo, useState } from 'react';

/**
 * Which rows show their detail, by id. Ids of rows that are not loaded stay stored, so a row
 * that comes back (another page, a refetch) opens again; the table only draws loaded rows.
 */
export function useExpandedRows({ controlled, defaultIds = [], onChange }) {
  const [local, setLocal] = useState(defaultIds);
  const ids = controlled ?? local;
  const expandedSet = useMemo(() => new Set(ids.map(String)), [ids]);
  const toggle = (id) => {
    const key = String(id);
    const next = expandedSet.has(key) ? ids.filter((item) => String(item) !== key) : [...ids, id];
    if (controlled === undefined) setLocal(next);
    onChange?.(next);
  };
  return { expandedSet, toggle };
}
