import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { CHATS, CLAUDE, createClaude } from './fixtures/claude-counter/mock.mjs';
import { BROWSERS, createEnvironment, loadDist, waitUntil } from './helpers/browser.mjs';

const TOKENIZER = 'src/claude-counter/original/src/vendor/o200k_base.js';
const { countTokens } = createRequire(import.meta.url)(path.join(ROOT, TOKENIZER));
const tokensIn = (chat) => chat.chat_messages.reduce((sum, message) => sum + countTokens(message.content[0].text), 0);
const seconds = (time) => time.split(':').reduce((total, part) => total * 60 + Number(part), 0);

for (const browserName of BROWSERS) {
  describe(`Claude Counter (${browserName})`, () => {
    let env;
    let script;
    let claude;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('claude-counter', { requires: [TOKENIZER] });
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (address, options) => {
      claude = createClaude(options);
      const tab = await env.open(CLAUDE + address, { scripts: [script], hosts: { 'claude.ai': claude.reply } });
      opened.push(tab);
      return tab;
    };
    const openChat = (chat, options) => open(`/chat/${chat}`, options);
    const widget = (page) =>
      page.evaluate(() => {
        const textOf = (selector) => document.querySelector(selector)?.innerText.replace(/\s+/g, ' ').trim() ?? null;
        return {
          tokens: Number(textOf('.cc-header')?.match(/~([\d.,]+) tokens/)?.[1].replace(/\D/g, '')) || 0,
          cache: textOf('.cc-cacheTime'),
          usage: textOf('.cc-usageRow:not(.cc-hidden)'),
          copies: ['.cc-header', '.cc-usageRow', '.cc-bar--mini'].map((selector) => document.querySelectorAll(selector).length)
        };
      });
    const counts = (page, chat) => waitUntil(async () => (await widget(page)).tokens === tokensIn(claude.chats[chat]), { message: `token count of chat ${chat}` });
    const usageShows = (page, text) => waitUntil(async () => (await widget(page)).usage?.includes(text), { message: `usage bars with ${text}` });
    const settled = async (page) => {
      await waitUntil(async () => !(await page.locator('[data-is-streaming="true"]').count()), { message: 'end of the reply' });
      await page.waitForTimeout(2500);
    };

    test('C1: the token count and bar appear, and go up after a reply', async () => {
      const { page } = await openChat(CHATS.long);
      await counts(page, CHATS.long);
      const before = await widget(page);
      await page.locator('#send').click();
      await waitUntil(async () => (await widget(page)).tokens > before.tokens, { message: 'higher count' });
      await settled(page);
      await counts(page, CHATS.long);
      const { tokens } = await widget(page);
      await page.locator('#send').click();
      await waitUntil(async () => (await widget(page)).tokens > tokens, { message: 'higher count after a second reply' });
    });

    test('C2: the cache timer counts down from five minutes, and both usage bars show when they reset', async () => {
      const { page } = await openChat(CHATS.short);
      await usageShows(page, 'Weekly');
      assert.equal((await widget(page)).usage, 'Session: 42% · resets in 1h 30m Weekly: 95% · resets in 2d 2h');
      const bars = await page.$$eval('.cc-bar--usage .cc-bar__fill', (fills) => fills.map((fill) => [fill.style.width, fill.classList.contains('cc-warn')]));
      assert.deepEqual(bars, [['42.04%', false], ['95%', true]]);

      await page.locator('#send').click();
      await usageShows(page, 'Session: 57%');
      const start = await waitUntil(
        async () => {
          const { cache } = await widget(page);
          return cache && seconds(cache) > 280 && cache;
        },
        { message: 'fresh cache timer' }
      );
      assert.ok(seconds(start) <= 300);
      await waitUntil(async () => seconds((await widget(page)).cache) <= seconds(start) - 2, { message: 'countdown' });
    });

    test('C3: one widget while switching chats, starting a new one and going back', async () => {
      const { page } = await openChat(CHATS.short);
      const go = (name) => page.getByText(name, { exact: true }).click();
      for (const name of ['long', 'old', 'short', 'long']) {
        await go(name);
        await counts(page, CHATS[name]);
        const { copies, cache } = await widget(page);
        assert.deepEqual(copies, [1, 1, 1], name);
        assert.equal(cache === null, name === 'old', `cache timer of ${name}`);
      }
      await go('new chat');
      await waitUntil(async () => (await widget(page)).tokens === 0, { message: 'no count in a new chat' });
      await usageShows(page, 'Session');
      assert.deepEqual((await widget(page)).copies, [0, 1, 0]);
      await page.goBack();
      await counts(page, CHATS.long);
      assert.deepEqual((await widget(page)).copies, [1, 1, 1]);
    });

    test('C4: no errors, and only the two claude.ai calls it needs', async () => {
      const { page, errors, external } = await openChat(CHATS.short);
      await counts(page, CHATS.short);
      await usageShows(page, 'Session');
      await page.evaluate(() => {
        for (let i = 0; i < 5; i++) history.replaceState({ i }, '');
      });
      await page.waitForTimeout(2500);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      assert.deepEqual(claude.requests.slice().sort(), [`GET /chat_conversations/${CHATS.short}`, `GET /chat_conversations/${CHATS.short}`, 'GET /usage']);
    });

    test('the widget covers nothing and nothing covers it, also in a narrow window', async () => {
      for (const width of [1280, 390, 320]) {
        for (const address of [`/chat/${CHATS.short}`, '/new']) {
          const { page } = await open(address);
          await page.setViewportSize({ width, height: 860 });
          await usageShows(page, 'Weekly');
          if (address !== '/new') await counts(page, CHATS.short);
          const problems = await page.evaluate(() => {
            const visible = (element) => element.getClientRects().length > 0;
            const parts = [...document.querySelectorAll('.cc-headerItem, .cc-usageText, .cc-bar--usage')].filter(visible);
            const controls = [...document.querySelectorAll('header button, [data-cds="ChatComposer"] button, [contenteditable]')];
            const found = parts.length < 4 ? ['parts are missing'] : [];
            for (const part of parts) {
              const box = part.getBoundingClientRect();
              const name = `${part.className} "${part.innerText.replace(/\s+/g, ' ').trim()}"`;
              const frame = part.parentElement.getBoundingClientRect();
              if (box.left < 0 || box.right > innerWidth || box.right > frame.right + 1) found.push(`${name} is cut off`);
              const middle = document.elementFromPoint(box.left + Math.min(box.width / 2, 20), box.top + box.height / 2);
              if (!part.contains(middle) && !middle?.contains(part)) found.push(`${name} is covered by ${middle?.outerHTML.slice(0, 80)}`);
              for (const control of controls) {
                const other = control.getBoundingClientRect();
                if (box.left < other.right && other.left < box.right && box.top < other.bottom && other.top < box.bottom) found.push(`${name} overlaps ${control.outerHTML.slice(0, 80)}`);
              }
            }
            return found;
          });
          assert.deepEqual(problems, [], `${address} at ${width} px`);
          await page.setViewportSize({ width: 1280, height: 860 });
          await env.release(...opened.splice(0));
        }
      }
    });

    test('works on accounts where replies do not arrive over /completion', async () => {
      const { page } = await openChat(CHATS.short, { transport: 'timeline', cookie: false });
      await counts(page, CHATS.short);
      const before = await widget(page);
      await usageShows(page, 'Session: 42%');
      await page.locator('#send').click();
      await usageShows(page, 'Session: 57%');
      await counts(page, CHATS.short);
      assert.ok((await widget(page)).tokens > before.tokens);
      assert.ok(seconds((await widget(page)).cache) > 280);
    });

    test('switching to another version of a message counts that version', async () => {
      const { page } = await openChat(CHATS.long);
      await counts(page, CHATS.long);
      await page.getByTestId('version').click();
      await waitUntil(async () => (await widget(page)).tokens === countTokens('Tell me about Rome'), { message: 'count of the other version' });
    });

    test('an account without usage limits is asked once, not every second', async () => {
      const { page } = await openChat(CHATS.short, { usage: { five_hour: null, seven_day: null } });
      await counts(page, CHATS.short);
      await page.waitForTimeout(4000);
      assert.equal((await widget(page)).usage, null);
      assert.equal(claude.requests.filter((request) => request === 'GET /usage').length, 1);
    });

    test('colours follow macOS when the theme is set to system, and tooltips are readable', async () => {
      const { page } = await openChat(CHATS.short, { mode: 'system' });
      await counts(page, CHATS.short);
      const color = () => page.locator('.cc-cacheTime').evaluate((element) => getComputedStyle(element).color);
      assert.equal(await color(), 'rgb(20, 20, 19)');
      await page.emulateMedia({ colorScheme: 'dark' });
      await waitUntil(async () => (await color()) === 'rgb(250, 249, 245)', { message: 'light text on a dark page' });
      await page.emulateMedia({ colorScheme: null });
      const tooltip = await page.locator('.cc-tooltip').first().evaluate((element) => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color]);
      assert.deepEqual(tooltip, ['rgb(38, 38, 36)', 'rgb(250, 249, 245)']);
    });

    test('still works when the page refuses the script and Userscripts falls back to its own world', async () => {
      const { page } = await openChat(CHATS.short, { csp: "script-src 'nonce-dGVzdC1ub25jZQ=='" });
      await counts(page, CHATS.short);
      const before = await widget(page);
      await page.locator('#send').click();
      await waitUntil(async () => (await widget(page)).tokens > before.tokens, { message: 'higher count' });
      await page.getByText('long', { exact: true }).click();
      await counts(page, CHATS.long);
    });
  });
}
