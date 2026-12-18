import { useState } from 'react';
import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Importar y exportar',
  component: Table,
  args: { caption: 'Personas', columns: peopleColumns, rows: people }
};

export const Exportar = {
  name: 'Exportar e imprimir',
  args: { searchable: true, csvExport: { filename: 'personas', formats: ['csv', 'xlsx', 'print'] } }
};

export const Importar = {
  name: 'Importar CSV o Excel',
  parameters: { docs: { source: { type: 'code' }, description: { story:
    'Usa un archivo con columnas Nombre, Equipo y Estado. Verás las filas y sus errores antes de agregarlas.' } } },
  render: function Render(args) {
    const [rows, setRows] = useState(people.slice(0, 3));
    const add = (imported) => setRows((current) =>
      [...current, ...imported.map((row) => ({ ...row, id: crypto.randomUUID() }))]);
    return <Table {...args} rows={rows} rowImport={{ onImport: add }} />;
  }
};
