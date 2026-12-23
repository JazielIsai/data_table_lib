export default {
  stories: ['../stories/**/*.stories.jsx'],
  addons: ['@storybook/addon-docs', '@storybook/addon-a11y'],
  framework: {
    name: '@storybook/react-vite',
    options: { builder: { viteConfigPath: '.storybook/vite.config.js' } }
  },
  storySorts: [{ order: ['Tabla', 'Totales y detalle', 'Edición', 'Fotos', 'Datos remotos', 'Vistas guardadas',
    'Importar y exportar', 'Temas', 'Idiomas'] }],
  core: { disableTelemetry: true, disableWhatsNewNotifications: true },
  // It needs TypeScript's old compiler API, which TypeScript 7 does not have.
  features: { componentsManifest: false },
  // The stories import the compiled package, so there is no component source to inspect.
  typescript: { reactDocgen: false }
};
