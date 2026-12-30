// Runs the gallery script against a very small stand-in for the page and the extension APIs.
import test from 'node:test';
import assert from 'node:assert/strict';

const element = () => ({
  handlers: {}, style: {}, dataset: {}, classList: { toggle() {} },
  addEventListener(type, fn) { this.handlers[type] = fn; },
  setAttribute() {}, append() {}, querySelector: () => null
});
const byId = {};
const $ = (id) => (byId[id] ||= element());
let onPage = ['data:image/png;base64,AAAA', 'data:image/png;base64,BBBB'];
const item = (url) => ({ url, kind: 'image', width: 100, height: 100 });

globalThis.document = { getElementById: $, createElement: element, createDocumentFragment: element, title: '' };
globalThis.location = { search: '?tab=1' };
globalThis.chrome = {
  storage: {
    sync: { get: async () => ({}) },
    session: { get: async () => ({}), set: async () => {} }
  },
  scripting: {
    executeScript: async () => [{ frameId: 0, result: { title: 'T', pageUrl: 'https://site.test/', items: onPage.map(item) } }]
  },
  downloads: { download: async () => { throw new Error('Invalid filename'); } }
};

await import('../src/gallery.js');
await new Promise((resolve) => setTimeout(resolve, 20));

test('a failed ZIP save says so and leaves the buttons usable', async () => {
  $('select-all').handlers.click();
  await $('zip').handlers.click().catch(() => {});
  assert.equal($('zip').disabled, false);
  assert.match($('job-text').textContent, /Couldn't save the ZIP.*Invalid filename/);
});

test('rescanning drops selected files that are no longer on the page', async () => {
  $('select-all').handlers.click();
  onPage = onPage.slice(0, 1);
  await $('rescan').handlers.click();
  assert.equal($('selected').textContent, '1 selected');
});

test('a web page sent in place of a file is left out of the ZIP', async () => {
  onPage = ['data:image/png;base64,CCCC'];
  await $('rescan').handlers.click();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response('<!DOCTYPE html><p>Please sign in', { headers: { 'content-type': 'text/html; charset=utf-8' } });
  try {
    $('select-all').handlers.click();
    await $('zip').handlers.click();
    assert.match($('job-text').textContent, /Every file failed to fetch/);
  } finally {
    globalThis.fetch = realFetch;
  }
});
