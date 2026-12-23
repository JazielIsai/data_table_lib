import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Totales y detalle',
  component: Table,
  args: { caption: 'Personas', columns: peopleColumns, rows: people }
};

const sales = people.map((person, index) => ({ ...person, units: 3 + (index * 7) % 11, amount: 1200 + index * 345.5 }));
const salesColumns = [...peopleColumns,
  { field: 'units', headerName: 'Unidades', total: 'sum', width: 120 },
  { field: 'amount', headerName: 'Ventas', total: 'sum', width: 150,
    renderCell: (value) => value.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }),
    formatTotal: (value) => (value ?? 0).toLocaleString('es-MX', { style: 'currency', currency: 'MXN' }) }];

export const Totales = {
  args: { caption: 'Ventas por persona', columns: salesColumns, rows: sales, searchable: true, paginationEnabled: true }
};

export const TotalesDelServidor = {
  name: 'Totales del servidor',
  args: {
    caption: 'Una página de un servidor',
    columns: salesColumns,
    rows: sales.slice(0, 5),
    manualPagination: true,
    rowCount: 240,
    paginationEnabled: true,
    totals: { units: 1730, amount: 412890.5 }
  }
};

export const Detalle = {
  args: {
    caption: 'Personas con detalle',
    defaultExpandedRowIds: [1],
    renderDetail: (row) => <p style={{ margin: 0 }}><strong>{row.name}</strong> trabaja en {row.team}.</p>
  }
};

const many = Array.from({ length: 500 }, (_, index) => ({ ...people[index % people.length], id: index + 1 }));

export const DetalleVirtual = {
  name: 'Detalle con virtualización (500 filas)',
  args: {
    caption: 'Muchas filas con detalle',
    rows: many,
    virtualization: { height: 400 },
    renderDetail: (row) => <div style={{ height: 30 + (row.id % 4) * 30 }}>
      <strong>Fila {row.id}</strong>: detalle de {row.name}.</div>
  },
  argTypes: { rows: { control: false } }
};
