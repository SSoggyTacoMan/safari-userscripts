import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import { DARK_PAGE, DOCS, DRIVE, FRAME_PAGE, WHITE_PAGE } from './fixtures/google-dark-mode/mock.mjs';
import { BROWSERS, createEnvironment, gmStore, loadDist, waitUntil } from './helpers/browser.mjs';

const CYCLE = 'Alt+Shift+KeyD';

for (const browserName of BROWSERS) {
  describe(`google-dark-mode (${browserName})`, () => {
    let env;
    let script;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('google-dark-mode');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (url, { scheme = 'dark', body = WHITE_PAGE, keepStorage = false } = {}) => {
      const host = new URL(url).host;
      const tab = await env.open(url, {
        scripts: [script],
        hosts: { [host]: (target) => (target.pathname.endsWith('/frame') ? FRAME_PAGE : body) },
        keepStorage,
        beforeLoad: (page) => page.emulateMedia({ colorScheme: scheme })
      });
      opened.push(tab);
      return tab;
    };
    const filters = (page) =>
      page.evaluate(() => ['html', '#picture', 'body'].map((selector) => getComputedStyle(document.querySelector(selector)).filter));
    // invert(0) would keep the page light; check the amount, not just the name.
    const flipped = (filter) => /invert\(1(?:\.0+)?(?:00%)?\)/.test(filter) && filter.includes('hue-rotate(180deg)');
    const isDark = async (page) => {
      const [html, picture, body] = await filters(page);
      return flipped(html) && flipped(picture) && body === 'none';
    };
    const isLight = async (page) => (await filters(page)).every((filter) => filter === 'none');
    const waitDark = (page, message) => waitUntil(() => isDark(page), { message });
    const waitLight = (page, message) => waitUntil(() => isLight(page), { message });

    test('G1: Docs and Drive are dark when the system is dark, pictures are turned back', async () => {
      for (const url of [`${DOCS}/document/d/abc/edit`, `${DOCS}/spreadsheets/d/abc/edit`, `${DRIVE}/drive/my-drive`]) {
        const { page } = await open(url);
        await waitDark(page, url);
      }
    });

    test('G2: follows the system when it changes, without a reload', async () => {
      const { page } = await open(`${DOCS}/document/d/abc/edit`, { scheme: 'light' });
      await page.waitForTimeout(300);
      assert.ok(await isLight(page), 'light while the system is light');
      await page.emulateMedia({ colorScheme: 'dark' });
      await waitDark(page, 'dark after the system turned dark');
      await page.emulateMedia({ colorScheme: 'light' });
      await waitLight(page, 'light again');
    });

    test('G3: Option+Shift+D goes auto → always → off → auto, and the choice survives a reload', async () => {
      const { page } = await open(`${DOCS}/document/d/abc/edit`, { scheme: 'light' });
      await page.waitForTimeout(300);
      await page.locator('body').click();

      await page.keyboard.press(CYCLE);
      await page.getByText('Dark mode: always').waitFor();
      await waitDark(page, 'always dark, also with a light system');
      assert.deepEqual(await gmStore(page, 'google-dark-mode.user.js'), { mode: 'dark' });
      await page.reload();
      await waitDark(page, 'always dark after a reload');

      await page.emulateMedia({ colorScheme: 'dark' });
      await page.locator('body').click();
      await page.keyboard.press(CYCLE);
      await page.getByText('Dark mode: off').waitFor();
      await waitLight(page, 'off, also with a dark system');
      await page.reload();
      await page.waitForTimeout(300);
      assert.ok(await isLight(page), 'still off after a reload');

      await page.locator('body').click();
      await page.keyboard.press(CYCLE);
      await page.getByText('Dark mode: follows macOS').waitFor();
      await waitDark(page, 'auto with a dark system');
      assert.deepEqual(await gmStore(page, 'google-dark-mode.user.js'), { mode: 'auto' });
    });

    test('G4: Option+Shift+D works while typing inside the editor frame, and other tabs follow', async () => {
      const { page } = await open(`${DOCS}/document/d/abc/edit`, { scheme: 'light' });
      const frame = page.frameLocator('#editor');
      await frame.locator('#text').waitFor();
      await frame.locator('#text').click();

      await page.keyboard.press(CYCLE);
      await page.getByText('Dark mode: always').waitFor();
      await waitDark(page, 'always dark, toggled from inside the frame');
      assert.deepEqual(await gmStore(page, 'google-dark-mode.user.js'), { mode: 'dark' });

      // The frame itself gets no filter: the page turns the frame dark, a filter there would turn it back.
      const frameHtml = page.frames().find((f) => f !== page.mainFrame());
      assert.equal(await frameHtml.evaluate(() => getComputedStyle(document.documentElement).filter), 'none');

      const other = await open(`${DOCS}/document/d/xyz/edit`, { scheme: 'light', keepStorage: true });
      await waitDark(other.page, 'second tab follows the mode');
      await page.locator('body').click();
      await page.keyboard.press(CYCLE); // always → off
      await page.getByText('Dark mode: off').waitFor();
      await waitLight(page, 'off in the first tab');
      await waitLight(other.page, 'off in the other tab');
    });

    test('G5: a page that Google already draws dark is left alone', async () => {
      const { page } = await open(`${DRIVE}/drive/my-drive`, { body: DARK_PAGE });
      await page.waitForTimeout(300);
      assert.ok(await isLight(page));
    });

    test('G6: the corner button cycles the mode and shows which one is on', async () => {
      const { page } = await open(`${DOCS}/document/d/abc/edit`, { scheme: 'light' });
      const chip = page.getByRole('button', { name: /Google Dark Mode/ });
      await chip.waitFor();
      assert.equal(await chip.textContent(), '◐ auto');
      await chip.click();
      await page.getByText('Dark mode: always').waitFor();
      await waitDark(page, 'always dark after a click');
      assert.equal(await chip.textContent(), '● always');
      await chip.click();
      await waitLight(page, 'off after the second click');
      assert.equal(await chip.textContent(), '○ off');
    });

    test('G7: no errors, no requests, and the only added element is the button', async () => {
      const { page, errors, external } = await open(`${DOCS}/document/d/abc/edit`);
      await waitDark(page, 'dark');
      assert.equal(await page.evaluate(() => document.querySelectorAll('style').length), 1, 'only the page’s own <style>');
      assert.equal(await page.locator('button[aria-label^="Google Dark Mode"]').count(), 1);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    });
  });
}
