import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { BROWSERS, createEnvironment, evalInContent, gmStore, loadDist, seedGmStore, waitForValue, waitUntil } from './helpers/browser.mjs';

const FILE = 'convert-case.user.js';
const SHORTCUTS = {
  1: 'hello big world',
  2: 'HELLO BIG WORLD',
  3: 'Hello Big World',
  4: 'Hello big world',
  5: 'helloBigWorld',
  6: 'hello_big_world',
  7: 'hello-big-world',
  8: 'HELLO_BIG_WORLD',
  9: 'hello-big-world',
  0: 'HELLO BIG wORLD'
};
const MAIL = '<div>Dear <b>big</b> <a href="https://example.com/">World</a>,</div><div><br></div><div>see you <i>on <u>monday</u></i> at 9.</div>';

const BODY = `<p id="article">Some <b>article</b> text</p>
  <textarea rows="3" cols="60"></textarea><input type="search"><input type="password"><input type="email">
  <div id="mail" contenteditable="true"></div><template>${MAIL}</template>`;
const page = (headers = {}) => ({ contentType: 'text/html; charset=utf-8', headers, body: `<!doctype html><html lang="en"><meta charset="utf-8"><title>x</title><body>${BODY}` });
const SITES = {
  'mail.google.com': page(),
  'en.wikipedia.org': page(),
  'github.com': page({ 'content-security-policy': "default-src 'none'; style-src 'self'; script-src 'self'; require-trusted-types-for 'script'; trusted-types default" })
};

