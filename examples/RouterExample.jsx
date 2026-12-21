import { Link, MemoryRouter, useLocation, useNavigate, useSearchParams } from 'react-router';
import { Table, encodeView, withView } from '@isai_dev/data_table_lib';
import { initialPeople } from './data.js';

const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true },
  { field: 'team', headerName: 'Equipo', sortable: true, filterable: true },
  { field: 'status', headerName: 'Estado', filterable: true }
];

// Un enlace a una vista concreta, como el que pondrías en un menú o un correo.
const designTeam = `?${withView('', encodeView({ filters: { team: 'Diseño' }, sort: { field: 'name', direction: 'asc' } }))}`;

function TeamPage() {
  const [params, setParams] = useSearchParams();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  return <>
    <nav className="dt-actions example-toggle-group" aria-label="Enlaces de ejemplo">
      <button type="button" className="dt-button" onClick={() => navigate(-1)}>Atrás</button>
      <Link className="dt-button" to="/equipo">Todo el equipo</Link>
      <Link className="dt-button" to={{ pathname: '/equipo', search: designTeam }}>Sólo Diseño, A–Z</Link>
    </nav>
    <p className="example-url" aria-live="off">tu-app.com{pathname}{search}</p>
    <Table caption="Equipo con vista en la URL" columns={columns} rows={initialPeople.slice(0, 7)} searchable
      syncViewToUrl={{
        value: params.get('view'),
        onChange: (view) => setParams((current) => withView(current, view), { replace: true, preventScrollReset: true })
      }} />
  </>;
}

// MemoryRouter guarda la dirección en memoria para no cambiar la de esta página.
// En tu app, TeamPage va dentro de tu BrowserRouter o createBrowserRouter.
export default function RouterExample() {
  return <>
    <p>Busca, filtra u ordena y mira cómo cambia la dirección. Los enlaces abren la tabla con su vista, y «Atrás» la recupera.</p>
    <MemoryRouter initialEntries={['/equipo']}><TeamPage /></MemoryRouter>
  </>;
}
