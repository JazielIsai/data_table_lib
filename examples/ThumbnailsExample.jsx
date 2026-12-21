import { useState } from 'react';
import { Table } from '@isai_dev/data_table_lib';
import { cloudinaryLoader } from '@isai_dev/data_table_lib/images';

// «demo» es la cuenta pública de ejemplos de Cloudinary: usa aquí el nombre de la tuya.
// También hay imgixLoader, nextImageLoader y urlLoader para otros servicios.
const imageLoader = cloudinaryLoader({ cloudName: 'demo' });

const rows = [
  { id: 1, name: 'Flor', photo: { src: 'sample.jpg', alt: 'Flor con una abeja' } },
  { id: 2, name: 'Bicicleta', photo: { src: 'bike.jpg', alt: 'Persona sentada junto a una bicicleta roja' } },
  { id: 3, name: 'Perro', photo: { src: 'dog.jpg', alt: 'Perro corriendo por el césped' } }
];

const columns = [
  { field: 'photo', headerName: 'Foto', type: 'image', imageFit: 'cover', previewable: true, searchable: false },
  { field: 'name', headerName: 'Nombre', sortable: true }
];

// El ancho en píxeles que la tabla pide para cada tamaño, en pantallas normales.
const widths = { avatar: 42, thumbnail: 64, large: 96 };

export default function ThumbnailsExample() {
  const [view, setView] = useState('thumbnail');
  const width = widths[view];

  return <>
    <p>La tabla pide a tu servicio de imágenes una copia del tamaño justo, en vez de descargar la foto original. Cambia el tamaño o amplía una foto: pide otra copia.</p>
    <Table caption="Fotos desde Cloudinary" columns={columns} rows={rows} imageLoader={imageLoader}
      imageView={view} onImageViewChange={setView} allowImageViewChange />
    <p aria-live="polite">{width
      ? <>Copia de {width} px: <code>{imageLoader({ src: rows[0].photo.src, width })}</code></>
      : 'Fotos ocultas: no se descarga ninguna.'}</p>
  </>;
}
