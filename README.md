# Data Table Lib

**Tablas React que también se convierten en galerías de fotos, con edición y preferencias listas para usar.**

[![Vista visual de Data Table Lib: los mismos datos como tabla y galería](https://jazielisai.github.io/data_table_lib/social-preview.png)](https://jazielisai.github.io/data_table_lib/#demo)

[Probar la demo](https://jazielisai.github.io/data_table_lib/#demo) · [Ver tres ejemplos completos](https://github.com/JazielIsai/data_table_lib/tree/main/examples) · [Release v2.0.0](https://github.com/JazielIsai/data_table_lib/releases/tag/v2.0.0) · [Instalar desde npm](https://www.npmjs.com/package/@isai_dev/data_table_lib)

```bash
npm install @isai_dev/data_table_lib
```

```jsx
import { Table } from '@isai_dev/data_table_lib';
import '@isai_dev/data_table_lib/style.css';
const rows = [{ id: 1, name: 'Ana', photo: { src: '/ana.jpg', alt: 'Ana' } }];
const columns = [{ field: 'photo', type: 'image' }, { field: 'name', headerName: 'Nombre' }];
export default function App() {
  return <Table rows={rows} columns={columns} allowLayoutChange
    gallery={{ imageField: 'photo', titleField: 'name' }} />;
}
```

Incluye `Table` y `TableEdit`, CSS independiente, tipos TypeScript y ejemplos con catálogo, directorio y datos remotos.

Creada por [Jaziel Isaí](https://isai-dev.com).

Licencia [MIT](./LICENSE). Puedes usar, modificar y distribuir la librería conservando el aviso de copyright y la licencia.

> La versión estable 2.0.0 está disponible con la etiqueta `latest` de npm. `next` conserva la última versión preliminar para quienes aún necesiten reproducirla.

Si ya usas v0.1.x, sigue la [guía de migración a v2](./docs/MIGRACION_V2.md).

## Instalar y ejecutar

Requiere React y React DOM 18 o 19 en la aplicación. Para desarrollar o compilar este repositorio se recomienda Node.js 22.12+ (también 24 o 26 LTS); [Vite 8 admite Node 20.19+ o 22.12+](https://vite.dev/guide/). La librería está publicada en npm como [`@isai_dev/data_table_lib`](https://www.npmjs.com/package/@isai_dev/data_table_lib).

En tu proyecto:

```bash
npm install @isai_dev/data_table_lib
```

Después importa los componentes y el CSS:

```jsx
import { Table, TableEdit } from '@isai_dev/data_table_lib';
import '@isai_dev/data_table_lib/style.css';
```

Para desarrollar este repositorio:

```bash
npm install
npm start                 # demo local
npm test                  # compila y ejecuta las pruebas
npm pack                  # crea el archivo instalable .tgz
```

También puedes instalar el archivo generado con `npm install /ruta/al/archivo.tgz` si necesitas probar una compilación local.

## Ejemplos ejecutables

`npm run examples` compila la librería y sirve [doce ejemplos independientes](https://github.com/JazielIsai/data_table_lib/tree/main/examples) en `http://localhost:5173/examples/`: catálogo de productos, directorio con fotos, panel de datos remotos, tabla local, edición con validación, vistas guardadas, controles de formulario, temas, miniaturas, SWR, vista en la URL con un router y pedidos con totales y detalle. Cada ejemplo importa las entradas públicas del paquete, igual que una aplicación consumidora. La página muestra el código fuente de esos mismos archivos junto a cada demo, para que el ejemplo visual y el código copiable coincidan.

## Storybook

El [Storybook público](https://jazielisai.github.io/data_table_lib/storybook/) reúne una historia por función: tabla, edición, fotos, datos remotos, vistas guardadas, importar y exportar, temas e idiomas. La barra superior cambia el idioma, el tema (por defecto, shadcn/ui o Tailwind) y claro u oscuro en cualquiera de ellas; abajo tienes las props para moverlas en vivo, el código y los avisos de accesibilidad.

En local, `npm run storybook` compila la librería y lo abre en `http://localhost:6006/`. Para agregar una historia, edita los archivos de [`stories/`](https://github.com/JazielIsai/data_table_lib/tree/main/stories); importan el paquete compilado, así que repite el comando después de cambiar `src/`. `npm run test:stories` abre todas en un navegador y falla si alguna lanza un error o tiene problemas de accesibilidad. Storybook sólo es una herramienta de desarrollo: no forma parte del paquete npm.

## Idiomas

La interfaz integrada usa español por defecto y `locale="en"` la muestra en inglés. Portugués de Brasil y francés están en una subruta, para que sólo los descargue quien los usa:

```jsx
import { pt, fr } from '@isai_dev/data_table_lib/locales';

<Table locale={pt} rows={rows} columns={columns} />
```

El idioma cubre todos los controles, estados y mensajes integrados, y también decide el orden alfabético, los números y fechas de la impresión y el atributo `lang` del contenedor, para que la tecnología de asistencia pronuncie bien los controles. Los textos de tus filas, encabezados, opciones y acciones siguen siendo responsabilidad de tu aplicación.

**Otro idioma.** Pasa tu propio objeto con un código BCP 47 y los textos que tengas; los que falten salen en inglés. En TypeScript, `TableLocale` y `TableLabels` describen la forma:

```jsx
const it = { code: 'it', labels: { save: 'Salva', cancel: 'Annulla', search: 'Cerca nella tabella' } };
<Table locale={it} ... />
```

**Cambiar textos sueltos.** `labels` reemplaza cualquier texto o función de formato del idioma elegido; los props de texto existentes, como `emptyMessage` y `saveLabel`, siguen teniendo prioridad cuando se proporcionan.

```jsx
<Table locale="en" rows={rows} columns={columns} searchable paginationEnabled
  labels={{ emptyMessage: 'No customers yet',
    range: (first, last, total) => `${first}–${last} of ${total} customers` }} />
```

## Fotos, galería y acciones

Usa `type: 'image'` para mostrar una URL o un objeto `{ src, alt }` en una columna. El desarrollador puede elegir la vista inicial: `avatar`, `thumbnail`, `large` o `hidden`. Con `allowImageViewChange`, quien usa la tabla puede cambiarla desde un selector. `imageView` y `onImageViewChange` permiten controlar la elección desde la aplicación; `defaultImageView` inicia el estado interno cuando no está controlado.

```jsx
const [imageView, setImageView] = useState('avatar');
const columns = [
  { field: 'photo', headerName: 'Foto', type: 'image', searchable: false,
    imageFit: 'cover', imageFallback: 'Sin foto', previewable: true },
  { field: 'name', headerName: 'Nombre', sortable: true, hideable: false },
  { field: 'team', headerName: 'Equipo', filterable: true }
];
const rows = [{ id: 1, name: 'Ana', team: 'Diseño', photo: {
  src: '/photos/ana-800.jpg', alt: 'Retrato de Ana',
  srcSet: '/photos/ana-400.jpg 400w, /photos/ana-800.jpg 800w',
  sizes: '(max-width: 640px) 90vw, 33vw', width: 800, height: 600 } }];

<Table columns={columns} rows={rows}
  defaultLayout="gallery" allowLayoutChange
  layoutPreferencesKey="mi-tabla-vista"
  gallery={{ imageField: 'photo', titleField: 'name',
    descriptionField: 'team' }}
  imageView={imageView} onImageViewChange={setImageView}
  allowImageViewChange searchable selectable
  bulkActions={[{ label: 'Ver selección',
    onClick: (loadedRows, ids) => showSelection(loadedRows, ids) }]}
  allowColumnCustomization columnPreferencesKey="mi-tabla-personas"
  actions={[{ label: 'Ver perfil', iconName: 'view', iconOnly: true,
    variant: 'primary', onClick: (row) => openProfile(row) }]}
/>;
```

Los valores de imagen sin URL o con error de carga muestran `imageFallback` (por defecto, “Sin foto”). Usa un `alt` descriptivo para fotos con significado; también puedes definir `imageAlt(value, row)`. `imageFit` acepta `cover` o `contain` e `imagePosition` ajusta el recorte. La búsqueda global omite columnas de imagen por defecto; `searchable: true` permite buscar por el texto alternativo. Si tienes imágenes de varios tamaños, pasa `srcSet` y `sizes` para que el navegador elija la adecuada; `width` y `height` proporcionan sus dimensiones originales y reservan su espacio antes de que carguen, así la galería no salta. Sin `srcSet`, la librería sigue usando `src` como antes. Mientras una foto carga se ve un fondo con brillo suave y después aparece con un fundido corto; las fotos que ya estaban en caché aparecen sin animación, y con “reducir movimiento” activado no hay animaciones.

`previewable: true` abre la foto en un diálogo modal. Los botones o las flechas ← y → recorren las fotos de todas las filas filtradas y ordenadas, no sólo de la página actual, y un contador anuncia la posición (“3 de 12”, personalizable con `labels.imageCounter(actual, total)`). La foto anterior y la siguiente se precargan. El diálogo se cierra con su botón o con Escape. Si necesitas tu propio visor, define `onImageClick(value, row)` en la columna; esa función sustituye al diálogo integrado. Sólo se amplían imágenes que tienen URL.

Cuando las imágenes son el contenido principal, `defaultLayout="gallery"` muestra tarjetas con una foto grande y texto breve, siguiendo la [recomendación de Apple para colecciones con muchas imágenes](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables). `allowLayoutChange` añade los botones **Tabla** y **Galería**. `layout` / `onLayoutChange` controlan la presentación desde la aplicación; `layoutPreferencesKey` guarda la elección en `localStorage` con una clave distinta de `columnPreferencesKey`.

`gallery.imageField` elige la columna de imagen; `titleField` y `descriptionField` eligen el texto. Si se omiten, se usa la primera columna de imagen y la primera columna de texto visible. Por defecto, `aspectRatio: 'auto'` respeta la proporción original de cada foto: imágenes horizontales, verticales y cuadradas se muestran completas en la misma galería. Si prefieres tarjetas uniformes, usa `landscape` (4:3), `square` (1:1) o `portrait` (3:4); estos formatos pueden recortar la imagen según `imageFit`. `cardSize` acepta `comfortable` o `compact`. `renderDetails(row, rowIndex)` añade contenido personalizado debajo del texto. Para catálogos grandes (a partir de unas 500 fotos), `virtualization: true` dibuja sólo las tarjetas cercanas a la zona visible dentro de un área desplazable; acepta también `{ height, estimateRowHeight, overscan }` (por defecto 640, 320 y 2). Las columnas siguen adaptándose al ancho, cada tarjeta indica su posición en la lista a los lectores de pantalla y el área vuelve al inicio al buscar, filtrar, ordenar o cambiar de página. La galería permite ordenar columnas `sortable` y filtrar columnas `filterable`, además de usar búsqueda, paginación, selección, acciones y visor de fotos. **Sin ordenar** llama `onSortChange(null)` cuando el orden es controlado. El tamaño de avatar o miniatura y la personalización de columnas sólo afectan a la tabla. `TableEdit` sigue usando la tabla para conservar los controles de edición.

El [directorio interactivo](https://jazielisai.github.io/data_table_lib/#demo) mezcla retratos cuadrados, verticales y horizontales. Sus imágenes incluyen `width` y `height` originales para reservar espacio antes de que carguen. Cuando dispongas de variantes del mismo archivo, añade `srcSet` y `sizes` para que el navegador elija la resolución adecuada.

### Subir fotos arrastrando (TableEdit)

En `TableEdit`, una columna `type: 'image'` con `upload` acepta que le arrastren una imagen, o que la elijan con «Subir foto» / «Cambiar foto». La foto se ve al instante, mientras sube, y el valor que devuelves entra a la fila como cualquier otra edición.

```jsx
{ field: 'foto', headerName: 'Foto', type: 'image', removable: true, maxSize: 8 * 1024 * 1024,
  upload: async (file, { row, onProgress, signal }) => {
    const { url } = await api.subirFoto(row.id, file, { onProgress, signal });
    return url; // o { src, width, height, alt }
  } }
```

- **Progreso y cancelación:** si llamas a `onProgress(0..1)` aparece una barra; «Cancelar» aborta `signal`. Si la promesa falla, la celda muestra el mensaje y «Reintentar» con el mismo archivo.
- **Dónde entra el valor:** en modo inmediato llega a `onValueChange(value, row)` (o a `onChange({ target: { value } }, row)`); con `editMode="save"` va al borrador, pasa por `validate` y `rowSchema`, y «Guardar» espera («Subiendo foto…») mientras haya subidas en esa fila. «Cancelar» de la fila también detiene sus subidas.
- **Límites:** `accept` (por defecto `image/*`) y `maxSize` en bytes se revisan antes de subir. `removable` muestra «Quitar foto», que pone `null`.
- **Ayudas** en `@isai_dev/data_table_lib/images`, con progreso real por `XMLHttpRequest`:
  - `cloudinaryUpload({ cloudName, uploadPreset, folder, tags })` sube sin firma con un *upload preset* y devuelve `{ src, width, height }`. Con `publicIds: true` devuelve el id público, ideal junto a `cloudinaryLoader` de la misma cuenta.
  - `xhrUpload({ url, method, fieldName, headers, fields, body, parse })` sirve para tu servidor (envía un formulario con el campo `file`) o para una URL firmada de S3: `xhrUpload({ url: (file, row) => pedirUrlFirmada(file), method: 'PUT', body: (file) => file, parse: () => urlPublica })`. Sin `parse`, toma `url`, `secure_url`, `location` o `src` del JSON, o el texto de la respuesta.

### Miniaturas con Cloudinary, Imgix o Next

Con `imageLoader` la tabla pide a tu servicio de imágenes copias del tamaño justo y arma `srcSet` y `sizes` por ti: 42, 64 o 96 px (con su versión 2x) según `imageView`, varios anchos para las tarjetas de la galería y hasta 1520 px en el visor. El navegador descarga sólo lo que necesita en vez de la foto original.

```jsx
import { cloudinaryLoader } from '@isai_dev/data_table_lib/images';

<Table columns={columns} rows={rows} imageLoader={cloudinaryLoader({ cloudName: 'mi-cuenta' })} />
```

| Cargador | Qué hace |
| --- | --- |
| `cloudinaryLoader({ cloudName, transformations })` | `f_auto,q_auto,c_limit,w_…`. Las rutas relativas son ids públicos; las URL absolutas pasan por `fetch`. |
| `imgixLoader({ domain, params })` | `auto=format&fit=max&w=…`. Las rutas relativas van a tu dominio de imgix. |
| `nextImageLoader({ path, quality, sizes })` | Usa el optimizador `/_next/image` de tu app Next, sin el componente `next/image`. Redondea al ancho permitido más cercano por encima. Las fotos de otros dominios deben estar en `images.remotePatterns`. |
| `urlLoader('https://…/width={width}/{src}')` | Cualquier CDN con parámetros de ancho (Cloudflare Images, ImageKit, Bunny…). |

Un cargador es una función `({ src, width, quality }) => url`, la misma forma que el `loader` de `next/image`, así que puedes pasar el tuyo. `imageLoader` también va en cada columna y gana sobre el de la tabla; `imageLoader: null` lo apaga en esa columna. Las fotos que ya traen `srcSet` se respetan, y las URL `data:` o `blob:` no se transforman. La impresión usa también la copia pequeña.

`bulkActions` muestra una barra cuando hay filas seleccionadas, en tabla o galería. Cada acción recibe `(loadedRows, selectedIds, event)`: `selectedIds` contiene toda la selección, incluso IDs de otras páginas; `loadedRows` contiene sólo las filas presentes en `rows`. El botón **Limpiar selección** borra la selección mediante `onSelectionChange` si está controlada.

`allowColumnCustomization` muestra un panel para ocultar y mover columnas con teclado o ratón. `hideable: false` y `reorderable: false` bloquean esos cambios para una columna; `hidden: true` la oculta siempre. El panel impide ocultar la última columna visible. `columnPreferencesKey` guarda el orden y la visibilidad en `localStorage` del navegador; usa una clave única por tabla. Si no pasas la clave, la elección sólo dura mientras la tabla está montada. La aplicación también puede controlar el estado con `columnOrder` / `onColumnOrderChange` y `columnVisibility` / `onColumnVisibilityChange`; `defaultColumnOrder` y `defaultColumnVisibility` definen los valores iniciales no controlados. Las columnas nuevas se añaden al final del orden guardado. La búsqueda global omite las columnas ocultas por el usuario.

Las acciones admiten `iconName`: `view`, `edit`, `delete`, `download`, `more`, `check` y `close`. También puedes pasar tu propio componente con `icon`. `iconOnly` oculta el texto visualmente, pero conserva el nombre accesible tomado de `label` o `ariaLabel`. `variant` acepta `default`, `primary` o `danger`; `iconPosition` acepta `start` o `end`. Los iconos integrados son SVG y no requieren una dependencia adicional.

## Vistas guardadas y compartibles

Quien usa la tabla puede guardar su configuración actual (búsqueda, filtros, orden, columnas visibles, orden y ancho de columnas, tabla o galería y vista de fotos) con un nombre, y compartirla con un enlace. No necesitas backend.

```jsx
<Table columns={columns} rows={rows} searchable sortable allowColumnCustomization
  allowLayoutChange viewsKey="catalogo-vistas" shareableViews />
```

- `viewsKey` muestra el menú «Vistas» para guardar, aplicar y eliminar vistas con nombre. Se guardan en `localStorage` bajo esa clave.
- `shareableViews` añade «Copiar enlace» y aplica la vista del enlace cuando la tabla se monta. El enlace solo cambia el parámetro `?view=` y conserva la ruta, los demás parámetros y el hash. Usa `shareableViews={{ param: 'v' }}` si hay dos tablas en la misma página.
- `syncViewToUrl` mantiene la vista en la dirección mientras se usa la tabla, con `history.replaceState` y sin añadir entradas al historial. Está apagado por defecto: si tu aplicación usa un router (React Router, Next), pásale la URL con `{ value, onChange }` como se explica abajo. Cuando la vista vuelve a su estado inicial, el parámetro desaparece de la URL; ir atrás o adelante en el historial aplica la vista de esa entrada, y saltar a un `#ancla` no deshace cambios recientes.

#### Con un router

Si usas un router, deja que él maneje la URL: pasa `syncViewToUrl={{ value, onChange }}`. La tabla lee la vista de `value`, pide escribirla con `onChange` 300 ms después del último cambio (`null` quita el parámetro) y aplica la vista cuando `value` cambia desde fuera, por ejemplo al ir atrás. En este modo no toca `window.history`. `withView(params, view)` devuelve los parámetros con la vista puesta o quitada y el resto intacto.

```jsx
// React Router 6.4 o superior
import { useSearchParams } from 'react-router';
import { Table, withView } from '@isai_dev/data_table_lib';

const [params, setParams] = useSearchParams();
<Table columns={columns} rows={rows} syncViewToUrl={{
  value: params.get('view'),
  onChange: (view) => setParams((prev) => withView(prev, view), { replace: true, preventScrollReset: true })
}} />
```

```jsx
// Next.js con Pages Router
const router = useRouter();
<Table columns={columns} rows={rows} syncViewToUrl={{
  value: typeof router.query.view === 'string' ? router.query.view : null,
  onChange: (view) => {
    const { view: _old, ...query } = router.query;
    router.replace({ query: view ? { ...query, view } : query }, undefined, { shallow: true, scroll: false });
  }
}} />
```

- **Next.js con App Router (14.1 o superior):** usa `syncViewToUrl` sin más. Next sincroniza `history.replaceState` con `useSearchParams`, y `router.replace` volvería a pedir los componentes del servidor en cada cambio.
- **TanStack Router y otros:** el mismo `{ value, onChange }` con su lectura y su navegación con `replace`.
- `shareableViews` también lee el enlace desde `value` al montar.

El enlace solo lleva el estado, no las filas. Con `manualFiltering`, `manualSorting` o `manualPagination`, al aplicar una vista la tabla llama `onSearchChange`, `onFiltersChange` y `onSortChange` para que pidas los datos de nuevo. La paginación y la selección no forman parte de la vista; al aplicar una vista, la tabla vuelve a la primera página con una sola llamada a `onPaginationChange`. Si la tabla no puede mostrar galería, el enlace no incluye la presentación.

Precedencia al montar: el enlace compartido gana sobre todo. `defaultView` sólo rellena lo que quien usa la tabla no ha guardado: si ya existen preferencias en `columnPreferencesKey` o `layoutPreferencesKey`, se respetan. Con `view` controlada, `onViewChange` recibe al montar la vista del enlace para que la aplicación la adopte. Un valor controlado sin su callback (por ejemplo `sort` sin `onSortChange`) no cambia ni se reporta en `onViewChange`.

Una vista que no coincide con las columnas actuales se ajusta sola: se ignoran las columnas desconocidas, las nuevas aparecen al final y nunca se ocultan columnas con `hideable: false`. Un enlace inválido o de otra versión se ignora.

Si una prop individual está controlada (`sort`, `search`, `columnOrder`…), tiene prioridad sobre la vista; si además no tiene callback, aplicar una vista no la cambia.

Para guardar vistas en tu servidor, controla la vista y usa las funciones de codificación:

```jsx
import { Table, encodeView, decodeView } from '@isai_dev/data_table_lib';

const [view, setView] = useState(() => decodeView(savedText) ?? {});
<Table columns={columns} rows={rows} view={view}
  onViewChange={(next) => { setView(next); saveToServer(encodeView(next)); }} />
```

| Prop | Tipo | Uso |
| --- | --- | --- |
| `viewsKey` | `string` | Clave de `localStorage` para las vistas con nombre; muestra el menú «Vistas». |
| `shareableViews` | `boolean \| { param?: string }` | «Copiar enlace» y lectura del enlace al montar. |
| `syncViewToUrl` | `boolean \| { value, onChange }` | Refleja la vista en la URL en vivo; con un router, pasa el objeto. |
| `view`, `onViewChange` | `TableView`, función | Vista controlada; `onViewChange` recibe la vista completa. |
| `defaultView` | `TableView` | Vista inicial no controlada; no pisa preferencias guardadas. |

## Página de presentación

`npm run site` abre la página de presentación local. `npm run build:site` genera el sitio estático en `site-dist/`, separado de `dist/` para no incluirlo en el paquete npm. El workflow [Publish site](./.github/workflows/pages.yml) le añade Storybook y publica esa salida en GitHub Pages al cambiar el sitio, la librería o la documentación en `main`. La [documentación en la página](https://jazielisai.github.io/data_table_lib/?page=docs#instalar-y-ejecutar) muestra el README principal, el README de ejemplos y la guía de publicación directamente desde sus archivos Markdown. Tiene búsqueda, navegación lateral y presenta una sección a la vez. Los enlaces a subsecciones como `#casillas-y-opciones` abren la sección correspondiente. La configuración de Pages del repositorio debe usar **GitHub Actions** como fuente de publicación.

Consulta la [guía de publicación](./docs/PUBLICACION.md) para activar Pages y entender la diferencia entre Releases, GitHub Packages y npmjs.com.

## Tabla con datos locales

Activa sólo las funciones que necesites. Las operaciones locales se aplican en este orden: **filtrar → ordenar → paginar**.

```jsx
const columns = [
  { field: 'name', headerName: 'Nombre', sortable: true, filterable: true },
  { field: 'email', headerName: 'Correo' },
  { field: 'internalId', hidden: true }
];
const rows = [
  { id: 1, name: 'Ana', email: 'ana@example.com', internalId: 'A1' },
  { id: 2, name: 'Luis', email: 'luis@example.com', internalId: 'B2' }
];

<Table
  caption="Personas"
  columns={columns}
  rows={rows}
  searchable
  paginationEnabled
  selectable
  actions={[{ label: 'Ver', onClick: (row) => console.log(row) }]}
/>;
```

`sortable` en la tabla habilita todas las columnas; `sortable: true` en una columna habilita sólo esa columna. `sortable: false` la excluye aunque la tabla lo tenga activo. `filterable: true` añade un filtro de texto a la columna; `filter` añade un filtro por tipo (ver [Filtros por tipo](#filtros-por-tipo)). La búsqueda global revisa las columnas visibles, salvo las que declaran `searchable: false`.

Para selección controlada:

```jsx
const [selectedIds, setSelectedIds] = useState([]);
<Table
  columns={columns}
  rows={rows}
  selectable
  selectedRowIds={selectedIds}
  onSelectionChange={(ids, loadedRows) => setSelectedIds(ids)}
/>;
```

La casilla del encabezado selecciona o deselecciona **la página visible**. Los IDs seleccionados de otras páginas permanecen. `loadedRows` contiene únicamente las filas seleccionadas presentes en `rows`; para acciones entre páginas remotas, usa `ids`.

## Filtros por tipo

Un filtro de texto busca lo escrito dentro de la celda: `10` encuentra 10, 100 y 310. Para números, fechas y valores fijos, pide un filtro por tipo con `filter`:

```jsx
const columns = [
  { field: 'amount', headerName: 'Importe', filter: 'range' },        // mín. y máx.
  { field: 'date', headerName: 'Fecha', filter: 'dateRange' },        // desde y hasta
  { field: 'status', headerName: 'Estado', filter: 'options',         // lista con casillas
    options: [{ value: 'paid', label: 'Pagado' }, { value: 'pending', label: 'Pendiente' }] }
];
```

| `filter` | Control | Valor en `filters` | Pasa la fila cuando |
| --- | --- | --- | --- |
| *(sin)* con `filterable` | texto | `'ana'` | la celda contiene el texto, como siempre |
| `'range'` | dos números | `{ min: 100, max: 500 }` | `100 <= valor <= 500` |
| `'dateRange'` | dos fechas | `{ min: '2026-12-01', max: '2026-12-15' }` | el día de la celda está entre ambas |
| `'options'` | lista con casillas | `['paid', 'pending']` | el valor de la celda está en la lista |

- `filter` ya implica `filterable`. Sin `filter`, la columna sigue con su filtro de texto y nada cambia.
- Los extremos cuentan. Si falta uno, sólo se aplica el otro. Un filtro vacío no filtra y desaparece de `filters`.
- Rangos de números: una celda vacía o que no es número no pasa mientras haya un extremo.
- Fechas: vale un `Date` o un texto ISO (`'2026-12-15'` o `'2026-12-15T10:30'`); se compara el día completo.
- Opciones: usa `options` de la columna. En columnas `checkbox` y `switch` son Sí / No; si no hay `options`, la lista muestra los valores distintos de las filas. Si la celda es un arreglo (`checkbox-group`), pasa cuando alguno de sus valores está elegido.
- Cada filtro activo tiene un botón **×** para limpiarlo. La galería muestra los mismos controles.
- `filterFn(value, filter, row)` sigue mandando si la defines, y recibe el valor nuevo.
- Las vistas guardadas, los enlaces compartidos y los totales del pie siguen a estos filtros.

**Con datos del servidor**, `loadRows`, `useQueryRows`, `useSwrRows` y `onFiltersChange` reciben esos valores tal cual. Mientras alguien escribe un rango de números la tabla espera 300 ms antes de consultar, como con la búsqueda; las fechas y las opciones consultan al momento. Declara `options` en la columna: sin ellas la lista sólo conoce la página cargada. Una forma de enviarlos en la URL:

```js
loadRows={async ({ search, filters, sort, pageIndex, pageSize }, { signal }) => {
  const params = new URLSearchParams({ search, page: pageIndex + 1, size: pageSize });
  const { amount, date, status } = filters;
  if (amount?.min != null) params.set('amount_min', amount.min);
  if (amount?.max != null) params.set('amount_max', amount.max);
  if (date?.min) params.set('date_from', date.min);
  if (date?.max) params.set('date_to', date.max);
  for (const value of status ?? []) params.append('status', value);
  const response = await fetch(`/api/orders?${params}`, { signal });
  return response.json(); // { rows, total }
}}
```

En TypeScript, `FilterValue` describe cada valor y `Filters` el objeto completo.

## Totales y detalle de filas

`total` en una columna añade una fila fija al pie con la suma, el promedio, el conteo, el mínimo o el máximo de **todas las filas filtradas**, de todas las páginas. Sigue a la búsqueda y a los filtros.

```jsx
const money = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const columns = [
  { field: 'customer', headerName: 'Cliente' },
  { field: 'items', headerName: 'Artículos', total: 'sum' },
  { field: 'amount', headerName: 'Importe', total: 'sum', formatTotal: (value) => money.format(value ?? 0) }
];

<Table columns={columns} rows={orders} searchable paginationEnabled
  renderDetail={(order) => <OrderLines order={order} />} />
```

| Prop | Dónde | Uso |
| --- | --- | --- |
| `total` | columna | `'sum'`, `'avg'`, `'count'`, `'min'`, `'max'` o `(values, rows) => valor`. Suma, promedio, mínimo y máximo usan números (también textos como `"12.5"`) e ignoran vacíos y texto; `count` cuenta las celdas con valor. |
| `formatTotal` | columna | `(value) => ReactNode`. Por defecto, números en el idioma de la tabla. |
| `totals` | tabla | Totales por campo calculados por tu API. Ganan sobre el cálculo local y sirven aunque la columna no tenga `total`. |
| `totalLabel` | tabla | Texto de la primera columna sin total. Por defecto «Total · 24 filas». |
| `renderDetail` | tabla | `(row, rowIndex) => ReactNode`. Añade una flecha al inicio de cada fila; el detalle se abre debajo, a todo el ancho. |
| `canExpand` | tabla | `(row) => boolean`. Las filas sin detalle no tienen flecha. |
| `expandedRowIds`, `defaultExpandedRowIds`, `onExpandedChange` | tabla | Filas abiertas, controladas o no. |

**Con datos del servidor.** Si sólo filtras u ordenas en el servidor (`manualFiltering`, `manualSorting`), la tabla tiene todas las filas y suma sola. Con `manualPagination`, `loadRows`, `useQueryRows` o `useSwrRows` sólo tiene una página, así que no inventa un total: devuelve `totals` en la respuesta de tu API (`{ rows, total, totals: { amount: 18420.5 } }`) o pásalo con la prop `totals`. Mientras falte, la celda queda vacía y la consola avisa una vez.

**Exportar.** Excel e impresión terminan con una fila de totales calculada sobre las filas que salen: todo lo filtrado, la página o la selección. En Excel los totales son números; `formatTotal` se usa en pantalla y al imprimir. El CSV no lleva totales, para que puedas volver a importarlo. `csvExport.onExport` recibe `totals` en su contexto.

**El detalle** se monta sólo al abrirlo, así que puede cargar sus propios datos. Pueden abrirse varios a la vez y siguen abiertos al cambiar de página. Funciona con virtualización y con las flechas del teclado, que saltan el detalle. No aparece en la galería, al imprimir ni en las exportaciones. Como en la selección, da un `id` a cada fila: sin él, la tabla usa la posición en la página.

## Datos del servidor

La forma más simple es `loadRows`: una función que recibe la búsqueda, los filtros, el orden y la página, y devuelve `{ rows, total }`.

```jsx
<Table
  columns={[{ field: 'name', headerName: 'Nombre', sortable: true, filterable: true }]}
  searchable
  refreshKey={version}
  loadRows={async ({ search, filters, sort, pageIndex, pageSize }, { signal }) => {
    const params = new URLSearchParams({ page: String(pageIndex + 1), pageSize: String(pageSize),
      search, name: filters.name ?? '', sortField: sort?.field ?? '', sortDirection: sort?.direction ?? '' });
    const response = await fetch(`/api/people?${params}`, { signal });
    if (!response.ok) throw new Error('No se pudieron cargar las personas');
    return response.json(); // { rows, total }
  }}
/>
```

Con `loadRows` la tabla activa la paginación y deja la búsqueda, los filtros y el orden al servidor. Mientras alguien escribe en la búsqueda espera 300 ms antes de consultar; cualquier otro cambio consulta al momento. Cada consulta nueva cancela la anterior mediante `signal` y descarta respuestas que lleguen tarde. La primera carga muestra el mensaje de carga; las siguientes mantienen las filas visibles, atenuadas y con `aria-busy`. Si `loadRows` falla, aparece el mensaje del error con un botón **Reintentar** (`labels.retry`). Cambia `refreshKey` para volver a consultar, por ejemplo después de crear o borrar algo; en `TableEdit`, un `onSave` correcto vuelve a consultar la página. Con `csvExport` y sin `onExport`, el alcance `filtered` pide todas las filas filtradas a `loadRows`. Las vistas guardadas y los enlaces compartidos llegan directamente a la consulta. Si además pasas `rows`, se ignora.

### Con TanStack Query o SWR

Si tu aplicación ya usa [TanStack Query](https://tanstack.com/query) o [SWR](https://swr.vercel.app), la tabla puede usar su caché: volver a una página ya vista es instantáneo, los datos se refrescan en segundo plano y una edición guardada en otra parte de la app refresca la tabla. Cada adaptador vive en su propia ruta y la librería sólo se carga si la importas.

```jsx
import { useQueryRows } from '@isai_dev/data_table_lib/query';

function Productos() {
  const table = useQueryRows({ queryKey: ['productos'], queryFn: fetchProductos, pageSize: 20,
    queryOptions: { staleTime: 30_000 } });
  return <Table columns={columns} {...table} searchable />;
}

// Después de guardar en otra parte de la app:
queryClient.invalidateQueries({ queryKey: ['productos'] });
```

```jsx
import { useSwrRows } from '@isai_dev/data_table_lib/swr';

const table = useSwrRows({ key: 'productos', fetcher: fetchProductos });
// Para refrescar: mutate((key) => Array.isArray(key) && key[0] === 'productos');
```

`queryFn` y `fetcher` tienen la misma forma que `loadRows`: reciben `{ search, filters, sort, pageIndex, pageSize }` y `{ signal }`, y devuelven `{ rows, total }`. La clave de caché es tu clave seguida de esa consulta. Mientras llega una página nueva sigue visible la anterior, atenuada y con `aria-busy`; la búsqueda espera 300 ms al escribir, y si la consulta falla aparece **Reintentar**. Opciones iniciales: `pageSize`, `search`, `filters` y `sort`; `queryOptions` y `swrOptions` pasan opciones extra a la librería. SWR no cancela peticiones, así que su `signal` nunca se activa. Para exportar todas las filas filtradas a CSV usa `csvExport.onExport`, que recibe la búsqueda, los filtros y el orden actuales.

Instala la librería que uses: `npm install @tanstack/react-query` (versión 5 o superior) o `npm install swr` (versión 2 o superior).

Si prefieres manejar tú el estado, puedes controlar `sort`, `search`, `filters` y `pagination` desde React. Las opciones `manualSorting`, `manualFiltering` y `manualPagination` evitan que la librería vuelva a procesar filas que ya preparó el servidor. Usa `rowCount` para el total remoto.

```jsx
function RemotePeople() {
  const [rows, setRows] = useState([]);
  const [rowCount, setRowCount] = useState(0);
  const [sort, setSort] = useState(null);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({});
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 10 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({
      page: String(pagination.pageIndex + 1),
      pageSize: String(pagination.pageSize),
      search,
      name: filters.name ?? '',
      sortField: sort?.field ?? '',
      sortDirection: sort?.direction ?? ''
    });
    setLoading(true);
    setError('');
    fetch(`/api/people?${params}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('No se pudieron cargar las personas');
        return response.json();
      })
      .then((data) => { setRows(data.rows); setRowCount(data.total); })
      .catch((cause) => { if (cause.name !== 'AbortError') setError(cause.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [pagination, sort, search, filters]);

  return <Table
    columns={[{ field: 'name', headerName: 'Nombre', sortable: true, filterable: true }]}
    rows={rows}
    rowCount={rowCount}
    loading={loading}
    error={error}
    searchable
    paginationEnabled
    manualSorting
    manualFiltering
    manualPagination
    sort={sort}
    onSortChange={setSort}
    search={search}
    onSearchChange={setSearch}
    filters={filters}
    onFiltersChange={setFilters}
    pagination={pagination}
    onPaginationChange={setPagination}
  />;
}
```

Los callbacks de búsqueda, filtros u ordenamiento solicitan volver a la primera página. Cuando `pagination` es controlada, proporciona `onPaginationChange` para aplicar ese cambio.

## Edición

`TableEdit` tiene dos modos:

- `editMode="immediate"` (predeterminado): cada columna editable llama a `onChange(event, row)`; la aplicación actualiza `rows`. Conserva el comportamiento original.
- `editMode="save"`: la tabla mantiene un borrador por fila; muestra **Guardar** y **Cancelar** tras un cambio. `validate(value, draftRow)` devuelve un mensaje de error o un valor vacío. `onSave(draft, originalRow)` puede ser asíncrono. La aplicación debe actualizar `rows` al guardar.

### Validar con Zod, Valibot o ArkType

En `editMode="save"`, `rowSchema` valida la fila completa con cualquier esquema compatible con [Standard Schema](https://standardschema.dev): Zod 3.24 o superior, Valibot 1.0 o superior y ArkType 2. No hace falta instalar nada más en la tabla.

```jsx
import { z } from 'zod';

const schema = z.object({
  name: z.string().trim().min(2, 'Escribe al menos dos caracteres'),
  price: z.coerce.number().positive('El precio debe ser mayor que 0'),
  offer: z.coerce.number().min(0)
}).refine((row) => row.offer < row.price, { path: ['offer'], message: 'La oferta debe ser menor que el precio' });

<TableEdit columns={columns} rows={rows} editMode="save" rowSchema={schema} onSave={save} />
```

- Al editar, la tabla valida la fila y muestra el mensaje en cada campo que ya tocaste. Al pulsar **Guardar**, muestra todos los errores y no llama a `onSave`.
- Un error se coloca en la celda que indica su `path`. Si no tiene `path`, apunta a un campo que no es columna o la columna está oculta, aparece como aviso de la fila al guardar.
- `onSave` recibe el borrador con los valores que devuelve el esquema: con `z.coerce.number()`, `price` llega como número. Los campos que el esquema no describe, como `id`, se conservan.
- Los esquemas asíncronos funcionan; al editar sólo cuenta la respuesta más reciente. Si el esquema lanza un error, la fila no se guarda y el mensaje aparece como aviso.
- `validate` por columna sigue funcionando; si los dos fallan en el mismo campo, se muestra el de la columna.

En `TableEdit` el teclado funciona como en una hoja de cálculo: **↑** y **↓** van a la misma columna en la fila anterior o siguiente, y **←** y **→** pasan a la celda editable vecina (en campos de texto, cuando el cursor ya está al inicio o al final). En `editMode="save"`, **Ctrl/⌘ + Enter** guarda la fila y **Escape** descarta su borrador. Los campos que ya usan las flechas (número, rango, fecha y hora, opciones de radio, listas y áreas de texto) las conservan; Tab sigue funcionando igual. Con virtualización, la tabla se desplaza hasta la fila de destino. Una ayuda oculta explica las teclas a los lectores de pantalla (`labels.cellNavigationHint`). Desactívalo con `cellNavigation={false}`; en `Table` puedes activarlo con `cellNavigation`.

```jsx
function PeopleEditor() {
  const [rows, setRows] = useState([{ id: 1, name: 'Ana', role: 'admin' }]);
  const columns = [
    {
      field: 'name', headerName: 'Nombre', type: 'text',
      validate: (value) => String(value ?? '').trim()
        ? null : 'El nombre es obligatorio'
    },
    {
      field: 'role', headerName: 'Rol', type: 'select',
      options: [
        { value: 'admin', label: 'Administrador' },
        { value: 'viewer', label: 'Lector' }
      ]
    }
  ];
  const save = async (draft, original) => {
    // También puedes enviar draft a tu API aquí.
    setRows((current) => current.map((row) =>
      row.id === original.id ? draft : row));
  };
  return <TableEdit columns={columns} rows={rows}
    editMode="save" onSave={save} />;
}
```

Los tipos de celda incluyen `text`, `search`, `email`, `tel`, `url`, `password`, `textarea`, `date`, `time`, `datetime-local`, `number`, `range`, `color`, `file`, `select` y `button`. Para inputs de texto usa `placeholder` y `maxLength`; `textarea` admite `rows`; `number` y `range` admiten `min`, `max` y `step`; `file` admite `accept` y `multiple`. Los valores de inputs numéricos llegan como cadenas; conviértelos en tu callback si tu modelo necesita números. Para archivos, usa `event.target.files` en modo inmediato; en modo guardar, el borrador contiene el primer `File` o `null`, o un array de archivos con `multiple: true`. El input de archivo se limpia al cancelar o guardar.

### Casillas y opciones

`checkbox` y `switch` representan valores booleanos. `radio` selecciona una opción y `checkbox-group` guarda varias en un array. Ambos grupos usan `options: [{ value, label }]`. Funcionan como controles deshabilitados en `Table` y como controles editables en `TableEdit`. Si una columna de `TableEdit` debe permanecer fija, usa `editable: false`. Los botones de `type: 'button'` pueden usarse en ambas tablas con `onClick(event, row)`.

```jsx
const columns = [
  { field: 'approved', headerName: 'Aprobado', type: 'checkbox' },
  { field: 'alerts', headerName: 'Avisos', type: 'switch' },
  { field: 'role', headerName: 'Rol', type: 'radio',
    options: [{ value: 'reader', label: 'Lector' },
      { value: 'editor', label: 'Editor' }] },
  { field: 'channels', headerName: 'Canales', type: 'checkbox-group',
    options: [{ value: 'email', label: 'Correo' },
      { value: 'app', label: 'App' }] },
  { field: 'notes', headerName: 'Notas', type: 'textarea', rows: 3 }
];

<TableEdit columns={columns} rows={rows} editMode="save"
  onSave={(draft, original) => saveRow(draft, original)} />;
```

En modo inmediato, define `onValueChange(value, row, event)` en la columna y actualiza `rows` desde tu aplicación. Recibe un booleano para `checkbox`/`switch`, el valor de la opción para `radio`, un array para `checkbox-group` y una cadena para los inputs de texto y numéricos. `onValueChange` tiene prioridad sobre `onChange(event, row)`; este último conserva la API anterior. En modo guardar, `onSave` recibe el borrador completo y puedes validar cada campo con `validate(value, draftRow)`. La [demo de inputs](https://jazielisai.github.io/data_table_lib/#demo) permite alternar entre **Ver** y **Editar**.

`renderCell(value, row, rowIndex)` personaliza el contenido y tiene prioridad sobre `type`. Si implementas edición con `renderCell`, el control y sus cambios quedan a cargo de tu renderizador.

## Referencia de props

### Muchas filas con virtualización

```jsx
<Table
  rows={rows}
  columns={columns}
  getRowId={(row) => row.id}
  virtualization={{ height: 600, estimateRowHeight: 64, overscan: 6 }}
/>
```

La virtualización mantiene en el DOM sólo las filas visibles y mide las alturas reales; sirve para tablas grandes sin paginación o con páginas amplias. Usa identificadores estables para conservar selección y edición al desplazarte. Funciona también en `TableEdit`. Cuando cambian la búsqueda, los filtros, el orden o la página, la tabla vuelve al inicio de la zona desplazable. En la vista galería usa `gallery.virtualization`. La búsqueda, el ordenamiento y la exportación siguen trabajando sobre todas las filas cargadas. Si el conjunto es demasiado grande para cargarse en el navegador, usa paginación y operaciones remotas. Ejecuta `npm run benchmark:render` para comparar renderizado completo, paginado y virtualizado en tu equipo.

Los enlaces de vistas compartidas y las vistas guardadas rechazan datos malformados o excesivamente grandes antes de procesarlos. Como en cualquier aplicación React, valida también en el servidor los cambios realizados por edición y los permisos de acciones; los controles visuales no sustituyen esa validación.

| Prop | Tipo | Uso |
| --- | --- | --- |
| `columns` | `TableColumn[]` | Definición y orden de columnas. `field` debe ser único. |
| `rows` | `Row[]` | Filas recibidas de la aplicación. |
| `getRowId` | `(row, index) => string \| number` | ID estable; por defecto `row.id` y luego índice. |
| `caption` | `ReactNode` | Título semántico de la tabla. |
| `actions` | `TableAction[]` | Botones por fila; `onClick(row, event)`. |
| `bulkActions` | `TableBulkAction[]` | Acciones de la selección; `onClick(loadedRows, selectedIds, event)`. |
| `searchable`, `search`, `onSearchChange` | `boolean`, `string`, función | Búsqueda global opcional/controlada. |
| `sortable`, `sort`, `onSortChange` | `boolean`, `{field, direction}`, función | Ordenamiento opcional/controlado. |
| `filters`, `onFiltersChange` | objeto, función | Filtros de columnas controlados. |
| `paginationEnabled`, `pagination`, `onPaginationChange` | `boolean`, `{pageIndex, pageSize}`, función | Paginación opcional/controlada; `pageIndex` empieza en 0. |
| `virtualization` | `boolean` o `{ height?, estimateRowHeight?, overscan? }` | Monta sólo las filas visibles de la tabla. Valor inicial: `false`; altura de 560 px, estimación de 56 px y cinco filas extra por lado. |
| `manualSorting`, `manualFiltering`, `manualPagination`, `rowCount` | booleanos, número | Operaciones delegadas al servidor. |
| `selectable`, `selectedRowIds`, `onSelectionChange` | `boolean`, IDs, función | Selección opcional/controlada. |
| `defaultImageView`, `imageView`, `onImageViewChange` | vista, vista, función | Vista de fotos inicial o controlada. |
| `allowImageViewChange` | `boolean` | Muestra el selector de vista a quien usa la tabla. |
| `loadRows`, `refreshKey` | función, cualquier valor | Carga cada página desde tu API con cancelación, espera al escribir y reintento. |
| `defaultLayout`, `layout`, `onLayoutChange` | `'table' \| 'gallery'`, vista, función | Presentación inicial o controlada de `Table`. |
| `allowLayoutChange`, `layoutPreferencesKey` | `boolean`, `string` | Permite alternar vistas y recordar la elección. |
| `gallery` | `TableGalleryOptions` | Campos, proporción, tamaño y contenido adicional de las tarjetas. |
| `allowColumnCustomization` | `boolean` | Muestra el panel para ocultar y mover columnas. |
| `defaultColumnOrder`, `columnOrder`, `onColumnOrderChange` | `string[]`, `string[]`, función | Orden inicial o controlado de los campos. |
| `defaultColumnVisibility`, `columnVisibility`, `onColumnVisibilityChange` | objeto, objeto, función | Visibilidad inicial o controlada por campo; `false` oculta. |
| `columnPreferencesKey` | `string` | Guarda preferencias de columnas en `localStorage`. |
| `resizableColumns`, `columnWidths`, `defaultColumnWidths`, `onColumnWidthsChange` | booleano, mapa de anchos, mapa, función | Ajuste del ancho con puntero o flechas. `columnWidths` permite controlarlo desde la aplicación; la clave de preferencias guarda los anchos locales. |
| `pinActions` | `boolean` | Mantiene la columna de acciones pegada al borde derecho durante el desplazamiento horizontal. |
| `colorScheme` | `'auto'`, `'light'` o `'dark'` | Modo de color. `auto` sigue al sistema y a `.dark`/`.light` en un ancestro. |
| `classNames` | objeto | Clases extra para `root`, `toolbar`, `table`, `headerCell`, `row`, `cell` y `pagination` (texto o función). |
| `imageLoader` | función | Arma `srcSet` de las fotos con Cloudinary, Imgix, Next u otro CDN. |
| `csvExport` | objeto | Muestra «Exportar CSV». Configura `filename`, `scope` (`filtered`, `page` o `selected`), `formats` (`csv`, `xlsx`, `print`), `sheetName`, `print` y opcionalmente `onExport(rows, context)`. |
| `loading`, `error`, `onRetry`, `refreshing` | `boolean`, `ReactNode`, función, `boolean` | Estado de carga y aviso de error. `onRetry` añade **Reintentar** junto al error; `refreshing` atenúa las filas visibles mientras llegan datos nuevos. |
| `emptyMessage`, `loadingMessage` | `ReactNode` | Textos de estado. |
| `className` | `string` | Clase adicional del contenedor. |

`TableEdit` también acepta `editMode`, `onSave`, `onCancel`, `saveLabel` y `cancelLabel`. Los textos de controles pueden adaptarse con `searchPlaceholder`, `actionsHeader`, `previousLabel`, `nextLabel` y `labels`:

```jsx
<Table labels={{
  search: 'Search table',
  filter: (header) => `Filter ${header}`,
  filterPlaceholder: 'Filter…',
  selectPage: 'Select page',
  selectRow: (id) => `Select row ${id}`,
  rowsPerPage: 'Rows per page',
  selectOption: 'Choose an option'
}} />
```

Cada columna acepta `field`, `headerName`, `hidden`, `hideable`, `reorderable`, `sortable`, `filterable`, `filter`, `searchable`, `sortFn`, `filterFn`, `type`, `editable`, `options`, `placeholder`, `min`, `max`, `step`, `maxLength`, `rows`, `accept`, `multiple`, `renderCell`, `validate`, `onChange`, `onValueChange`, `onClick`, `label`, `icon`, `ariaLabel` y `style`. Para `type: 'image'`, también acepta `imageAlt`, `imageFit`, `imagePosition`, `imageFallback`, `previewable` y `onImageClick`. Cada acción acepta `id`, `label`, `icon`, `iconName`, `iconOnly`, `iconPosition`, `variant`, `ariaLabel`, `className`, `style`, `disabled` y `onClick`. Si sólo muestra un icono, proporciona un `label` de texto o `ariaLabel`.

Los nombres anteriores `getColumns`, `getRows`, `getButtons` y `onCaption` siguen disponibles. En `TableEdit`, `getButtons` conserva `onClick(event, row)`; el prop nuevo `actions` usa `onClick(row, event)`. Si pasas ambas versiones, prevalece el nombre nuevo.

### Anchos y exportación

Activa `resizableColumns` para arrastrar el separador del encabezado. También se puede enfocar y ajustar con las flechas izquierda y derecha (Mayús cambia 25 px). Cada columna admite `width`, `minWidth`, `maxWidth` y `resizable: false`. `columnPreferencesKey` conserva los anchos en el navegador; usa `columnWidths` y `onColumnWidthsChange` si tu aplicación administra ese estado. Puedes cambiar la etiqueta con `labels.resizeColumn`.

Usa `pinned: 'left'` o `pinned: 'right'` en una columna para mantenerla visible al desplazarse horizontalmente. `pinActions` fija las acciones a la derecha. Las columnas fijadas se agrupan en sus bordes; el panel de columnas sólo permite reordenarlas dentro de su grupo. Es recomendable definir `width` en esas columnas para que el desplazamiento sea predecible.

```jsx
<Table columns={columns} rows={rows} resizableColumns
  columnPreferencesKey="pedidos-columnas"
  csvExport={{ filename: 'pedidos', scope: 'filtered', formats: ['csv', 'xlsx'] }} />
```

El CSV integrado contiene las columnas visibles, omite botones y protege los valores que una hoja de cálculo podría interpretar como fórmulas. `filtered` exporta las filas cargadas tras búsqueda, filtros y ordenamiento; `page` exporta sólo la página actual; `selected` exporta las filas cargadas que estén seleccionadas. Con operaciones delegadas al servidor, estos alcances sólo cubren las filas cargadas. Usa `onExport(rows, context)` para solicitar al servidor un archivo completo; el callback sustituye la descarga integrada. Puede devolver un `Blob` o `{ blob, filename }` para que la librería lo descargue automáticamente. Mientras espera, el botón muestra progreso y bloquea una segunda solicitud; si falla, se muestra un aviso. También puedes devolver `void` y gestionar la descarga desde tu aplicación. `toCsv(rows, columns)` está disponible como utilidad pública para construir el archivo.

Con `formats: ['csv', 'xlsx']` aparecen «Exportar CSV» y «Exportar Excel» (`labels.exportXlsx`). El archivo de Excel no necesita dependencias: un escritor pequeño se descarga sólo al exportar, así que el paquete principal no crece. Tiene una hoja (`sheetName`, por defecto «Datos») con el encabezado en negritas y fijo, y el ancho de cada columna según su contenido. Los números, booleanos y valores `Date` conservan su tipo; en columnas `type: 'number'` el texto numérico pasa a número, y en columnas `date` o `datetime-local` los textos `AAAA-MM-DD` y `AAAA-MM-DDTHH:mm` pasan a fechas de Excel. El resto es texto, que Excel nunca evalúa como fórmula. El archivo va sin comprimir. `filename` puede ir sin extensión: cada formato añade la suya y reemplaza `.csv` o `.xlsx`. `onExport` recibe `context.format`; si devuelve `{ blob, filename }`, ese nombre se usa tal cual. Fuera de la tabla, `toXlsx(rows, columns, { sheetName })` de `@isai_dev/data_table_lib/xlsx` devuelve un `Blob`.

### Imprimir o guardar como PDF

Con `'print'` en `formats` aparece «Imprimir / PDF» (`labels.exportPrint`). Abre el diálogo de impresión del navegador, donde también se puede elegir «Guardar como PDF». No se imprime la página, sino un documento aparte, así que la paginación y la virtualización no importan: salen todas las filas del alcance (`scope`) y, en tablas remotas, todas las que devuelve el servidor.

```jsx
<Table columns={columns} rows={rows} caption="Pedidos"
  csvExport={{ formats: ['csv', 'xlsx', 'print'], print: { title: 'Pedidos de diciembre' } }} />
```

- **Título:** `print.title` o, si no hay, el `caption` de texto. Debajo van el número de filas y la fecha.
- **Hojas:** A4, horizontal sola con más de 6 columnas (`print.orientation: 'portrait' | 'landscape'` la fuerza), encabezados repetidos en cada hoja y filas que no se parten.
- **Celdas:** se usa `renderCell` si la columna lo tiene; si no, texto legible: la etiqueta de cada opción, Sí/No, y números y fechas con el idioma de la tabla. Las columnas de imagen salen como miniaturas; se espera a que carguen (hasta 5 s) antes de imprimir.
- **`onExport`:** recibe `context.format === 'print'`. Si devuelve un arreglo, se imprimen esas filas; si devuelve un `Blob` (por ejemplo un PDF hecho en tu servidor), se descarga como `.pdf`; si no devuelve nada, se imprimen las filas que recibió.
- Al imprimir la página entera con Ctrl+P, la barra, los filtros, la paginación y los botones se ocultan.

## Importar CSV o Excel

`rowImport` añade «Importar» a `Table` y `TableEdit`. Quien usa la tabla elige un archivo `.csv` o `.xlsx`, revisa una vista previa y confirma; tu aplicación recibe sólo las filas válidas, ya convertidas, y decide cómo guardarlas.

```jsx
<TableEdit columns={columns} rows={rows} editMode="save" rowSchema={schema}
  rowImport={{ onImport: async (nuevas) => {
    await api.crear(nuevas);
    setRows((actuales) => [...actuales, ...nuevas]);
  } }} />
```

- **Columnas:** cada columna del archivo se empareja sola con una de la tabla por `headerName` o `field`, sin importar mayúsculas ni acentos. En el diálogo puedes cambiar el emparejamiento o elegir «No importar». Las columnas de botón y de archivo no se importan.
- **Conversión:** `number` y `range` aceptan `1234.5`, `1.234,5` o `12,5`; `checkbox` y `switch` aceptan sí/no, x, 1/0 o true/false; `date` acepta `AAAA-MM-DD` y `DD/MM/AAAA`; `select` y `radio` aceptan el valor o la etiqueta de la opción; `checkbox-group` separa con `,` o `;`.
- **Validación:** se aplican `validate` de cada columna y `rowImport.schema`. En `TableEdit`, si no hay `schema`, se usa `rowSchema` (Zod, Valibot o ArkType). Las filas con error aparecen marcadas con su mensaje y se omiten al agregar.
- **CSV:** detecta coma, punto y coma (Excel en español) o tabulador, entiende comillas y saltos de línea dentro de ellas, y quita el apóstrofo que la exportación pone ante `=`, `+`, `-` o `@`, así que exportar e importar es un viaje redondo.
- **Excel:** lee la primera hoja de un `.xlsx`, con texto, números, booleanos y fechas (incluidos formatos personalizados y el calendario de 1904). El lector se descarga sólo al importar y usa `DecompressionStream`, disponible en los navegadores actuales.
- **Límites y errores:** `maxSize` en bytes (10 MB por defecto) y `formats: ['csv']` para aceptar sólo CSV. Si `onImport` lanza un error, el diálogo sigue abierto y lo muestra.

Para armar tu propia interfaz, `parseCsv(text)` devuelve filas de texto y `fromXlsx(file)` de `@isai_dev/data_table_lib/xlsx` devuelve filas con sus tipos.

## Temas, Tailwind y shadcn/ui

Toda la apariencia sale de variables CSS en `.dt-container`, así que la tabla se adapta a tu app sin compilar nada.

**Con shadcn/ui o Tailwind**, importa un tema después del CSS base:

```js
import '@isai_dev/data_table_lib/style.css';
import '@isai_dev/data_table_lib/themes/shadcn.css';    // shadcn con Tailwind v4 (colores oklch)
// import '@isai_dev/data_table_lib/themes/shadcn-v3.css'; // shadcn con Tailwind v3 (variables HSL)
// import '@isai_dev/data_table_lib/themes/tailwind.css';  // Tailwind v4 sin shadcn (zinc y blue)
```

- **shadcn:** la tabla usa tus `--card`, `--foreground`, `--muted`, `--border`, `--primary`, `--ring`, `--destructive`, `--radius` y `--font-sans`. Si cambias de tema de shadcn, la tabla cambia con él, y el modo oscuro sigue la clase `.dark` como el resto de tu app.
- **Tailwind:** usa tus variables del tema (`--color-zinc-*`, `--color-blue-600`, `--color-red-*`, `--radius-lg`, `--font-sans`) y, si alguna no existe, los valores por defecto de Tailwind.

**Modo oscuro.** Por defecto (`colorScheme="auto"`) la tabla sigue el sistema, pero obedece a `.dark` o `[data-theme="dark"]` en cualquier elemento de arriba, y a `.light` o `[data-theme="light"]` para quedarse en claro; así funciona con `next-themes`. `colorScheme="light"` o `"dark"` la fija.

**Variables.** Redefínelas en `.dt-container` (o en una clase tuya) para ajustar cualquier cosa:

| Variable | Para qué |
| --- | --- |
| `--dt-surface`, `--dt-surface-hover` | Fondo y fondo al pasar o en grupos |
| `--dt-text`, `--dt-secondary` | Texto y texto secundario |
| `--dt-separator` | Bordes y líneas |
| `--dt-accent`, `--dt-on-accent` | Botón principal, selección, casillas y su texto encima |
| `--dt-focus` | Anillo de foco (por defecto, el acento) |
| `--dt-danger`, `--dt-danger-text`, `--dt-danger-surface` | Errores de campos, acciones peligrosas y avisos |
| `--dt-radius` | Radio base; controles, paneles y diálogos se ajustan solos |
| `--dt-font`, `--dt-font-size` | Familia y tamaño de letra |
| `--dt-shadow`, `--dt-shadow-raised`, `--dt-shadow-dialog`, `--dt-backdrop`, `--dt-backdrop-photo` | Sombras y fondo de diálogos |

Los colores por defecto usan `light-dark()`, así que una regla tuya puede dar ambos: `--dt-accent: light-dark(#7c3aed, #a78bfa)`. Los navegadores sin `light-dark()` reciben los colores de siempre.

**Clases de Tailwind en partes de la tabla** con `classNames`:

```jsx
<Table classNames={{
  root: 'shadow-sm', toolbar: 'gap-3', table: 'text-sm', pagination: 'border-t',
  headerCell: (column) => column.field === 'precio' ? 'text-right' : undefined,
  row: (row) => row.estado === 'Inactivo' ? 'opacity-60' : undefined,
  cell: (row, column) => column.field === 'precio' && row.precio > 1000 ? 'font-semibold' : undefined
}} ... />
```

Para botones, controles y otras piezas, usa sus clases estables (`.dt-button`, `.dt-control`, `.dt-primary`, `.dt-gallery-card`…) desde tu CSS (`.dt-button { @apply rounded-full; }`) o con variantes en `classNames.root` (`'[&_.dt-button]:rounded-full'`).

## Diseño, accesibilidad y desarrollo

El estilo usa tipografía del sistema, separadores discretos, modo oscuro y foco visible. Sigue principios de las [Human Interface Guidelines para listas y tablas](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [color](https://developer.apple.com/design/human-interface-guidelines/color) y [accesibilidad](https://developer.apple.com/design/human-interface-guidelines/accessibility). Es una implementación web inspirada en esas pautas, no un componente oficial de Apple.

Los encabezados anuncian el estado de ordenamiento con `aria-sort`; controles y errores tienen etiquetas; la carga y los cambios de página se anuncian. Los botones, inputs y casillas funcionan con teclado. En pantallas estrechas, la tabla se desplaza horizontalmente. Usa IDs estables para que selección y borradores sobrevivan al ordenamiento y la paginación.

El CSS sólo usa clases `.dt-*` y variables `--dt-*` (ver «Temas, Tailwind y shadcn/ui»). `npm run build` genera ESM, CommonJS, tipos y CSS en `dist/`. React es una dependencia par y no se incluye en el paquete.

La matriz de CI ejecuta pruebas con React 18 y 19 sobre Node 22, 24 y 26. Las dependencias de desarrollo se fijan a versiones exactas en `package-lock.json`; el paquete publicado sólo exige React y React DOM como dependencias par.

Instala el navegador de pruebas una vez con `npx playwright install chromium`. `npm run test:e2e` abre los ejemplos y comprueba la galería, el visor de fotos, la edición y problemas de accesibilidad detectables con axe. `npm run benchmark:render` mide el renderizado de 1 000 y 5 000 filas con y sin paginación; usa el resultado para decidir si tu aplicación necesita delegar datos al servidor o mostrar menos filas por página. Si ya tienes Chrome, puedes ejecutar ambos comandos con `PLAYWRIGHT_CHANNEL=chrome` sin descargar Chromium.
