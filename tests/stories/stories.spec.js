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
  expect([...new Set(entries.map((entry) => entry.title))]).toEqual(['Tabla', 'Edición', 'Fotos', 'Datos remotos',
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
