import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true });
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let blobs = 0;
const revoked = [];
URL.createObjectURL = () => `blob:http://localhost/${++blobs}`;
URL.revokeObjectURL = (url) => revoked.push(url);
const { render, screen, fireEvent, waitFor, within, cleanup, act } = await import('@testing-library/react');
const { TableEdit } = await import('../dist/index.js');
const { xhrUpload, cloudinaryUpload } = await import('../dist/images.js');
const { accepts } = await import('../src/usePhotoUploads.js');
afterEach(cleanup);
const h = React.createElement;

/** An upload the test finishes, fails or watches being cancelled. */
function controlledUpload() {
  const calls = [];
  const upload = (file, context) => new Promise((resolve, reject) => {
    calls.push({ file, context, resolve, reject });
    context.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
  });
  return { upload, calls };
}
const photo = (name = 'nueva.png', type = 'image/png', size = 10) =>
  new window.File([new Uint8Array(size)], name, { type });
const drop = (target, file) => {
  const dataTransfer = { types: ['Files'], files: [file], dropEffect: 'none' };
  fireEvent.dragEnter(target, { dataTransfer });
  fireEvent.dragOver(target, { dataTransfer });
  fireEvent.drop(target, { dataTransfer });
};
const rows = [{ id: 1, name: 'Ana', photo: 'ana.jpg' }, { id: 2, name: 'Luis', photo: null }];

test('accept rules: types, wildcards and extensions', () => {
  assert.equal(accepts({ name: 'a.png', type: 'image/png' }), true);
  assert.equal(accepts({ name: 'a.pdf', type: 'application/pdf' }), false);
  assert.equal(accepts({ name: 'A.HEIC', type: '' }, 'image/*,.heic'), true);
  assert.equal(accepts({ name: 'a.gif', type: 'image/gif' }, 'image/png, image/jpeg'), false);
});

test('immediate mode: dropping shows a preview and progress, then sends the value', async () => {
  const { upload, calls } = controlledUpload();
  const changes = [];
  const { container } = render(h(TableEdit, { rows, columns: [{ field: 'name', headerName: 'Nombre' },
    { field: 'photo', headerName: 'Foto', type: 'image', upload, onValueChange: (value, row) => changes.push([value, row.id]) }] }));
  const cell = screen.getAllByRole('group', { name: 'Foto' })[0];
  drop(cell, photo());
  assert.equal(calls.length, 1);
  assert.equal(calls[0].file.name, 'nueva.png');
  assert.equal(calls[0].context.row.id, 1);
  assert.equal(within(cell).getByRole('img').getAttribute('src'), 'blob:http://localhost/1');
  assert.equal(cell.getAttribute('aria-busy'), 'true');
  act(() => calls[0].context.onProgress(0.42));
  assert.equal(within(cell).getByRole('progressbar').getAttribute('value'), '0.42');
  assert.ok(within(cell).getByText('Subiendo Foto: 42 %'));
  await act(async () => calls[0].resolve('https://cdn/ana-2.jpg'));
  assert.deepEqual(changes, [['https://cdn/ana-2.jpg', 1]]);
  assert.ok(revoked.includes('blob:http://localhost/1'), 'preview released');
  assert.equal(cell.getAttribute('aria-busy'), null);
  void container;
});

test('cancel aborts; failure offers retry; wrong files are explained', async () => {
  const { upload, calls } = controlledUpload();
  const changes = [];
  render(h(TableEdit, { rows, columns: [{ field: 'photo', headerName: 'Foto', type: 'image', upload,
    maxSize: 100, onValueChange: (value) => changes.push(value) }] }));
  const [first, second] = screen.getAllByRole('group', { name: 'Foto' });
  drop(first, photo());
  fireEvent.click(within(first).getByRole('button', { name: 'Cancelar' }));
  assert.equal(calls[0].context.signal.aborted, true);
  await waitFor(() => assert.ok(first.getAttribute('aria-busy') === null));
  assert.equal(within(first).getByRole('img').getAttribute('src'), 'ana.jpg');

  drop(second, photo());
  await act(async () => calls[1].reject(new Error('Servidor lleno')));
  assert.ok(within(second).getByText('Servidor lleno'));
  fireEvent.click(within(second).getByRole('button', { name: 'Reintentar' }));
  assert.equal(calls.length, 3);
  assert.equal(calls[2].file, calls[1].file, 'same file again');
  await act(async () => calls[2].resolve({ src: 'luis.jpg', width: 10, height: 10 }));
  assert.deepEqual(changes, [{ src: 'luis.jpg', width: 10, height: 10 }]);

  drop(first, photo('doc.pdf', 'application/pdf'));
  assert.ok(within(first).getByText('Ese archivo no es una imagen admitida.'));
  drop(first, photo('big.png', 'image/png', 500));
  assert.ok(within(first).getByText('La foto supera 1 KB.'));
  assert.equal(calls.length, 3, 'rejected files never upload');
});

