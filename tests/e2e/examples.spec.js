import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('gallery, image preview and table work with keyboard navigation', async ({ page }) => {
  await page.goto('./');
  const directory = page.locator('main > section').nth(1);
  await expect(directory.getByRole('list')).toBeVisible();
  await directory.getByRole('button', { name: 'Ampliar Retrato de Ana García' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Vista ampliada de la foto' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Vista ampliada de la foto' })).toBeHidden();
  await directory.getByRole('button', { name: 'Tabla' }).click();
  await expect(directory.getByRole('table', { name: 'Equipo con fotografías' })).toBeVisible();
  await expect(directory.getByRole('columnheader', { name: 'Nombre' })).toBeVisible();
});

test('editable example validates a draft and saves it', async ({ page }) => {
  await page.goto('./');
  const editor = page.locator('main > section').nth(4);
  const name = editor.getByRole('textbox', { name: 'Nombre' }).first();
  await name.fill('A');
  await editor.getByRole('button', { name: 'Guardar' }).first().click();
  await expect(editor.getByText('Escribe al menos dos caracteres')).toBeVisible();
  await name.fill('Ana Nueva');
  await editor.getByRole('button', { name: 'Guardar' }).first().click();
  await expect(editor.getByText('Se guardó Ana Nueva')).toBeVisible();
});

test('a Zod schema checks the whole row and saves converted numbers', async ({ page }) => {
  await page.goto('./');
  const table = page.getByRole('table', { name: 'Editar productos con esquema' });
  const offer = table.getByRole('spinbutton', { name: 'Oferta' }).first();
  await offer.fill('80');
  await expect(table.getByText('La oferta debe ser menor que el precio')).toBeVisible();
  await expect(offer).toHaveAttribute('aria-invalid', 'true');
  await table.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Se guardó Lámpara')).toHaveCount(0);
  await offer.fill('30');
  await expect(table.getByText('La oferta debe ser menor que el precio')).toHaveCount(0);
  await table.getByRole('button', { name: 'Guardar' }).click();
  await expect(page.getByText('Se guardó Lámpara: precio number 45')).toBeVisible();
});

test('the basic example downloads an Excel file', async ({ page }, testInfo) => {
  await page.goto('./');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('main > section').nth(3).getByRole('button', { name: 'Exportar Excel' }).click()
  ]);
  expect(download.suggestedFilename()).toBe('personas.xlsx');
  const file = testInfo.outputPath('personas.xlsx');
  await download.saveAs(file);
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(file);
  expect(bytes.subarray(0, 2).toString()).toBe('PK');
  expect(bytes.includes(Buffer.from('xl/worksheets/sheet1.xml'))).toBe(true);
});

test('printing builds a document with every filtered row and opens the print dialog', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => {
    window.__printed = [];
    const descriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'contentWindow');
    Object.defineProperty(HTMLIFrameElement.prototype, 'contentWindow', { configurable: true, get() {
      const view = descriptor.get.call(this);
      if (view) view.print = () => window.__printed.push(view.document.querySelectorAll('tbody tr').length);
      return view;
    } });
  });
  await page.locator('.dt-container').filter({ has: page.getByRole('table', { name: 'Personas', exact: true }) })
    .getByRole('button', { name: 'Imprimir / PDF' }).click();
  await expect.poll(() => page.evaluate(() => window.__printed)).toEqual([12]);
  const frame = page.frameLocator('iframe.dt-print-frame');
  await expect(frame.locator('h1')).toHaveText('Personas');
  await expect(frame.locator('thead th').first()).toHaveText('Nombre');
});

