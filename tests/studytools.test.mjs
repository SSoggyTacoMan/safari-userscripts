import assert from 'node:assert/strict';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { apiReply, clock, pageReply, SCHOOL, TOKEN } from './fixtures/studytools/mock.mjs';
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

// Study Tools has rare jokes behind Math.random and a summer feature. This fixes the dice and lets ?shift= move the date,
// for the port as well as for the original.
const PRELUDE = `
Math.random = () => 0.5;
{
  const shift = Number(new URLSearchParams(location.search).get('shift'));
  if (shift) globalThis.Date = new Proxy(Date, {
    construct: (Real, args) => (args.length ? new Real(...args) : new Real(Real.now() + shift)),
    get: (Real, key) => (key === 'now' ? () => Real.now() + shift : Reflect.get(Real, key))
  });
}
`;
const prelude = { file: 'prelude.user.js', code: PRELUDE, matchAll: true, meta: { 'run-at': ['document-start'] } };

const text = (page, selector) => page.locator(selector).first().innerText().then((value) => value.replace(/\s+/g, ' ').trim());
const tap = (page, selector) => page.locator(selector).first().evaluate((element) => element.click());
const visit = (page, hash) => page.evaluate((value) => (location.hash = value), hash);
const shows = (page, selector, ...parts) =>
  waitUntil(
    async () => {
      const content = (await page.locator(selector).count()) ? await text(page, selector) : '';
      return parts.every((part) => content.includes(part));
    },
    { timeout: 20000, message: `${selector} with ${parts.join(', ')}` }
  );

