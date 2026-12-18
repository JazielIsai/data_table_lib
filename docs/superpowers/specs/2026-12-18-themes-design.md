# Temas para Tailwind y shadcn/ui — diseño

**Estado:** aprobado el 2026-12-18 (integración 9 de 11).

## Intención
Que la tabla se vea como el resto de una app hecha con Tailwind o shadcn/ui —colores, radio, fuente y modo oscuro— con una línea de CSS, sin obligar a nadie a usar Tailwind.

## Qué se ve
- Todas las apariencias salen de variables `--dt-*` (superficies, texto, separador, acento, peligro, foco, sombra, fondo de diálogos, radio, fuente). No quedan colores fijos.
- Las variables usan `light-dark()`; el modo oscuro sólo cambia `color-scheme` del contenedor. Así un tema puede redefinir una variable con una sola regla y ganar en claro y oscuro.
- Modo oscuro: sistema (por defecto), o `.dark` / `[data-theme="dark"]` en un ancestro, o `.light` / `[data-theme="light"]` para forzar claro; prop `colorScheme="auto" | "light" | "dark"`.
- Temas: `themes/shadcn.css` (shadcn con Tailwind v4: `var(--background)`…), `themes/shadcn-v3.css` (`hsl(var(--background))`…), `themes/tailwind.css` (Tailwind v4 sin shadcn: `--color-zinc-*`, `--color-blue-*`, `--radius-lg`, `--font-sans`).
- `classNames` para la estructura: `root`, `toolbar`, `table`, `headerCell`, `row` (texto o `(row, index) => texto`), `cell` (texto o `(row, column) => texto`), `pagination`. Botones y controles se estilizan con sus clases estables (`.dt-button`, `.dt-control`…), con `@apply` o variantes `[&_.dt-button]:`.

## Enfoques
1. **Variables + archivos de tema + `classNames` estructural (elegido).**
2. Plugin/preset de Tailwind: obliga a compilar con Tailwind y difiere entre v3 y v4. Descartado.
3. Reescribir estilos con utilidades de Tailwind: obliga a usar Tailwind. Descartado.
4. `classNames` también para cada botón y control: muchísimo cableado para lo que ya dan las clases estables. Descartado (cambio sobre el diseño aprobado, avisado).

## Restricciones
- Quien no importe un tema no nota cambios (mismos colores).
- Navegadores sin `light-dark()` reciben un bloque de respaldo con los colores oscuros anteriores; ahí los temas pueden perder su modo oscuro.
