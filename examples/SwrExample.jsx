import { SWRConfig, useSWRConfig } from 'swr';
import { Table } from '@isai_dev/data_table_lib';
import { useSwrRows } from '@isai_dev/data_table_lib/swr';
import { loadPeople } from './peopleApi.js';

const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true, width: 180 },
  { field: 'team', headerName: 'Equipo', sortable: true, filterable: true },
  { field: 'status', headerName: 'Estado' }
];

function People() {
  const { mutate } = useSWRConfig();
  const table = useSwrRows({ key: 'people', fetcher: loadPeople });

  return <>
    <Table caption="Personas con SWR" columns={columns} searchable {...table} />
    <div className="example-feedback">
      <button type="button" className="dt-button"
        onClick={() => mutate((key) => Array.isArray(key) && key[0] === 'people')}>
        Actualizar datos
      </button>
    </div>
  </>;
}

export default function SwrExample() {
  return <>
    <p>Pasa de página y vuelve: la que ya viste aparece al instante desde la caché de SWR y se refresca en segundo plano.</p>
    <SWRConfig value={{ revalidateOnFocus: false }}><People /></SWRConfig>
  </>;
}