test('dropping a photo on an editable cell previews it, shows progress and keeps it in the draft', async ({ page }) => {
  await page.goto('./');
  const editor = page.getByRole('table', { name: 'Editar personas' });
  const cell = editor.getByRole('group', { name: 'Foto' }).first();
  await expect(cell.getByRole('button', { name: 'Subir foto: Foto' })).toBeVisible();
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const dataTransfer = await page.evaluateHandle((bytes) => {
    const transfer = new DataTransfer();
    transfer.items.add(new File([new Uint8Array(bytes)], 'ana.png', { type: 'image/png' }));
    return transfer;
  }, [...png]);
  await cell.dispatchEvent('dragenter', { dataTransfer });
  await expect(cell).toHaveClass(/dt-upload-dragging/);
  await cell.dispatchEvent('dragover', { dataTransfer });
  await cell.dispatchEvent('drop', { dataTransfer });
  await expect(cell.getByRole('progressbar')).toBeVisible();
  await expect(cell.getByRole('img')).toHaveAttribute('src', /^blob:/);
  await expect(cell.getByRole('progressbar')).toBeHidden();
  await expect(cell.getByRole('button', { name: 'Cambiar foto: Foto' })).toBeVisible();
  // Photos load lazily; bring the cell into view before checking the uploaded one decodes.
  await cell.scrollIntoViewIfNeeded();
  await expect(cell.getByRole('img')).toHaveJSProperty('naturalWidth', 1);
  const row = editor.locator('tbody tr').first();
  await expect(row.getByRole('button', { name: 'Guardar' })).toBeEnabled();
  const accessibility = await new AxeBuilder({ page }).include('.dt-upload').analyze();
  expect(accessibility.violations).toEqual([]);
});

