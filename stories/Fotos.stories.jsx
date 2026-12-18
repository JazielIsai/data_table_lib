import { useState } from 'react';
import { Table, TableEdit } from '@isai_dev/data_table_lib';
import { team, teamColumns } from './data.js';

export default {
  title: 'Fotos',
  component: Table,
  args: { caption: 'Equipo', columns: teamColumns, rows: team },
  argTypes: {
    defaultImageView: { control: 'select', options: ['avatar', 'thumbnail', 'large', 'hidden'],
      description: 'Tamaño inicial de las fotos' },
    allowImageViewChange: { control: 'boolean' },
    allowLayoutChange: { control: 'boolean' }
  }
};

export const Galeria = {
  name: 'Galería',
  args: {
    defaultLayout: 'gallery', allowLayoutChange: true, searchable: true,
    gallery: { imageField: 'photo', titleField: 'name', descriptionField: 'team' }
  }
};

export const EnTabla = {
  name: 'En la tabla, con visor',
  parameters: { docs: { description: { story: 'Pulsa una foto para ampliarla; las flechas pasan de una a otra.' } } },
  args: { defaultImageView: 'thumbnail', allowImageViewChange: true }
};

export const Miniaturas = {
  name: 'Miniaturas por tamaño',
  parameters: { docs: { description: { story:
    '`imageLoader` pide copias reducidas. En tu app usa `cloudinaryLoader`, `imgixLoader` o `nextImageLoader` de `/images`; aquí sólo se añade `?w=` para que lo veas en la pestaña de red.' } } },
  args: { defaultImageView: 'avatar', allowImageViewChange: true, imageLoader: ({ src, width }) => `${src}?w=${width}` }
};

export const Subida = {
  name: 'Subir fotos',
  parameters: { docs: { source: { type: 'code' }, description: { story: 'Arrastra una imagen a la celda. La subida es simulada.' } } },
  render: function Render({ columns, ...args }) {
    const [rows, setRows] = useState(team.slice(3));
    const upload = async (file, { onProgress }) => {
      for (const progress of [0.25, 0.5, 0.75, 1]) {
        await new Promise((resolve) => setTimeout(resolve, 200));
        onProgress(progress);
      }
      return { src: URL.createObjectURL(file), alt: file.name };
    };
    return <TableEdit {...args} rows={rows} editMode="save"
      columns={columns.map((column) => column.type === 'image'
        ? { ...column, upload, removable: true, maxSize: 8 * 1024 * 1024 } : column)}
      onSave={(draft) => setRows((current) => current.map((row) => row.id === draft.id ? draft : row))} />;
  }
};
