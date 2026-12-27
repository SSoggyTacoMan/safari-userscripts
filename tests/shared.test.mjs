import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, afterEach, before, describe, test } from 'node:test';
import { BROWSERS, bundleForTest, createEnvironment, evalInContent, gmStore, setHidden, waitUntil } from './helpers/browser.mjs';

const GRANTS = ['GM.getValue', 'GM.setValue', 'GM.deleteValue', 'GM.listValues', 'GM.setClipboard', 'GM.xmlHttpRequest'];
const STRICT_CSP = "default-src 'self'; script-src 'nonce-abc123'; style-src 'self'";
const page = (body = '', head = '') => `<!doctype html><html><head><title>t</title>${head}</head><body>${body}</body></html>`;

const script = (code, extra = {}) => ({
  file: 'test.user.js',
  code,
  matchAll: true,
  meta: { name: ['test'], version: ['0'], 'run-at': ['document-start'], grant: GRANTS, ...extra }
});

for (const browserName of BROWSERS) {
  describe(`shared modules (${browserName})`, () => {
    let env;
    let library;

    before(async () => {
      env = await createEnvironment(browserName, {
        routes: {
          '/plain': { body: page('<p id="a">a</p>') },
          '/csp': {
            body: page('<p id="a">a</p>', '<script nonce="abc123">window.fromPage = 1;</script>'),
            headers: { 'content-security-policy': STRICT_CSP }
          },
          '/csp-no-nonce': { body: page('<p id="a">a</p>'), headers: { 'content-security-policy': "script-src 'self'" } }
        },
        gmXhr: ({ url }) => {
          if (url.includes('/down')) return { status: 0 };
          return { status: url.includes('/missing') ? 404 : 200, responseText: '{"ok":true}' };
        }
      });
      library = await bundleForTest(`
        import * as gm from './shared/gm.js';
        import * as dom from './shared/dom.js';
        import { addStyle } from './shared/styles.js';
        import { createStorageArea } from './shared/storage-area.js';
        import { createStore } from './shared/store.js';
        import { injectPage } from './shared/inject-page.js';
        import { toast } from './shared/toast.js';
        import { createFloatingButton } from './shared/floating-button.js';
        import { openSettings } from './shared/settings-ui.js';
        window.lib = { gm, dom, addStyle, createStorageArea, createStore, injectPage, toast, createFloatingButton, openSettings };
      `);
    });
    after(() => env.close());

    const opened = [];
    const open = async (url, options) => {
      const tab = await env.open(url, { scripts: [script(library)], ...options });
      opened.push(tab);
      return tab;
    };
    afterEach(() => env.release(...opened.splice(0)));

    test('addStyle applies and is removable under a CSP that blocks <style>', async () => {
      const { page: tab } = await open('/csp');
      const colors = await evalInContent(tab, () => {
        const color = () => getComputedStyle(document.getElementById('a')).color;
        const style = lib.addStyle('#a { color: rgb(1, 2, 3); }');
        const applied = color();
        document.adoptedStyleSheets = [];
        const dropped = color();
        style.attach();
        style.attach();
        const restored = [color(), document.adoptedStyleSheets.length];
        style.remove();
        return { applied, dropped, restored, removed: color() };
      });
      assert.equal(colors.applied, 'rgb(1, 2, 3)');
      assert.notEqual(colors.dropped, 'rgb(1, 2, 3)');
      assert.deepEqual(colors.restored, ['rgb(1, 2, 3)', 1]);
      assert.notEqual(colors.removed, 'rgb(1, 2, 3)');
    });

    test('injectPage reaches the page world, reuses the nonce and reports a CSP block', async () => {
      const { page: tab } = await open('/csp');
      assert.equal(await evalInContent(tab, () => lib.injectPage('window.injected = window.fromPage + 1')), true);
      assert.equal(await tab.evaluate(() => window.injected), 2);
      assert.equal(await evalInContent(tab, () => typeof window.injected), 'undefined');
      assert.equal(await tab.evaluate(() => document.querySelectorAll('script').length), 1);

      const { page: blocked } = await open('/csp-no-nonce');
      assert.equal(await evalInContent(blocked, () => lib.injectPage('window.injected = 1')), false);
      assert.equal(await blocked.evaluate(() => typeof window.injected), 'undefined');
    });

    test('onUrlChange sees pushState and replaceState made by the page', async () => {
      const { page: tab } = await open('/plain');
      await evalInContent(tab, () => {
        window.urls = [];
        window.stop = lib.dom.onUrlChange((url) => window.urls.push(new URL(url).pathname));
      });
      await tab.evaluate(() => {
        history.pushState({}, '', '/one');
        history.replaceState({}, '', '/one');
        history.replaceState({}, '', '/two');
      });
      await waitUntil(() => evalInContent(tab, () => window.urls.length === 2), { message: 'two url changes' });
      assert.deepEqual(await evalInContent(tab, () => window.urls), ['/one', '/two']);
      await evalInContent(tab, () => window.stop());
      await tab.evaluate(() => history.pushState({}, '', '/three'));
      await tab.waitForTimeout(50);
      assert.equal(await evalInContent(tab, () => window.urls.length), 2);
    });

    test('observe pauses while hidden and catches up once when visible again', async () => {
      const { page: tab } = await open('/plain');
      await evalInContent(tab, () => {
        window.calls = [];
        lib.dom.observe(document.body, (records) => window.calls.push(records.length));
      });
      await tab.evaluate(() => document.body.append('x'));
      await setHidden(tab, true);
      await tab.evaluate(() => document.body.append('y', 'z'));
      assert.deepEqual(await evalInContent(tab, () => window.calls), [1]);
      await setHidden(tab, false);
      assert.deepEqual(await evalInContent(tab, () => window.calls), [1, 0]);
      await tab.evaluate(() => document.body.append('w'));
      assert.deepEqual(await evalInContent(tab, () => window.calls), [1, 0, 1]);
    });

    test('storage area behaves like chrome.storage', async () => {
      const { page: tab } = await open('/plain');
      const result = await evalInContent(tab, async () => {
        const area = lib.createStorageArea('app.', 'local');
        const events = [];
        area.onChanged.addListener((changes, name) => events.push([name, changes]));
        await area.set({ a: 1, b: { c: [2] }, skipped: undefined });
        await area.set({ a: 1 });
        await area.set({ a: 5 });
        await area.remove('b');
        return {
          one: await area.get('a'),
          many: await area.get(['a', 'b']),
          defaults: await area.get({ a: 0, b: 'fallback' }),
          all: await area.get(null),
          callback: await new Promise((resolve) => area.get('a', resolve)),
          events
        };
      });
      assert.deepEqual(result.one, { a: 5 });
      assert.deepEqual(result.many, { a: 5 });
      assert.deepEqual(result.defaults, { a: 5, b: 'fallback' });
      assert.deepEqual(result.all, { a: 5 });
      assert.deepEqual(result.callback, { a: 5 });
      assert.deepEqual(result.events, [
        ['local', { a: { newValue: 1 }, b: { newValue: { c: [2] } } }],
        ['local', { a: { oldValue: 1, newValue: 5 } }],
        ['local', { b: { oldValue: { c: [2] } } }]
      ]);
      assert.deepEqual(await gmStore(tab, 'test.user.js'), { 'app.a': 5 });
    });

    test('storage area tells other tabs, and re-reads when a tab becomes visible', async () => {
      const first = await open('/plain');
      const second = await open('/plain');
      const listen = () => {
        window.area = lib.createStorageArea('sync.', 'local');
        window.events = [];
        window.origins = [];
        window.area.onChanged.addListener((changes, areaName, { remote }) => {
          window.events.push(changes);
          window.origins.push([areaName, remote]);
        });
      };
      await evalInContent(first.page, listen);
      await evalInContent(second.page, listen);

      await evalInContent(first.page, () => window.area.set({ theme: 'dark' }));
      await waitUntil(() => evalInContent(second.page, () => window.events.length === 1), { message: 'broadcast change' });
      assert.deepEqual(await evalInContent(second.page, () => window.events), [{ theme: { newValue: 'dark' } }]);
      assert.deepEqual(await evalInContent(second.page, () => window.origins), [['local', true]]);
      assert.deepEqual(await evalInContent(first.page, () => window.origins), [['local', false]]);

      await second.page.evaluate(() => localStorage.setItem('__GM__test.user.js---sync.theme', '"light"'));
      await setHidden(second.page, true);
      await setHidden(second.page, false);
      await waitUntil(() => evalInContent(second.page, () => window.events.length === 2), { message: 'refresh on visible' });
      assert.deepEqual(await evalInContent(second.page, () => window.events[1]), { theme: { oldValue: 'dark', newValue: 'light' } });
    });

    test('storage area notices a save that arrives later than the message about it', async () => {
      const { page } = await open('/plain');
      await evalInContent(page, async () => {
        const area = lib.createStorageArea('late.', 'local');
        window.seen = [];
        area.onChanged.addListener((changes) => window.seen.push(changes));
        await area.get('list');
        new BroadcastChannel('userscript:late.local').postMessage(['list']);
        await new Promise((resolve) => setTimeout(resolve, 50));
        localStorage.setItem('__GM__test.user.js---late.list', '["a"]');
      });
      await waitUntil(() => evalInContent(page, () => window.seen.length > 0), { message: 'late save' });
      await page.waitForTimeout(1200);
      assert.deepEqual(await evalInContent(page, () => window.seen), [{ list: { newValue: ['a'] } }]);
    });

    test('store merges defaults, saves only overrides, notifies and resets', async () => {
      const { page: tab } = await open('/plain');
      const result = await evalInContent(tab, async () => {
        const store = lib.createStore('s.', { theme: 'dark', size: 14, on: true });
        await store.load();
        const seen = [];
        store.subscribe((values) => seen.push(values));
        await store.set({ size: 20 });
        await store.set({ theme: 'light', size: 14 });
        const fresh = lib.createStore('s.', { theme: 'dark', size: 14, on: true });
        const loaded = await fresh.load();
        await store.reset();
        return { seen, loaded, afterReset: store.get(), one: store.get('theme') };
      });
      assert.deepEqual(result.seen, [
        { theme: 'dark', size: 20, on: true },
        { theme: 'light', size: 14, on: true },
        { theme: 'dark', size: 14, on: true }
      ]);
      assert.deepEqual(result.loaded, { theme: 'light', size: 14, on: true });
      assert.deepEqual(result.afterReset, { theme: 'dark', size: 14, on: true });
      assert.equal(result.one, 'dark');
      assert.deepEqual(await gmStore(tab, 'test.user.js'), { 's.settings': {} });
    });

    test('store keeps every change when several are saved at once', async () => {
      const { page: tab } = await open('/plain');
      await tab.evaluate(() => localStorage.setItem('__GM_DELAY__', '30'));
      const saved = await evalInContent(tab, async () => {
        const store = lib.createStore('q.', { on: false, size: 14, theme: 'dark' });
        await Promise.all([store.set({ on: true }), store.set({ size: 50 }), store.set({ theme: 'light' })]);
        const all = await lib.createStore('q.', { on: false, size: 14, theme: 'dark' }).load();
        await Promise.all([store.set({ size: 20 }), store.reset()]);
        return [all, store.get()];
      });
      assert.deepEqual(saved, [{ on: true, size: 50, theme: 'light' }, { on: false, size: 14, theme: 'dark' }]);
    });

    test('gmFetch never sends "undefined" options and rejects on network failure', async () => {
      const { page: tab } = await open('/plain');
      const result = await evalInContent(tab, async () => {
        const ok = await lib.gm.gmFetch('https://api.example/x');
        const missing = await lib.gm.gmFetch('https://api.example/missing', { method: 'POST', body: '{}' });
        const failure = await lib.gm.gmFetch('https://api.example/down').catch((error) => error.message);
        return { ok: [ok.ok, ok.status, await ok.json()], missing: [missing.ok, missing.status], failure };
      });
      assert.deepEqual(result.ok, [true, 200, { ok: true }]);
      assert.deepEqual(result.missing, [false, 404]);
      assert.match(result.failure, /Network request failed: GET/);
      for (const request of env.requests) {
        assert.notEqual(request.method, 'undefined');
        assert.equal(request.user + request.password + request.overrideMimeType, '');
      }
    });

    test('toast, floating button and settings dialog work under a strict CSP', async () => {
      const { page: tab, errors } = await open('/csp');
      await evalInContent(tab, () => {
        window.store = lib.createStore('ui.', { on: false, size: 14, theme: 'dark', color: '#112233', name: 'x' });
        window.clicks = 0;
        lib.toast('Hallo');
        lib.createFloatingButton({
          id: 'fab', label: 'Open', title: 'Open settings', positionKey: 'ui.pos',
          onClick: () => {
            window.clicks += 1;
            lib.openSettings({
              title: 'Test Settings',
              store: window.store,
              schema: [
                { type: 'heading', label: 'General', description: 'About' },
                { type: 'checkbox', key: 'on', label: 'On' },
                { type: 'number', key: 'size', label: 'Size', min: 10, max: 50 },
                { type: 'select', key: 'theme', label: 'Theme', options: ['dark', { value: 'light', label: 'Light' }] },
                { type: 'color', key: 'color', label: 'Colour', visible: (values) => values.theme === 'light' },
                { type: 'text', key: 'name', label: 'Name' }
              ]
            });
          }
        });
      });

      const toast = tab.locator('.us-toast');
      await toast.waitFor();
      assert.equal(await toast.textContent(), 'Hallo');
      assert.equal(await toast.evaluate((element) => getComputedStyle(element).position), 'fixed');

      await tab.getByRole('button', { name: 'Open settings' }).click();
      const dialog = tab.getByRole('dialog', { name: 'Test Settings' });
      await dialog.waitFor();
      await dialog.getByLabel('On').check();
      await dialog.getByLabel('Size').fill('99');
      await dialog.getByLabel('Size').blur();
      assert.equal(await dialog.getByLabel('Size').inputValue(), '50');
      assert.equal(await dialog.getByLabel('Colour').isVisible(), false);
      await dialog.getByLabel('Theme').selectOption('light');
      await dialog.getByLabel('Colour').waitFor();
      await waitUntil(async () => (await gmStore(tab, 'test.user.js'))['ui.settings']?.theme === 'light', { message: 'saved theme' });
      assert.deepEqual((await gmStore(tab, 'test.user.js'))['ui.settings'], { on: true, size: 50, theme: 'light' });

      const [download] = await Promise.all([tab.waitForEvent('download'), dialog.getByRole('button', { name: 'Export' }).click()]);
      assert.equal(download.suggestedFilename(), 'test-settings.json');
      const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
      assert.deepEqual(exported.settings, { on: true, size: 50, theme: 'light', color: '#112233', name: 'x' });

      await dialog.getByRole('button', { name: 'Reset' }).click();
      await dialog.getByRole('button', { name: 'Click again to reset' }).click();
      await waitUntil(() => evalInContent(tab, () => window.store.get('size') === 14), { message: 'reset' });
      assert.equal(await dialog.getByLabel('On').isChecked(), false);

      const [chooser] = await Promise.all([tab.waitForEvent('filechooser'), dialog.getByRole('button', { name: 'Import' }).click()]);
      const file = (settings) => ({ name: 's.json', mimeType: 'application/json', buffer: Buffer.from(settings) });
      await chooser.setFiles(file(JSON.stringify({ settings: { size: 33, on: 'yes', unknown: 1, toString: 'x' } })));
      await waitUntil(() => evalInContent(tab, () => window.store.get('size') === 33), { message: 'import' });
      assert.deepEqual((await gmStore(tab, 'test.user.js'))['ui.settings'], { size: 33 });

      await tab.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
      assert.equal(await tab.locator('#us-settings-host').count(), 0);
      assert.deepEqual(errors, []);
    });

    test('floating button can be dragged without firing a click and remembers its place', async () => {
      const { page: tab } = await open('/plain');
      const create = () => {
        window.clicks = 0;
        lib.createFloatingButton({ id: 'fab', title: 'Gear', label: 'Gear', positionKey: 'fab.pos', onClick: () => (window.clicks += 1) });
      };
      await evalInContent(tab, create);
      const button = tab.getByRole('button', { name: 'Gear' });
      const start = await button.boundingBox();
      await tab.mouse.move(start.x + 10, start.y + 10);
      await tab.mouse.down();
      await tab.mouse.move(start.x - 190, start.y - 90, { steps: 4 });
      await tab.mouse.up();
      const moved = await button.boundingBox();
      assert.ok(Math.abs(moved.x - (start.x - 200)) < 2 && Math.abs(moved.y - (start.y - 100)) < 2, JSON.stringify({ start, moved }));
      assert.equal(await evalInContent(tab, () => window.clicks), 0);
      await button.click();
      assert.equal(await evalInContent(tab, () => window.clicks), 1);

      await tab.reload();
      await evalInContent(tab, create);
      await waitUntil(async () => Math.abs((await button.boundingBox()).x - moved.x) < 2, { message: 'restored position' });
    });
  });
}
