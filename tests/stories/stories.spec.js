import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const index = JSON.parse(readFileSync(new URL('../../storybook-static/index.json', import.meta.url), 'utf8'));
const entries = Object.values(index.entries);
const stories = entries.filter((entry) => entry.type === 'story');

async function open(page, id, { view = 'story', globals = '' } = {}) {
  const problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') problems.push(message.text()); });
  // The accessibility panel would run axe at the same time as the test.
  await page.goto(`iframe.html?id=${encodeURIComponent(id)}&viewMode=${view}&globals=a11y.manual:!true${globals && `;${globals}`}`);
  return problems;
}

const container = (page) => page.locator('#storybook-root .dt-container');

test('there are stories to check', () => expect(stories.length).toBeGreaterThan(20));

for (const story of stories) {
  test(`${story.title} / ${story.name}`, async ({ page }) => {
    const problems = await open(page, story.id);
    await expect(container(page)).toBeVisible();
    await expect(page.locator('.sb-errordisplay')).toBeHidden();
    // Remote stories show their loading state first; the story about loading stays in it.
    if (story.title === 'Datos remotos') await expect(page.getByRole('cell', { name: 'Ana' })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include('#storybook-root').analyze();
    expect(violations.map((item) => `${item.id}: ${item.nodes[0].target}`)).toEqual([]);
    expect(problems).toEqual([]);
  });
}

for (const docs of entries.filter((entry) => entry.type === 'docs')) {
  test(`${docs.title} / página de documentación`, async ({ page }) => {
    const problems = await open(page, docs.id, { view: 'docs' });
    await expect(page.locator('#storybook-docs .dt-container').first()).toBeVisible();
    expect(problems).toEqual([]);
  });
}

test('the menu follows the order of the guide, not the alphabet', () => {
  expect([...new Set(entries.map((entry) => entry.title))]).toEqual(['Tabla', 'Totales y detalle', 'Edición', 'Fotos', 'Datos remotos',
    'Vistas guardadas', 'Importar y exportar', 'Temas', 'Idiomas']);
});

test('the code panel shows public names and whole examples', async ({ page }) => {
  const codeOf = async (id) => {
    await page.goto(`./?path=/story/${id}`);
    await page.getByRole('tab', { name: 'Code' }).click();
    return page.getByRole('tabpanel', { name: 'Code' });
  };
  await expect(await codeOf('tabla--basica')).toContainText('<Table');
  await expect(await codeOf('edición--con-guardar')).toContainText('useState(products)');
});

test('the toolbar changes language, theme and scheme', async ({ page }) => {
  const basic = stories.find((story) => story.title === 'Tabla' && story.name === 'Básica');
  await open(page, basic.id, { globals: 'locale:fr;theme:shadcn;scheme:dark' });
  await expect(container(page)).toHaveAttribute('lang', 'fr-FR');
  await expect(page.locator('html')).toHaveClass(/dark/);
  const look = await container(page).evaluate((element) => {
    const style = getComputedStyle(element);
    return { scheme: style.colorScheme, accent: style.getPropertyValue('--dt-accent').trim() };
  });
  expect(look.scheme).toContain('dark');
  expect(look.accent).toMatch(/oklch\((0\.922|92\.2%)/);
});

test('a wide read-only table scrolls with the keyboard, and only when it needs to', async ({ page }) => {
  const wide = stories.find((story) => story.name === 'Ancha y sólo de lectura');
  await page.setViewportSize({ width: 375, height: 700 });
  await open(page, wide.id);
  const area = page.getByRole('group', { name: 'Ventas por mes' });
  await expect(area).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(area).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => area.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  const { violations } = await new AxeBuilder({ page }).include('#storybook-root').analyze();
  expect(violations.map((item) => item.id)).toEqual([]);
  await page.setViewportSize({ width: 2400, height: 700 });
  await expect(page.locator('.dt-scroll')).not.toHaveAttribute('tabindex');
});

test('a table with its own controls gets no extra tab stop', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await open(page, stories.find((story) => story.name === 'Básica').id);
  await expect(container(page)).toBeVisible();
  expect(await page.locator('.dt-scroll').evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await expect(page.locator('.dt-scroll')).not.toHaveAttribute('tabindex');
});

for (const story of stories.filter((entry) => entry.title === 'Temas')) {
  test(`${story.name}: buttons keep their contrast under the pointer`, async ({ page }) => {
    await open(page, story.id);
    for (const name of ['Ver', 'Quitar']) {
      await page.getByRole('button', { name, exact: true }).first().hover();
      const { violations } = await new AxeBuilder({ page }).include('#storybook-root .dt-actions').withRules(['color-contrast']).analyze();
      expect(violations.flatMap((item) => item.nodes.map((node) => `${name} ${node.any[0].data.contrastRatio}`))).toEqual([]);
    }
  });
}

test('opening details in a virtual table keeps scrolling in place', async ({ page }) => {
  const problems = await open(page, 'totales-y-detalle--detalle-virtual');
  const scroller = page.locator('#storybook-root .dt-scroll');
  const rowWith = (id) => page.locator('#storybook-root tbody tr', { has: page.getByRole('button', { name: new RegExp(`fila ${id}$`) }) });
  // Where a row sits in the scrolled content; it must not move when other rows come and go.
  const place = (id) => rowWith(id).evaluate((row) => row.getBoundingClientRect().top
    - row.closest('.dt-scroll').getBoundingClientRect().top + row.closest('.dt-scroll').scrollTop);
  await page.getByRole('button', { name: 'Mostrar detalle de la fila 3' }).click();
  await page.getByRole('button', { name: 'Mostrar detalle de la fila 5' }).click();
  await expect(page.getByText('Fila 5: detalle')).toBeVisible();
  // The detail sits right below its row and the next row right below the detail.
  const rowBox = await rowWith(5).boundingBox();
  const detailBox = await page.locator('.dt-detail-row', { hasText: 'Fila 5:' }).boundingBox();
  const nextBox = await rowWith(6).boundingBox();
  expect(Math.abs(detailBox.y - (rowBox.y + rowBox.height))).toBeLessThan(2);
  expect(Math.abs(nextBox.y - (detailBox.y + detailBox.height))).toBeLessThan(2);
  await scroller.evaluate((element) => { element.scrollTop = 500; });
  await expect(rowWith(3)).toHaveCount(1);
  const before = await place(16);
  // Scroll until rows 3 and 5 and their details leave the DOM; row 16 must stay where it was.
  await scroller.evaluate((element) => { element.scrollTop = 1100; });
  await expect(rowWith(3)).toHaveCount(0);
  expect(Math.abs(await place(16) - before)).toBeLessThan(2);
  await scroller.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await page.getByRole('button', { name: 'Mostrar detalle de la fila 500' }).click();
  await scroller.evaluate((element) => { element.scrollTop = element.scrollHeight; });
  await expect(page.getByText('Fila 500: detalle')).toBeInViewport();
  await scroller.evaluate((element) => { element.scrollTop = 0; });
  await expect(page.getByText('Fila 3: detalle')).toBeVisible();
  expect(problems).toEqual([]);
});
