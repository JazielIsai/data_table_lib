# Importar CSV y Excel con vista previa

## Por qué
Quien usa la tabla quiere cargar filas desde una hoja de cálculo. La app sigue siendo dueña de las
filas: la tabla lee, empareja, convierte y valida, y entrega sólo las filas válidas.

## Objetivos
- `rowImport={{ formats, onImport, schema, maxSize }}` en `Table` y `TableEdit` muestra «Importar».
- CSV: detecta `,`, `;` o tabulador; comillas estándar; quita BOM y el apóstrofo que nuestra
  exportación pone ante `= + - @`.
- Excel: primera hoja de un `.xlsx` (comprimido o no) con `DecompressionStream`; texto, números,
  booleanos y fechas (formatos de fecha integrados y personalizados, sistema 1904). Vive en `/xlsx`
  y se carga sólo al importar Excel.
- Diálogo: emparejamiento automático (sin mayúsculas ni acentos, por `headerName` o `field`) editable;
  vista previa convertida; filas con error marcadas con su mensaje; resumen; «Agregar N filas».
- Conversión por tipo: number/range, checkbox/switch (sí/no/x/1/0/true/false), date, datetime-local,
  time, select/radio (valor o etiqueta), checkbox-group (separado por `,` o `;`). Botones y archivos no
  se importan.
- Validación: `validate` de columna y `rowImport.schema` o, en `TableEdit`, `rowSchema` (Standard Schema).
- `onImport(rows, { fileName })` recibe sólo las válidas, convertidas; puede ser asíncrona; si falla,
  el diálogo muestra el error.
- `parseCsv(text)` y `fromXlsx(blob)` exportadas; 10 MB por defecto (`maxSize` en bytes).

## No objetivos
Varias hojas, actualizar filas existentes, `.xls` antiguo.

## Enfoques
1. **Diálogo integrado + funciones** (elegido). 2. Sólo funciones: cada app rehace lo difícil.
