import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Totales y detalle',
  component: Table,
  args: { caption: 'Personas', columns: peopleColumns, rows: people }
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
