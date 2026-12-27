import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import { PAGE, VERLANGLIJST } from './fixtures/live-list-total/mock.mjs';
import { BROWSERS, createEnvironment, evalInContent, gmStore, loadDist, seedGmStore, setHidden, waitUntil } from './helpers/browser.mjs';

const FILE = 'live-list-total.user.js';
const LIST = '/mijnlijstjes?id=1';

for (const browserName of BROWSERS) {
  describe(`Live List Total (${browserName})`, () => {
    let env;
    let script;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('live-list-total');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (address = LIST, options) => {
      const tab = await env.open(VERLANGLIJST + address, { scripts: [script], hosts: { 'verlanglijst.online': () => PAGE }, ...options });
      opened.push(tab);
      return tab;
    };
    const banner = (page) => page.locator('#live-total-banner');
    const gear = (page) => page.getByRole('button', { name: 'Live List Total settings' });
    const field = (page, name) => page.locator(`#live-list-total-controls [data-field="${name}"]`);
    const total = (page, text, timeout) => waitUntil(async () => (await banner(page).isVisible()) && (await banner(page).textContent()) === text, { message: `total ${text}`, timeout });
    const style = (page, property) => banner(page).evaluate((element, name) => getComputedStyle(element)[name], property);
    const settles = (page, property, value) => waitUntil(async () => (await style(page, property)) === value, { message: `${property} ${value}` });
    const boxes = (page) =>
      page.evaluate(() => {
        const rect = (element) => {
          const { left, top, right, bottom } = element.getBoundingClientRect();
          return { left, top, right: document.documentElement.clientWidth - right, bottom: innerHeight - bottom, rawRight: right, rawBottom: bottom };
        };
        return { banner: rect(document.getElementById('live-total-banner')), gear: rect(document.getElementById('live-list-total-controls').shadowRoot.querySelector('.gear')) };
      });

    test('L1: the sum is right, also from a thousand up, and follows changes', async () => {
      const { page } = await open();
      await total(page, '€ 1248.05');
      await page.evaluate(() => document.querySelectorAll('.product-price').forEach((price) => (price.textContent = '€ 0,00')));
      await page.evaluate(() => {
        for (const text of ['€ 1,50', '€ 2,25', '€ 10,00']) document.querySelector('main').append(Object.assign(document.createElement('span'), { className: 'product-price', textContent: text }));
      });
      await total(page, '€ 13.75', 1000);
      await page.evaluate(() => (document.querySelector('main > .product-price').textContent = '€ 3,00'));
      await total(page, '€ 15.25', 1000);
      await page.evaluate(() => document.querySelector('main > .product-price').remove());
      await total(page, '€ 12.25', 1000);
    });

    test('L2 + L6: the banner does not count itself, and nothing happens while the page is idle', async () => {
      const { page, errors, external } = await open();
      await total(page, '€ 1248.05');
      const changes = await evalInContent(page, async () => {
        let count = 0;
        const observer = new MutationObserver((records) => (count += records.length));
        observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
        await new Promise((resolve) => setTimeout(resolve, 2500));
        return count;
      });
      assert.equal(changes, 0);
      assert.equal(await banner(page).textContent(), '€ 1248.05');
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    });

    test('L3: every position, theme, font size and border', async () => {
      const { page } = await open();
      await total(page, '€ 1248.05');
      await gear(page).click();
      const edges = { 'bottom-right-fixed': ['right', 'bottom', 0], 'bottom-right': ['right', 'bottom', 10], 'top-right': ['right', 'top', 10], 'top-left': ['left', 'top', 10], 'bottom-left': ['left', 'bottom', 10] };
      for (const size of ['10', '50']) {
        await field(page, 'fontSize').fill(size);
        await settles(page, 'fontSize', `${size}px`);
        for (const [position, [side, edge, distance]] of Object.entries(edges)) {
          await field(page, 'position').selectOption(position);
          const { banner: box, gear: button } = await boxes(page);
          assert.equal(Math.round(box[edge]), distance, `${position} ${size} ${edge}`);
          if (position === 'bottom-left') assert.ok(box.left >= button.rawRight, `${position} ${size} leaves the gear free`);
          else assert.equal(Math.round(box[side]), distance, `${position} ${size} ${side}`);
        }
      }

      await settles(page, 'backgroundColor', 'rgb(0, 0, 0)');
      assert.equal(await style(page, 'borderTopWidth'), '2px');
      await field(page, 'theme').selectOption('light');
      await settles(page, 'backgroundColor', 'rgb(255, 255, 255)');
      await settles(page, 'color', 'rgb(0, 0, 0)');
      await settles(page, 'borderTopColor', 'rgb(0, 0, 0)');
      assert.equal(await field(page, 'bgColor').isVisible(), false);
      await field(page, 'theme').selectOption('custom');
      await field(page, 'bgColor').fill('#336699');
      await settles(page, 'backgroundColor', 'rgb(51, 102, 153)');
      await settles(page, 'color', 'rgb(255, 255, 255)');
      await field(page, 'border').uncheck();
      await settles(page, 'borderTopWidth', '0px');
      await field(page, 'border').check();
      await settles(page, 'borderTopWidth', '2px');
    });

    test('L4: settings are kept, reach other tabs, and can be reset', async () => {
      const { page } = await open();
      const other = await open(LIST, { keepStorage: true });
      await total(page, '€ 1248.05');
      await gear(page).click();
      await field(page, 'position').selectOption('top-left');
      await field(page, 'theme').selectOption('light');
      await field(page, 'fontSize').fill('22');
      await field(page, 'currency').fill('EUR');
      await total(page, 'EUR1248.05');
      const changed = { theme: 'light', bgColor: null, interval: 200, position: 'top-left', currency: 'EUR', fontSize: 22, border: true };
      await waitUntil(async () => JSON.stringify((await gmStore(page, FILE))['llt.settings']) === JSON.stringify(changed), { message: 'saved settings' });

      await setHidden(other.page, true);
      await setHidden(other.page, false);
      await total(other.page, 'EUR1248.05');
      await settles(other.page, 'fontSize', '22px');

      await page.reload();
      await total(page, 'EUR1248.05');
      assert.equal(await style(page, 'top'), '10px');
      assert.equal(await style(page, 'fontSize'), '22px');
      await gear(page).click();
      await page.getByRole('button', { name: 'Reset to defaults' }).click();
      const isDefault = async () => {
        await total(page, '€ 1248.05');
        await settles(page, 'backgroundColor', 'rgb(0, 0, 0)');
        assert.equal(await style(page, 'fontSize'), '14px');
        const { banner: box } = await boxes(page);
        assert.deepEqual([box.right, box.bottom], [0, 0]);
      };
      await isDefault();
      assert.equal(await field(page, 'position').inputValue(), 'bottom-right-fixed');
      await page.reload();
      await isDefault();
    });

    test('L4: a setting changed while the saved ones are being read is not undone, and leaving the lists closes the panel', async () => {
      const { page } = await open('/');
      await page.getByText('Mijn Lijstjes').click();
      await total(page, '€ 1248.05');
      await gear(page).click();
      await page.evaluate(() => localStorage.setItem('__GM_DELAY__', '300'));
      await setHidden(page, true);
      await setHidden(page, false);
      await field(page, 'currency').fill('EUR');
      await page.waitForTimeout(1000);
      await total(page, 'EUR1248.05');
      await page.goBack();
      await waitUntil(async () => !(await gear(page).isVisible()), { message: 'hidden on the homepage' });
      await page.goForward();
      await total(page, 'EUR1248.05');
      assert.equal(await field(page, 'position').isVisible(), false);
    });

    test('L5: shows after clicking through from the homepage, and only on the lists', async () => {
      const { page } = await open('/');
      await page.waitForTimeout(500);
      assert.equal(await banner(page).isVisible(), false);
      assert.equal(await gear(page).isVisible(), false);
      await page.getByText('Mijn Lijstjes').click();
      await total(page, '€ 1248.05');
      assert.equal(await gear(page).isVisible(), true);
      await page.getByText('help').click();
      await waitUntil(async () => !(await banner(page).isVisible()) && !(await gear(page).isVisible()), { message: 'hidden on another page' });
      await page.goBack();
      await total(page, '€ 1248.05');
    });

    test('L6: every control can be used in a very small window', async () => {
      const { page } = await open();
      await total(page, '€ 1248.05');
      await page.setViewportSize({ width: 320, height: 300 });
      await seedGmStore(page, FILE, { 'llt.settings': { theme: 'custom', bgColor: '#336699', fontSize: 50, position: 'bottom-left' } });
      await page.reload();
      await settles(page, 'fontSize', '50px');
      await gear(page).click();
      await field(page, 'position').selectOption('top-right');
      await field(page, 'bgColor').fill('#993366');
      await field(page, 'currency').fill('$');
      await field(page, 'fontSize').fill('12');
      await field(page, 'border').uncheck();
      await total(page, '$1248.05');
      await page.getByRole('button', { name: 'Reset to defaults' }).click();
      await total(page, '€ 1248.05');
      await page.keyboard.press('Escape');
      await waitUntil(async () => !(await field(page, 'position').isVisible()), { message: 'closed panel' });
      await gear(page).click();
      assert.equal(await field(page, 'position').isVisible(), true);
      await page.setViewportSize({ width: 1280, height: 860 });
    });
  });
}
