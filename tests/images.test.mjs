import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';
import { cloudinaryLoader, imgixLoader, nextImageLoader, urlLoader } from '../dist/images.js';
import { loaderSources } from '../src/imageSources.js';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const dialog = window.HTMLDialogElement.prototype;
dialog.showModal = function () { this.open = true; };
dialog.close = function () { this.open = false; };
const { render, screen, fireEvent, cleanup } = await import('@testing-library/react');
const { Table } = await import('../dist/index.js');
afterEach(cleanup);
const h = React.createElement;

test('Cloudinary: public ids upload, absolute URLs fetch, quality and format automatic', () => {
  const loader = cloudinaryLoader({ cloudName: 'demo' });
  assert.equal(loader({ src: '/productos/silla.jpg', width: 64 }),
    'https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,c_limit,w_64/productos/silla.jpg');
  assert.equal(loader({ src: 'https://x.com/a b.jpg', width: 320, quality: 60 }),
    'https://res.cloudinary.com/demo/image/fetch/f_auto,q_60,c_limit,w_320/https%3A%2F%2Fx.com%2Fa%20b.jpg');
  assert.throws(() => cloudinaryLoader({}), /cloudName/);
});

test('Imgix, Next and template loaders', () => {
  assert.equal(imgixLoader({ domain: 'tienda.imgix.net' })({ src: '/a.jpg?v=2', width: 96 }),
    'https://tienda.imgix.net/a.jpg?v=2&auto=format&fit=max&w=96');
  assert.equal(imgixLoader()({ src: '/a.jpg', width: 96, quality: 50 }), '/a.jpg?auto=format&fit=max&w=96&q=50');
  assert.equal(nextImageLoader()({ src: '/fotos/a.jpg', width: 42 }), '/_next/image?url=%2Ffotos%2Fa.jpg&w=48&q=75');
  assert.equal(nextImageLoader()({ src: 'https://cdn.x/a.jpg', width: 9999 }),
    '/_next/image?url=https%3A%2F%2Fcdn.x%2Fa.jpg&w=3840&q=75');
  assert.equal(urlLoader('https://x.com/cdn-cgi/image/width={width},quality={quality}/{src}')({ src: '/a.jpg', width: 64 }),
    'https://x.com/cdn-cgi/image/width=64,quality=75/a.jpg');
});

const loader = ({ src, width }) => `${src}?w=${width}`;

test('sources depend on where the photo shows; own srcSet, data and blob URLs are left alone', () => {
  assert.deepEqual(loaderSources({ source: 'a.jpg', alt: 'A' }, loader, 'avatar'),
    { source: 'a.jpg?w=42', alt: 'A', srcSet: 'a.jpg?w=42 1x, a.jpg?w=84 2x', sizes: undefined });
  const gallery = loaderSources({ source: 'a.jpg' }, loader, 'gallery');
  assert.equal(gallery.source, 'a.jpg?w=640');
  assert.match(gallery.srcSet, /^a\.jpg\?w=160 160w, .* a\.jpg\?w=1200 1200w$/);
  assert.equal(gallery.sizes, '(max-width: 640px) 100vw, 33vw');
  assert.equal(loaderSources({ source: 'a.jpg' }, loader, 'preview').sizes, '(max-width: 760px) 92vw, 760px');
  const own = { source: 'a.jpg', srcSet: 'a-2x.jpg 2x' };
  assert.equal(loaderSources(own, loader, 'avatar'), own);
  assert.equal(loaderSources({ source: 'data:image/png;base64,AA' }, loader, 'avatar').srcSet, undefined);
  assert.equal(loaderSources({ source: 'blob:http://x/1' }, loader, 'avatar').srcSet, undefined);
  assert.equal(loaderSources({ source: 'a.jpg' }, null, 'avatar').srcSet, undefined);
});

const rows = [{ id: 1, name: 'Ana', photo: 'ana.jpg', plain: 'ana.jpg' },
  { id: 2, name: 'Luis', photo: { src: 'luis.jpg', srcSet: 'luis-own.jpg 2x' } }];

test('the table loader reaches cells and the viewer; a column can turn it off', () => {
  const columns = [{ field: 'name', headerName: 'Nombre' },
    { field: 'photo', headerName: 'Foto', type: 'image', previewable: true },
    { field: 'plain', headerName: 'Sin cargador', type: 'image', imageLoader: null }];
  const { container } = render(h(Table, { columns, rows, imageLoader: loader, imageView: 'avatar' }));
  const [ana, plain] = container.querySelectorAll('tbody tr:first-child img');
  assert.equal(ana.getAttribute('src'), 'ana.jpg?w=42');
  assert.equal(ana.getAttribute('srcset'), 'ana.jpg?w=42 1x, ana.jpg?w=84 2x');
  assert.equal(ana.getAttribute('sizes'), null, 'density descriptors need no sizes');
  assert.equal(plain.getAttribute('src'), 'ana.jpg');
  assert.equal(container.querySelector('tbody tr:nth-child(2) img').getAttribute('srcset'), 'luis-own.jpg 2x');
  fireEvent.click(screen.getAllByRole('button', { name: /Ana/ })[0]);
  const viewer = document.querySelector('.dt-image-dialog img');
  assert.equal(viewer.getAttribute('src'), 'ana.jpg?w=1080');
  assert.match(viewer.getAttribute('srcset'), /ana\.jpg\?w=1520 1520w$/);
});

test('a column loader wins over the table loader', () => {
  const { container } = render(h(Table, { rows, imageLoader: loader, imageView: 'thumbnail',
    columns: [{ field: 'photo', type: 'image', imageLoader: ({ src, width }) => `cdn/${width}/${src}` }] }));
  assert.equal(container.querySelector('img').getAttribute('src'), 'cdn/64/ana.jpg');
});
