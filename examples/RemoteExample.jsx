import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { Table } from '@isai_dev/data_table_lib';
import { useQueryRows } from '@isai_dev/data_table_lib/query';
import { initialPeople } from './data.js';

// Simula una API. En tu aplicación: fetch(`/api/people?${params}`, { signal }).then((r) => r.json())
async function loadPeople({ search, filters, sort, pageIndex, pageSize }, { signal } = {}) {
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

const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true, pinned: 'left', width: 180 },
  { field: 'team', headerName: 'Equipo', sortable: true, filterable: true },
  { field: 'status', headerName: 'Estado' }
];

const queryClient = new QueryClient();

function CachedPeople() {
  const client = useQueryClient();
  const table = useQueryRows({ queryKey: ['people'], queryFn: loadPeople, queryOptions: { staleTime: 30_000 } });
  return <>
    <Table columns={columns} caption="Datos remotos con caché" searchable {...table} />
    <div className="example-feedback">
      <button type="button" className="dt-button"
        onClick={() => client.invalidateQueries({ queryKey: ['people'] })}>
        Invalidar la caché
      </button>
    </div>
  </>;
}

export default function RemoteExample() {
  const [version, setVersion] = useState(0);

  return <>
    <p>Una sola función, <code>loadRows</code>, trae cada página. La tabla espera mientras escribes, cancela consultas viejas, muestra la carga y ofrece reintentar si falla. La exportación pide todas las filas filtradas.</p>
    <Table columns={columns} caption="Datos remotos" searchable resizableColumns
      loadRows={loadPeople} refreshKey={version}
      csvExport={{ filename: 'personas-remotas.csv' }} />
    <div className="example-feedback">
      <button type="button" className="dt-button" onClick={() => setVersion((value) => value + 1)}>
        Recargar datos
      </button>
    </div>
    <p>Con TanStack Query, <code>useQueryRows</code> guarda cada página en la caché de tu app: vuelve a una página ya vista y aparece al instante, mientras se refresca en segundo plano.</p>
    <QueryClientProvider client={queryClient}><CachedPeople /></QueryClientProvider>
  </>;
}
