import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { getModifiedUrl } from '../src/cleanplaats/src/shim/listing-url.js';
import { BROWSERS, bundleForTest, createEnvironment, evalInContent, gmStore, loadDist, seedGmStore, waitUntil } from './helpers/browser.mjs';
import { launchWithExtension } from './helpers/extension.mjs';
import { SITE, siteReply } from './fixtures/cleanplaats/mock.mjs';

const FILE = 'cleanplaats.user.js';
const SEARCH = 'https://www.marktplaats.nl/q/kast/';
const FIXTURE = path.join(ROOT, 'tests', 'fixtures', 'cleanplaats', 'search.html');
// Saved search pages of the live sites, not in git. Their tests are skipped when the file is missing.
const SNAPSHOTS = {
  'https://www.marktplaats.nl': 'mp-search.html',
  'https://www.2dehands.be': '2dh-search.html',
  'https://www.2ememain.be': '2mm-search.html'
};
const ORIGINAL = path.join(ROOT, 'src', 'cleanplaats', 'original');

const hiddenCards = (page) =>
  page.$$eval('[data-card]', (cards) => cards.filter((card) => getComputedStyle(card).display === 'none').map((card) => Number(card.dataset.card)));

// The panel can be taller than the viewport, so clicks are dispatched on the element itself.
const tap = (page, selector) => page.locator(selector).first().evaluate((element) => element.click());

const settings = (overrides) => ({ 'cleanplaats.cleanplaatsSettings': JSON.stringify(overrides) });

const KEES = { id: '502', name: 'Kees' };
const settled = async (page, expected) => {
  await waitUntil(async () => JSON.stringify(await hiddenCards(page)) === JSON.stringify(expected), { timeout: 15000, message: `hidden cards ${expected}` }).catch(() => {});
  await page.waitForTimeout(700);
  return hiddenCards(page);
};

// Filters that need more than the card itself: the page's own search and feed answers, or a request about an ad.
// `requests` is what Cleanplaats may ask the site for; everything else would be a new network call.
const FEATURES = [
  {
    name: 'photo grid: seller, reserved, sticker, description, category and bids',
    url: `${SITE}/q/raster/#limit:30`,
    settings: {
      blacklistedSellers: [KEES], blacklistedDescriptionTerms: ['kapot'], removeReservedListings: true, removeListingsWithBids: true,
      blockedCategories: [{ id: '300', name: 'Boeken', site: 'nl' }]
    },
    look: (page) => settled(page, [102, 103, 104, 105, 106, 107, 110]),
    expected: [102, 103, 104, 105, 106, 107, 110],
    requests: ['/v/huis-en-inrichting/kasten/m107-advertentie', '/v/huis-en-inrichting/kasten/m108-advertentie']
  },
  {
    name: 'homepage feed: blocked seller and subcategory, and the button on a card',
    url: `${SITE}/`,
    settings: { blacklistedSellers: [KEES], blockedCategories: [{ id: '310', name: 'Romans', parentId: '300', parentName: 'Boeken', site: 'nl' }] },
    look: async (page) => {
      const before = await settled(page, [201, 203, 204]);
      await tap(page, '[data-card="205"] .cleanplaats-feed-seller-btn');
      const after = await settled(page, [201, 203, 204, 205]);
      await page.reload(); // the seller's other ad is looked up on the next visit
      return [before, after, await settled(page, [201, 203, 204, 205, 206])];
    },
    expected: [[201, 203, 204], [201, 203, 204, 205], [201, 203, 204, 205, 206]],
    requests: ['search 502', 'search 503', 'search m205']
  },
  {
    name: 'ad page: what the site verified about the seller',
    url: `${SITE}/v/huis-en-inrichting/kasten/m301-advertentie`,
    settings: {},
    look: async (page) => {
      const panel = page.locator('#cleanplaats-seller-verification');
      await panel.waitFor({ timeout: 15000 });
      return (await panel.innerText()).replace(/\s+/g, ' ').trim();
    },
    requests: ['/v/api/seller-profile/504', '/v/huis-en-inrichting/kasten/m301-advertentie']
  },
  {
    name: 'ad page: no panel when the seller cannot be looked up',
    url: `${SITE}/v/huis-en-inrichting/kasten/m302-advertentie`,
    settings: {},
    look: async (page) => {
      await page.waitForTimeout(3000);
      return page.locator('#cleanplaats-seller-verification').count();
    },
    expected: 0,
    requests: ['/v/api/seller-profile/599', '/v/huis-en-inrichting/kasten/m302-advertentie']
  },
  {
    name: 'a price range from 0 to 0 stays filled in',
    url: `${SITE}/q/gratis/#PriceCentsFrom:0|PriceCentsTo:0|limit:30`,
    settings: {},
    look: async (page) => {
      const values = () => page.$$eval('[role=group] input', (inputs) => inputs.map((input) => input.value));
      await waitUntil(async () => (await values()).every(Boolean), { timeout: 10000, message: 'range filled' });
      return values();
    },
    expected: ['0', '0'],
    requests: []
  }
];

