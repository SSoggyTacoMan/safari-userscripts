import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { apiReply, pageReply, SCHOOL, TOKEN } from './fixtures/studytools/mock.mjs';
import { BROWSERS, createEnvironment, gmStore, loadDist, seedGmStore, waitUntil } from './helpers/browser.mjs';
import { launchWithExtension } from './helpers/extension.mjs';

const FILE = 'studytools.user.js';
const TODAY = `${SCHOOL}/magister/#/vandaag`;
const HOSTS = ['testschool.magister.net', 'calendar.magister.net', 'accounts.magister.net', 'login.microsoftonline.com'];
// The extension asks its author's repository for announcements and seasonal art; the tests block it.
const AUTHOR_REPO = 'https://raw.githubusercontent.com/QkeleQ10/http-resources/';

const pages = {};
for (const url of [TODAY, 'https://accounts.magister.net/account/login', 'https://login.microsoftonline.com/x']) {
  pages[new URL(url).host] = await pageReply(new URL(url));
}

const text = (page, selector) => page.locator(selector).first().innerText().then((value) => value.replace(/\s+/g, ' ').trim());
const tap = (page, selector) => page.locator(selector).first().evaluate((element) => element.click());

for (const browserName of BROWSERS) {
  describe(`StudyTools (${browserName})`, () => {
    let env;
    let script;
    let api;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('studytools');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (url = TODAY, { store = {}, ...options } = {}) => {
      api = [];
      const serve = (target, request) => apiReply(target, request.headers(), api) || pages[target.host];
      const tab = await env.open(url, {
        scripts: [script],
        hosts: Object.fromEntries(HOSTS.map((host) => [host, serve])),
        beforeLoad: (page) => seedGmStore(page, FILE, store),
        ...options
      });
      opened.push(tab);
      return tab;
    };
    const unexpected = (tab) => ({
      errors: tab.errors.filter((error) => !/Load failed|Failed to fetch|ERR_FAILED|Failed to load resource/.test(error)),
      external: tab.external.filter((url) => !url.startsWith(AUTHOR_REPO))
    });
    const startPage = async (url, options) => {
      const tab = await open(url, options);
      await waitUntil(async () => {
        const content = (await tab.page.locator('#st-start').count()) ? await text(tab.page, '#st-start') : '';
        return content.includes('Boekverslag') && content.includes('Wiskunde B (B9)') && content.includes('Nieuwe cijfers');
      }, { timeout: 15000, message: 'start page' });
      return tab;
    };

    test('the Start page shows lessons and widgets with the signed-in token', async () => {
      const tab = await startPage();
      const content = await text(tab.page, '#st-start');
      for (const expected of ['Wiskunde B (B9)', '09:00–09:50', 'Nederlandse taal', 'Nieuwe cijfers', '7,4', 'Ouderavond']) assert.ok(content.includes(expected), expected);
      // Now and then the extension renames it to "Eind" for fun.
      assert.match(await text(tab.page, '#menu-vandaag'), /^(Start|Eind)$/);
      assert.deepEqual(unexpected(tab), { errors: [], external: [] });
      assert.ok(api.filter((request) => request.source === 'study-tools').every((request) => request.authorization === TOKEN));
      const saved = await gmStore(tab.page, FILE);
      assert.ok(!JSON.stringify(saved).includes(TOKEN.split(' ')[1]), 'the token is never written to storage');
    });

    test('the request hook alone is enough to sign the calls', async () => {
      const tab = await startPage(`${SCHOOL}/magister/?hookonly#/vandaag`);
      assert.ok((await text(tab.page, '#st-start')).includes('Wiskunde B'));
      assert.ok(api.some((request) => request.source === 'study-tools' && request.authorization === TOKEN));
    });

    test('grades: overview replaces the Magister table and shows every grade', async () => {
      const tab = await startPage();
      await tab.page.evaluate(() => (location.hash = '#/cijfers/cijferoverzicht'));
      await waitUntil(async () => (await tab.page.locator('#st-grades').count()) && (await text(tab.page, '#st-grades')).includes('8,8'), {
        timeout: 10000, message: 'grades'
      });
      const content = await text(tab.page, '#st-grades');
      for (const expected of ['wiskunde B', 'Nederlandse taal', 'natuurkunde', '7,4', '4,9', '6,1']) assert.ok(content.includes(expected), expected);
      assert.equal(await tab.page.locator('#cijfers-container').isVisible(), false);
      assert.deepEqual(unexpected(tab).errors, []);
    });

    test('study guides are regrouped and books get rename buttons', async () => {
      const tab = await startPage();
      await tab.page.evaluate(() => (location.hash = '#/elo/studiewijzer'));
      await waitUntil(async () => (await tab.page.locator('#st-sg').count()) && (await text(tab.page, '#st-sg')).includes('Wiskunde B'), {
        timeout: 10000, message: 'study guides'
      });
      await tab.page.evaluate(() => (location.hash = '#/leermiddelen'));
      await tab.page.locator('#leermiddelen-container .st-button').waitFor({ state: 'attached', timeout: 10000 });
      assert.deepEqual(unexpected(tab).errors, []);
    });

    test('settings open from the menu bar, apply live and survive a reload', async () => {
      const tab = await startPage();
      const { page } = tab;
      await page.locator('#st-userscript-settings a').click();
      const dialog = page.locator('#us-settings-host dialog');
      await dialog.waitFor();
      const radius = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--st-border-radius').trim());
      assert.equal(await radius(), '8px');
      await dialog.getByLabel('Hoekstraal').fill('16');
      await dialog.getByLabel('Hoekstraal').press('Tab');
      await waitUntil(async () => (await radius()) === '16px', { message: 'radius applied' });
      await dialog.getByLabel('Licht of donker').selectOption('dark');
      await waitUntil(async () => (await gmStore(page, FILE))['studytools.sync.ptheme']?.startsWith('dark,'), { message: 'theme saved' });
      await dialog.getByLabel('Themavoorbeeld').selectOption({ label: 'Zeegroen' });
      await waitUntil(async () => (await gmStore(page, FILE))['studytools.sync.decoration'] === 'waves,', { message: 'preset applied' });
      await page.reload();
      await waitUntil(async () => (await radius()) === '8px', { message: 'preset radius after reload' });
      assert.equal((await gmStore(page, FILE))['studytools.sync.ptheme'], 'auto,161,51,41');
    });

    test('turning the Start page off leaves Magister its own page', async () => {
      const tab = await open(TODAY, { store: { 'studytools.sync.start-enabled': false } });
      await tab.page.locator('#st-userscript-settings').waitFor({ state: 'attached' });
      await tab.page.waitForTimeout(1500);
      assert.equal(await tab.page.locator('#st-start').count(), 0);
      assert.equal(await text(tab.page, '#menu-vandaag'), 'Vandaag');
    });

    test('login page: fills the saved username, and pauses after a manual logout', async () => {
      const username = { 'studytools.sync.magisterLogin-username': 'sam123' };
      const first = await open('https://accounts.magister.net/account/login', { store: username });
      await waitUntil(() => first.page.evaluate(() => document.body.dataset.submitted === 'sam123'), { message: 'submitted' });
      const paused = await open('https://accounts.magister.net/account/login', { store: { ...username, 'studytools.local.force-logout': Date.now() } });
      await paused.page.getByText('Automatisch inloggen gepauzeerd').waitFor();
      assert.equal(await paused.page.evaluate(() => document.body.dataset.submitted), undefined);
      await paused.page.getByText('Automatisch inloggen gepauzeerd').click();
      await paused.page.getByRole('button', { name: 'Instellingen' }).click();
      await paused.page.locator('#us-settings-host dialog').waitFor();
    });

    test('Microsoft account chooser: picks the configured account', async () => {
      const tab = await open('https://login.microsoftonline.com/common/oauth2/authorize?redirect_uri=https%3A%2F%2Faccounts.magister.net', {
        store: { 'studytools.sync.magisterLogin-email': 'sam@school.nl' }
      });
      await waitUntil(() => tab.page.evaluate(() => document.body.dataset.chosen === 'sam@school.nl'), { message: 'account chosen' });
      assert.deepEqual(unexpected(tab).errors, []);
    });
  });
}

