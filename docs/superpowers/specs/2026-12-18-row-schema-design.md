# Validar filas con Zod, Valibot o ArkType

## Por qué
`TableEdit` sólo valida columna por columna (`validate`) y todo llega como texto. Quien ya describe
sus datos con un esquema quiere reutilizarlo: reglas entre campos, conversión de tipos y mensajes.

## Objetivos
- Prop `rowSchema` en `TableEdit` (modo `save`) que acepta cualquier esquema
  [Standard Schema](https://standardschema.dev): Zod ≥ 3.24, Valibot ≥ 1.0, ArkType ≥ 2.
- Al editar, valida la fila completa y muestra el error en cada campo ya tocado.
- Al guardar, marca todos los campos con error y no guarda.
- Errores sin columna visible (sin `path`, campo fuera de `columns` u oculto) se muestran como aviso de la fila al guardar.
- `onSave` recibe `{ ...draft, ...salidaDelEsquema }`: valores convertidos sin perder campos que el esquema no describe (como `id`).
- Esquemas asíncronos: al editar sólo cuenta la respuesta más reciente; al guardar se espera.
- `validate` por columna sigue igual; si ambos fallan en un campo, se muestra el de la columna.

## No objetivos
- Modo inmediato (no hay borrador). Sin dependencias ni rutas nuevas.

## Enfoques
1. **Una prop con Standard Schema** (elegido): sin código por librería.
2. Adaptadores `/zod` y `/valibot`: el doble de código para lo mismo; descartado.

## Para quien construye
Nombres internos y el texto exacto de los avisos de fila (se unen con « · »).
