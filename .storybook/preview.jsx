import { useLayoutEffect } from 'react';
import { Table, TableEdit } from '@isai_dev/data_table_lib';
import { pt, fr } from '@isai_dev/data_table_lib/locales';
import '@isai_dev/data_table_lib/style.css';
import shadcn from '@isai_dev/data_table_lib/themes/shadcn.css?inline';
import tailwind from '@isai_dev/data_table_lib/themes/tailwind.css?inline';
import './preview.css';

// The compiled package has short names; the code panel needs the public ones.
Table.displayName = 'Table';
TableEdit.displayName = 'TableEdit';

const languages = { en: 'en', pt, fr };
const themes = { default: '', shadcn, tailwind };

// An app imports one theme; here the toolbar swaps it, so it lives in a <style> of its own.
function applyTheme(name) {
  let style = document.getElementById('dt-story-theme');
  if (!style) {
    style = document.createElement('style');
    style.id = 'dt-story-theme';
    document.head.append(style);
  }
  style.textContent = themes[name] ?? '';
}

function Surroundings({ theme, scheme, children }) {
  useLayoutEffect(() => {
    applyTheme(theme);
    document.documentElement.classList.toggle('dark', scheme === 'dark');
    document.documentElement.classList.toggle('light', scheme !== 'dark');
  }, [theme, scheme]);
  return children;
}

function withToolbar(Story, { args, globals }) {
  const locale = languages[globals.locale];
  return <Surroundings theme={globals.theme} scheme={globals.scheme}>
    <Story args={locale ? { ...args, locale } : args} />
  </Surroundings>;
}

const select = (title, icon, items) => ({ toolbar: { title, icon, items, dynamicTitle: true } });

export default {
  decorators: [withToolbar],
  initialGlobals: { locale: 'es', theme: 'default', scheme: 'light' },
  globalTypes: {
    locale: { description: 'Idioma de los controles', ...select('Idioma', 'globe', [
      { value: 'es', title: 'Español' }, { value: 'en', title: 'English' },
      { value: 'pt', title: 'Português' }, { value: 'fr', title: 'Français' }]) },
    theme: { description: 'Tema', ...select('Tema', 'paintbrush', [
      { value: 'default', title: 'Por defecto' }, { value: 'shadcn', title: 'shadcn/ui' },
      { value: 'tailwind', title: 'Tailwind' }]) },
    scheme: { description: 'Claro u oscuro', ...select('Claro', 'contrast', [
      { value: 'light', title: 'Claro' }, { value: 'dark', title: 'Oscuro' }]) }
  },
  tags: ['autodocs'],
  parameters: {
    layout: 'padded',
    backgrounds: { disable: true },
    controls: { expanded: true },
    docs: { codePanel: true },
    a11y: { test: 'error' }
  }
};
