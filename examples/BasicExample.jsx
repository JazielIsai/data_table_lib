import { useState } from 'react';
import { Table } from '@isai_dev/data_table_lib';
import { pt, fr } from '@isai_dev/data_table_lib/locales';
import { initialPeople } from './data.js';

const languages = { es: 'es', en: 'en', pt, fr };

const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true, filterable: true, width: 190 },
  { field: 'team', headerName: 'Equipo', sortable: true },
  { field: 'status', headerName: 'Estado', pinned: 'right', width: 130 }
];

export default function BasicExample() {
  const [selectedIds, setSelectedIds] = useState([]);
  const [lastOpened, setLastOpened] = useState('');
  const [language, setLanguage] = useState('es');

  return <>
    <p>Busca, filtra, ordena y selecciona filas. La paginación se hace en el navegador.</p>
    <p><label>Idioma de los controles{' '}
      <select value={language} onChange={(event) => setLanguage(event.target.value)}>
        <option value="es">Español</option>
        <option value="en">English</option>
        <option value="pt">Português</option>
        <option value="fr">Français</option>
      </select>
    </label></p>
    <Table locale={languages[language]} columns={columns} rows={initialPeople} caption="Personas" searchable
      paginationEnabled selectable selectedRowIds={selectedIds}
      resizableColumns pinActions columnPreferencesKey="demo-personas-columnas"
      csvExport={{ filename: 'personas', scope: 'filtered', formats: ['csv', 'xlsx', 'print'] }}
      onSelectionChange={setSelectedIds}
      actions={[{ label: 'Ver', onClick: (row) => setLastOpened(row.name) }]} />
    <p aria-live="polite">Seleccionadas: {selectedIds.length}
      {lastOpened && ` · Última fila abierta: ${lastOpened}`}</p>
  </>;
}
