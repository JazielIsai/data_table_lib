# Storybook — plan

**Spec:** `docs/superpowers/specs/2026-12-18-storybook-design.md`

1. `.storybook/main.js` (react-vite, addon-docs, addon-a11y, config de Vite propia: la de la raíz es de librería) y `.storybook/preview.jsx` (globals `locale`, `theme`, `scheme`).
2. `stories/*.stories.jsx`, uno por grupo; datos y fotos de `examples/`.
3. `playwright.stories.config.js` y `tests/stories/stories.spec.js`: una prueba por historia desde `storybook-static/index.json`, más la barra superior. Script `test:stories`, paso en el job `browser`.
4. `pages.yml` publica en `site-dist/storybook`; enlaces en el sitio y el README.
