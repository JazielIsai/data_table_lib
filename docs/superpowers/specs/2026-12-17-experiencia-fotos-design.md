# Experiencia de fotos — diseño corto

Fecha: 2026-12-17 · Estado: aprobado en conversación

**Intención.** Las fotos son lo que distingue a la librería. Hoy aparecen de golpe, en la galería `auto` las tarjetas saltan al cargar, el visor sólo recorre la página actual y no tiene teclado ni contador, y un catálogo grande en galería obliga a paginar.

## 1. Carga sin saltos
- `ImageCell` marca la foto con `dt-image-loading` mientras carga (fondo con brillo suave) y `dt-image-loaded` al cargar (fundido corto). Si ya estaba en caché al montar, no hay animación.
- En galería `auto`, si la foto trae `width`/`height` el navegador reserva la proporción; si no, `dt-image-loading` reserva una altura mínima.
- `prefers-reduced-motion` desactiva brillo y fundido.
- Sin envoltorios nuevos: el marcado de `img` y del botón no cambia.

## 2. Visor
- ← y → cambian de foto; Escape sigue cerrando.
- Contador "3 de 12" (`labels.imageCounter(current, total)`) con `aria-live="polite"`.
- Recorre todas las filas filtradas y ordenadas (`processedRows`), no sólo la página. La página de la tabla no cambia.
- La foto grande usa el mismo estado de carga; se precargan la anterior y la siguiente.
- El visor recuerda la fila abierta por referencia de objeto, así funciona aunque las filas no tengan `id`.

## 3. Galería virtualizada (opcional)
- `gallery.virtualization: true | { height = 640, overscan = 2, estimateRowHeight = 320 }`. Apagada por defecto; recomendada desde ~500 fotos.
- Se virtualizan filas de tarjetas: el número de columnas se lee de la cuadrícula real (`grid-template-columns`) con `ResizeObserver`. Las tarjetas fuera de vista no se dibujan; el espacio se reserva con relleno de la lista, así `ul > li` se mantiene.
- Cada `li` lleva `aria-setsize`/`aria-posinset`. La zona desplazable es enfocable con teclado.
- Vuelve al inicio al cambiar búsqueda, filtros, orden o página.
- Separada de la prop `virtualization` de la tabla para no cambiar galerías existentes.

**No cambia:** API existente, clases actuales, galería sin virtualizar.

**Pruebas:** unidad (estados de carga, caché, flechas, contador, navegación entre páginas, filas sin `id`, galería virtual acotada), navegador (galería virtual con 2 000 fotos acotada y sin violaciones de axe; visor con flechas).
