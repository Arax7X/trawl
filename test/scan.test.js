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

test('finds the largest image a lazy loader has not swapped in yet', () => {
  const img = {
    alt: '',
    src: 'https://site.test/blank.gif',
    hasAttribute: () => false,
    getAttribute: (name) => (name === 'data-srcset' ? 's.jpg 400w, l.jpg 1600w' : null)
  };
  globalThis.document = { images: [img], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: () => [] };
  globalThis.location = { href: 'https://site.test/' };
  assert.ok(scanPage().items.some((item) => item.url === 'https://site.test/l.jpg'));
});

test('takes the backslashes out of CSS addresses, so inline SVG stays whole', () => {
  // What getComputedStyle returns for a background written with quotes inside.
  const bg = String.raw`url("data:image/svg+xml;utf8,<svg id=\"a\"><rect fill=\"url(\"%23g\")\"/>\a </svg>"), url("b.png")`;
  const element = {};
  globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body: { getElementsByTagName: () => [element] }, querySelectorAll: () => [] };
  globalThis.location = { href: 'https://site.test/' };
  globalThis.getComputedStyle = () => ({ backgroundImage: bg });
  const urls = scanPage().items.map((item) => item.url);
  assert.equal(urls.length, 2);
  assert.ok(!urls[0].includes('\\'), urls[0]);
  assert.ok(urls[0].endsWith('</svg>'), urls[0]);
  assert.equal(urls[1], 'https://site.test/b.png');
});

function scanLinks(hrefs) {
  const links = hrefs.map((href) => ({ textContent: '', getAttribute: () => href }));
  globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: (s) => (s === 'a[href]' ? links : []) };
  globalThis.location = { href: 'https://site.test/' };
  return scanPage().items.map((item) => item.url);
}

test('leaves out wiki pages about a file and takes the raw file on GitHub', () => {
  assert.deepEqual(
    scanLinks([
      '/wiki/File:Cat.jpg',
      'https://de.wikipedia.org/wiki/Datei%3AHund.png',
      'https://github.com/o/r/blob/main/shot.png',
      'https://upload.wikimedia.org/wikipedia/commons/a/a9/Cat.jpg'
    ]),
    ['https://github.com/o/r/raw/main/shot.png', 'https://upload.wikimedia.org/wikipedia/commons/a/a9/Cat.jpg']
  );
});

test('finds a background image set on the page body', () => {
  const inner = { alt: '', src: 'https://site.test/shadow.jpg', naturalWidth: 300, naturalHeight: 200, hasAttribute: () => false, getAttribute: () => null };
  const shadow = { querySelectorAll: (s) => (s === 'img' ? [inner] : []) };
  const body = { getElementsByTagName: () => [] };
  globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body, querySelectorAll: (s) => (s === '*' ? [{ shadowRoot: shadow }] : []) };
  globalThis.location = { href: 'https://site.test/' };
  globalThis.getComputedStyle = (el) => ({ backgroundImage: el === body ? 'url("paper.png")' : 'none' });
  assert.deepEqual(scanPage().items.map((item) => item.url), ['https://site.test/shadow.jpg', 'https://site.test/paper.png']);
});

test('lists an og:video only when it is a video file, not a player page', () => {
  const meta = (property, content) => ({ getAttribute: (name) => (name === 'property' ? property : name === 'content' ? content : null) });
  const scanMeta = (video, type) => {
    const videos = [meta('og:video', video)];
    const types = type ? [meta('og:video:type', type)] : [];
    globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: (s) => (s === 'meta[property="og:video:type"]' ? types : s.startsWith('meta[') ? videos : []) };
    globalThis.location = { href: 'https://site.test/' };
    return scanPage().items.map((item) => item.url);
  };
  assert.deepEqual(scanMeta('https://www.youtube.com/embed/abc', 'text/html'), []);
  assert.deepEqual(scanMeta('https://player.site.test/v/1'), []);
  assert.deepEqual(scanMeta('/clip.mp4'), ['https://site.test/clip.mp4']);
  assert.deepEqual(scanMeta('https://cdn.test/stream/1', 'video/mp4'), ['https://cdn.test/stream/1']);
});

test('asks Dropbox for the file, not its preview page', () => {
  assert.deepEqual(
    scanLinks(['https://www.dropbox.com/s/abc/report.pdf?dl=0', 'https://www.dropbox.com/scl/fi/x1/photo.jpg?rlkey=k9&raw=0', 'https://dropbox.com.evil.test/s/abc/a.pdf?dl=0']),
    ['https://www.dropbox.com/s/abc/report.pdf?dl=1', 'https://www.dropbox.com/scl/fi/x1/photo.jpg?rlkey=k9&dl=1', 'https://dropbox.com.evil.test/s/abc/a.pdf?dl=0']
  );
});
