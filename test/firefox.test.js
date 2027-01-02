// Stand-ins for two Firefox rules that Chrome does not have. Not a run in Firefox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { downloadItems } from '../src/lib/core.js';
import { setHoverEnabled } from '../src/lib/hover-setup.js';

test('downloads an embedded image when data: addresses are refused', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); // the delayed clean-up of the blob: address
  const sent = [];
  globalThis.chrome = {
    downloads: {
      download: async ({ url, filename }) => {
        if (url.startsWith('data:')) throw new Error(`Access denied for URL ${url}`);
        sent.push({ url, filename });
      }
    }
  };
  const items = [{ url: 'data:image/png;base64,iVBORw0KGgo=', kind: 'image' }];
  assert.equal(await downloadItems(items, { pageUrl: 'https://site.test/' }, { folderTemplate: '' }), 1);
  assert.match(sent[0].url, /^blob:/);
  assert.equal(sent[0].filename, 'image-1.png');
  URL.revokeObjectURL(sent[0].url);
});

test('asks for site access while the click is still being handled', async () => {
  let clicking = true;
  let saved;
  globalThis.chrome = {
    permissions: {
      request: async () => {
        if (!clicking) throw new Error('permissions.request may only be called from a user input handler');
        return true;
      }
    },
    storage: { sync: { get: async () => ({}), set: async (v) => (saved = v.settings) } },
    scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {} }
  };
  const result = setHoverEnabled(true);
  clicking = false;
  assert.equal(await result, true);
  assert.equal(saved.hoverButton, true);
});
