import { build } from 'vite';
import { copyFile, mkdir, readdir } from 'node:fs/promises';

await build();
for (const name of ['index', 'rows-hooks', 'query', 'swr', 'xlsx', 'images', 'locales']) {
  await copyFile(`src/${name}.d.ts`, `dist/${name}.d.ts`);
}
// Optional themes: plain CSS files that redefine the --dt-* variables.
await mkdir('dist/themes', { recursive: true });
for (const file of await readdir('src/themes')) await copyFile(`src/themes/${file}`, `dist/themes/${file}`);