test('listing URL rewrite matches the original background script', async () => {
  const sandbox = { URL, console };
  vm.createContext(sandbox);
  const shared = await readFile(path.join(ORIGINAL, 'background', 'shared.js'), 'utf8');
  const sortModes = shared.match(/var SORT_MODES = \{[\s\S]*?\n\};/)[0];
  const rules = await readFile(path.join(ORIGINAL, 'background', 'url-rules.js'), 'utf8');
  const functions = rules.slice(0, rules.indexOf('async function updateApiRequestRules'));
  vm.runInContext(`${sortModes}\n${functions}`, sandbox);

  const hashes = ['', '#limit:30', '#limit:100', '#sortBy:PRICE|sortOrder:INCREASING', '#limit:30|sortBy:SORT_INDEX|sortOrder:DECREASING', '#view:gallery-view', '#offeredSince:Vandaag|limit:50', '#q:kast|sortBy:PRICE'];
  for (const hash of hashes) {
    for (const rpp of ['30', '50', '100']) {
      for (const mode of ['standard', 'date_new_old', 'price_low_high', 'distance']) {
        const url = `https://www.marktplaats.nl/q/kast/?x=1${hash}`;
        assert.equal(getModifiedUrl(url, rpp, mode), sandbox.getModifiedUrlIfNeeded(url, rpp, mode), `${hash} ${rpp} ${mode}`);
      }
    }
  }
});

