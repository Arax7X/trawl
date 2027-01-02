// Stand-ins for a Firefox rule that Chrome does not have. Not a run in Firefox.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setHoverEnabled } from '../src/lib/hover-setup.js';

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
