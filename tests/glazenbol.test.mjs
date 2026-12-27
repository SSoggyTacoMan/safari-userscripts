import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { BROWSERS, createEnvironment, evalInContent, gmStore, loadDist, seedGmStore, setHidden, waitUntil } from './helpers/browser.mjs';
import { launchWithExtension } from './helpers/extension.mjs';

const FILE = 'glazenbol.user.js';
const SEARCH = 'https://www.bol.com/nl/nl/s/?searchtext=usb+c+kabel';
const PRODUCT = 'https://www.bol.com/nl/nl/p/kabel-van-adriapoint/9300000000004/';
const HOME = 'https://www.bol.com/nl/nl/';
const SNAPSHOT = path.join(ROOT, 'tests', '.artifacts', 'bol-search.html');

const bol = {
  'www.bol.com': (url) => (url.pathname.startsWith('/nl/nl/p/') ? '/glazenbol/product.html' : '/glazenbol/search.html')
};

const hiddenCards = (page) =>
  page.$$eval('[data-card]', (cards) => cards.filter((card) => getComputedStyle(card).display === 'none').map((card) => card.dataset.card));

const describeFilters = (page) =>
  page.evaluate(() => {
    const pathOf = (element) => {
      const parts = [];
      for (let node = element; node && node !== document.body; node = node.parentElement) {
        parts.unshift(`${node.tagName}:${[...node.parentElement.children].filter((child) => !child.matches('.bf-block-btn, .bf-inverse-facet-mode-row')).indexOf(node)}`);
      }
      return parts.join('>');
    };
    const hidden = [...document.querySelectorAll('*')].flatMap((element) =>
      element
        .getAttributeNames()
        .filter((name) => name.startsWith('data-bolfilter-hidden'))
        .map((name) => `${name} ${pathOf(element)} display=${element.style.display}`)
    );
    const buttons = [...document.querySelectorAll('.bf-block-btn')].map((button) =>
      [button.textContent, button.title, button.disabled, pathOf(button.previousElementSibling)].join(' | ')
    );
    const rows = [...document.querySelectorAll('.bf-inverse-facet-mode-row')].map((row) => [row.dataset.bfFacetKey, row.textContent].join(' | '));
    const root = document.getElementById('bol-filter-root').shadowRoot;
    const panel = [...root.querySelectorAll('.bf-view:not([hidden]) .bf-row, .bf-total')].map((row) => row.textContent.replace(/\s+/g, ' ').trim());
    const sort = document.querySelector('select')?.value;
    return { hidden: hidden.sort(), buttons, rows, panel, sort };
  });

