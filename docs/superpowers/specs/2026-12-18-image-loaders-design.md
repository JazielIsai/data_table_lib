# Miniaturas con cargadores de imagen — diseño

**Estado:** aprobado el 2026-12-18 (integración 7 de 11).

## Intención
Que la tabla no descargue fotos originales para mostrarlas a 42 px: con un servicio de imágenes (Cloudinary, Imgix, el optimizador de Next u otro CDN) la tabla pide el tamaño justo y arma `srcSet`/`sizes` sola.

## Qué se ve
- `imageLoader` en la tabla o en cada columna de imagen: `({ src, width, quality }) => url`, la misma forma que el `loader` de `next/image`. La columna gana; `null` lo apaga.
- Anchos: 42/64/96 px con 1x y 2x según `imageView`; galería 160–1200 `w` con `(max-width: 640px) 100vw, 33vw`; visor 480–1520 `w` con `(max-width: 760px) 92vw, 760px`; impresión 96 px.
- Subruta `/images`: `cloudinaryLoader`, `imgixLoader`, `nextImageLoader`, `urlLoader`.
- Fotos con `srcSet` propio, `data:` y `blob:` no se tocan.

## Enfoques
1. **Cargador de URL (elegido):** sin dependencias, funciona con cualquier framework, compatible con loaders de Next.
2. Componente `next/image` dentro de la tabla: ata la librería a Next y choca con la carga suave y el visor. Descartado.
3. Transformar fotos en la librería: necesita servidor. Descartado.