// The extension's own code for text on a page, for a side-by-side comparison.
const original = readFileSync(path.join(ROOT, 'src/convert-case/original/content/main.js'), 'utf8');
const ORIGINAL = `(() => { ${original.slice(original.indexOf('var m=`.NET,3G'), original.indexOf('var jt={getSelection'))}
  window.originalConvert = (method) => z.process(z.getSelection(), (text) => E[method](text, { language: 'auto', proper_nouns_enabled: true })); })()`;

for (const browserName of BROWSERS) {
  describe(`Convert Case (${browserName})`, () => {
    let env;
    let script;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('convert-case');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (site = 'en.wikipedia.org', options) => {
      const tab = await env.open(`https://${site}/`, { scripts: [script], hosts: { [site]: () => SITES[site] }, ...options });
      opened.push(tab);
      return tab;
    };
    const shortcut = (tab, digit) => tab.page.keyboard.press(`Alt+Shift+Digit${digit}`);
    const undo = (tab) => tab.page.keyboard.press('ControlOrMeta+KeyZ');
    const has = (field, value) => waitForValue(() => field.inputValue(), value);
    const html = (tab) => tab.page.locator('#mail').innerHTML();
    const hasHtml = (tab, value, message, timeout) => waitForValue(() => html(tab), value, { message, timeout });
    const fillMail = (tab, content) =>
      tab.page.locator('#mail').evaluate((mail, value) => {
        mail.replaceChildren(document.querySelector('template').content.cloneNode(true));
        if (value) mail.innerHTML = value;
        mail.focus();
        getSelection().selectAllChildren(mail);
      }, content);
    const selected = (tab) => tab.page.evaluate(() => getSelection().toString().replace(/\s+/g, ' ').trim());
    const clipboard = (tab) => tab.page.evaluate(() => JSON.parse(localStorage.getItem('__GMLOG__clipboard') || '[]').map(({ data }) => data));

    test('V1: every shortcut converts in a text field, and undo brings the text back', async () => {
      const tab = await open();
      for (const selector of ['textarea', 'input[type=search]']) {
        const field = tab.page.locator(selector);
        for (const [digit, expected] of Object.entries(SHORTCUTS)) {
          // A fresh field each time: automated WebKit undoes everything since the page opened in one go, Safari does not.
          await field.evaluate((element) => element.replaceWith(Object.assign(element.cloneNode(), { value: 'hello big World' })));
          await field.selectText();
          await shortcut(tab, digit);
          await has(field, expected);
          await undo(tab);
          await has(field, 'hello big World');
        }
      }
    });

    test('V2: page text is copied with a toast and stays as it was', async () => {
      const tab = await open();
      const before = await tab.page.locator('#article').innerHTML();
      await tab.page.locator('#article').selectText();
      await shortcut(tab, 2);
      await tab.page.getByText('Copied: UPPERCASE').waitFor();
      assert.deepEqual(await clipboard(tab), ['SOME ARTICLE TEXT']);
      assert.equal(await tab.page.locator('#article').innerHTML(), before);
      await waitUntil(async () => !(await tab.page.getByText('Copied: UPPERCASE').isVisible()), { message: 'toast gone' });
    });

    test('V3: nothing happens without a selection or in a password field', async () => {
      const tab = await open();
      const field = tab.page.locator('textarea');
      await field.click();
      await tab.page.keyboard.type('hello big World');
      await shortcut(tab, 2);
      await tab.page.waitForTimeout(200);
      assert.match(await field.inputValue(), /^hello big World/);
      const password = tab.page.locator('input[type=password]');
      await password.click();
      await tab.page.keyboard.type('abc');
      await password.selectText();
      await shortcut(tab, 2);
      await tab.page.waitForTimeout(300);
      assert.notEqual(await password.inputValue(), 'ABC');
      assert.deepEqual(await clipboard(tab), []);
      assert.equal(await tab.page.locator('#convert-case-toolbar-host').isVisible(), false);
    });

    for (const site of Object.keys(SITES)) {
      test(`V4: rich text on ${site} keeps its layout, can be undone and converted again`, async () => {
        const tab = await open(site);
        await fillMail(tab);
        const upper = MAIL.replace(/>[^<]+/g, (text) => text.toUpperCase());
        await shortcut(tab, 2);
        await hasHtml(tab, upper, 'upper case');
        assert.equal(await selected(tab), 'DEAR BIG WORLD, SEE YOU ON MONDAY AT 9.');
        // Under Trusted Types, Chromium refuses the edit that can be undone; the text is then changed directly.
        if (browserName !== 'chromium' || !SITES[site].headers['content-security-policy']) {
          await undo(tab);
          await hasHtml(tab, MAIL, 'undo');
        }
        await fillMail(tab);
        await shortcut(tab, 2);
        await hasHtml(tab, upper, 'upper case again');
        await shortcut(tab, 1);
        await hasHtml(tab, MAIL.replace(/>[^<]+/g, (text) => text.toLowerCase()), 'lower case after upper case');
      });
    }

    test('V4: typing is left alone, and the toolbar does not take the focus', async () => {
      const tab = await open('github.com');
      const field = tab.page.locator('textarea');
      await field.click();
      await tab.page.keyboard.type('hello big World');
      await field.dblclick({ position: { x: 12, y: 10 } });
      const toolbar = tab.page.locator('#convert-case-toolbar-host');
      await toolbar.waitFor();
      assert.equal(await tab.page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
      await tab.page.getByRole('button', { name: 'UPPER', exact: true }).click();
      await has(field, 'HELLO big World');
      assert.equal(await tab.page.evaluate(() => document.activeElement.tagName), 'TEXTAREA');
      await tab.page.keyboard.type('goodbye');
      await has(field, 'goodbye big World');
      await waitUntil(async () => !(await toolbar.isVisible()), { message: 'toolbar gone after typing' });
    });

    test('rich text gives the same result as the extension', async () => {
      const samples = [MAIL, 'plain words', '<ul><li>one two</li><li>three <b>fo</b>ur</li></ul>', '<p>straße <i>ﬁn</i>ally</p>', 'line one<br>line <code>two</code>', '<p>ĳs en <b>élan</b> vital</p>'];
      const methods = { 1: 'toLowerCase', 2: 'toUpperCase', 3: 'toTitleCase', 4: 'toSentenceCase', 5: 'toCamelCase', 6: 'toSnakeCase', 9: 'toSlug', 0: 'toInverseCase' };
      const tab = await open();
      await tab.page.addScriptTag({ content: ORIGINAL });
      for (const sample of samples) {
        for (const [digit, method] of Object.entries(methods)) {
          await fillMail(tab, sample);
          await tab.page.evaluate((name) => window.originalConvert(name), method);
          const expected = [await html(tab), await selected(tab)];
          await fillMail(tab, sample);
          await shortcut(tab, digit);
          await hasHtml(tab, expected[0], `${method} of ${sample}`, 2000);
          assert.equal(await selected(tab), expected[1], `selection after ${method} of ${sample}`);
        }
      }
    });

    test('the menu has the other conversions of the extension', async () => {
      const tab = await open('github.com');
      const field = tab.page.locator('textarea');
      for (const [label, expected] of [['PascalCase', 'HelloBigWorld'], ['dot.case', 'hello.big.world'], ['AlTeRnAtInG', 'HeLlO BiG WoRlD'], ['Capitalized Case', 'Hello Big World'], ['CONSTANT_CASE', 'HELLO_BIG_WORLD']]) {
        await field.fill('hello big World');
        await field.selectText();
        await tab.page.getByRole('button', { name: 'All cases and settings' }).click();
        await tab.page.getByRole('button', { name: label, exact: true }).click();
        await has(field, expected);
        assert.equal(await tab.page.getByRole('dialog', { name: 'Convert Case' }).count(), 0);
      }
      await fillMail(tab);
      await tab.page.getByRole('button', { name: 'All cases and settings' }).click();
      await tab.page.getByRole('button', { name: 'kebab-case' }).click();
      await waitUntil(async () => (await html(tab)).startsWith('<div>dear-<b>big-</b>'), { message: 'kebab-case in rich text' });
    });

    test('changing a setting keeps what another tab saved after this page was loaded', async () => {
      const { page } = await open();
      await waitUntil(async () => (await gmStore(page, FILE))['cc.settings'], { message: 'defaults saved' });
      const saved = (await gmStore(page, FILE))['cc.settings'];
      await seedGmStore(page, FILE, { 'cc.settings': { ...saved, offSites: ['example.org'] } });
      await page.keyboard.press('Alt+Shift+Comma');
      const menu = page.getByRole('dialog', { name: 'Convert Case' });
      await menu.getByLabel('Keep names').uncheck();
      await menu.getByLabel('Off on en.wikipedia.org').check();
      await waitUntil(async () => (await gmStore(page, FILE))['cc.settings'].offSites.length === 2, { message: 'both sites' });
      const { offSites, properNouns } = (await gmStore(page, FILE))['cc.settings'];
      assert.deepEqual([offSites, properNouns], [['example.org', 'en.wikipedia.org'], false]);
    });

    test('settings can be changed from the menu, are kept, and apply per site', async () => {
      const tab = await open();
      const field = tab.page.locator('textarea');
      const toolbar = tab.page.locator('#convert-case-toolbar-host');
      const menu = tab.page.getByRole('dialog', { name: 'Convert Case' });
      const openMenu = async () => {
        await tab.page.keyboard.press('Alt+Shift+Comma');
        await menu.waitFor();
      };
      const convert = async (digit, expected) => {
        await field.fill('de ijsbeer koopt een iphone');
        await field.selectText();
        await tab.page.waitForTimeout(400);
        await shortcut(tab, digit);
        await tab.page.waitForTimeout(100);
        assert.equal(await field.inputValue(), expected);
      };

      await openMenu();
      assert.equal(await menu.getByRole('button').count(), 0);
      await menu.getByLabel('Show this toolbar').uncheck();
      await menu.getByLabel('Keep names').uncheck();
      await menu.getByLabel('Language').selectOption('nl');
      await tab.page.keyboard.press('Escape');
      assert.equal(await menu.count(), 0);
      await convert(3, 'De Ijsbeer Koopt Een Iphone');
      assert.equal(await toolbar.isVisible(), false);
      await waitUntil(async () => (await gmStore(tab.page, FILE))['cc.settings']?.language === 'nl', { message: 'saved' });

      await tab.page.reload();
      await convert(4, 'De ijsbeer koopt een iphone');
      assert.equal(await toolbar.isVisible(), false);
      await openMenu();
      assert.equal(await menu.getByLabel('Language').inputValue(), 'nl');
      await menu.getByLabel('Keep names').check();
      await menu.getByLabel('Show this toolbar').check();
      await menu.getByLabel('Off on en.wikipedia.org').check();
      await tab.page.locator('#article').click();
      assert.equal(await menu.count(), 0);
      await field.fill('hello big World');
      await field.selectText();
      await shortcut(tab, 2);
      await tab.page.waitForTimeout(400);
      assert.notEqual(await field.inputValue(), 'HELLO BIG WORLD');
      assert.equal(await toolbar.isVisible(), false);

      await openMenu();
      await menu.getByLabel('Off on en.wikipedia.org').uncheck();
      await tab.page.keyboard.press('Escape');
      await convert(4, 'De ijsbeer koopt een iPhone');
      await toolbar.waitFor();
    });

    test('V5: no errors, and nothing on the page until text is selected', async () => {
      const { page: tab, errors, external } = await open('github.com');
      await tab.waitForTimeout(500);
      const changes = await evalInContent(tab, async () => {
        let count = 0;
        const observer = new MutationObserver((records) => (count += records.length));
        observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
        await new Promise((resolve) => setTimeout(resolve, 1500));
        return count;
      });
      assert.equal(changes, 0);
      assert.equal(await tab.locator('[id^="convert-case"]').count(), 0);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    });
  });
}
