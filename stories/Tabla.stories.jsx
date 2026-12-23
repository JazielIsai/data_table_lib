import { useState } from 'react';
import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Tabla',
  component: Table,
  args: { caption: 'Personas', columns: peopleColumns, rows: people },
  argTypes: {
    searchable: { control: 'boolean', description: 'Buscador sobre la tabla' },
    sortable: { control: 'boolean', description: 'Ordenar por cualquier columna' },
    paginationEnabled: { control: 'boolean', description: 'Páginas' },
    selectable: { control: 'boolean', description: 'Casillas de selección' },
    resizableColumns: { control: 'boolean', description: 'Cambiar el ancho de las columnas' },
    allowColumnCustomization: { control: 'boolean', description: 'Ocultar y reordenar columnas' },
    loading: { control: 'boolean', description: 'Estado de carga' },
    caption: { control: 'text', description: 'Título de la tabla' },
    columns: { control: 'object' },
    rows: { control: 'object' }
  }
};

export const Basica = { name: 'Básica', args: { searchable: true, paginationEnabled: true } };

export const Seleccion = {
  name: 'Selección y acciones',
  args: { selectable: true },
  parameters: { docs: { source: { type: 'code' } } },
  render: function Render(args) {
    const [ids, setIds] = useState([1, 3]);
    const [notice, setNotice] = useState('');
    return <>
      <Table {...args} selectedRowIds={ids} onSelectionChange={setIds}
        actions={[{ label: 'Ver', onClick: (row) => setNotice(`Abriste ${row.name}`) }]}
        bulkActions={[{ label: 'Archivar', onClick: (rows) => setNotice(`Archivaste ${rows.length}`) }]} />
      <p role="status">{notice}</p>
    </>;
  }
};

export const Columnas = {
  name: 'Columnas a medida',
  args: { resizableColumns: true, allowColumnCustomization: true }
};

export const Ancha = {
  name: 'Ancha y sólo de lectura',
  parameters: { docs: { description: { story:
    'Si no cabe, se desplaza hacia los lados. Como no tiene botones ni campos, la zona recibe el foco para moverla con las flechas.' } } },
  args: {
    caption: 'Ventas por mes',
    columns: [{ field: 'name', headerName: 'Nombre' }, ...['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio',
      'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'].map((month) => ({ field: month, headerName: month }))],
    rows: people.slice(0, 3).map((person, row) => ({ id: person.id, name: person.name,
      ...Object.fromEntries(['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
        'Octubre', 'Noviembre', 'Diciembre'].map((month, index) => [month, 1200 + row * 310 + index * 45])) }))
  }
};

export const Virtualizada = {
  name: 'Virtualizada (5 000 filas)',
  args: {
    caption: 'Muchas filas',
    rows: Array.from({ length: 5000 }, (_, index) => ({ ...people[index % people.length], id: index + 1 })),
    virtualization: { height: 420 }
  },
  argTypes: { rows: { control: false } }
};

// Each person gains a start date and a number of projects to filter by range.
const staff = people.map((person, index) => ({ ...person,
  joined: `2026-${String(1 + (index % 12)).padStart(2, '0')}-${String(3 + index * 2).padStart(2, '0')}`,
  projects: (index * 5) % 13 }));
export const FiltrosPorTipo = {
  name: 'Filtros por tipo',
  args: {
    rows: staff, paginationEnabled: true,
    columns: [
      { field: 'name', headerName: 'Nombre', sortable: true, filterable: true, width: 190 },
      { field: 'team', headerName: 'Equipo', filter: 'options' },
      { field: 'joined', headerName: 'Ingreso', sortable: true, filter: 'dateRange', width: 170 },
      { field: 'projects', headerName: 'Proyectos', sortable: true, filter: 'range', width: 150 }
    ]
  }
};
export const Vacia = { name: 'Vacía', args: { rows: [], emptyMessage: 'Todavía no hay personas' } };
export const Cargando = { args: { rows: [], loading: true } };
export const ConError = {
  name: 'Con error',
  parameters: { docs: { source: { type: 'code' } } },
  render: function Render(args) {
    const [failed, setFailed] = useState(true);
    return <Table {...args} rows={failed ? [] : people} onRetry={() => setFailed(false)}
      error={failed ? 'No hay conexión con el servidor.' : null} />;
  }
};
