# Importar filas Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** importación con vista previa. **Spec:** `docs/superpowers/specs/2026-12-18-import-rows-design.md`

## Global Constraints
- Sin dependencias de ejecución. Lector de Excel en `src/xlsx.js` (entrada `/xlsx`, `import()` bajo demanda).
- Textos en `locales.js` (es/en). Commits sin coautor.

## Review Focus
- CSV con `;`, comillas con saltos de línea y BOM (Excel en español).
- Excel real comprimido con cadenas compartidas y fechas con formato personalizado.
- Encabezados repetidos o vacíos en el archivo.
- Archivo sólo con encabezado, o más grande que `maxSize`.
- Esquema asíncrono mientras se cambia el emparejamiento: sólo cuenta el último.

### Task 1: lectores — `src/csvParse.js` `parseCsv(text) → string[][]`; `fromXlsx(blob) → Promise<unknown[][]>` en `src/xlsx.js`. Pruebas con nuestro propio `toXlsx`, un zip comprimido con `CompressionStream` y fechas.
### Task 2: `src/importRows.js` — `matchColumns(headers, columns)`, `convertRecord(record, mapping, columns, words)`, `validateRows(...)`; `checkSchema` se mueve a `src/schema.js`.
### Task 3: `src/ImportDialog.jsx`, botón en `TableToolbar.jsx`, estado en `TableBase.jsx`, CSS, etiquetas.
### Task 4: tipos, README, ejemplo en `EditableExample`, e2e que sube un CSV con `;`.
