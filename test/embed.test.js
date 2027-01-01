import test from 'node:test';
import assert from 'node:assert/strict';
import { scanPage } from '../src/lib/scan.js';

const element = (attributes) => ({ getAttribute: (name) => attributes[name] ?? null });

// Just enough of a page for scanPage: elements answered by selector.
function scan(bySelector) {
  globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: (s) => bySelector[s] || [] };
  globalThis.location = { href: 'https://site.test/' };
  return scanPage().items.map((item) => [item.kind, item.url]);
}

test('finds documents shown inside the page by object, embed and iframe', () => {
  const found = scan({
    'object[data], embed[src], iframe[src]': [
      element({ data: 'manual.pdf' }),
      element({ src: 'deck.pdf#page=2' }),
      element({ src: 'https://video.test/embed/abc' })
    ]
  });
  assert.deepEqual(found, [
    ['document', 'https://site.test/manual.pdf'],
    ['document', 'https://site.test/deck.pdf#page=2']
  ]);
});
