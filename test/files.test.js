import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareNames, fileNameFor, folderFor, sanitize, uniqueNames } from '../src/lib/files.js';
import { countByKind, filterItems } from '../src/lib/core.js';

test('fileNameFor keeps real names and extensions', () => {
  assert.equal(fileNameFor({ url: 'https://x.com/a/sunset%20beach.JPG?w=200', kind: 'image' }, 0), 'sunset beach.jpg');
  assert.equal(fileNameFor({ url: 'https://x.com/img/12345', kind: 'image' }, 0, 'image/webp'), '12345.webp');
  assert.equal(fileNameFor({ url: 'https://x.com/', kind: 'video' }, 2), 'video-3.mp4');
  assert.equal(fileNameFor({ url: 'data:image/png;base64,AAAA', kind: 'image' }, 4), 'image-5.png');
});

test('sanitize strips characters that break file systems', () => {
  assert.equal(sanitize('a/b:c*?"<>|d'), 'a-b-c-d');
  assert.equal(sanitize('...'), 'file');
});

test('uniqueNames numbers duplicates', () => {
  assert.deepEqual(uniqueNames(['a.jpg', 'A.jpg', 'b.png', 'a.jpg']), ['a.jpg', 'A (2).jpg', 'b.png', 'a (3).jpg']);
});

test('folderFor expands domain and date', () => {
  const d = new Date(2026, 11, 18);
  assert.equal(folderFor('Trawl/{domain}/{date}', 'https://www.example.com/x', d), 'Trawl/example.com/2026-12-18');
  assert.equal(folderFor('', 'https://example.com'), '');
});

test('filterItems applies kind, size and search filters', () => {
  const items = [
    { url: 'https://x.com/icon.png', kind: 'image', width: 16, height: 16, alt: '' },
    { url: 'https://x.com/hero.jpg', kind: 'image', width: 1600, height: 900, alt: 'Mountain' },
    { url: 'https://x.com/lazy.jpg', kind: 'image', width: 0, height: 0, alt: '' },
    { url: 'https://x.com/clip.mp4', kind: 'video', width: 0, height: 0, alt: '' }
  ];
  assert.equal(filterItems(items, { minSize: 48 }).length, 3);
  assert.equal(filterItems(items, { minSize: 48, hideUnknownSize: true }).length, 2);
  assert.equal(filterItems(items, { kind: 'video' }).length, 1);
  assert.equal(filterItems(items, { query: 'mountain' })[0].url, 'https://x.com/hero.jpg');
  assert.equal(filterItems(items, { kinds: { image: true, video: false } }).length, 3);
  assert.deepEqual(countByKind(items), { all: 4, image: 3, video: 1, audio: 0, document: 0 });
});

import { csvCell, toCsv, toLinks } from '../src/lib/export.js';

test('csvCell quotes, escapes and defuses formulas', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line\nbreak'), '"line\nbreak"');
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('-5'), "'-5");
  assert.equal(csvCell(1600), '1600');
  assert.equal(csvCell(undefined), '');
});

test('toCsv writes a header and one row per item', () => {
  const csv = toCsv([
    { url: 'https://x.com/a.jpg', kind: 'image', width: 800, height: 600, alt: 'Sunset, beach', source: 'img' },
    { url: 'https://x.com/r.pdf', kind: 'document', width: 0, height: 0, alt: '', source: 'link' },
    { url: 'data:image/png;base64,AAAA', kind: 'image', width: 1, height: 1, alt: '', source: 'img' }
  ]);
  const lines = csv.trimEnd().split('\r\n');
  assert.equal(lines[0], 'url,type,width,height,description,source');
  assert.equal(lines[1], 'https://x.com/a.jpg,image,800,600,"Sunset, beach",img');
  assert.equal(lines[2], 'https://x.com/r.pdf,file,,,,link');
  assert.equal(lines[3], '(embedded data),image,1,1,,img');
});

test('toLinks lists real links only', () => {
  assert.equal(
    toLinks([
      { url: 'https://x.com/a.jpg' },
      { url: 'data:image/png;base64,AAAA' },
      { url: 'https://x.com/b.mp4' }
    ]),
    'https://x.com/a.jpg\nhttps://x.com/b.mp4'
  );
});