// Walks through every feature and returns what is on screen. Runs on the port and on the original extension.
async function tour(page) {
  const seen = {};

  await shows(page, '#st-start', 'Boekverslag', 'Wiskunde B (B9)', 'Nieuwe cijfers', 'Ouderavond');
  // The greeting covers the date for a moment, so read the date on its own and the rest without either.
  await waitUntil(async () => /^\S+ \d+ \S+$/.test((seen.date = await text(page, '#st-start .st-title'))), { timeout: 10000, message: 'the date' });
  await page.evaluate(() => document.querySelectorAll('#st-start-header-greeting, #st-start .st-title').forEach((element) => element.remove()));
  seen.start = await text(page, '#st-start');
  seen.menu = await text(page, '.main-menu');
  seen.shortcut = await page.locator('.st-shortcut-icon').first().evaluate((icon) => icon.parentElement.href);
  await tap(page, '#st-start-edit-widgets');
  await shows(page, '.st-widget-editor-dialog', 'Berichten');
  seen.widgetEditor = await text(page, '.st-widget-editor-dialog');
  await tap(page, '[data-widget-id="messages"] .warn');
  await tap(page, '.st-dialog:has(.st-widget-editor-dialog) .st-dialog-dismiss');
  await waitUntil(async () => !(await text(page, '#st-widgets')).includes('Ouderavond'), { message: 'messages widget gone' });
  await shows(page, '#st-widgets', 'Boekverslag');
  seen.widgets = await text(page, '#st-widgets');

  await visit(page, '#/agenda');
  await page.keyboard.press('Alt');
  await page.keyboard.press('c');
  await waitUntil(() => page.url().endsWith('#/cijfers/cijferoverzicht'), { message: 'hotkey C opens grades' });

  await shows(page, '#st-grades', '8,8', 'rondleiding');
  await page.getByText('Klik om een rondleiding te krijgen').evaluate((element) => element.click());
  await waitUntil(async () => !(await text(page, '#st-grades')).includes('rondleiding'), { message: 'introduction closed' });
  seen.grades = await text(page, '#st-grades');

  await tap(page, '#st-grade-cc-input');
  await page.locator('#st-grades-container th', { hasText: 'wiskunde B' }).evaluate((element) => element.click());
  await shows(page, '#st-grade-calculator-pane', '(2)', '5,73');
  await page.locator('#st-grade-calculator-pane input').fill('3');
  await shows(page, '#st-grade-calculator-pane', '5,3');
  seen.calculator = await text(page, '#st-grade-calculator-pane');

  await tap(page, '#st-grade-cs-input');
  await shows(page, '#st-grade-statistics-pane', '6,80');
  seen.statistics = await text(page, '#st-grade-statistics-pane');

  await tap(page, '#st-grade-cb-input');
  await shows(page, '#st-grade-backup-pane', 'V5');
  const [download] = await Promise.all([page.waitForEvent('download'), tap(page, '#st-grade-backup-export')]);
  const backup = await readFile(await download.path(), 'utf8');
  seen.backupName = download.suggestedFilename().replace(/\) .*(\.\w+)$/, ')$1');
  seen.backup = { ...JSON.parse(backup), date: undefined };
  await page
    .locator('#st-grade-backup-pane input[type=file]')
    .setInputFiles({ name: 'backup.stgrades', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await waitUntil(async () => (await page.locator('#st-grades-year-filter input').count()) === 2, { message: 'backup imported' });
  seen.imported = await text(page, '#st-grades-container');

  await visit(page, '#/elo/studiewijzer');
  await shows(page, '#st-sg', 'Wiskunde B');
  await tap(page, '.st-sg-item');
  await shows(page, '#st-sg-contents', 'Week 1');
  await tap(page, '.st-sg-section-top');
  await shows(page, '.st-sg-section-body', 'opgave 3', 'Uitwerkingen.pdf');
  seen.studyguide = await text(page, '#st-sg');

  await visit(page, '#/leermiddelen');
  await page.locator('#leermiddelen-container .st-button').first().waitFor({ state: 'attached', timeout: 10000 });
  await tap(page, '#leermiddelen-container .st-button');
  await page.locator('.st-dialog .st-input').fill('Zelfgekozen titel');
  await tap(page, '.st-dialog .st-button.primary');
  await shows(page, '#leermiddelen-container', 'Zelfgekozen titel');
  seen.books = await text(page, '#leermiddelen-container');
  return seen;
}

const JUNE_20 = () => {
  const today = new Date();
  return new Date(today.getFullYear(), 5, 20, 12).getTime() - today.getTime();
};

async function wrapped(page) {
  await page.locator('#st-wrapped-invoke').waitFor({ state: 'attached', timeout: 20000 });
  await tap(page, '#st-wrapped-invoke');
  await shows(page, '#st-wrapped', '4 cijfers', 'agenda-items', 'aanwezigheid');
  return text(page, '#st-wrapped');
}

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

    const open = async (url = TODAY, { store = {}, broken, ...options } = {}) => {
      api = [];
      const serve = (target, request) => broken?.(target) || apiReply(target, request.headers(), api) || pages[target.host];
      const tab = await env.open(url, {
        scripts: [prelude, script],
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
      await shows(tab.page, '#st-start', 'Boekverslag', 'Wiskunde B (B9)', 'Nieuwe cijfers');
      return tab;
    };

    test('the Start page shows lessons and widgets with the signed-in token', async () => {
      const tab = await startPage();
      const content = await text(tab.page, '#st-start');
      for (const expected of ['Wiskunde B (B9)', '09:00–09:50', 'Nederlandse taal', 'Nieuwe cijfers', '7,4', 'Ouderavond']) assert.ok(content.includes(expected), expected);
      await waitUntil(async () => (await text(tab.page, '#menu-vandaag')) === 'Start', { message: 'renamed menu item' });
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
      await tab.page.locator('#leermiddelen-container .st-button').first().waitFor({ state: 'attached', timeout: 10000 });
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

    test('every feature works: widgets, hotkeys, calculator, statistics, backup, study guides, books', async () => {
      const tab = await open();
      const seen = await tour(tab.page);
      assert.equal(seen.shortcut, 'https://testschool.zportal.nl/app');
      assert.equal(seen.backup.grades.length, 4);
      assert.equal(seen.backup.grades[1].CijferKolom.Weging, 2);
      assert.deepEqual(unexpected(tab), { errors: [], external: [] });
      await tab.page.reload();
      await tab.page.locator('#leermiddelen-container .st-button').first().waitFor({ state: 'attached', timeout: 10000 });
      assert.match(await text(tab.page, '#leermiddelen-container'), /Zelfgekozen titel/);
    });

    test('Wrapped shows up in summer', async () => {
      clock.shift = JUNE_20();
      try {
        const tab = await open(`${SCHOOL}/magister/?shift=${clock.shift}#/vandaag`);
        assert.match(await wrapped(tab.page), /4 cijfers.*4\s*agenda-items.*67%\s*aanwezigheid/);
        assert.deepEqual(unexpected(tab).errors, []);
      } finally {
        clock.shift = 0;
      }
    });

    test('a failing part is reported by name and leaves the others working', async () => {
      const page = pages['testschool.magister.net'];
      const tab = await startPage(TODAY, {
        broken: (url) => {
          if (url.pathname.endsWith('/aanmeldingen')) return { status: 200, contentType: 'application/json', body: '{}' };
          return url.pathname === '/magister/' && { ...page, body: page.body.replace(/<div class="menu-footer">.*<\/div>/, '') };
        }
      });
      await visit(tab.page, '#/cijfers/cijferoverzicht');
      await waitUntil(() => tab.errors.some((error) => error.startsWith('[StudyTools] grades failed')), { timeout: 10000, message: 'grades reported' });
      await visit(tab.page, '#/elo/studiewijzer');
      await shows(tab.page, '#st-sg', 'Wiskunde B');
      await visit(tab.page, '#/leermiddelen');
      await tab.page.locator('#leermiddelen-container .st-button').first().waitFor({ state: 'attached', timeout: 10000 });
      const names = new Set(unexpected(tab).errors.map((error) => error.split(' failed')[0]));
      assert.deepEqual([...names].sort(), ['[StudyTools] grades', '[StudyTools] menu']);
    });

    test('parts can be switched off, and Magister can keep its own look', async () => {
      const tab = await startPage(TODAY, {
        store: { 'studytools.sync.module-books': false, 'studytools.sync.module-announcements': false, 'studytools.sync.ptheme': 'dark,207,95,55' }
      });
      const { page } = tab;
      const restyled = () => page.locator('#study-tools').evaluate((style) => style.textContent.length > 0);
      const colorScheme = () => page.evaluate(() => getComputedStyle(document.querySelector('.view')).colorScheme);
      assert.equal(await restyled(), true);
      assert.equal(await colorScheme(), 'dark');
      await page.locator('#st-userscript-settings a').click();
      await page.locator('#us-settings-host dialog').getByLabel('Magister zelf opmaken').uncheck();
      await waitUntil(async () => !(await restyled()), { message: 'own look' });
      assert.equal(await colorScheme(), 'normal');
      assert.ok((await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--st-accent-primary'))).trim());
      await visit(page, '#/leermiddelen');
      await page.waitForTimeout(1500);
      assert.equal(await page.locator('#leermiddelen-container .st-button').count(), 0);
      assert.ok(!tab.external.some((url) => url.endsWith('announcements.json')));
    });

    test('theme files of the extension can be opened and saved', async () => {
      const { page } = await startPage();
      await page.locator('#st-userscript-settings a').click();
      const dialog = page.locator('#us-settings-host dialog');
      const openTheme = (content) =>
        dialog.getByLabel('Themabestand', { exact: true }).setInputFiles({ name: 'zee.sttheme', mimeType: 'application/octet-stream', buffer: Buffer.from(content) });
      const theme = async () => {
        const store = await gmStore(page, FILE);
        return ['ptheme', 'decoration', 'shape'].map((key) => store[`studytools.sync.${key}`]);
      };

      await openTheme('{"ptheme":"dark,161,51,41","decoration":"waves,","name":"Zee","author":"Sam","date":"2026-01-02T03:04:05.000Z"}');
      await dialog.getByText('Thema toegepast.').waitFor();
      assert.deepEqual(await theme(), ['dark,161,51,41', 'waves,', 8]);

      const [download] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: 'Opslaan' }).click()]);
      assert.match(download.suggestedFilename(), /\.sttheme$/);
      const { date, ...saved } = JSON.parse(await readFile(await download.path(), 'utf8'));
      assert.deepEqual(saved, { ptheme: 'dark,161,51,41', decoration: 'waves,' });
      assert.ok(Date.parse(date));

      for (const wrong of ['geen json', '{"iets":"anders"}', 'null']) {
        await openTheme(wrong);
        await dialog.getByText('Dit is geen themabestand.').waitFor();
        assert.deepEqual(await theme(), ['dark,161,51,41', 'waves,', 8]);
        await openTheme(JSON.stringify(saved));
        await dialog.getByText('Thema toegepast.').waitFor();
      }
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
  let defaults;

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
    await edit('src/scripts/api.js', (source) => PRELUDE + source.replaceAll("chrome.storage.session?.get ? 'session' : 'local'", "'local'"));
    original = await launchWithExtension(directory);
    env = await createEnvironment('chromium');
  });
  after(async () => {
    await original.close();
    await env.close();
    await rm(directory, { recursive: true, force: true });
  });

  const serve = (url, request) => apiReply(url, request.headers()) || pages[url.host];

  // The extension sometimes runs its page scripts before its own storage has loaded and then renders nothing, so it gets
  // a few loads. webRequest does not see intercepted requests, so write what the background would have captured.
  const inOriginal = async (url, visitPage) => {
    const worker = original.context.serviceWorkers()[0] || (await original.context.waitForEvent('serviceworker'));
    defaults ||= await waitUntil(() => worker.evaluate(async () => {
      const items = await chrome.storage.sync.get();
      return items.ptheme ? items : null;
    }), { message: 'default settings of the original' });
    for (let attempt = 0; attempt < 8; attempt++) {
      await worker.evaluate(async ([settings, token, shift]) => {
        await chrome.storage.sync.clear();
        await chrome.storage.local.clear();
        await chrome.storage.sync.set({ ...settings, 'user-id': '12345' });
        await chrome.storage.local.set({ token, 'token-date': Date.now() + shift });
      }, [defaults, TOKEN, clock.shift]);
      const page = await original.context.newPage();
      let raced = false;
      page.on('pageerror', (error) => (raced ||= error.message.includes("reading 'start-")));
      await page.route(/^https?:/, async (route) => {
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
      await page.goto(url);
      await page.waitForTimeout(1500);
      const result = raced ? null : await visitPage(page);
      await page.close();
      if (result) return result;
    }
    throw new Error('the original extension never rendered');
  };

  const inPort = async (url, visitPage) => {
    const tab = await env.open(url, { scripts: [prelude, await loadDist('studytools')], hosts: Object.fromEntries(HOSTS.map((host) => [host, serve])) });
    const result = await visitPage(tab.page);
    await env.release(tab);
    return result;
  };

  test('every feature reads the same', async () => {
    assert.deepEqual(await inPort(TODAY, tour), await inOriginal(TODAY, tour));
  });

  test('Wrapped reads the same', async () => {
    clock.shift = JUNE_20();
    try {
      const url = `${SCHOOL}/magister/?shift=${clock.shift}#/vandaag`;
      assert.equal(await inPort(url, wrapped), await inOriginal(url, wrapped));
    } finally {
      clock.shift = 0;
    }
  });
});
