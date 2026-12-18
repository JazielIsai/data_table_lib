# rowSchema Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** `rowSchema` en `TableEdit` con Standard Schema. **Spec:** `docs/superpowers/specs/2026-12-18-row-schema-design.md`

## Global Constraints
- Sin dependencias de ejecución; Zod y Valibot sólo como devDependencies para pruebas.
- Interfaz usada: `schema['~standard'].validate(value)` → `{ value } | { issues: { message, path? }[] }` o una promesa de eso; un segmento de `path` puede ser `{ key }`.

## Review Focus
- Respuesta asíncrona vieja que llega después de una nueva: no debe pisar los errores.
- El esquema lanza una excepción: aviso de fila, no se guarda, la tabla sigue usable.
- Cancelar limpia errores del esquema y campos tocados.
- Error en una columna oculta: aparece como aviso de fila al guardar.
- `z.object` quita campos desconocidos: `onSave` aún recibe `id`.

### Task 1: validación con esquema
**Files:** `src/useRowEditing.js`, `src/TableBase.jsx`, `src/TableGrid.jsx`, `src/index.d.ts`, `tests/schema.test.mjs`
**Interfaces:** `useRowEditing({ columns, saveMode, onSave, rowSchema })`, misma salida.
- [ ] Pruebas con Zod y Valibot: error al tocar un campo y no en los no tocados; `refine` con `path`; Guardar con error no llama `onSave` y marca todo; `onSave` recibe número convertido e `id`; error sin `path` como aviso de fila; esquema asíncrono fuera de orden; excepción; Cancelar limpia; columna oculta.
- [ ] Implementar; `npm test` verde; commit.

### Task 2: tipos, docs, ejemplo
- [ ] `TableEditProps.rowSchema` y `tests/types.tsx` con un esquema Zod; README en «Edición»; `EditableExample` con un esquema.
- [ ] `npm test` y e2e verdes; PR.
