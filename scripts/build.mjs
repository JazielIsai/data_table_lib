import { build } from 'vite';
import { copyFile } from 'node:fs/promises';

await build();
for (const name of ['index', 'rows-hooks', 'query', 'swr', 'xlsx']) {
  await copyFile(`src/${name}.d.ts`, `dist/${name}.d.ts`);
}