test('save mode: the photo enters the draft and Save waits for running uploads', async () => {
  const { upload, calls } = controlledUpload();
  const saved = [];
  render(h(TableEdit, { rows, editMode: 'save', onSave: (row) => { saved.push(row); },
    columns: [{ field: 'name', headerName: 'Nombre', type: 'text' },
      { field: 'photo', headerName: 'Foto', type: 'image', upload, removable: true }] }));
  const [cell] = screen.getAllByRole('group', { name: 'Foto' });
  fireEvent.change(screen.getAllByRole('textbox', { name: 'Nombre' })[0], { target: { value: 'Ana B' } });
  drop(cell, photo());
  const save = screen.getByRole('button', { name: 'Subiendo foto…' });
  assert.equal(save.disabled, true);
  await act(async () => calls[0].resolve('ana-2.jpg'));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
  await waitFor(() => assert.equal(saved.length, 1));
  assert.equal(saved[0].name, 'Ana B', 'edits made during the upload are kept');
  assert.equal(saved[0].photo, 'ana-2.jpg');
});

test('remove sets null; choosing a file uses the hidden picker; cancelling the row stops uploads', async () => {
  const { upload, calls } = controlledUpload();
  const { container } = render(h(TableEdit, { rows, editMode: 'save', onSave() {},
    columns: [{ field: 'photo', headerName: 'Foto', type: 'image', upload, removable: true }] }));
  const [cell] = screen.getAllByRole('group', { name: 'Foto' });
  fireEvent.click(within(cell).getByRole('button', { name: 'Quitar foto: Foto' }));
  assert.ok(within(cell).getByText('Sin foto'));
  fireEvent.change(cell.querySelector('input[type="file"]'), { target: { files: [photo()] } });
  assert.equal(calls.length, 1);
  fireEvent.click(cell.closest('tr').querySelector('[data-dt-action="cancel"]'));
  assert.equal(calls[0].context.signal.aborted, true);
  void container;
});

/** A fake XMLHttpRequest the test drives. */
function fakeXhr() {
  const sent = [];
  class FakeRequest {
    constructor() { this.upload = {}; this.headers = {}; sent.push(this); }
    open(method, url) { Object.assign(this, { method, url }); }
    setRequestHeader(name, value) { this.headers[name] = value; }
    send(body) { this.body = body; }
    abort() { this.onabort?.(); }
    respond(status, text) { this.status = status; this.responseText = text; this.onload(); }
  }
  globalThis.XMLHttpRequest = FakeRequest;
  return sent;
}

test('xhrUpload: form data, headers, progress, URL from JSON, errors and abort', async () => {
  const sent = fakeXhr();
  const send = xhrUpload({ url: '/api/fotos', headers: { Authorization: 'Bearer t' }, fields: { carpeta: 'a' } });
  const progress = [];
  // Node's FormData takes Node's File; a browser uses its own.
  const file = new globalThis.File([new Uint8Array(10)], 'nueva.png', { type: 'image/png' });
  const done = send(file, { row: {}, onProgress: (value) => progress.push(value) });
  await new Promise((resolve) => setTimeout(resolve, 0));
  const [request] = sent;
  assert.equal(request.method, 'POST');
  assert.equal(request.url, '/api/fotos');
  assert.equal(request.headers.Authorization, 'Bearer t');
  assert.equal(request.body.get('carpeta'), 'a');
  assert.equal(request.body.get('file').name, 'nueva.png');
  request.upload.onprogress({ lengthComputable: true, loaded: 5, total: 10 });
  request.respond(201, '{"url":"https://cdn/x.png"}');
  assert.equal(await done, 'https://cdn/x.png');
  assert.deepEqual(progress, [0.5]);

  const failed = send(file, {});
  await new Promise((resolve) => setTimeout(resolve, 0));
  sent[1].respond(413, '{"error":{"message":"Muy grande"}}');
  await assert.rejects(failed, /Muy grande/);

  const controller = new AbortController();
  const aborted = xhrUpload({ url: async () => 'https://s3/firmada', method: 'PUT', body: (given) => given })(file,
    { signal: controller.signal });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent[2].method, 'PUT');
  assert.equal(sent[2].body, file, 'bare file for presigned URLs');
  controller.abort();
  await assert.rejects(aborted, { name: 'AbortError' });
});

test('cloudinaryUpload: unsigned preset, URL or public id with size', async () => {
  const sent = fakeXhr();
  const done = cloudinaryUpload({ cloudName: 'demo', uploadPreset: 'tabla', folder: 'productos' })(photo(), {});
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(sent[0].url, 'https://api.cloudinary.com/v1_1/demo/image/upload');
  assert.equal(sent[0].body.get('upload_preset'), 'tabla');
  assert.equal(sent[0].body.get('folder'), 'productos');
  sent[0].respond(200, JSON.stringify({ secure_url: 'https://res.cloudinary.com/demo/image/upload/v1/productos/x.png',
    public_id: 'productos/x', format: 'png', width: 640, height: 480 }));
  assert.deepEqual(await done, { src: 'https://res.cloudinary.com/demo/image/upload/v1/productos/x.png', width: 640, height: 480 });
  const ids = cloudinaryUpload({ cloudName: 'demo', uploadPreset: 'tabla', publicIds: true })(photo(), {});
  await new Promise((resolve) => setTimeout(resolve, 0));
  sent[1].respond(200, JSON.stringify({ public_id: 'x', format: 'png', width: 1, height: 1 }));
  assert.equal((await ids).src, 'x.png');
  assert.throws(() => cloudinaryUpload({ cloudName: 'demo' }), /uploadPreset/);
});
