// Runs the card grid against a very small stand-in for the page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { renderGrid } from '../src/render.js';

const element = () => ({
  handlers: {}, attrs: {}, children: [], classList: { toggle() {} },
  addEventListener(type, fn) { this.handlers[type] = fn; },
  setAttribute(name, value) { this.attrs[name] = value; },
  append(...nodes) { this.children.push(...nodes); },
  querySelector: () => null
});
globalThis.document = { createElement: element, createDocumentFragment: element };

function grid(names) {
  const selected = new Set();
  const container = element();
  const items = names.map((n) => ({ url: `https://a.test/${n}.pdf`, kind: 'document', width: 0, height: 0 }));
  const toggle = (item) => (selected.has(item.url) ? selected.delete(item.url) : selected.add(item.url));
  renderGrid(container, items, selected, toggle);
  const cards = container.children[0].children;
  return {
    click: (i, shiftKey = false) => cards[i].handlers.click({ shiftKey }),
    checked: () => cards.map((c) => (c.attrs['aria-checked'] === 'true' ? 1 : 0)).join(''),
    count: () => selected.size
  };
}

test('Shift+click selects everything from the last click, in either direction', () => {
  const g = grid(['a', 'b', 'c', 'd', 'e']);
  g.click(3);
  g.click(1, true);
  assert.equal(g.checked(), '01110');
  g.click(4, true);
  assert.equal(g.checked(), '01111');
  assert.equal(g.count(), 4);
});

test('Shift+click after unticking a file unticks the range', () => {
  const g = grid(['a', 'b', 'c', 'd']);
  g.click(0);
  g.click(3, true);
  g.click(1);
  g.click(2, true);
  assert.equal(g.checked(), '1001');
});

test('Shift+click with no earlier click selects just that file', () => {
  const g = grid(['a', 'b', 'c']);
  g.click(2, true);
  assert.equal(g.checked(), '001');
});
