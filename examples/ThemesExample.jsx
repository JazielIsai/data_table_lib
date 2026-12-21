import { useState } from 'react';
import { Table } from '@isai_dev/data_table_lib';
// En tu app sólo necesitas una línea, sin «?inline»:
//   import '@isai_dev/data_table_lib/themes/shadcn.css';
// Aquí se cargan como texto para poder cambiar de tema en vivo y sólo en esta tabla.
import shadcn from '@isai_dev/data_table_lib/themes/shadcn.css?inline';
import tailwind from '@isai_dev/data_table_lib/themes/tailwind.css?inline';
import './shadcn-colors.css';
import { initialPeople } from './data.js';

const themes = {
  default: { label: 'Por defecto', css: '' },
  shadcn: { label: 'shadcn/ui', css: shadcn },
  tailwind: { label: 'Tailwind', css: tailwind }
};
const schemes = { light: 'Claro', dark: 'Oscuro' };

const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true },
  { field: 'team', headerName: 'Equipo', filterable: true },
  { field: 'status', headerName: 'Estado' }
];

function Choices({ label, options, value, onChange }) {
  return <div className="dt-actions example-toggle-group" role="group" aria-label={label}>
    {Object.entries(options).map(([id, text]) => <button key={id} type="button" className="dt-button"
      aria-pressed={value === id} onClick={() => onChange(id)}>{text}</button>)}
  </div>;
}

export default function ThemesExample() {
  const [theme, setTheme] = useState('shadcn');
  const [scheme, setScheme] = useState('light');
  const [selected, setSelected] = useState([1]);

  return <>
    <p>Cambia de tema y de modo. Los temas leen los colores de tu shadcn/ui o tu Tailwind, así que la tabla sigue a tu diseño.</p>
    <Choices label="Tema" value={theme} onChange={setTheme}
      options={Object.fromEntries(Object.entries(themes).map(([id, item]) => [id, item.label]))} />
    <Choices label="Modo" options={schemes} value={scheme} onChange={setScheme} />
    <style>{`.theme-demo { ${themes[theme].css} }`}</style>
    <div className={`theme-demo shadcn-colors ${scheme}`}>
      <Table caption="Equipo con tema" columns={columns} rows={initialPeople.slice(0, 5)} colorScheme={scheme}
        searchable selectable selectedRowIds={selected} onSelectionChange={setSelected}
        actions={[{ label: 'Ver', iconName: 'view', variant: 'primary', onClick: () => {} },
          { label: 'Quitar', iconName: 'delete', variant: 'danger', onClick: () => {} }]} />
    </div>
  </>;
}
