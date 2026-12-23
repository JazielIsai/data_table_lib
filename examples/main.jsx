import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import BasicExample from './BasicExample.jsx';
import EditableExample from './EditableExample.jsx';
import RemoteExample from './RemoteExample.jsx';
import PhotoExample from './PhotoExample.jsx';
import ProductExample from './ProductExample.jsx';
import ViewsExample from './ViewsExample.jsx';
import ControlsExample from './ControlsExample.jsx';
import ThemesExample from './ThemesExample.jsx';
import ThumbnailsExample from './ThumbnailsExample.jsx';
import SwrExample from './SwrExample.jsx';
import RouterExample from './RouterExample.jsx';
import OrdersExample from './OrdersExample.jsx';
import '@isai_dev/data_table_lib/style.css';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <main>
      <p className="eyebrow">Data Table Lib</p>
      <h1>Ejemplos</h1>
      <p>Componentes independientes que importan el paquete como lo haría otra aplicación.</p>
      <section><h2>1. Catálogo de productos</h2><ProductExample /></section>
      <section><h2>2. Directorio de personas</h2><PhotoExample /></section>
      <section><h2>3. Panel de datos remotos</h2><RemoteExample /></section>
      <section><h2>4. Tabla local</h2><BasicExample /></section>
      <section><h2>5. Edición con validación</h2><EditableExample /></section>
      <section><h2>6. Vistas guardadas y compartibles</h2><ViewsExample /></section>
      <section><h2>7. Casillas, opciones y otros inputs</h2><ControlsExample /></section>
      <section><h2>8. Temas de shadcn/ui y Tailwind</h2><ThemesExample /></section>
      <section><h2>9. Miniaturas con Cloudinary</h2><ThumbnailsExample /></section>
      <section><h2>10. Datos remotos con SWR</h2><SwrExample /></section>
      <section><h2>11. Vista en la URL con React Router</h2><RouterExample /></section>
      <section><h2>12. Pedidos con totales y detalle</h2><OrdersExample /></section>
    </main>
  </StrictMode>
);
