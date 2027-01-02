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

test('finds a video that loads only on scroll and an image inside SVG', () => {
  const video = { videoWidth: 0, videoHeight: 0, poster: '', getAttribute: () => null, querySelectorAll: () => [element({ 'data-src': 'lazy.mp4' })] };
  const found = scan({
    video: [video],
    'svg image': [element({ href: 'map.png' }), element({ 'xlink:href': 'old.png' })]
  });
  assert.deepEqual(found, [
    ['video', 'https://site.test/lazy.mp4'],
    ['image', 'https://site.test/map.png'],
    ['image', 'https://site.test/old.png']
  ]);
});

test('finds backgrounds a lazy loader has not set yet, and skips colours and settings', () => {
  const found = scan({
    '[data-bg], [data-background], [data-background-image]': [
      element({ 'data-bg': 'hero.jpg' }),
      element({ 'data-background-image': "url('banner.webp')" }),
      element({ 'data-background': '#ff8800' }),
      element({ 'data-bg': 'dark' })
    ]
  });
  assert.deepEqual(found, [
    ['image', 'https://site.test/hero.jpg'],
    ['image', 'https://site.test/banner.webp']
  ]);
});

test('finds audio that loads only on scroll', () => {
  const audio = (own, sources = []) => ({ ...element(own), querySelectorAll: () => sources.map(element) });
  const found = scan({ audio: [audio({ 'data-src': 'one.mp3' }), audio({}, [{ 'data-src': 'two.ogg' }])] });
  assert.deepEqual(found, [
    ['audio', 'https://site.test/one.mp3'],
    ['audio', 'https://site.test/two.ogg']
  ]);
});
