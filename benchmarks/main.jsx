import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Table, TableEdit } from '@isai_dev/data_table_lib';
import '@isai_dev/data_table_lib/style.css';

const query = new URLSearchParams(location.search);
const count = Math.max(1, Math.min(Number(query.get('rows')) || 1000, 10_000));
const paginated = query.get('paginated') === 'true';
const virtualized = query.get('virtualized') === 'true';
const searchable = query.get('searchable') === 'true';
const gallery = query.get('layout') === 'gallery';
const editable = query.get('edit') === 'true';
const Component = editable ? TableEdit : Table;
const photo = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="#8aa"/></svg>');
const rows = Array.from({ length: count }, (_, index) => ({
  id: index + 1, name: `Person ${index + 1}`,
  team: ['Design', 'Product', 'Engineering'][index % 3],
  score: index % 100,
  ...(gallery ? { photo: { src: photo, alt: `Photo of Person ${index + 1}`, width: 40, height: 30 } } : {})
}));
const columns = [...(gallery ? [{ field: 'photo', type: 'image', previewable: true }] : []),
  ...['name', 'team', 'score'].map((field) => ({ field, headerName: field,
    ...(editable ? { type: field === 'score' ? 'number' : 'text', onValueChange: () => {} } : {}) }))];
const started = performance.now();

function Benchmark() {
  useEffect(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.__DT_BENCHMARK = {
        rows: count, paginated, virtualized, elapsedMs: performance.now() - started,
        renderedRows: document.querySelectorAll('.dt-table tbody tr, .dt-gallery-item').length
      };
    }));
  }, []);
  return <Component rows={rows} columns={columns} locale="en"
    searchable={searchable}
    defaultLayout={gallery ? 'gallery' : 'table'}
    gallery={gallery ? { titleField: 'name', descriptionField: 'team', virtualization: virtualized } : undefined}
    paginationEnabled={paginated} virtualization={!gallery && virtualized}
    pagination={paginated ? { pageIndex: 0, pageSize: 50 } : undefined} />;
}

createRoot(document.getElementById('root')).render(<Benchmark />);
