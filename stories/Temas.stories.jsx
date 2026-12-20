import { Table } from '@isai_dev/data_table_lib';
import { people, peopleColumns } from './data.js';

export default {
  title: 'Temas',
  component: Table,
  args: {
    caption: 'Personas', columns: peopleColumns, rows: people,
    searchable: true, paginationEnabled: true, selectable: true,
    actions: [{ label: 'Ver', variant: 'primary', onClick: () => {} }, { label: 'Quitar', variant: 'danger', onClick: () => {} }]
  },
  parameters: { docs: { description: { component:
    'Estas historias fijan el tema. En las demás, cámbialo con la barra superior.' } } }
};

export const PorDefecto = { name: 'Por defecto', globals: { theme: 'default' } };
export const Shadcn = { name: 'shadcn/ui', globals: { theme: 'shadcn' } };
export const Tailwind = { globals: { theme: 'tailwind' } };
export const Oscuro = { globals: { theme: 'default', scheme: 'dark' } };
export const ShadcnOscuro = { name: 'shadcn/ui oscuro', globals: { theme: 'shadcn', scheme: 'dark' } };
export const TailwindOscuro = { name: 'Tailwind oscuro', globals: { theme: 'tailwind', scheme: 'dark' } };
