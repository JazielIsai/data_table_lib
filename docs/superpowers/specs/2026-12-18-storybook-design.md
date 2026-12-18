# Storybook — diseño

**Estado:** aprobado el 2026-12-18 (integración 11 de 11).

## Intención
Explorar cada función de la tabla, mover sus props en vivo y copiar el código, sin instalar nada.

## Qué se ve
- `npm run storybook` en local y `jazielisai.github.io/data_table_lib/storybook/` en público, enlazado desde el sitio y el README.
- Historias en español en 8 grupos: Tabla, Edición, Fotos, Datos remotos, Vistas guardadas, Importar y exportar, Temas, Idiomas.
- Barra superior: idioma, tema (por defecto, shadcn, Tailwind) y claro/oscuro en cualquier historia.
- Controles, panel de código y panel de accesibilidad (axe).

## Reglas
- Las historias importan el paquete compilado, como los ejemplos.
- Storybook sólo está en `devDependencies`; `files` sigue siendo `dist`, así que no llega a npm.
- Sin telemetría.
- Una prueba en Chrome abre cada historia y falla con cualquier error o problema de accesibilidad. Corre en la CI.

## Enfoques
1. **Storybook junto al sitio (elegido).**
2. Reemplazar el sitio y los ejemplos: cumplen otra función. Descartado.
3. Chromatic: cuenta externa y proyecto subido a un tercero. Descartado.

## Costo
Unos 160 paquetes más de desarrollo; CI y publicación más lentas.
