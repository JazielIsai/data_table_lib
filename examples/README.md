# Ejemplos ejecutables

Desde la raíz del repositorio:

```bash
npm install
npm run examples
```

Abre [http://localhost:5173/examples/](http://localhost:5173/examples/). El script compila la librería antes de iniciar Vite; los ejemplos importan `@isai_dev/data_table_lib` y `@isai_dev/data_table_lib/style.css` mediante las entradas públicas del paquete.

| Archivo | Muestra |
| --- | --- |
| [ProductExample.jsx](./ProductExample.jsx) | Catálogo con imágenes, tabla o galería, precio, inventario y CSV. |
| [PhotoExample.jsx](./PhotoExample.jsx) | Directorio con retratos cuadrados, verticales y horizontales, selección, visor ampliado y acciones. |
| [RemoteExample.jsx](./RemoteExample.jsx) | Panel con estado controlado, paginación y exportación remota de todos los resultados filtrados. |
| [BasicExample.jsx](./BasicExample.jsx) | Búsqueda, filtro, ordenamiento, selección, paginación y acciones con datos locales. |
| [EditableExample.jsx](./EditableExample.jsx) | Borradores por fila, validación, guardar y cancelar. |
| [ViewsExample.jsx](./ViewsExample.jsx) | Vistas con nombre guardadas en el navegador y enlaces que reproducen búsqueda, filtros, columnas y presentación. |
| [ControlsExample.jsx](./ControlsExample.jsx) | Casillas, interruptores, opciones únicas y múltiples, y otros inputs en lectura y edición. |
| [ThemesExample.jsx](./ThemesExample.jsx) | Temas de shadcn/ui y Tailwind, en claro y oscuro. |
| [ThumbnailsExample.jsx](./ThumbnailsExample.jsx) | Copias reducidas de las fotos con `imageLoader`. Usa la cuenta pública de ejemplos de Cloudinary, así que necesita conexión. |
| [SwrExample.jsx](./SwrExample.jsx) | Datos remotos con la caché de SWR. |
| [RouterExample.jsx](./RouterExample.jsx) | Búsqueda, filtros y orden en la URL con React Router. |
| [OrdersExample.jsx](./OrdersExample.jsx) | Pedidos con totales al pie, detalle de productos y exportación a Excel. |

La consulta de `RemoteExample.jsx` y `SwrExample.jsx` está en `peopleApi.js` y usa datos locales y una breve espera para que puedas ejecutarla sin servidor. En una aplicación real, reemplaza `loadPeople` por una petición a tu API que devuelva `{ rows, total }`; conserva `manualSorting`, `manualFiltering`, `manualPagination` y los callbacks de estado. El [README principal](../README.md#datos-del-servidor) incluye un ejemplo con `fetch` y cancelación de peticiones.

Los doce componentes son independientes. Puedes copiar uno a tu aplicación, instalar el paquete y ajustar los datos, columnas y callbacks. La [página pública](https://jazielisai.github.io/data_table_lib/#demo) los muestra todos con una vista interactiva y un botón para copiar el código. El ejemplo de personas inicia en galería y permite ordenar, filtrar, seleccionar varias filas y volver a la tabla. Recuerda la presentación elegida en el navegador.
