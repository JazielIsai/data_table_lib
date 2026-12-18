import ana from '../examples/assets/ana.jpg';
import luis from '../examples/assets/luis.jpg';
import marta from '../examples/assets/marta.jpg';
import sofia from '../examples/assets/sofia-portrait.jpg';
import diego from '../examples/assets/diego-landscape.jpg';

export { initialPeople as people } from '../examples/data.js';

export const peopleColumns = [
  { field: 'name', headerName: 'Nombre', sortable: true, filterable: true, width: 190 },
  { field: 'team', headerName: 'Equipo', sortable: true, filterable: true },
  { field: 'status', headerName: 'Estado' }
];

export const team = [
  { id: 1, name: 'Ana García', team: 'Diseño', photo: { src: ana, alt: 'Retrato de Ana García', width: 512, height: 512 } },
  { id: 2, name: 'Luis Torres', team: 'Desarrollo', photo: { src: luis, alt: 'Retrato de Luis Torres', width: 512, height: 512 } },
  { id: 3, name: 'Marta Ruiz', team: 'Producto', photo: { src: marta, alt: 'Retrato de Marta Ruiz', width: 512, height: 512 } },
  { id: 4, name: 'Sofía Vega', team: 'Investigación', photo: { src: sofia, alt: 'Retrato de Sofía Vega', width: 1024, height: 1536 } },
  { id: 5, name: 'Diego Ríos', team: 'Ingeniería', photo: { src: diego, alt: 'Retrato de Diego Ríos', width: 1536, height: 1024 } },
  { id: 6, name: 'Elena Gil', team: 'Diseño', photo: null }
];

export const teamColumns = [
  { field: 'photo', headerName: 'Foto', type: 'image', searchable: false, imageFit: 'cover', previewable: true },
  { field: 'name', headerName: 'Nombre', sortable: true, hideable: false },
  { field: 'team', headerName: 'Equipo', filterable: true }
];

export const products = [
  { id: 1, name: 'Lámpara', price: 45, offer: 39, active: true },
  { id: 2, name: 'Silla', price: 120, offer: 99, active: true },
  { id: 3, name: 'Escritorio', price: 340, offer: 310, active: false }
];

/** A pretend API: waits, then searches, filters, sorts and cuts the page. */
export async function loadPeople({ search, filters, sort, pageIndex, pageSize }, { signal } = {}) {
  const { initialPeople } = await import('../examples/data.js');
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (signal?.aborted) throw new DOMException('Cancelada', 'AbortError');
  const has = (value, text = '') => value.toLocaleLowerCase().includes(text.toLocaleLowerCase());
  let rows = initialPeople.filter((row) => has(`${row.name} ${row.team} ${row.status}`, search)
    && Object.entries(filters).every(([field, text]) => has(row[field], text)));
  if (sort) rows = [...rows].sort((a, b) => a[sort.field].localeCompare(b[sort.field], 'es') * (sort.direction === 'desc' ? -1 : 1));
  return { rows: rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize), total: rows.length };
}
