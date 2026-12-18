# Portugués y francés — diseño

**Estado:** aprobado el 2026-12-18 (integración 10 de 11).

## Intención
Usar la tabla en portugués de Brasil, en francés o en cualquier otro idioma sin que todos descarguen textos que no usan.

## Qué se ve
- `import { pt, fr } from '@isai_dev/data_table_lib/locales'` y `<Table locale={pt} />`.
- Un idioma es `{ code, labels }`. Lo que falte en `labels` sale en inglés; la prop `labels` gana sobre el idioma.
- `'es'` (por defecto) y `'en'` siguen como texto. Un código que `Intl` no acepta no rompe la tabla: se usa `en`.
- `code` decide `lang`, el orden alfabético y los números y fechas de la impresión.
- Plurales por idioma (en francés, 0 y 1 van en singular) y espacios duros del francés.
- La importación reconoce sim/não, oui/non, verdadeiro/falso y vrai/faux.
- «No se pudo guardar» pasa a `labels.saveError`.

## Enfoques
1. **Objetos en una subruta (elegido).**
2. Cuatro idiomas en el paquete principal: todos descargan todo. Descartado.
3. i18next: dependencia grande para unos 130 textos. Descartado.

## Límite
Traducciones sin revisión de una persona nativa.