for (const browserName of BROWSERS) {
  describe(`GlazenBol (${browserName})`, () => {
    let env;
    let script;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('glazenbol');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (url, { store = {}, ...options } = {}) => {
      const tab = await env.open(url, {
        scripts: [script],
        hosts: bol,
        beforeLoad: (page) => seedGmStore(page, FILE, { 'glazenbol.glazenBolWelcomeSeen': true, 'glazenbol.glazenBolUpdateSeenVersion': '0.1.4', ...store }),
        ...options
      });
      opened.push(tab);
      await tab.page.locator('#bol-filter-root[data-bf-ready="true"]').waitFor({ state: 'attached' });
      return tab;
    };
    const row = (page, name) => page.locator('.bf-row', { hasText: name }).first();
    const toggle = (page, name) => row(page, name).click();

    test('hides sponsored, merkloos and ad blocks by default, and nothing else', async () => {
      const { page, errors, external } = await open(SEARCH);
      await waitUntil(async () => (await hiddenCards(page)).length === 3, { message: 'three hidden cards' });
      assert.deepEqual(await hiddenCards(page), ['9300000000002', '9300000000003', 'ad-block']);
      await waitUntil(async () => (await page.locator('.bf-total__n').textContent()) === '3', { message: 'panel total' });
      assert.match(await row(page, 'Merkloos').textContent(), /1$/);
      assert.equal(await page.locator('#app-banner').isVisible(), false);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    });

    test('switches show and hide products and are remembered', async () => {
      const { page } = await open(SEARCH);
      await waitUntil(async () => (await hiddenCards(page)).length === 3, { message: 'defaults applied' });
      await toggle(page, 'Merkloos');
      await toggle(page, 'Gesponsorde producten');
      await toggle(page, 'Alleen verkoop door bol');
      await waitUntil(async () => (await hiddenCards(page)).length === 6, { message: 'only bol' });
      assert.deepEqual(await hiddenCards(page), ['9300000000002', '9300000000003', 'ad-block', '9300000000004', '9300000000005', '9300000000009']);
      await toggle(page, 'Alleen verkoop door bol');
      await waitUntil(async () => (await hiddenCards(page)).length === 1, { message: 'only the ad block' });
      await toggle(page, 'Alleen Goede Keuze');
      await waitUntil(async () => (await hiddenCards(page)).length === 10, { message: 'only Goede Keuze' });

      await page.reload();
      await waitUntil(async () => (await hiddenCards(page)).length === 10, { message: 'restored switches' });
      const state = (await gmStore(page, FILE))['glazenbol.glazenBolToggleState'];
      assert.deepEqual(state, {
        'filter-merkloos': false,
        'filter-gesponsord': false,
        'filter-general-ads': true,
        'filter-goede-keuze': true,
        'filter-verkoop-door-bol': false
      });
    });

    test('blocking a seller and a brand hides them, survives a reload and can be undone', async () => {
      const { page } = await open(SEARCH);
      const button = (kind, name) => page.locator(`.bf-block-btn[data-bf-${kind}-name="${name}"]`).first();
      await button('seller', 'AdriaPoint').waitFor({ state: 'attached' });
      await page.locator('[data-card="9300000000004"]').hover();
      await button('seller', 'AdriaPoint').click();
      await waitUntil(async () => (await hiddenCards(page)).includes('9300000000009'), { message: 'AdriaPoint hidden' });
      await page.locator('[data-card="9300000000007"]').hover();
      await button('brand', 'Samsung').click();
      await waitUntil(async () => (await hiddenCards(page)).includes('9300000000007'), { message: 'Samsung hidden' });

      await page.reload();
      await waitUntil(async () => (await hiddenCards(page)).length === 6, { message: 'blocks restored' });
      await page.getByRole('button', { name: /^Verkopers \(1\)/ }).click();
      await page.getByRole('button', { name: 'Deblokkeer AdriaPoint' }).click();
      await waitUntil(async () => !(await hiddenCards(page)).includes('9300000000004'), { message: 'AdriaPoint back' });
      const store = await gmStore(page, FILE);
      assert.deepEqual(store['glazenbol.glazenBolBlockedSellers'], []);
      assert.deepEqual(store['glazenbol.glazenBolBlockedBrands'], ['Samsung']);
      assert.equal(store['glazenbol.glazenBolPanelView'], 'blocked-sellers');
    });

    test('filters results that arrive later without scanning forever', async () => {
      const { page } = await open(SEARCH);
      await waitUntil(async () => (await hiddenCards(page)).length === 3, { message: 'defaults applied' });
      await page.evaluate(() => {
        history.pushState({}, '', '/nl/nl/s/?searchtext=usb+c+kabel&page=2');
        const copy = document.querySelector('[data-card="9300000000003"]').cloneNode(true);
        copy.dataset.card = 'late';
        copy.removeAttribute('data-bolfilter-hidden-merkloos');
        copy.style.display = '';
        document.getElementById('grid').append(copy);
      });
      await waitUntil(async () => (await hiddenCards(page)).includes('late'), { message: 'late card hidden' });

      await page.waitForTimeout(800);
      await evalInContent(page, () => {
        window.mutations = 0;
        new MutationObserver((records) => (window.mutations += records.length)).observe(document.documentElement, {
          subtree: true, childList: true, attributes: true, characterData: true
        });
      });
      await page.waitForTimeout(1500);
      assert.equal(await evalInContent(page, () => window.mutations), 0);
    });

    test('does nothing while hidden and catches up when visible', async () => {
      const { page } = await open(SEARCH);
      await waitUntil(async () => (await hiddenCards(page)).length === 3, { message: 'defaults applied' });
      await setHidden(page, true);
      await page.evaluate(() => {
        const copy = document.querySelector('[data-card="9300000000001"]').cloneNode(true);
        copy.dataset.card = 'background';
        copy.querySelector('a[href*="/b/"]').textContent = 'Merkloos';
        document.getElementById('grid').append(copy);
      });
      await page.waitForTimeout(400);
      assert.equal((await hiddenCards(page)).includes('background'), false);
      await setHidden(page, false);
      await waitUntil(async () => (await hiddenCards(page)).includes('background'), { message: 'caught up' });
    });

    test('dark mode applies at once, also in another tab, and is restored early', async () => {
      const { page } = await open(SEARCH);
      const other = await open(SEARCH, { keepStorage: true });
      const background = (tab) => tab.evaluate(() => getComputedStyle(document.body).backgroundColor);
      assert.equal(await background(page), 'rgb(255, 255, 255)');
      await page.getByRole('button', { name: 'Instellingen' }).click();
      await page.locator('.bf-row', { hasText: 'Donkere modus' }).click();
      await waitUntil(async () => (await background(page)) === 'rgb(18, 18, 18)', { message: 'dark background' });
      await waitUntil(async () => (await background(other.page)) === 'rgb(18, 18, 18)', { message: 'dark background in the other tab' });
      assert.equal(await other.page.locator('.bf-row', { hasText: 'Donkere modus' }).locator('input').isChecked(), true);
      await page.evaluate(() => (document.documentElement.className = 'from-react'));
      await waitUntil(() => page.evaluate(() => document.documentElement.className === 'from-react bf-dark-mode'), { message: 'class restored' });
      await page.reload();
      await waitUntil(async () => (await background(page)) === 'rgb(18, 18, 18)', { message: 'dark after reload' });
    });

    test('two open tabs share switches and block lists instead of overwriting each other', async () => {
      const first = await open(SEARCH);
      const second = await open(SEARCH, { keepStorage: true });
      const block = (tab, kind, name) => tab.page.locator(`.bf-block-btn[data-bf-${kind}-name="${name}"]`).first().evaluate((button) => button.click());
      const hides = (tab, card, hidden = true) => waitUntil(async () => (await hiddenCards(tab.page)).includes(card) === hidden, { message: `${card} ${hidden ? 'hidden' : 'shown'}` });
      await first.page.locator('.bf-block-btn[data-bf-seller-name="AdriaPoint"]').first().waitFor({ state: 'attached' });
      await second.page.locator('.bf-block-btn[data-bf-brand-name="Samsung"]').first().waitFor({ state: 'attached' });

      await block(first, 'seller', 'AdriaPoint');
      await hides(second, '9300000000004');
      await block(second, 'brand', 'Samsung');
      await hides(first, '9300000000007');
      await toggle(first.page, 'Merkloos');
      await hides(second, '9300000000003', false);
      await toggle(second.page, 'Gesponsorde producten');
      await hides(first, '9300000000002', false);

      const store = await gmStore(first.page, FILE);
      assert.deepEqual(store['glazenbol.glazenBolBlockedSellers'], ['AdriaPoint']);
      assert.deepEqual(store['glazenbol.glazenBolBlockedBrands'], ['Samsung']);
      assert.equal(store['glazenbol.glazenBolToggleState']['filter-merkloos'], false);
      assert.equal(store['glazenbol.glazenBolToggleState']['filter-gesponsord'], false);
      for (const { page } of [first, second]) {
        assert.match(await row(page, 'Merkloos').textContent(), /Merkloos/);
        assert.equal(await page.getByRole('button', { name: /^Verkopers \(1\)/ }).count(), 1);
      }

      await first.page.getByRole('button', { name: /^Verkopers \(1\)/ }).click();
      await first.page.getByRole('button', { name: 'Deblokkeer AdriaPoint' }).click();
      await hides(second, '9300000000004', false);
    });

    test('a tab that is still loading does not undo what you block meanwhile', async () => {
      const first = await open(SEARCH);
      assert.deepEqual(Object.keys(await gmStore(first.page, FILE)).sort(), ['glazenbol.glazenBolUpdateSeenVersion', 'glazenbol.glazenBolWelcomeSeen'], 'opening a page saves nothing');
      const seller = first.page.locator('.bf-block-btn[data-bf-seller-name="AdriaPoint"]').first();
      await seller.waitFor({ state: 'attached' });

      await first.page.evaluate(() => localStorage.setItem('__GM_DELAY__', '150'));
      const second = await env.open(SEARCH, { scripts: [script], hosts: bol, keepStorage: true });
      opened.push(second);
      await second.page.locator('#bol-filter-root').waitFor({ state: 'attached' });
      await second.page.waitForTimeout(800); // It has read the block lists by now and is still reading other settings.
      await seller.evaluate((button) => button.click());
      await second.page.locator('#bol-filter-root[data-bf-ready="true"]').waitFor({ state: 'attached' });
      await waitUntil(async () => (await hiddenCards(second.page)).includes('9300000000004'), { message: 'hidden in the tab that was loading' });
      await second.page.waitForTimeout(400);
      assert.deepEqual((await gmStore(first.page, FILE))['glazenbol.glazenBolBlockedSellers'], ['AdriaPoint']);
    });

    test('a page that comes back with the Back button does not wipe what was blocked in between', async () => {
      const { page } = await open(SEARCH);
      const block = (kind, name) => page.locator(`.bf-block-btn[data-bf-${kind}-name="${name}"]`).first();
      await block('seller', 'AdriaPoint').waitFor({ state: 'attached' });
      // Safari keeps the page asleep while you are on the next one, so it hears nothing about this save.
      await seedGmStore(page, FILE, { 'glazenbol.glazenBolBlockedSellers': ['Ergens Anders BV'] });
      await evalInContent(page, () => window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
      await page.getByRole('button', { name: /^Verkopers \(1\)/ }).waitFor({ state: 'attached' });
      await block('seller', 'AdriaPoint').evaluate((button) => button.click());
      await waitUntil(async () => (await hiddenCards(page)).includes('9300000000004'), { message: 'AdriaPoint hidden' });
      assert.deepEqual((await gmStore(page, FILE))['glazenbol.glazenBolBlockedSellers'], ['Ergens Anders BV', 'AdriaPoint']);
    });

    test('panel styles win from the page, collapse to the bubble and stay collapsed', async () => {
      const { page } = await open(SEARCH);
      const collapse = page.getByRole('button', { name: 'Paneel inklappen' });
      assert.equal(await collapse.evaluate((element) => getComputedStyle(element).borderTopStyle), 'none');
      assert.equal(await page.locator('.bf-panel').evaluate((element) => getComputedStyle(element).position), 'fixed');
      assert.ok(await page.locator('.bf-head__logo').evaluate((image) => image.complete && image.naturalWidth === 96));
      await collapse.click();
      await page.getByRole('button', { name: /GlazenBol openen/ }).waitFor();
      await page.reload();
      const bubble = page.getByRole('button', { name: 'GlazenBol openen, 3 producten weggehaald' });
      await bubble.waitFor();
      await bubble.click();
      await collapse.waitFor();
    });

    test('welcome overlay shows once', async () => {
      const { page } = await open(SEARCH, { store: { 'glazenbol.glazenBolWelcomeSeen': null } });
      const welcome = page.getByRole('dialog').filter({ hasText: 'Welkom bij GlazenBol' });
      await waitUntil(() => welcome.evaluate((element) => element.classList.contains('bf-welcome--visible')), { message: 'welcome' });
      await page.getByRole('button', { name: 'Aan de slag' }).click();
      await page.reload();
      await page.locator('#bol-filter-root[data-bf-ready="true"]').waitFor({ state: 'attached' });
      assert.equal(await page.locator('.bf-welcome--visible').count(), 0);
    });

    test('inverse facet builds the URL that selects everything else', async () => {
      const { page } = await open(SEARCH);
      const rows = page.locator('.bf-inverse-facet-mode-row');
      await waitUntil(async () => (await rows.count()) === 2, { message: 'mode rows' });
      await rows.first().getByRole('button').click();
      await page.locator('button[role="checkbox"][data-facet-item-id="33862"]').click();
      await rows.first().getByRole('button', { name: 'Bevestig (1)' }).click();
      await page.waitForURL(/filter_N=33861\+33863/);
      assert.equal(new URL(page.url()).searchParams.get('page'), '1');
    });

    test('sort preference is applied to the page', async () => {
      const { page } = await open(SEARCH, { store: { 'glazenbol.glazenBolSortPreference': 'PRICE_ASC' } });
      await waitUntil(() => page.evaluate(() => document.getElementById('sort-1').value === 'PRICE_ASC'), { message: 'sorted' });
    });

    test('product page keeps the product itself visible', async () => {
      const { page } = await open(PRODUCT, { store: { 'glazenbol.glazenBolBlockedSellers': ['AdriaPoint'], 'glazenbol.glazenBolBlockedBrands': ['Nuvance'] } });
      await waitUntil(() => page.evaluate(() => document.getElementById('related-1').style.display === 'none'), { message: 'related merkloos hidden' });
      await page.waitForTimeout(300);
      const visible = await page.evaluate(() => ['pdp', 'title-block', 'buy-block', 'related-2'].map((id) => getComputedStyle(document.getElementById(id)).display));
      assert.deepEqual(visible, ['block', 'block', 'block', 'list-item']);
    });

    test('in-page navigation from the homepage to a search and a product', async () => {
      const { page, errors } = await open(HOME, { store: { 'glazenbol.glazenBolBlockedSellers': ['AdriaPoint'] } });
      const visit = (url) =>
        page.evaluate(async (target) => {
          const next = new DOMParser().parseFromString(await (await fetch(target)).text(), 'text/html');
          history.pushState({}, '', target);
          document.querySelector('main').replaceWith(next.querySelector('main'));
        }, url);
      await waitUntil(async () => (await hiddenCards(page)).length === 3, { message: 'homepage filtered' });
      await page.waitForTimeout(500);
      assert.deepEqual(await hiddenCards(page), ['9300000000002', '9300000000003', 'ad-block']);
      assert.equal(await page.locator('.bf-block-btn').count(), 0, 'like the extension, no blocking by seller or brand on the homepage');

      await visit(SEARCH);
      await waitUntil(async () => (await page.locator('.bf-block-btn').count()) > 0, { message: 'block buttons on the search page' });
      await waitUntil(async () => (await hiddenCards(page)).includes('9300000000004'), { message: 'blocked seller hidden' });

      await visit(PRODUCT);
      await waitUntil(() => page.evaluate(() => document.getElementById('related-1').style.display === 'none'), { message: 'related merkloos hidden' });
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById('pdp')).display), 'block');
      assert.deepEqual(errors, []);
    });

    test('empty page toast explains why nothing is left', async () => {
      const { page } = await open(SEARCH, { store: { 'glazenbol.glazenBolBlockedSellers': ['AdriaPoint', 'gsmpunt'], 'glazenbol.glazenBolBlockedBrands': ['Samsung', 'Apple', 'Philips'] } });
      const toast = page.locator('#bol-filter-bubble-notification');
      await toast.waitFor();
      assert.match(await toast.textContent(), /^Nog 2 resultaten over \(\d+ producten verborgen\)\.$/);
    });
  });
}

