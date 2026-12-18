# Vista en la URL con React Router, Next y otros routers

## Por qué
`syncViewToUrl` escribe con `history.replaceState` a espaldas del router: en React Router, el siguiente
`setSearchParams` de la app borra `?view=`, y la tabla no nota cambios que haga el router.

## Objetivos
- `syncViewToUrl` acepta `{ value, onChange }`: la tabla lee el parámetro de `value` y pide escribirlo con
  `onChange(encoded | null)` 300 ms después del último cambio; `null` quita el parámetro.
- Si `value` cambia desde fuera (atrás/adelante, un enlace del router), la tabla aplica esa vista.
  Sus propias escrituras no vuelven como cambios externos.
- Con el objeto, la tabla no toca `window.history` ni escucha `popstate`.
- `shareableViews` lee al montar desde `value` cuando existe.
- `withView(params, encoded, param = 'view')` exportada: devuelve `URLSearchParams` nuevos con el
  parámetro puesto o quitado y el resto intacto.
- README con recetas: React Router, Next Pages Router, Next App Router (≥ 14.1 sincroniza
  `replaceState` con `useSearchParams`, así que basta `syncViewToUrl`) y TanStack Router.

## No objetivos
- Sin dependencias ni rutas por router; `true` sigue funcionando igual.

## Enfoques
1. **Objeto `{ value, onChange }` + recetas** (elegido): sirve a cualquier router.
2. Hooks `/react-router` y `/next`: atados a versiones de cada router; descartado.
