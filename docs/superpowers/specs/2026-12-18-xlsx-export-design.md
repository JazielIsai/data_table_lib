# Exportar a Excel

## Por qué
Sólo había CSV. `xlsx` (SheetJS) en npm está congelado en 0.18.5 con avisos; las versiones nuevas se
instalan desde su servidor. `exceljs` pesa 21 MB y trae dependencias con avisos.

## Objetivos
- `csvExport.formats: ['csv', 'xlsx']`: un botón por formato; sin `formats`, sólo CSV como antes.
- Escritor propio (zip «stored» + XML), sin dependencias, en la entrada `/xlsx` y cargado con `import()`
  sólo al exportar a Excel.
- Una hoja (`sheetName`, «Datos»), encabezado en negritas y fijo, anchos según contenido.
- Tipos: números, booleanos, `Date`; texto numérico en columnas `number`/`range`; `AAAA-MM-DD` y
  `AAAA-MM-DDTHH:mm` en columnas `date`/`datetime-local`. Lo demás, texto (nunca fórmula).
- `onExport` recibe `context.format`. La descarga pone la extensión del formato; un `filename`
  devuelto por `onExport` se respeta tal cual (antes se forzaba `.csv`).

## No objetivos
Compresión, varias hojas, estilos por columna.

## Enfoques
1. **Escritor propio** (elegido). 2. SheetJS en `onExport` con receta: instalación desde CDN.
3. `exceljs`: demasiado grande.

## Verificación
Pruebas leen el zip y el XML; localmente el archivo se abrió con openpyxl (tipos, fechas, negritas, panel fijo).
