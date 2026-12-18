# Miniaturas con cargadores — plan

**Spec:** `docs/superpowers/specs/2026-12-18-image-loaders-design.md`

1. `src/imageSources.js` `loaderSources(details, loader, target)`; `imageDetails(..., target)` lo usa en celdas, galería, visor e impresión. Pruebas de anchos por destino y casos que no se tocan.
2. `src/images.js` con los cuatro cargadores, entrada `images` en Vite, `package.json` y tipos. Pruebas de URL exactas.
3. `imageLoader` en `TableBase` aplicado a columnas de imagen sin el suyo; tipos `TableImageLoader`; README.
