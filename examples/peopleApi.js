import { initialPeople } from './data.js';

// Simula una API. En tu aplicación: fetch(`/api/people?${params}`, { signal }).then((r) => r.json())
export async function loadPeople({ search, filters, sort, pageIndex, pageSize }, { signal } = {}) {
  await new Promise((resolve) => setTimeout(resolve, 250));
  if (signal?.aborted) throw new DOMException('Cancelada', 'AbortError');
  let result = initialPeople.filter((row) =>
    [row.name, row.team, row.status].some((value) =>
      value.toLocaleLowerCase().includes(search.toLocaleLowerCase())) &&
    row.team.toLocaleLowerCase().includes((filters.team ?? '').toLocaleLowerCase()));
  if (sort) {
    const collator = new Intl.Collator('es', { sensitivity: 'base' });
    result = [...result].sort((a, b) => collator.compare(
      a[sort.field], b[sort.field]) * (sort.direction === 'desc' ? -1 : 1));
  }
  return { rows: result.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), total: result.length };
}
