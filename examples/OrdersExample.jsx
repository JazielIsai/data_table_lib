import { Table } from '@isai_dev/data_table_lib';

const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const day = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' });

// Each order carries its lines; the table adds up the amount and the number of items.
const orders = [
  [1042, 'Ana García', 'Enviado', [['Silla ergonómica', 2, 2450], ['Lámpara de escritorio', 1, 680]]],
  [1043, 'Luis Torres', 'Pendiente', [['Monitor 27"', 1, 5200]]],
  [1044, 'Marta Ruiz', 'Entregado', [['Teclado', 1, 890], ['Ratón', 1, 420], ['Alfombrilla', 2, 150]]],
  [1045, 'Diego Pérez', 'Enviado', [['Escritorio elevable', 1, 7800]]],
  [1046, 'Sofía León', 'Pendiente', [['Auriculares', 1, 1650], ['Soporte para portátil', 1, 540]]],
  [1047, 'Ana García', 'Entregado', [['Cuaderno', 5, 85]]],
  [1048, 'Pablo Díaz', 'Cancelado', [['Silla ergonómica', 1, 2450]]],
  [1049, 'Elena Mora', 'Enviado', [['Webcam', 1, 1290], ['Micrófono', 1, 1890]]],
  [1050, 'Luis Torres', 'Entregado', [['Cable HDMI', 3, 160]]],
  [1051, 'Marta Ruiz', 'Pendiente', [['Lámpara de escritorio', 2, 680]]],
  [1052, 'Diego Pérez', 'Entregado', [['Regleta', 2, 310], ['Organizador de cables', 1, 240]]],
  [1053, 'Sofía León', 'Enviado', [['Monitor 24"', 2, 3400]]]
].map(([id, customer, status, lines], index) => {
  const items = lines.map(([product, quantity, price]) => ({ product, quantity, price }));
  // One order a day, from December 1st.
  const date = `2026-12-${String(index + 1).padStart(2, '0')}`;
  return { id, customer, date, status, items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    amount: items.reduce((sum, item) => sum + item.quantity * item.price, 0) };
});

const columns = [
  { field: 'id', headerName: 'Pedido', sortable: true, width: 100 },
  { field: 'customer', headerName: 'Cliente', sortable: true },
  { field: 'date', headerName: 'Fecha', sortable: true, filter: 'dateRange', width: 150,
    renderCell: (value) => day.format(new Date(`${value}T00:00`)) },
  { field: 'status', headerName: 'Estado', filter: 'options',
    options: ['Pendiente', 'Enviado', 'Entregado', 'Cancelado'].map((value) => ({ value, label: value })) },
  { field: 'count', headerName: 'Artículos', total: 'sum', width: 120 },
  { field: 'amount', headerName: 'Importe', sortable: true, total: 'sum', filter: 'range', width: 170,
    renderCell: (value) => money.format(value), formatTotal: (value) => money.format(value ?? 0) }
];

function OrderLines({ order }) {
  return <table className="order-lines">
    <caption>Productos del pedido {order.id}</caption>
    <thead><tr><th scope="col">Producto</th><th scope="col">Cantidad</th><th scope="col">Precio</th></tr></thead>
    <tbody>{order.items.map((item) => <tr key={item.product}>
      <td>{item.product}</td><td>{item.quantity}</td><td>{money.format(item.price)}</td>
    </tr>)}</tbody>
  </table>;
}

export default function OrdersExample() {
  return <>
    <p>Filtra por importe, fecha o estado: el pie suma todos los pedidos que coinciden, de todas las páginas. Abre un pedido para ver sus productos.</p>
    <Table caption="Pedidos" columns={columns} rows={orders} searchable paginationEnabled
      totalLabel={(count) => `Total · ${count} ${count === 1 ? 'pedido' : 'pedidos'}`}
      renderDetail={(order) => <OrderLines order={order} />}
      csvExport={{ formats: ['xlsx', 'print'], filename: 'pedidos' }} />
  </>;
}
