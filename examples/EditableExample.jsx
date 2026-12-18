import { useState } from 'react';
import { z } from 'zod';
import { TableEdit } from '@isai_dev/data_table_lib';
import { initialPeople } from './data.js';

const columns = [
  {
    field: 'name', headerName: 'Nombre', type: 'text',
    validate: (value) => String(value ?? '').trim().length >= 2
      ? null : 'Escribe al menos dos caracteres'
  },
  {
    field: 'team', headerName: 'Equipo', type: 'select',
    options: ['Diseño', 'Desarrollo', 'Producto'].map((value) => ({ value, label: value }))
  },
  { field: 'status', headerName: 'Estado' },
  // Arrastra una imagen a la celda o usa «Subir foto». Esta subida es simulada: en tu app,
  // `upload` enviaría el archivo a tu servidor o usaría cloudinaryUpload/xhrUpload.
  { field: 'photo', headerName: 'Foto', type: 'image', removable: true,
    maxSize: 8 * 1024 * 1024, upload: simulatedUpload }
];

function simulatedUpload(file, { onProgress, signal }) {
  return new Promise((resolve, reject) => {
    let progress = 0;
    const timer = setInterval(() => {
      progress = Math.min(1, progress + 0.2);
      onProgress(progress);
      if (progress === 1) {
        clearInterval(timer);
        resolve({ src: URL.createObjectURL(file), alt: file.name });
      }
    }, 150);
    signal.addEventListener('abort', () => {
      clearInterval(timer);
      reject(new DOMException('Cancelada', 'AbortError'));
    });
  });
}

// Un esquema de Zod valida la fila completa y convierte el texto de los inputs en números.
const productSchema = z.object({
  name: z.string().trim().min(2, 'Escribe al menos dos caracteres'),
  price: z.coerce.number().positive('El precio debe ser mayor que 0'),
  offer: z.coerce.number().min(0, 'La oferta no puede ser negativa')
}).refine((row) => row.offer < row.price, { path: ['offer'], message: 'La oferta debe ser menor que el precio' });

const productColumns = [
  { field: 'name', headerName: 'Producto', type: 'text' },
  { field: 'price', headerName: 'Precio', type: 'number', step: 0.01 },
  { field: 'offer', headerName: 'Oferta', type: 'number', step: 0.01 }
];

function SchemaProducts() {
  const [products, setProducts] = useState([
    { id: 1, name: 'Lámpara', price: 45, offer: 39 },
    { id: 2, name: 'Silla', price: 120, offer: 99 }
  ]);
  const [message, setMessage] = useState('');
  const save = async (draft, original) => {
    setProducts((current) => current.map((row) => row.id === original.id ? draft : row));
    setMessage(`Se guardó ${draft.name}: precio ${typeof draft.price} ${draft.price}`);
  };
  return <>
    <p>Con <code>rowSchema</code>, un esquema de Zod o Valibot valida la fila completa. Prueba una oferta mayor que el precio.</p>
    <TableEdit columns={productColumns} rows={products} caption="Editar productos con esquema"
      editMode="save" rowSchema={productSchema} onSave={save} />
    <p aria-live="polite">{message}</p>
  </>;
}

export default function EditableExample() {
  const [rows, setRows] = useState(initialPeople.slice(0, 3));
  const [message, setMessage] = useState('');

  const save = async (draft, original) => {
    // Sustituye esta actualización local por una petición a tu API.
    setRows((current) => current.map((row) =>
      row.id === original.id ? draft : row));
    setMessage(`Se guardó ${draft.name}`);
  };

  const importRows = (imported) => {
    setRows((current) => [...current, ...imported.map((row, index) =>
      ({ status: 'Activo', ...row, id: Date.now() + index }))]);
    setMessage(`Se importaron ${imported.length} filas`);
  };

  return <>
    <p>Modifica una celda. Cada fila conserva un borrador hasta Guardar o Cancelar. «Importar» acepta un CSV o Excel con columnas Nombre y Equipo.</p>
    <TableEdit columns={columns} rows={rows} caption="Editar personas"
      editMode="save" onSave={save} rowImport={{ onImport: importRows }} />
    <p aria-live="polite">{message}</p>
    <SchemaProducts />
  </>;
}
