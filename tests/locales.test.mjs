import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import React from 'react';
import { JSDOM } from 'jsdom';
import { localeLabels, resolveLocale } from '../src/locales.js';
import { convertValue } from '../src/importRows.js';
import { pt, fr } from '../dist/locales.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, cleanup } = await import('@testing-library/react');
const { Table, TableEdit } = await import('../dist/index.js');
afterEach(cleanup);
const h = React.createElement;

const languages = { es: localeLabels.es, en: localeLabels.en, pt: pt.labels, fr: fr.labels };

test('every language has the same texts, of the same kind, with nothing empty', () => {
  const expected = Object.keys(localeLabels.es).sort();
  for (const [name, labels] of Object.entries(languages)) {
    assert.deepEqual(Object.keys(labels).sort(), expected, name);
    for (const key of expected) {
      const reference = localeLabels.es[key];
      assert.equal(typeof labels[key], typeof reference, `${name}.${key}`);
      if (typeof reference === 'function') {
        assert.equal(labels[key].length, reference.length, `${name}.${key} arguments`);
        const text = labels[key](...Array.from({ length: reference.length }, (_, index) => index + 7));
        assert.ok(text.trim() && !/undefined|NaN/.test(text), `${name}.${key}: ${text}`);
      } else assert.ok(labels[key].trim(), `${name}.${key}`);
    }
  }
});

test('functions use every value they receive, as Spanish does', () => {
  const marks = ['§1', '§2', '§3'];
  for (const key of Object.keys(localeLabels.es)) {
    const reference = localeLabels.es[key];
    if (typeof reference !== 'function') continue;
    const used = (text) => marks.filter((mark) => text.includes(mark));
    for (const [name, labels] of Object.entries(languages)) {
      assert.deepEqual(used(labels[key](...marks)), used(reference(...marks)), `${name}.${key}`);
    }
  }
});

test('TableLabels declares exactly the texts that exist', async () => {
  const types = await readFile(new URL('../src/index.d.ts', import.meta.url), 'utf8');
  const body = /export interface TableLabels \{([\s\S]*?)\n\}/.exec(types)[1];
  const declared = [...body.matchAll(/^ {2}(\w+)\?:/gm)].map((match) => match[1]).sort();
  assert.deepEqual(declared, Object.keys(localeLabels.es).sort());
});

test('plurals follow each language', () => {
  assert.equal(fr.labels.importSummary(0, 0), '0 ligne valide');
  assert.equal(fr.labels.importSummary(2, 1), '2 lignes valides · 1 avec erreurs');
  assert.equal(fr.labels.importConfirm(3, 2), 'Ajouter 3 lignes (2 avec erreurs seront ignorées)');
  assert.equal(pt.labels.importSummary(1, 0), '1 linha válida');
  assert.equal(pt.labels.importConfirm(2, 1), 'Adicionar 2 linhas (1 com erros será ignorada)');
  assert.equal(pt.labels.selectedCount(2), '2 selecionados');
});

test('custom locales fall back to English; bad codes and unknown names do not break', () => {
  const italian = resolveLocale({ code: 'it', labels: { save: 'Salva', cancel: undefined } });
  assert.equal(italian.code, 'it');
  assert.equal(italian.words.save, 'Salva');
  assert.equal(italian.words.cancel, 'Cancel');
  assert.equal(resolveLocale({ code: 'not a tag' }).code, 'en');
  assert.equal(resolveLocale({}).code, 'en');
  assert.equal(resolveLocale('de').code, 'es');
  assert.equal(resolveLocale(undefined).code, 'es');
});

test('importing understands yes and no in the four languages', () => {
  const column = { field: 'a', type: 'switch' };
  for (const text of ['Sim', 'Oui', 'VRAI', 'Verdadeiro', 'sí', 'yes']) {
    assert.deepEqual(convertValue(text, column, pt.labels), { value: true }, text);
  }
  for (const text of ['Não', 'Non', 'faux', 'Falso', 'no']) {
    assert.deepEqual(convertValue(text, column, fr.labels), { value: false }, text);
  }
});

const rows = [{ id: 1, name: 'Zoé' }, { id: 2, name: 'Élise' }];
const columns = [{ field: 'name', headerName: 'Nom', type: 'text', sortable: true, filterable: true }];

test('a table in French: controls, lang and alphabetical order; labels win', () => {
  const { container } = render(h(Table, { rows, columns, locale: fr, searchable: true, paginationEnabled: true,
    csvExport: { formats: ['csv', 'xlsx', 'print'] }, labels: { next: 'Page suivante' } }));
  assert.equal(container.querySelector('.dt-container').lang, 'fr-FR');
  for (const name of ['Exporter en CSV', 'Exporter vers Excel', 'Imprimer / PDF', 'Précédent', 'Page suivante']) {
    assert.ok(screen.getByRole('button', { name }), name);
  }
  assert.ok(screen.getByText('1–2 sur 2'));
  fireEvent.click(screen.getByRole('button', { name: /Nom/ }));
  assert.deepEqual([...container.querySelectorAll('tbody td')].map((cell) => cell.textContent), ['Élise', 'Zoé']);
});

test('a failed save without a message uses the language, English included', async () => {
  for (const [locale, save, message] of [[pt, 'Salvar', 'Não foi possível salvar'], ['en', 'Save', 'Could not save'],
    ['es', 'Guardar', 'No se pudo guardar']]) {
    const { unmount } = render(h(TableEdit, { rows, columns, locale, editMode: 'save',
      onSave: () => Promise.reject(new Error('')) }));
    fireEvent.change(screen.getAllByDisplayValue('Zoé')[0], { target: { value: 'Zoe' } });
    fireEvent.click(screen.getByRole('button', { name: save }));
    assert.ok(await screen.findByText(message));
    unmount();
  }
});
