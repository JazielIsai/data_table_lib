# Subir fotos arrastrando — diseño

**Estado:** aprobado el 2026-12-18 (integración 8 de 11).

## Intención
En `TableEdit`, cambiar la foto de una fila arrastrando una imagen o eligiéndola, con vista previa inmediata y progreso, sin que la app tenga que armar esa interfaz.

## Qué se ve
- Columna `type: 'image'` con `upload(file, { row, onProgress, signal })` → `Promise<string | TableImageValue>`.
- La celda acepta soltar una imagen (borde punteado al arrastrar) y tiene «Cambiar foto»; con `removable`, «Quitar foto» (pone `null`).
- Vista previa local (`blob:`) al instante; barra de progreso si se llama `onProgress(0..1)`; «Cancelar» aborta con `signal`.
- Al terminar, el valor entra como cualquier edición: inmediato → `onValueChange(value, row)` (o `onChange({ target: { value } }, row)`); con «Guardar» → borrador, validación y esquema.
- «Guardar» de esa fila espera mientras haya subidas («Subiendo foto…»).
- Error en la celda con «Reintentar». `accept` (por defecto `image/*`) y `maxSize` se revisan antes de subir.
- Ayudas en `/images`: `cloudinaryUpload({ cloudName, uploadPreset, folder })` y `xhrUpload({ url, method, fieldName, headers, fields, parse })`, ambas con progreso por `XMLHttpRequest`.

## Enfoques
1. **`upload` por columna con estado en la tabla (elegido).**
2. Guardar el `File` y subir en `onSave`: sin vista previa ni progreso. Descartado.
3. `fetch` en las ayudas: no informa progreso de subida. Descartado.

## Restricciones
Sin dependencias; textos es/en; las URL `blob:` se liberan al terminar o al desmontar; las subidas se abortan al desmontar la tabla.
