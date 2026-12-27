// "Idle CPU about 0 %" from ACCEPTANCE-TIER1.md. Only Chromium can say how long the page has been busy.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { CHATS, CLAUDE, createClaude } from './fixtures/claude-counter/mock.mjs';
import { PAGE as LISTS, VERLANGLIJST } from './fixtures/live-list-total/mock.mjs';
import { PAGE as TIMETABLE, ZERMELO } from './fixtures/uitval/mock.mjs';
import { BROWSERS, createEnvironment, loadDist } from './helpers/browser.mjs';

const SECONDS = 8;
const TEXT = { contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>x</title><p>Some text</p><textarea></textarea>' };
const PAGES = {
  uitval: [`${ZERMELO}/app/`, () => TIMETABLE],
  'live-list-total': [`${VERLANGLIJST}/mijnlijstjes`, () => LISTS],
  'claude-counter': [`${CLAUDE}/chat/${CHATS.long}`, createClaude().reply],
  'convert-case': ['https://example.com/', () => TEXT]
};

describe('busy time without touching the page (chromium)', { skip: !BROWSERS.includes('chromium') }, () => {
  let env;
  before(async () => (env = await createEnvironment('chromium')));
  after(() => env.close());

  for (const [slug, [url, reply]] of Object.entries(PAGES)) {
    test(slug, async () => {
      const requires = slug === 'claude-counter' ? ['src/claude-counter/original/src/vendor/o200k_base.js'] : [];
      const tab = await env.open(url, { scripts: [await loadDist(slug, { requires })], hosts: { [new URL(url).host]: reply } });
      const devtools = await env.context.newCDPSession(tab.page);
      await devtools.send('Performance.enable');
      const busy = async () => (await devtools.send('Performance.getMetrics')).metrics.find(({ name }) => name === 'TaskDuration').value;
      await tab.page.waitForTimeout(3000);
      const before = await busy();
      await tab.page.waitForTimeout(SECONDS * 1000);
      const share = ((await busy()) - before) / SECONDS;
      assert.ok(share < 0.01, `busy ${(share * 100).toFixed(2)} % of the time`);
      await env.release(tab);
    });
  }
});
