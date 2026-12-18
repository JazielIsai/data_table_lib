import { Table } from '@isai_dev/data_table_lib';
import { team, teamColumns } from './data.js';

export default {
  title: 'Vistas guardadas',
  component: Table,
  args: { caption: 'Equipo', columns: teamColumns, rows: team, searchable: true, sortable: true }
};

export const ConNombre = {
  name: 'Guardar con nombre',
  parameters: { docs: { description: { story:
    'Busca u ordena y guarda la configuración en «Vistas». Se queda en este navegador.' } } },
  args: { viewsKey: 'dt-storybook-views', allowColumnCustomization: true }
};

export const Inicial = {
  name: 'Con una vista inicial',
  args: { allowColumnCustomization: true,
    defaultView: { sort: { field: 'name', direction: 'desc' }, columnVisibility: { photo: false } } }
};