describe('StudyTools compared with the original extension (chromium)', { skip: process.env.SKIP_DIFFERENTIAL === '1' }, () => {
  let directory;
  let original;
  let env;

  before(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), 'studytools-original-'));
    await cp(path.join(ROOT, 'src', 'studytools', 'original'), directory, { recursive: true });
    // Firefox manifest to Chromium: a service worker, the browser namespace, and local instead of session storage.
    const edit = async (file, change) => {
      const target = path.join(directory, file);
      await rm(target, { force: true });
      await writeFile(target, change(await readFile(path.join(ROOT, 'src', 'studytools', 'original', file), 'utf8')));
    };
    await edit('manifest.json', (source) => {
      const manifest = JSON.parse(source);
      manifest.background = { service_worker: 'src/background.js', type: 'module' };
      return JSON.stringify(manifest);
    });
    await edit('src/background.js', (source) => `globalThis.browser = chrome;\n${source}`);
    await edit('src/scripts/api.js', (source) => source.replaceAll("chrome.storage.session?.get ? 'session' : 'local'", "'local'"));
    original = await launchWithExtension(directory);
    env = await createEnvironment('chromium');
  });
  after(async () => {
    await original.close();
    await env.close();
    await rm(directory, { recursive: true, force: true });
  });

  const snapshot = async (page) => {
    await waitUntil(async () => (await page.locator('#st-start').count()) && (await text(page, '#st-start')).includes('Boekverslag'), {
      timeout: 20000, message: 'start page'
    });
    await page.waitForTimeout(2500);
    // The greeting is random and covers the date title for a moment.
    await page.evaluate(() => document.querySelectorAll('#st-start-header-greeting, #st-start .st-title').forEach((element) => element.remove()));
    const schedule = await text(page, '#st-start');
    await page.evaluate(() => (location.hash = '#/cijfers/cijferoverzicht'));
    await waitUntil(async () => (await page.locator('#st-grades').count()) && (await text(page, '#st-grades')).includes('8,8'), {
      timeout: 20000, message: 'grades'
    });
    await page.waitForTimeout(2500);
    return { schedule, grades: await text(page, '#st-grades') };
  };

  test('Start page and grade overview read the same', async () => {
    const serve = (url, request) => apiReply(url, request.headers()) || pages[url.host];
    const url = `${SCHOOL}/magister/?hookonly#/vandaag`;
    const worker = original.context.serviceWorkers()[0] || (await original.context.waitForEvent('serviceworker'));
    // The extension sometimes runs its page scripts before its own storage has loaded and then renders nothing,
    // so give the reference a few loads. webRequest does not see intercepted requests, so write what the background
    // would have captured.
    const loadReference = async () => {
      await worker.evaluate(async (token) => {
        await chrome.storage.local.set({ token, 'token-date': Date.now() });
        await chrome.storage.sync.set({ 'user-id': '12345' });
      }, TOKEN);
      const reference = await original.context.newPage();
      let raced = false;
      reference.on('pageerror', (error) => (raced ||= error.message.includes("reading 'start-")));
      await reference.route(/^https?:/, async (route) => {
        const target = new URL(route.request().url());
        if (target.pathname === '/slow.js') {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          return route.fulfill({ contentType: 'text/javascript', body: '' });
        }
        const reply = HOSTS.includes(target.host) && serve(target, route.request());
        if (!reply) return route.abort();
        // A parser-blocking script holds back document_end, as the size of a real Magister page does.
        const html = route.request().isNavigationRequest() && reply.body.replace('</body>', '<script src="/slow.js"></script></body>');
        return route.fulfill(html ? { ...reply, body: html } : reply);
      });
      await reference.goto(url);
      await reference.waitForTimeout(1500);
      const result = raced ? null : await snapshot(reference);
      await reference.close();
      return result;
    };
    let expected = null;
    for (let attempt = 0; attempt < 8 && !expected; attempt++) expected = await loadReference();
    assert.ok(expected, 'the original extension rendered at least once');

    const tab = await env.open(url, { scripts: [await loadDist('studytools')], hosts: Object.fromEntries(HOSTS.map((host) => [host, serve])) });
    const actual = await snapshot(tab.page);
    assert.equal(actual.schedule, expected.schedule);
    assert.equal(actual.grades, expected.grades);
  });
});
