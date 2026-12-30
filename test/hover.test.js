// Runs the hover script against a very small stand-in for a page, and clicks Save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

async function save(img) {
  const handlers = {};
  const sent = [];
  const button = { addEventListener: (type, fn) => (handlers.click = fn), classList: { add() {}, remove() {} } };
  const host = { style: {}, addEventListener() {}, isConnected: true, attachShadow: () => ({ set innerHTML(_) {}, querySelector: (s) => (s === 'button' ? button : {}) }) };
  class HTMLImageElement {}
  const target = Object.assign(new HTMLImageElement(), {
    complete: true,
    naturalWidth: 400,
    naturalHeight: 300,
    isConnected: true,
    alt: '',
    getBoundingClientRect: () => ({ width: 400, top: 10, bottom: 300, right: 400 }),
    getAttribute: (name) => (name === 'srcset' ? img.srcset : null),
    src: img.src,
    currentSrc: img.src
  });
  runInNewContext(readFileSync(new URL('../src/hover.js', import.meta.url), 'utf8'), {
    window: {},
    document: { baseURI: 'https://site.test/', createElement: () => host, body: { append() {} }, addEventListener: (type, fn) => (handlers[type] = fn) },
    chrome: { storage: { sync: { get: async () => ({}) } }, runtime: { sendMessage: async (m) => (sent.push(m), { ok: true }) } },
    addEventListener() {},
    HTMLImageElement,
    URL,
    innerWidth: 1000,
    innerHeight: 800,
    setTimeout,
    clearTimeout,
    location: { href: 'https://site.test/' }
  });
  handlers.mouseover({ target });
  await handlers.click({ isTrusted: true, preventDefault() {}, stopPropagation() {} });
  return sent[0].url;
}

test('Save takes the largest image the srcset offers', async () => {
  assert.equal(await save({ src: 'https://site.test/s.jpg', srcset: 's.jpg 400w, l.jpg 1600w, m.jpg 800w' }), 'https://site.test/l.jpg');
});

test('Save keeps the picture on screen when the srcset does not list it', async () => {
  assert.equal(await save({ src: 'https://site.test/wide.webp', srcset: 's.jpg 400w, l.jpg 1600w' }), 'https://site.test/wide.webp');
  assert.equal(await save({ src: 'https://site.test/plain.jpg', srcset: null }), 'https://site.test/plain.jpg');
});
