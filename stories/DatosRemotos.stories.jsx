import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SWRConfig } from 'swr';
import { Table } from '@isai_dev/data_table_lib';
import { useQueryRows } from '@isai_dev/data_table_lib/query';
import { useSwrRows } from '@isai_dev/data_table_lib/swr';
import { loadPeople, peopleColumns } from './data.js';

export default {
  title: 'Datos remotos',
  component: Table,
  args: { caption: 'Personas del servidor', columns: peopleColumns, searchable: true }
};

export const ConLoadRows = { name: 'Con loadRows', args: { loadRows: loadPeople } };

export const ConQuery = {
  name: 'Con TanStack Query',
  decorators: [(Story) => {
    const [client] = useState(() => new QueryClient());
    return <QueryClientProvider client={client}><Story /></QueryClientProvider>;
  }],
  parameters: { docs: { source: { type: 'code' } } },
  render: function Render(args) {
    const table = useQueryRows({ queryKey: ['people'], queryFn: loadPeople });
    return <Table {...args} {...table} />;
  }
};

export const ConSWR = {
  name: 'Con SWR',
  decorators: [(Story) => <SWRConfig value={{ provider: () => new Map() }}><Story /></SWRConfig>],
  parameters: { docs: { source: { type: 'code' } } },
  render: function Render(args) {
    const table = useSwrRows({ key: 'people', fetcher: loadPeople });
    return <Table {...args} {...table} />;
  }
};
