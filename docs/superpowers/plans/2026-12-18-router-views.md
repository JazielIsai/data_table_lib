# Router-owned URL view Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** `syncViewToUrl={{ value, onChange }}` y `withView`. **Spec:** `docs/superpowers/specs/2026-12-18-router-views-design.md`

## Global Constraints
- `syncViewToUrl: boolean | { value: string | null | undefined; onChange: (encoded: string | null) => void }`.
- Espera de escritura: 300 ms. Sin dependencias nuevas.

## Review Focus
- Eco: la escritura propia llega de vuelta en `value` y no debe re-aplicar la vista.
- `value` inválido o de otra versión: se ignora como hoy.
- Cambio externo a `null`: la tabla vuelve a la vista base.
- Un `popstate` en modo router no hace nada.
- `onChange` nuevo en cada render (función en línea) no debe disparar escrituras extra.

### Task 1: lectura, escritura y cambios externos
**Files:** `src/useTableView.js`, `src/TableBase.jsx`, `src/viewState.js`, `src/lib.js`, `src/index.d.ts`, `tests/table.test.mjs`
- [ ] Pruebas: monta con `value` → aplica; teclear → un `onChange` con la vista codificada y `location` intacta; volver a la base → `onChange(null)`; `value` externo → aplica sin eco; `popstate` ignorado; `withView` pone/quita y conserva otros.
- [ ] Implementar; `npm test` verde; commit.

### Task 2: tipos, README, ejemplo de navegador
- [ ] `tests/types.tsx` con el objeto y `withView`; README con recetas; e2e opcional no requerida.
- [ ] `npm test` y e2e verdes; PR.
