import { useState } from 'react';
import { z } from 'zod';
import { TableEdit } from '@isai_dev/data_table_lib';
import { products } from './data.js';

const productColumns = [
  { field: 'name', headerName: 'Producto', type: 'text' },
  { field: 'price', headerName: 'Precio', type: 'number', step: 0.01 },
  { field: 'offer', headerName: 'Oferta', type: 'number', step: 0.01 },
  { field: 'active', headerName: 'Activo', type: 'switch' }
];

export default {
  title: 'Edición',
  component: TableEdit,
  args: { caption: 'Productos', columns: productColumns },
  argTypes: {
    cellNavigation: { control: 'boolean', description: 'Moverse entre celdas con las flechas' },
    searchable: { control: 'boolean' },
    caption: { control: 'text' }
  }
};

export const Inmediata = {
  parameters: { docs: { source: { type: 'code' }, description: { story: 'Cada cambio llega al momento por el `onValueChange` de la columna.' } } },
  render: function Render({ columns, ...args }) {
    const [rows, setRows] = useState(products);
    const change = (field) => (value, row) => setRows((current) =>
      current.map((item) => item.id === row.id ? { ...item, [field]: value } : item));
    return <TableEdit {...args} rows={rows} editMode="immediate"
      columns={columns.map((column) => ({ ...column, onValueChange: change(column.field) }))} />;
  }
};

export const ConGuardar = {
  name: 'Con Guardar',
  parameters: { docs: { source: { type: 'code' }, description: { story: 'Cada fila guarda un borrador hasta Guardar o Cancelar.' } } },
  render: function Render(args) {
    const [rows, setRows] = useState(products);
    const save = async (draft) => {
      await new Promise((resolve) => setTimeout(resolve, 400)); // tu petición
      setRows((current) => current.map((row) => row.id === draft.id ? draft : row));
    };
    return <TableEdit {...args} rows={rows} editMode="save" onSave={save} />;
  }
};

export const ConZod = {
  name: 'Con esquema Zod',
  parameters: { docs: { source: { type: 'code' }, description: { story: 'Prueba una oferta mayor que el precio.' } } },
  render: function Render(args) {
    const [rows, setRows] = useState(products);
    const schema = z.object({
      name: z.string().trim().min(2, 'Escribe al menos dos caracteres'),
      price: z.coerce.number().positive('El precio debe ser mayor que 0'),
      offer: z.coerce.number().min(0, 'La oferta no puede ser negativa')
    }).refine((row) => row.offer < row.price, { path: ['offer'], message: 'La oferta debe ser menor que el precio' });
    return <TableEdit {...args} rows={rows} editMode="save" rowSchema={schema}
      onSave={(draft) => setRows((current) => current.map((row) => row.id === draft.id ? draft : row))} />;
  }
};