test('uniqueNames never repeats a name that already looks numbered', () => {
  const names = uniqueNames(['a.jpg', 'a.jpg', 'a (2).jpg']);
  assert.equal(new Set(names).size, 3);
});

test('sanitize renames reserved Windows names', () => {
  assert.equal(sanitize('CON'), '_CON');
  assert.equal(sanitize('nul.backup'), '_nul.backup');
  assert.equal(sanitize('console'), 'console');
});

test('sanitize shortens by whole characters', () => {
  const name = sanitize('a'.repeat(79) + '\u{1F600}\u{1F600}');
  assert.equal(name, 'a'.repeat(79) + '\u{1F600}');
});

test('a script address is not saved with the script ending', () => {
  assert.equal(fileNameFor({ url: 'https://x.com/image.php?id=7', kind: 'image' }, 0), 'image.jpg');
  assert.equal(fileNameFor({ url: 'https://x.com/get.aspx', kind: 'document' }, 0, 'application/pdf'), 'get.pdf');
});

test('sanitize drops what the browser refuses in a file name', () => {
  assert.equal(sanitize('photo\u200e\u202e of the day\ufeff'), 'photo of the day');
  assert.equal(sanitize('~draft~'), 'draft');
  assert.equal(sanitize('a~b'), 'a~b');
});

test('takes the type from the query when the address has no file ending', () => {
  const name = (url) => fileNameFor({ url, kind: 'image' }, 0);
  assert.equal(name('https://pbs.twimg.com/media/Gx1abc?format=png&name=large'), 'Gx1abc.png');
  assert.equal(name('https://cdn.test/photo-15?fm=webp&w=800'), 'photo-15.webp');
  assert.equal(name('https://cdn.test/a?format=jpeg'), 'a.jpg');
  assert.equal(name('https://cdn.test/a?format=json'), 'a.jpg');
  assert.equal(name('https://cdn.test/a.gif?format=png'), 'a.gif');
});

test('names a resized image after the file inside the address', () => {
  const name = (url) => fileNameFor({ url, kind: 'image' }, 0);
  assert.equal(name('https://shop.test/_next/image?url=%2Fphotos%2Fred-shoe.png&w=640&q=75'), 'red-shoe.png');
  assert.equal(name('https://cdn.test/resize?src=https%3A%2F%2Fa.test%2Fcat.jpg%3Fv%3D2'), 'cat.jpg');
  assert.equal(name('https://site.test/photo.jpg?url=other.png'), 'photo.jpg');
  assert.equal(name('https://site.test/render?url=https%3A%2F%2Fa.test%2Fpage'), 'render.jpg');
});

test('sorting by name counts numbers and ignores the address around the name', () => {
  const urls = ['https://a.test/x/photo10.jpg', 'https://z.test/photo2.jpg?from=/q/aaa.png', 'https://b.test/deep/down/apple.jpg'];
  const sorted = urls.map((url) => ({ url, kind: 'image' })).sort(compareNames);
  assert.deepEqual(sorted.map((i) => fileNameFor(i, 0)), ['apple.jpg', 'photo2.jpg', 'photo10.jpg']);
});

test('embedded pictures and sounds keep their real type', () => {
  assert.equal(fileNameFor({ url: 'data:image/bmp;base64,AA==', kind: 'image' }, 0), 'image-1.bmp');
  assert.equal(fileNameFor({ url: 'data:audio/mp4;base64,AA==', kind: 'audio' }, 1), 'audio-2.m4a');
});

test('fileNameFor keeps the name and ending of an address that is not UTF-8', () => {
  assert.equal(fileNameFor({ url: 'https://x.com/docs/pr%FCfung.pdf', kind: 'document' }, 0), 'prüfung.pdf');
  // Control characters would make Chrome refuse the download.
  assert.ok(!/\p{Cc}/u.test(fileNameFor({ url: 'https://x.com/a%82%E9.png', kind: 'image' }, 0)));
});
