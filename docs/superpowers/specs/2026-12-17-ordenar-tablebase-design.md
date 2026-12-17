# Ordenar TableBase.jsx — diseño corto

Fecha: 2026-12-17 · Estado: aprobado en conversación

**Intención.** `src/TableBase.jsx` tiene 963 líneas y concentra estado, vistas, columnas, edición, exportación, virtualización y todo el render. Es el primero de cinco cambios (fotos, API remota, teclado en celdas, detalles de vistas) y cuatro de ellos tocan este archivo; dividirlo primero los hace más pequeños y seguros.

**Objetivo.** Repartir el archivo por tema sin cambiar ningún comportamiento. `TableBase.jsx` queda como coordinador de unas 250 líneas.

**No objetivos.** Ninguna función nueva, ningún cambio de API pública, tipos, CSS, clases, textos ni marcado.

**Anti-objetivos.** Que cambie el orden o el número de llamadas a callbacks (`on*Change`, `onViewChange`), el marcado que ven lectores de pantalla o el rendimiento de la virtualización. Que haya que tocar una prueba existente para que pase.

**Enfoques.**
1. *Extraer por tema en hooks y componentes (elegido).* Movimiento mecánico; las pruebas actuales lo validan.
2. *Reescribir con un reducer o estado central.* Descartado: cambia sutilmente el orden de actualizaciones y callbacks sin beneficio visible.

**Reparto.**
- `src/cells.jsx`: `SelectionHeader`, `ActionButton`, `cellContent`.
- `src/useRowEditing.js`: borradores, validación, guardado (`updateEdit`, `clearDraft`, `saveRow`).
- `src/useCsvExport.js`: estado y acción de exportar.
- `src/useVirtualRows.js`: opciones, `useVirtualizer`, espaciadores y reinicio del scroll.
- `src/useColumnLayout.js`: orden, visibilidad, anchos, redimensionado, mover/ocultar/restablecer, fijado.
- `src/useTableView.js`: `useInitialView` (vista inicial, base y enlace al montar) y `useViewActions` (`applyView`, vistas guardadas, copiar enlace, sincronizar URL, aviso al montar).
- `src/TableToolbar.jsx` (barra y barra de selección), `src/TableGrid.jsx` (tabla), `src/TablePagination.jsx`.

**Decisión del constructor.** `onViewChange` se emite desde los hooks mediante una referencia (`emitViewRef`) que `TableBase` actualiza en cada render, porque la vista actual depende del estado de varios hooks; solo se llama en manejadores de eventos, después del render.

**Verificación.** `npm test` (unidad, tipos, accesibilidad) y `npm run test:e2e` en verde sin modificar pruebas.
