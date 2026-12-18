# Imprimir / PDF — diseño

**Estado:** aprobado el 2026-12-18 (integración 6 de 11).

## Intención
Las personas que usan la tabla quieren una copia en papel o un PDF de lo que están viendo, sin que la app tenga que generar nada. El navegador ya sabe imprimir y guardar como PDF; la librería sólo arma un documento limpio con todas las filas.

## Qué se ve
- `csvExport.formats` acepta `'print'`: un botón «Imprimir / PDF» abre el diálogo de impresión del navegador.
- Se imprime un documento aparte, no la página: título (`csvExport.print.title`, si no el `caption`), fecha y número de filas, encabezados repetidos en cada hoja, filas que no se parten, miniaturas en columnas de imagen.
- Orientación horizontal sola con más de 6 columnas; `csvExport.print.orientation: 'portrait' | 'landscape'` la fuerza.
- Filas: las mismas que la exportación (`scope`, selección, `remote.fetchAll` en tablas remotas).
- Celdas: `renderCell` si existe; si no, texto legible: etiquetas de opciones, Sí/No, números y fechas con el idioma de la tabla.
- `onExport` con `format: 'print'`: si devuelve un Blob se descarga como `.pdf` (PDF hecho en el servidor); si devuelve un arreglo, se imprimen esas filas; si no devuelve nada, se imprimen las filas recibidas.
- `@media print` mínimo para la página: oculta barra, paginación, filtros y botones.

## Enfoques
1. **Iframe oculto + `print()` (elegido).** Sin dependencias, fuentes y emojis correctos, todas las filas. El contenido se monta con un portal de React en el documento del iframe, así `renderCell` funciona igual.
2. jsPDF + autotable: ~300 kB, problemas de acentos y fuentes, sin diálogo. Descartado.
3. Imprimir la página con CSS: con paginación o virtualización sólo salen las filas visibles. Descartado como solución principal; queda el CSS mínimo.

## Restricciones
- Sin dependencias nuevas; textos es/en.
- Las imágenes se esperan (con un límite de 5 s) antes de imprimir.
- El iframe se quita tras `afterprint` (o al desmontar la tabla).

## Queda al constructor
Estilos exactos del documento impreso y el límite de espera de imágenes.
