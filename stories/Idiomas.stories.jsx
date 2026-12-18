import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Idiomas',
  component: Table,
  args: {
    caption: 'Personas', columns: peopleColumns, rows: people, searchable: true, paginationEnabled: true,
    allowColumnCustomization: true, csvExport: { formats: ['csv', 'xlsx', 'print'] }
  }
};

export const Espanol = { name: 'Español', globals: { locale: 'es' } };
export const Ingles = { name: 'English', globals: { locale: 'en' } };
export const Portugues = { name: 'Português', globals: { locale: 'pt' } };
export const Frances = { name: 'Français', globals: { locale: 'fr' } };