describe('GlazenBol compared with the original extension (chromium)', { skip: process.env.SKIP_DIFFERENTIAL === '1' }, () => {
  const fixture = (name) => () => readFile(path.join(ROOT, 'tests', 'fixtures', 'glazenbol', name), 'utf8');
  const blocked = { glazenBolBlockedSellers: ['AdriaPoint'], glazenBolBlockedBrands: ['Samsung'] };
  const pages = [
    { name: 'search fixture', url: SEARCH, html: fixture('search.html') },
    { name: 'product fixture', url: PRODUCT, html: fixture('product.html') },
    { name: 'search page, blocked seller and brand', url: SEARCH, html: fixture('search.html'), settings: blocked },
    { name: 'category page, blocked seller and brand', url: 'https://www.bol.com/nl/nl/l/kabels/18200/', html: fixture('search.html'), settings: blocked },
    { name: 'homepage, blocked seller and brand', url: HOME, html: fixture('search.html'), settings: blocked },
    { name: 'live search page snapshot', url: SEARCH, html: () => readFile(SNAPSHOT, 'utf8'), skip: !existsSync(SNAPSHOT) }
  ];
  let original;
  let env;
  let script;

  before(async () => {
    original = await launchWithExtension(path.join(ROOT, 'src', 'glazenbol', 'original'));
    env = await createEnvironment('chromium');
    script = await loadDist('glazenbol');
  });
  after(async () => {
    await original.close();
    await env.close();
  });

  const settle = async (page) => {
    await page.locator('#bol-filter-root[data-bf-ready="true"]').waitFor({ state: 'attached', timeout: 15000 });
    await page.waitForTimeout(1500);
    return describeFilters(page);
  };

  for (const { name, url, html, settings = {}, skip } of pages) {
    test(name, { skip }, async () => {
      const body = await html();
      const worker = original.context.serviceWorkers()[0] || (await original.context.waitForEvent('serviceworker'));
      await worker.evaluate(async (values) => {
        await chrome.storage.sync.clear();
        await chrome.storage.sync.set(values);
      }, settings);
      const reference = await original.context.newPage();
      await reference.route(/^https?:/, (route) =>
        route.request().isNavigationRequest() ? route.fulfill({ contentType: 'text/html', body }) : route.abort()
      );
      await reference.goto(url, { waitUntil: 'load' });
      const expected = await settle(reference);
      await reference.close();

      const tab = await env.open(url, {
        scripts: [script],
        hosts: { 'www.bol.com': () => ({ contentType: 'text/html', body }) },
        beforeLoad: (page) => seedGmStore(page, FILE, Object.fromEntries(Object.entries(settings).map(([key, value]) => [`glazenbol.${key}`, value])))
      });
      const actual = await settle(tab.page);
      await env.release(tab);

      assert.ok(expected.hidden.length > 0, 'the original hides something on this page');
      assert.deepEqual(actual, expected);
    });
  }
});
