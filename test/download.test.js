import test from 'node:test';
import assert from 'node:assert/strict';
import { scanPage } from '../src/lib/scan.js';
import { fileNameFor } from '../src/lib/files.js';

// Just enough of a page for scanPage: links given as [href, download attribute].
function scan(links) {
  const elements = links.map(([href, download]) => ({
    textContent: '',
    getAttribute: (name) => (name === 'href' ? href : name === 'download' ? download : null)
  }));
  globalThis.document = { images: [], baseURI: 'https://site.test/', title: '', body: null, querySelectorAll: (s) => (s === 'a[href]' ? elements : []) };
  globalThis.location = { href: 'https://site.test/' };
  return scanPage().items;
}

test('lists a download link whose address does not say what the file is', () => {
  const [report, photo] = scan([
    ['/api/export/123', 'report 2026.pdf'],
    ['/media/77', 'holiday.jpg']
  ]);
  assert.equal(report.kind, 'document');
  assert.equal(fileNameFor(report, 0), 'report 2026.pdf');
  assert.equal(photo.kind, 'image');
  assert.equal(fileNameFor(photo, 1), 'holiday.jpg');
});

test('names a file as the download link does', () => {
  const [item] = scan([['/f/a81bc.pdf', 'invoice.pdf']]);
  assert.equal(fileNameFor(item, 0), 'invoice.pdf');
});

test('ignores download links that name no file type, or a web page', () => {
  assert.deepEqual(scan([['/get/9', ''], ['/get/10', 'backup'], ['/save', 'page.html'], ['/api/1', null]]), []);
});

test('lists presentation, OpenDocument and tar files', () => {
  const links = ['a.ppt', 'b.odt', 'c.ods', 'd.odp', 'e.rtf', 'f.tar.gz', 'g.tar'].map((href) => [href, null]);
  const found = scan(links);
  assert.deepEqual(found.map((item) => item.kind), Array(links.length).fill('document'));
  assert.equal(fileNameFor(found[5], 0), 'f.tar.gz');
});

test('takes out characters that Chrome refuses in a file name', () => {
  const [item] = scan([['/f/1', 'p\u0081q\u0085r\ufffe\u007fs.jpg']]);
  assert.equal(fileNameFor(item, 0), 'p-q-r-s.jpg');
});
