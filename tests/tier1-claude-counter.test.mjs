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

    const open = async (chat, options) => {
      claude = createClaude(options);
      const tab = await env.open(`${CLAUDE}/chat/${chat}`, { scripts: [script], hosts: { 'claude.ai': claude.reply } });
      opened.push(tab);
      return tab;
    };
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
    const seconds = (time) => time.split(':').reduce((total, part) => total * 60 + Number(part), 0);

    test('C1: the token count and bar appear, and go up after a reply', async () => {
      const { page } = await open(CHATS.short);
      await counts(page, CHATS.short);
      const before = await widget(page);
      assert.ok(before.tokens > 0);
      await page.locator('#send').click();
      await waitUntil(async () => (await widget(page)).tokens > before.tokens, { message: 'higher count' });
      await counts(page, CHATS.short);
    });

    test('C2: the cache timer counts down from five minutes, and both usage bars show when they reset', async () => {
      const { page } = await open(CHATS.short);
      await waitUntil(async () => (await widget(page)).usage?.includes('Weekly'), { message: 'usage bars' });
      assert.equal((await widget(page)).usage, 'Session: 42% · resets in 1h 30m Weekly: 95% · resets in 2d 2h');
      const bars = await page.$$eval('.cc-bar--usage .cc-bar__fill', (fills) => fills.map((fill) => [fill.style.width, fill.classList.contains('cc-warn')]));
      assert.deepEqual(bars, [['42.04%', false], ['95%', true]]);

      await page.locator('#send').click();
      await waitUntil(async () => (await widget(page)).usage.startsWith('Session: 57%'), { message: 'usage from the reply' });
      const start = await waitUntil(async () => {
        const { cache } = await widget(page);
        return seconds(cache) > 290 && cache;
      }, { message: 'fresh cache timer' });
      assert.ok(seconds(start) <= 300);
      await waitUntil(async () => seconds((await widget(page)).cache) <= seconds(start) - 2, { message: 'countdown' });
    });

    test('C3: one widget while switching chats, starting a new one and going back', async () => {
      const { page } = await open(CHATS.short);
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
      await waitUntil(async () => (await widget(page)).usage, { message: 'usage in a new chat' });
      assert.deepEqual((await widget(page)).copies, [0, 1, 0]);
      await page.goBack();
      await counts(page, CHATS.long);
      assert.deepEqual((await widget(page)).copies, [1, 1, 1]);
    });

    test('C4: no errors, and only the two claude.ai calls it needs', async () => {
      const { page, errors, external } = await open(CHATS.short);
      await counts(page, CHATS.short);
      await waitUntil(async () => (await widget(page)).usage, { message: 'usage bars' });
      await page.waitForTimeout(1500);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      assert.deepEqual([...new Set(claude.requests)].sort(), [`GET /chat_conversations/${CHATS.short}`, 'GET /usage']);
      assert.ok(claude.requests.length <= 3, `${claude.requests.length} requests`);
    });
  });
}
