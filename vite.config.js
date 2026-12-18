import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  esbuild: { jsx: 'automatic' },
  build: {
    lib: {
      // The adapters are separate entries so the core never loads their libraries.
      entry: { index: 'src/lib.js', query: 'src/query.js', swr: 'src/swr.js', xlsx: 'src/xlsx.js', images: 'src/images.js', locales: 'src/locales/index.js' },
      formats: ['es', 'cjs'],
      fileName: (format, entry) => `${entry}.${format === 'es' ? 'js' : 'cjs'}`,
      cssFileName: 'style'
    },
    rolldownOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', '@tanstack/react-query', 'swr'] }
  }
});
