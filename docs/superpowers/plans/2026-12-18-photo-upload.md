# Subir fotos — plan

**Spec:** `docs/superpowers/specs/2026-12-18-photo-upload-design.md`

1. `useRowEditing`: `setValue(originalRow, column, id, value)` comparte el camino de `updateEdit`.
2. `src/usePhotoUploads.js`: estado por celda (`uploading`/`failed`, progreso, vista previa, error), `start`, `cancel`, `retry`, `pending(rowKey)`; aborta y libera al desmontar.
3. `src/UploadCell.jsx`: zona de soltar, botones, progreso, error; `cellContent` la usa en columnas con `upload` editables. «Guardar» espera.
4. `src/images.js`: `cloudinaryUpload`, `xhrUpload`.
5. Pruebas (`tests/upload.test.mjs`), tipos, README, ejemplo en `EditableExample` y e2e con `setInputFiles` y arrastre.
