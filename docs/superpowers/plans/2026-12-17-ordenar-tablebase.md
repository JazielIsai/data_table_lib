# Ordenar TableBase.jsx — plan

**Goal:** Dividir `src/TableBase.jsx` por tema sin cambiar comportamiento.

**Spec:** `docs/superpowers/specs/2026-12-17-ordenar-tablebase-design.md`

## Global Constraints

- Sin cambios en `src/index.d.ts`, `src/table.css`, `src/lib.js` ni en pruebas existentes.
- Commits sin línea de co-autor.
- Verificación de cada tarea: `npm test` en verde (unidad, tipos, accesibilidad). Al final también `npm run test:e2e`.

## Review Focus

1. Orden y número de llamadas a `on*Change` / `onViewChange` al aplicar una vista (batching de `viewBatch`).
2. `useVirtualizer` sigue recibiendo `getScrollElement` del mismo `scrollRef` y el scroll vuelve a 0 con los mismos disparadores.
3. Cierres obsoletos: `popstate` debe seguir usando la última `applyView` (ref).
4. El redimensionado por arrastre limpia sus oyentes al desmontar.
5. Los ids de error (`useId`) y `aria-describedby` no cambian de forma.

## Tareas (cada una: mover, `npm test`, commit)

1. `src/cells.jsx` ← `SelectionHeader`, `ActionButton`, `cellContent`.
2. `src/useRowEditing.js` ← `useRowEditing({ columns, saveMode, onSave, words })` → `{ drafts, validation, saving, saveErrors, fileVersions, updateEdit, clearDraft, saveRow }`.
3. `src/useCsvExport.js` ← `useCsvExport({ csvExport, words })` → `{ exporting, exportError, exportCsv(input) }` donde `input = { rows, columns, context }` ya calculados por `TableBase`.
4. `src/useVirtualRows.js` ← `useVirtualRows({ virtualization, layout, pageRows, getRowId, scrollRef, resetKey })` → `{ virtualEnabled, virtualHeight, renderedRows, topSpacer, bottomSpacer, measureElement }`.
5. `src/useColumnLayout.js` ← estado y acciones de columnas; recibe `seed`, `imageView`, `selectable`, `pinActions`, `hasActions`, `emitView`.
6. `src/useTableView.js` ← `useInitialView(...)` y `useViewActions(...)`.
7. `src/TableToolbar.jsx`, `src/TableGrid.jsx`, `src/TablePagination.jsx` ← render.
8. `npm test` + `npm run test:e2e`, revisión de toda la rama, PR.