test('importing a semicolon CSV previews errors and adds the valid rows', async ({ page }) => {
  await page.goto('./');
  const editor = page.getByRole('table', { name: 'Editar personas' });
  const before = await editor.locator('tbody tr').count();
  await page.locator('input[type="file"]').first().setInputFiles({ name: 'personas.csv', mimeType: 'text/csv',
    buffer: Buffer.from('\uFEFFNombre;Equipo\r\nBea Nueva;Diseño\r\nX;Ventas\r\n') });
  const dialog = page.getByRole('dialog', { name: 'Importar filas' });
  await expect(dialog.getByText('1 fila válida · 1 con errores')).toBeVisible();
  await expect(dialog.getByText('Equipo: Opción no válida')).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.dt-import-dialog').analyze();
  expect(accessibility.violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Agregar 1 fila (se omite 1 con errores)' }).click();
  await expect(dialog).toBeHidden();
  await expect(editor.locator('tbody tr')).toHaveCount(before + 1);
  await expect(editor.getByRole('textbox', { name: 'Nombre' }).last()).toHaveValue('Bea Nueva');
});

test('gallery and editable table have no detectable accessibility violations', async ({ page }) => {
  await page.goto('./');
  for (const index of [1, 4]) {
    const results = await new AxeBuilder({ page })
      .include(`main > section:nth-of-type(${index + 1}) .dt-container`).analyze();
    expect(results.violations).toEqual([]);
  }
});

test('virtualized table keeps the DOM bounded while scrolling', async ({ page }) => {
  await page.goto('../benchmarks/?rows=5000&virtualized=true&searchable=true');
  const table = page.getByRole('table');
  await expect(table.getByRole('cell', { name: 'Person 1', exact: true })).toBeVisible();
  expect(await table.locator('tbody tr').count()).toBeLessThan(50);
  await page.locator('.dt-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(table.getByRole('cell', { name: 'Person 5000', exact: true })).toBeVisible();
  expect(await table.locator('tbody tr').count()).toBeLessThan(50);
  await page.getByRole('searchbox').fill('Person 1');
  await expect(table.getByRole('cell', { name: 'Person 1', exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('.dt-container').analyze();
  expect(accessibility.violations).toEqual([]);
});

test('virtualized gallery keeps the DOM bounded and the viewer crosses the whole catalog', async ({ page }) => {
  await page.goto('../benchmarks/?rows=2000&virtualized=true&searchable=true&layout=gallery');
  const gallery = page.getByRole('region', { name: 'Photo gallery' });
  const cards = gallery.getByRole('listitem');
  await expect(gallery.getByRole('heading', { name: 'Person 1', exact: true })).toBeVisible();
  expect(await cards.count()).toBeLessThan(80);
  expect(await cards.first().getAttribute('aria-setsize')).toBe('2000');
  await page.locator('.dt-gallery-scroll').evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(gallery.getByRole('heading', { name: 'Person 2000', exact: true })).toBeVisible();
  expect(await cards.count()).toBeLessThan(80);
  await gallery.getByRole('button', { name: 'Enlarge Photo of Person 2000' }).click();
  const dialog = page.getByRole('dialog', { name: 'Enlarged photo' });
  await expect(dialog.getByText('2000 of 2000')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(dialog.getByRole('img', { name: 'Photo of Person 1999' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('searchbox').fill('Person 1999');
  await expect(cards).toHaveCount(1);
  const accessibility = await new AxeBuilder({ page }).include('.dt-container').analyze();
  expect(accessibility.violations).toEqual([]);
});

test('remote example loads pages, searches and reloads with a single loadRows function', async ({ page }) => {
  await page.goto('./');
  const remote = page.locator('main > section').nth(2).locator('.dt-container').first();
  const table = remote.getByRole('table', { name: 'Datos remotos', exact: true });
  await expect(table.getByRole('cell', { name: 'Ana', exact: true })).toBeVisible();
  await expect(remote.getByText('1–10 de 12')).toBeVisible();
  await remote.getByRole('button', { name: 'Siguiente' }).click();
  await expect(table.getByRole('cell', { name: 'Lucía', exact: true })).toBeVisible();
  await remote.getByRole('searchbox', { name: 'Buscar en la tabla' }).fill('Mar');
  await expect(table.getByRole('cell', { name: 'Marta', exact: true })).toBeVisible();
  await expect(remote.getByText('1–1 de 1')).toBeVisible();
  await page.getByRole('button', { name: 'Recargar datos' }).click();
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(table).toHaveAttribute('aria-busy', 'false');
  await expect(table.getByRole('cell', { name: 'Marta', exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).include('main > section:nth-of-type(3) .dt-container').analyze();
  expect(accessibility.violations).toEqual([]);
});

test('cached remote example shows a seen page at once and refreshes on invalidation', async ({ page }) => {
  await page.goto('./');
  const cached = page.locator('main > section').nth(2).locator('.dt-container').nth(1);
  const table = cached.getByRole('table', { name: 'Datos remotos con caché' });
  await expect(table.getByRole('cell', { name: 'Ana', exact: true })).toBeVisible();
  await cached.getByRole('button', { name: 'Siguiente' }).click();
  await expect(table.getByRole('cell', { name: 'Lucía', exact: true })).toBeVisible();
  await cached.getByRole('button', { name: 'Anterior' }).click();
  // From the cache: no loading state in between.
  await expect(table.getByRole('cell', { name: 'Ana', exact: true })).toBeVisible({ timeout: 100 });
  await page.getByRole('button', { name: 'Invalidar la caché' }).click();
  await expect(table).toHaveAttribute('aria-busy', 'true');
  await expect(table).toHaveAttribute('aria-busy', 'false');
  await expect(table.getByRole('cell', { name: 'Ana', exact: true })).toBeVisible();
});

test('arrow keys move through a virtualized editable table', async ({ page }) => {
  await page.goto('../benchmarks/?rows=2000&virtualized=true&edit=true');
  const table = page.getByRole('table');
  const first = table.getByRole('textbox', { name: 'name' }).first();
  await expect(first).toHaveValue('Person 1');
  await first.focus();
  for (let step = 0; step < 40; step += 1) await page.keyboard.press('ArrowDown');
  await expect(page.locator(':focus')).toHaveValue('Person 41');
  expect(await table.locator('tbody tr').count()).toBeLessThan(60);
  await page.keyboard.press('End');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator(':focus')).toHaveValue('Product');
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(':focus')).toHaveValue('Design');
  const accessibility = await new AxeBuilder({ page }).include('.dt-container').analyze();
  expect(accessibility.violations).toEqual([]);
});

test('the controls switch to French and Portuguese', async ({ page }) => {
  await page.goto('./');
  const table = page.locator('.dt-container').filter({ has: page.getByRole('table', { name: 'Personas', exact: true }) });
  await page.getByLabel('Idioma de los controles').selectOption('fr');
  await expect(table).toHaveAttribute('lang', 'fr-FR');
  await expect(table.getByRole('button', { name: 'Exporter vers Excel' })).toBeVisible();
  await expect(table.getByText('1–10 sur 12')).toBeVisible();
  await page.getByLabel('Idioma de los controles').selectOption('pt');
  await expect(table.getByRole('button', { name: 'Próxima' })).toBeVisible();
  await expect(table.getByText('Linhas por página')).toBeVisible();
});

test('dark mode follows the system, a .dark or .light class, and the shadcn theme', async ({ page }) => {
  const { readFile } = await import('node:fs/promises');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const background = () => page.locator('.dt-container').first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
  const setClass = (name) => page.evaluate((value) => { document.documentElement.className = value; }, name);
  await expect.poll(background).toBe('rgb(255, 255, 255)');
  await setClass('dark');
  await expect.poll(background).toBe('rgb(28, 28, 30)');
  await setClass('');
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect.poll(background).toBe('rgb(28, 28, 30)');
  await setClass('light');
  await expect.poll(background).toBe('rgb(255, 255, 255)');

  // A shadcn app: its variables on :root and .dark, plus our theme file.
  await setClass('');
  await page.addStyleTag({ content: `:root { --card: rgb(250, 250, 249); --card-foreground: rgb(12, 10, 9);
    --border: rgb(231, 229, 228); --primary: rgb(28, 25, 23); --primary-foreground: #fff; --muted: rgb(245, 245, 244);
    --muted-foreground: rgb(120, 113, 108); --destructive: rgb(220, 38, 38); --ring: rgb(168, 162, 158); --radius: 4px; }
    .dark { --card: rgb(28, 25, 23); --card-foreground: rgb(250, 250, 249); }` });
  await page.addStyleTag({ content: await readFile('dist/themes/shadcn.css', 'utf8') });
  const look = () => page.locator('.dt-container').first().evaluate((element) => {
    const style = getComputedStyle(element);
    return [style.backgroundColor, style.borderTopLeftRadius, style.colorScheme];
  });
  // The system is dark, but shadcn only goes dark with the class.
  await expect.poll(look).toEqual(['rgb(250, 250, 249)', '4px', 'light']);
  await setClass('dark');
  await expect.poll(look).toEqual(['rgb(28, 25, 23)', '4px', 'dark']);
  const button = await page.locator('.dt-container .dt-button').first()
    .evaluate((element) => getComputedStyle(element).borderTopLeftRadius);
  expect(button).toBe('0px');
});


test('the theme example changes colors and scheme without touching other tables', async ({ page }) => {
  await page.goto('./');
  const themed = page.locator('.theme-demo .dt-container');
  const look = (locator) => locator.evaluate((element) => {
    const style = getComputedStyle(element);
    return `${style.backgroundColor} ${style.getPropertyValue('--dt-accent')} ${style.colorScheme}`;
  });
  const other = page.locator('main > section').nth(3).locator('.dt-container').first();
  const before = await look(other);
  const seen = new Set();
  for (const theme of ['Por defecto', 'shadcn/ui', 'Tailwind']) {
    await page.getByRole('group', { name: 'Tema', exact: true }).getByRole('button', { name: theme }).click();
    for (const scheme of ['Claro', 'Oscuro']) {
      await page.getByRole('group', { name: 'Modo', exact: true }).getByRole('button', { name: scheme }).click();
      seen.add(await look(themed));
      const { violations } = await new AxeBuilder({ page }).include('.theme-demo').analyze();
      expect(violations.map((item) => `${theme} ${scheme} ${item.id}`)).toEqual([]);
    }
  }
  expect(seen.size).toBe(6);
  expect(await look(other)).toBe(before);
});

test('the thumbnails example asks Cloudinary for the size on screen', async ({ page }) => {
  const widths = new Set();
  await page.route('https://res.cloudinary.com/**', (route) => {
    widths.add(Number(/w_(\d+)/.exec(route.request().url())[1]));
    return route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>' });
  });
  await page.goto('./');
  const section = page.locator('main > section').nth(8);
  await section.scrollIntoViewIfNeeded();
  await expect.poll(() => [...widths]).toContain(64);
  await section.getByRole('combobox').selectOption('large');
  await expect.poll(() => [...widths]).toContain(96);
  await expect(section.getByText('Copia de 96 px')).toBeVisible();
});

test('the SWR example shows a visited page from the cache', async ({ page }) => {
  await page.goto('./');
  const section = page.locator('main > section').nth(9);
  await expect(section.getByRole('cell', { name: 'Ana', exact: true })).toBeVisible();
  await section.getByRole('button', { name: 'Siguiente' }).click();
  await expect(section.getByRole('cell', { name: 'Lucía', exact: true })).toBeVisible();
  await section.getByRole('searchbox', { name: 'Buscar en la tabla' }).fill('Marta');
  await expect(section.getByRole('cell', { name: 'Marta', exact: true })).toBeVisible();
  await expect(section.getByRole('cell', { name: 'Luis', exact: true })).toHaveCount(0);
});

test('the router example keeps the view in its address, with links and Back', async ({ page }) => {
  await page.goto('./');
  const section = page.locator('main > section').nth(10);
  const address = section.locator('.example-url');
  await expect(address).toHaveText('tu-app.com/equipo');
  await section.getByRole('link', { name: 'Sólo Diseño, A–Z' }).click();
  await expect(address).toContainText('?view=');
  await expect(section.getByRole('cell', { name: 'Luis', exact: true })).toHaveCount(0);
  await expect(section.getByRole('columnheader', { name: 'Nombre' })).toHaveAttribute('aria-sort', 'ascending');
  await section.getByRole('button', { name: 'Atrás' }).click();
  await expect(section.getByRole('cell', { name: 'Luis', exact: true })).toBeVisible();
  await expect(address).toHaveText('tu-app.com/equipo');
  await section.getByRole('searchbox', { name: 'Buscar en la tabla' }).fill('Ana');
  await expect(address).toContainText('?view=');
  expect(new URL(page.url()).search).toBe('');
});

test('the orders example totals every filtered order and opens an order\'s products', async ({ page }, testInfo) => {
  await page.goto('./');
  const section = page.locator('main > section').nth(11);
  const footer = section.locator('tfoot');
  await expect(footer).toContainText('Total · 12 pedidos');
  await expect(footer).toContainText('$37,935.00');
  await expect(section.locator('tbody tr')).toHaveCount(10);
  await section.getByRole('searchbox', { name: 'Buscar en la tabla' }).fill('Ana');
  await expect(footer).toContainText('Total · 2 pedidos');
  await expect(footer).toContainText('$6,005.00');
  await section.getByRole('button', { name: 'Mostrar detalle de la fila 1042' }).click();
  const products = section.getByRole('table', { name: 'Productos del pedido 1042' });
  await expect(products).toBeVisible();
  await expect(products.getByRole('cell', { name: 'Silla ergonómica' })).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    section.getByRole('button', { name: 'Exportar Excel' }).click()
  ]);
  expect(download.suggestedFilename()).toBe('pedidos.xlsx');
  const file = testInfo.outputPath('pedidos.xlsx');
  await download.saveAs(file);
  const { readFile } = await import('node:fs/promises');
  const { fromXlsx } = await import('../../dist/xlsx.js');
  const bytes = await readFile(file);
  const sheet = await fromXlsx(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  expect(sheet.at(-1)).toEqual(['Total · 2 pedidos', null, null, null, 8, 6005]);
  const { violations } = await new AxeBuilder({ page }).include('main > section:nth-of-type(12)').analyze();
  expect(violations.map((item) => item.id)).toEqual([]);
});

test('the orders example filters by amount, date and status', async ({ page }) => {
  await page.goto('./');
  const section = page.locator('main > section').nth(11);
  const footer = section.locator('tfoot');
  const orders = () => section.locator('tbody tr > :nth-child(2)');
  await section.getByLabel('Filtrar Importe: Mín.').fill('5000');
  await expect(orders()).toHaveText(['1042', '1043', '1045', '1053']);
  await section.getByLabel('Filtrar Fecha: Desde').fill('2026-12-02');
  await expect(orders()).toHaveText(['1043', '1045', '1053']);
  await expect(footer).toContainText('Total · 3 pedidos');
  await expect(footer).toContainText('$19,800.00');
  await section.getByLabel('Filtrar Estado').click();
  await section.getByRole('checkbox', { name: 'Enviado' }).check();
  await expect(orders()).toHaveText(['1045', '1053']);
  await section.getByRole('checkbox', { name: 'Enviado' }).uncheck();
  await section.getByRole('checkbox', { name: 'Entregado' }).check();
  await expect(section.getByText('No hay datos')).toBeVisible();
  await section.getByRole('button', { name: 'Limpiar filtro de Estado' }).click();
  await expect(orders()).toHaveText(['1043', '1045', '1053']);
  const { violations } = await new AxeBuilder({ page }).include('main > section:nth-of-type(12)').analyze();
  expect(violations.map((item) => item.id)).toEqual([]);
});
