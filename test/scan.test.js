import test from 'node:test';
import assert from 'node:assert/strict';
import { scanPage } from '../src/lib/scan.js';

// Just enough of a page for scanPage: one <img> with a srcset.
function scanSrcset(srcset) {
  const img = {
    alt: '',
    src: 'https://site.test/small.jpg',
    hasAttribute: (name) => name === 'srcset',
    getAttribute: (name) => (name === 'srcset' ? srcset : null)
  };
  globalThis.document = { images: [img], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: () => [] };
  globalThis.location = { href: 'https://site.test/' };
  return scanPage().items.map((item) => item.url);
}

test('picks the largest srcset entry when there is no space after the comma', () => {
  assert.ok(scanSrcset('a.jpg 100w,b.jpg 200w').includes('https://site.test/b.jpg'));
  assert.ok(scanSrcset('one.jpg 1x,two.jpg 2x').includes('https://site.test/two.jpg'));
});

test('keeps commas that are part of an address', () => {
  const found = scanSrcset('cdn/w_10,h_20/a.jpg 100w, cdn/w_30,h_40/a.jpg 300w');
  assert.ok(found.includes('https://site.test/cdn/w_30,h_40/a.jpg'));
});
