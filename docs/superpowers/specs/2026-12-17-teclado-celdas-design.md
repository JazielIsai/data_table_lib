# Teclado entre celdas en TableEdit — diseño corto

Fecha: 2026-12-17 · Estado: aprobado en conversación

**Intención.** En `TableEdit` sólo Tab mueve el foco, fila por fila. Editar varias filas debe sentirse como una hoja de cálculo.

## Teclas
- ↑ / ↓: misma columna, fila anterior o siguiente (salta celdas sin control).
- ← / →: celda editable vecina en la fila; en campos de texto sólo con el cursor al inicio o al final.
- Ctrl/⌘ + Enter: guarda la fila (sólo `editMode="save"`, con borrador).
- Escape: descarta el borrador de la fila (sólo `editMode="save"`, con borrador).
- Tab no cambia.

## Excepciones
Número, rango, fecha y hora, radio, select y textarea conservan sus flechas nativas. Si el navegador no informa la posición del cursor (p. ej. `email`), ← / → no salen del campo.

## Detalles
- Delegación en `tbody`: cada `td` lleva `data-dt-row` / `data-dt-col`; no hay estado nuevo.
- Guardar y descartar pulsan los botones de la fila (`data-dt-action`), así se reutiliza su lógica y su estado deshabilitado.
- Virtualización: si la fila destino no está en el DOM, se desplaza con `scrollToIndex` y se enfoca cuando aparece.
- En el borde de la página no se cambia de página.
- Ayuda para lectores de pantalla vía `aria-describedby` en la tabla (`labels.cellNavigationHint(saveMode)`).
- Se mantiene `role="table"`.

**Por defecto:** activo en `TableEdit`, desactivable con `cellNavigation={false}`; `Table` sólo lo usa si se pide `cellNavigation`.

**Pruebas:** cada tecla, excepciones, bordes, guardar y descartar, apagado; navegador con tabla virtualizada y axe.