for (const browserName of BROWSERS) {
  describe(`Cleanplaats (${browserName})`, () => {
    let env;
    let script;
    let html;
    let searchRequests;
    let apiRequests;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('cleanplaats');
      html = await readFile(FIXTURE, 'utf8');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const serve = (url) => {
      if (url.pathname === '/lrp/api/search') {
        searchRequests.push(url.search);
        return { contentType: 'application/json', body: '{"listings":[],"totalResultCount":0,"facets":[]}' };
      }
      if (url.pathname === '/frame.html') return { contentType: 'text/html', body: '<!doctype html><p>frame</p>' };
      if (url.pathname.startsWith('/q/')) return { contentType: 'text/html; charset=utf-8', body: html };
      if (url.pathname.endsWith('.svg')) return { contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' };
      return { status: 404, body: '' };
    };
    const api = (url, request) => {
      apiRequests.push(`${request.method()} ${url.pathname}`);
      return {
        status: url.pathname === '/api/me' ? 401 : 200,
        headers: { 'access-control-allow-origin': 'https://www.marktplaats.nl', 'access-control-allow-headers': '*' },
        contentType: 'application/json',
        body: '{}'
      };
    };

    const open = async (url = SEARCH, { store = {}, local = {}, ...options } = {}) => {
      searchRequests = [];
      apiRequests = [];
      const tab = await env.open(url, {
        scripts: [script],
        hosts: { 'www.marktplaats.nl': serve, 'api.cleanplaats.com': api },
        beforeLoad: async (page) => {
          await seedGmStore(page, FILE, { 'cleanplaats.firstRun': false, ...store });
          await page.evaluate((values) => Object.entries(values).forEach(([key, value]) => localStorage.setItem(key, value)), local);
        },
        ...options
      });
      opened.push(tab);
      await tab.page.locator('#cleanplaats-panel').waitFor({ state: 'attached' });
      await tab.page.locator('.cleanplaats-blacklist-btn').first().waitFor({ state: 'attached' });
      return tab;
    };

    test('default settings hide the paid listings and keep the private ones', async () => {
      const { page, errors, external } = await open();
      assert.deepEqual(await hiddenCards(page), [2, 3, 4, 8]);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
      assert.deepEqual(apiRequests, []);
      assert.match(page.url(), /#limit:30$/);
    });

    test('switches apply at once and are saved for every Marktplaats tab', async () => {
      const { page } = await open();
      await tap(page, '#removeDagtoppers');
      await waitUntil(async () => !(await hiddenCards(page)).includes(3), { message: 'dagtopper shown' });
      await tap(page, '#removeReservedListings');
      await waitUntil(async () => (await hiddenCards(page)).includes(6), { message: 'reserved hidden' });
      const saved = JSON.parse((await gmStore(page, FILE))['cleanplaats.cleanplaatsSettings']);
      assert.equal(saved.removeDagtoppers, false);
      assert.equal(saved.removeReservedListings, true);
      await page.reload();
      await waitUntil(async () => JSON.stringify(await hiddenCards(page)) === '[2,4,6,8]', { message: 'restored switches' });
    });

    test('a seller blocked from a card stays blocked and can be released', async () => {
      const { page } = await open();
      await tap(page, '[data-card="5"] .cleanplaats-blacklist-btn:not(.cleanplaats-listing-block-btn)');
      await waitUntil(async () => (await hiddenCards(page)).includes(7), { message: 'Piet hidden' });
      assert.deepEqual(await hiddenCards(page), [2, 3, 4, 5, 7, 8]);
      await page.reload();
      await waitUntil(async () => (await hiddenCards(page)).length === 6, { message: 'still hidden' });
      await tap(page, '#cleanplaats-manage-blacklist');
      await tap(page, '#cleanplaats-blacklist-modal .cleanplaats-unblacklist-btn');
      await waitUntil(async () => (await hiddenCards(page)).length === 4, { message: 'Piet back' });
      assert.deepEqual(JSON.parse((await gmStore(page, FILE))['cleanplaats.cleanplaatsSettings']).blacklistedSellers, []);
    });

    test('blocked words in the title hide listings', async () => {
      const { page } = await open();
      await tap(page, '#cleanplaats-manage-terms');
      await page.locator('#cleanplaats-term-input').fill('stoel');
      await page.locator('#cleanplaats-term-input').press('Enter');
      await waitUntil(async () => (await hiddenCards(page)).includes(6), { message: 'term hidden' });
      assert.deepEqual(await hiddenCards(page), [2, 3, 4, 6, 8]);
    });

    test('results per page reloads with the new limit and raises the search limit of the page', async () => {
      const { page } = await open();
      await Promise.all([
        page.waitForEvent('load'),
        page.locator('#cleanplaats-results-dropdown').selectOption('100', { force: true })
      ]);
      await page.locator('#cleanplaats-panel').waitFor({ state: 'attached' });
      await waitUntil(() => page.url().endsWith('#limit:100'), { message: 'limit in the hash' });
      assert.equal(await page.evaluate(() => localStorage.getItem('cleanplaats:resultsPerPage')), '100');
      await page.evaluate(async () => {
        await fetch('/lrp/api/search?limit=30&offset=30&query=kast');
        await new Promise((resolve) => {
          const request = new XMLHttpRequest();
          request.open('GET', '/lrp/api/search?limit=30&offset=0&query=xhr');
          request.onloadend = resolve;
          request.send();
        });
      });
      const own = searchRequests.filter((search) => search.includes('query=kast') || search.includes('query=xhr'));
      assert.deepEqual(own, ['?limit=100&offset=30&query=kast', '?limit=100&offset=0&query=xhr']);
    });

    test('default sorting and limit are applied on load and after in-page navigation', async () => {
      const { page } = await open(SEARCH, { local: { 'cleanplaats:sortMode': 'price_low_high' }, store: settings({ defaultSortMode: 'price_low_high' }) });
      await waitUntil(() => page.url() === `${SEARCH}#limit:30|sortBy:PRICE|sortOrder:INCREASING`, { message: 'sorted hash' });
      const changes = await page.evaluate(async () => {
        const seen = [];
        window.addEventListener('hashchange', () => seen.push(location.hash));
        history.pushState({}, '', '/q/tafel/');
        await new Promise((resolve) => setTimeout(resolve, 300));
        return seen;
      });
      assert.deepEqual(changes, ['#limit:30|sortBy:PRICE|sortOrder:INCREASING']);
      // The site also rewrites just the hash, for instance when a filter changes.
      await page.evaluate(() => history.pushState({}, '', '#offeredSince:Vandaag'));
      await waitUntil(() => page.url().endsWith('/q/tafel/#offeredSince:Vandaag|limit:30|sortBy:PRICE|sortOrder:INCREASING'), {
        message: 'limit and sorting restored'
      });
    });

    test('dark mode is applied early, in frames too, and toggles', async () => {
      const framed = html.replace('</main>', '<iframe src="/frame.html"></iframe></main>');
      const original = html;
      html = framed;
      const { page } = await open(SEARCH, { local: { 'cleanplaats:darkMode': 'true' } });
      html = original;
      const dark = () => page.evaluate(() => document.documentElement.classList.contains('cleanplaats-dark-mode'));
      assert.equal(await dark(), true);
      assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-theme')), 'dark');
      const frame = page.frames().find((candidate) => candidate.url().endsWith('/frame.html'));
      await waitUntil(() => frame.evaluate(() => document.documentElement.classList.contains('cleanplaats-dark-mode')), { message: 'frame dark' });
      assert.equal(await frame.evaluate(() => !document.getElementById('cleanplaats-panel')), true);
      await tap(page, '#cleanplaats-theme-toggle');
      await waitUntil(async () => !(await dark()), { message: 'light again' });
      assert.equal(await page.evaluate(() => localStorage.getItem('cleanplaats:darkMode')), 'false');
    });

    test('panel styles come from the bundled CSS and icons are inline', async () => {
      const { page } = await open();
      assert.equal(await page.locator('#cleanplaats-panel').evaluate((panel) => getComputedStyle(panel).position), 'fixed');
      const logo = page.locator('#cleanplaats-header-logo');
      assert.match(await logo.getAttribute('src'), /^data:image\/svg\+xml,/);
      await waitUntil(() => logo.evaluate((image) => image.complete && image.naturalWidth > 0), { message: 'logo decoded' });
    });

    test('settings can be exported and imported', async () => {
      const { page } = await open(SEARCH, { store: settings({ blacklistedSellers: ['Kees'], removeDagtoppers: false }) });
      assert.ok((await hiddenCards(page)).includes(9));
      await tap(page, '#cleanplaats-open-preferences');
      const [download] = await Promise.all([page.waitForEvent('download'), tap(page, '#cleanplaats-export-settings')]);
      const exported = JSON.parse(await readFile(await download.path(), 'utf8'));
      assert.match(JSON.stringify(exported), /Kees/);
      const modified = JSON.stringify(exported).replace('Kees', 'Marie');
      const [chooser] = await Promise.all([page.waitForEvent('filechooser'), tap(page, '#cleanplaats-import-settings')]);
      page.on('dialog', (dialog) => dialog.accept());
      await chooser.setFiles({ name: 'cleanplaats.json', mimeType: 'application/json', buffer: Buffer.from(modified) });
      await waitUntil(async () => JSON.stringify(JSON.parse((await gmStore(page, FILE))['cleanplaats.cleanplaatsSettings']).blacklistedSellers).includes('Marie'), {
        message: 'imported'
      });
      await waitUntil(async () => (await hiddenCards(page)).includes(6), { message: 'imported block applied' });
    });

    test('the search alerts panel sends nothing before consent', async () => {
      const { page, errors } = await open();
      await tap(page, '#cleanplaats-alerts-promo-start');
      const consent = page.locator('#cleanplaats-alerts-consent-btn');
      await consent.waitFor();
      await page.waitForTimeout(300);
      assert.deepEqual(apiRequests, []);
      assert.ok(!(await page.locator('#cleanplaats-alerts-consent').textContent()).includes('Firefox'));
      await consent.click();
      await consent.waitFor({ state: 'detached' });
      assert.equal((await gmStore(page, FILE))['cleanplaats.alertsDataConsent'], true);
      assert.deepEqual(errors.filter((error) => !error.includes('401')), []);
    });

    test('is quiet once the page has settled', async () => {
      const { page } = await open();
      await page.waitForTimeout(2000);
      await evalInContent(page, () => {
        window.mutations = 0;
        new MutationObserver((records) => (window.mutations += records.length)).observe(document.documentElement, {
          subtree: true, childList: true, attributes: true, characterData: true
        });
      });
      await page.waitForTimeout(1500);
      assert.equal(await evalInContent(page, () => window.mutations), 0);
    });

    for (const { name, url, settings: stored, look, expected, requests } of FEATURES) {
      test(name, async () => {
        const asked = [];
        const tab = await env.open(url, {
          scripts: [script],
          hosts: { 'www.marktplaats.nl': (target) => siteReply(target, asked) },
          beforeLoad: (page) => seedGmStore(page, FILE, { 'cleanplaats.firstRun': false, ...settings(stored) })
        });
        opened.push(tab);
        await tab.page.locator('#cleanplaats-panel').waitFor({ state: 'attached' });
        const seen = await look(tab.page);
        if (expected === undefined) assert.match(seen, /2 van de 3|2 van 3|2\/3/);
        else assert.deepEqual(seen, expected);
        assert.deepEqual([...new Set(asked)].sort(), requests);
        assert.deepEqual(tab.external, []);
        assert.deepEqual(tab.errors.filter((error) => !/status of 500|Internal Server Error/.test(error)), []);
      });
    }

    test('a second tab picks up a change', async () => {
      const first = await open();
      const second = await open(SEARCH, { keepStorage: true });
      await tap(first.page, '[data-card="1"] .cleanplaats-blacklist-btn:not(.cleanplaats-listing-block-btn)');
      await waitUntil(async () => (await hiddenCards(second.page)).includes(1), { message: 'second tab updated' });
    });
  });
}

describe('Cleanplaats seller ad store', () => {
  let env;
  let library;
  before(async () => {
    env = await createEnvironment(BROWSERS[0], { routes: { '/store': { body: '<!doctype html>' } } });
    library = await bundleForTest(`import { answerSellerAdsMessage } from './src/cleanplaats/src/shim/seller-ads.js'; window.ask = answerSellerAdsMessage;`);
  });
  after(() => env.close());

  test('keeps versions and leases like the background script did', async () => {
    const tab = await env.open('/store', { scripts: [{ file: 't.user.js', code: library, matchAll: true, meta: { 'run-at': ['document-start'], 'inject-into': ['content'] } }] });
    const results = await evalInContent(tab.page, async () => {
      indexedDB.deleteDatabase('cleanplaats');
      const log = [];
      const run = async (message) => log.push(await window.ask(message));
      await run({ action: 'sellerAds:claim', token: 'a' });
      await run({ action: 'sellerAds:claim', token: 'b' });
      await run({ action: 'sellerAds:load', token: 'a' });
      await run({ action: 'sellerAds:save', token: 'a', data: { ads: { 1: [2, 'x'] } } });
      await run({ action: 'sellerAds:load', token: 'a', version: 2 });
      await run({ action: 'sellerAds:load', token: 'b', version: 1 });
      await run({ action: 'sellerAds:release', token: 'b' });
      await run({ action: 'sellerAds:claim', token: 'b' });
      await run({ action: 'sellerAds:release', token: 'a' });
      await run({ action: 'sellerAds:claim', token: 'b' });
      return log;
    });
    assert.deepEqual(results, [
      { granted: true },
      { granted: false },
      { version: 1, data: null },
      { version: 2 },
      { version: 2 },
      { version: 2, data: { ads: { 1: [2, 'x'] } } },
      { released: true },
      { granted: false },
      { released: true },
      { granted: true }
    ]);
    await env.release(tab);
  });
});

describe('Cleanplaats compared with the original extension (chromium)', { skip: process.env.SKIP_DIFFERENTIAL === '1' }, () => {
  const cases = [
    { name: 'fixture, default settings', file: FIXTURE, settings: null },
    {
      name: 'fixture, blocked seller, word and reserved',
      file: FIXTURE,
      settings: { blacklistedSellers: ['Piet'], blacklistedTerms: ['rode'], removeReservedListings: true, removeDagtoppers: false }
    },
    { name: 'fixture, blocked description word', file: FIXTURE, settings: { blacklistedDescriptionTerms: ['kapot'] } },
    ...Object.entries(SNAPSHOTS).map(([site, name]) => {
      const file = path.join(ROOT, 'tests', '.artifacts', name);
      return { name: `live search page snapshot, ${new URL(site).host}`, site, file, settings: { removePromotedListings: false, removeDagtoppers: false }, skip: !existsSync(file) };
    })
  ];
  let original;
  let env;
  let script;

  before(async () => {
    original = await launchWithExtension(ORIGINAL);
    env = await createEnvironment('chromium');
    script = await loadDist('cleanplaats');
  });
  after(async () => {
    await original.close();
    await env.close();
  });

  const inOriginal = async (url, stored, reply, look) => {
    const worker = original.context.serviceWorkers()[0] || (await original.context.waitForEvent('serviceworker'));
    await worker.evaluate(async (value) => {
      await chrome.storage.local.clear();
      await chrome.storage.local.set({ firstRun: false, ...(value && { cleanplaatsSettings: JSON.stringify(value) }) });
    }, stored);
    const page = await original.context.newPage();
    let first = true;
    await page.route(/^https?:/, (route) => {
      const target = new URL(route.request().url());
      if (target.origin !== new URL(url).origin) return route.abort();
      if (first) {
        first = false;
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><script>localStorage.clear()</script>' });
      }
      return route.fulfill(reply(target));
    });
    await page.goto(new URL('/leeg.html', url).href);
    await page.goto(url);
    await page.locator('#cleanplaats-panel').waitFor({ state: 'attached', timeout: 15000 });
    const result = await look(page);
    await page.close();
    return result;
  };

  const inPort = async (url, stored, reply, look) => {
    const tab = await env.open(url, {
      scripts: [script],
      hosts: { [new URL(url).host]: reply },
      beforeLoad: (page) => seedGmStore(page, FILE, { 'cleanplaats.firstRun': false, ...(stored && settings(stored)) })
    });
    await tab.page.locator('#cleanplaats-panel').waitFor({ state: 'attached', timeout: 15000 });
    const result = await look(tab.page);
    await env.release(tab);
    return result;
  };

  const visibleCards = async (page) => {
    await page.waitForTimeout(2500);
    return page.$$eval('.hz-Listing', (cards) => cards.map((card) => getComputedStyle(card).display !== 'none'));
  };

  for (const { name, site = SITE, file, settings: stored, skip } of cases) {
    test(name, { skip }, async () => {
      const body = await readFile(file, 'utf8');
      const reply = (url) => (url.pathname.startsWith('/q/') ? { contentType: 'text/html; charset=utf-8', body } : { status: 404, body: '' });
      const url = `${site}/q/kast/#limit:30`;
      const expected = await inOriginal(url, stored, reply, visibleCards);
      assert.ok(expected.includes(false), 'the original hides something');
      if (stored) assert.ok(expected.includes(true), 'and leaves something');
      assert.deepEqual(await inPort(url, stored, reply, visibleCards), expected);
    });
  }

  for (const { name, url, settings: stored, look, expected } of FEATURES) {
    test(name, async () => {
      const asked = { original: [], port: [] };
      const reference = await inOriginal(url, stored, (target) => siteReply(target, asked.original), look);
      if (expected !== undefined) assert.deepEqual(reference, expected);
      assert.deepEqual(await inPort(url, stored, (target) => siteReply(target, asked.port), look), reference);
      assert.deepEqual([...new Set(asked.port)].sort(), [...new Set(asked.original)].sort(), 'the same requests');
    });
  }
});
