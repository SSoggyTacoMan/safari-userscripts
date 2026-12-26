// Runs scripts on the front ends of the real sites as they are today, to notice when a site has changed.
// Only the site's public files are downloaded. Every call to a server is answered here with made-up data, so no account is
// used and nothing reaches a school. Not part of the normal run, because it fails whenever a site is down or different:
//   npm run test:live
//   MAGISTER_HOST=<school>.magister.net npm run test:live      (StudyTools too; any school with Magister will do)
import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import { apiReply, TOKEN } from './fixtures/studytools/mock.mjs';
import { BROWSERS, createEnvironment, loadDist, waitForValue, waitUntil } from './helpers/browser.mjs';

const { LIVE, MAGISTER_HOST } = process.env;
const PATIENCE = { timeout: 30000 };

const files = new Map();
const download = async (url) => {
  const reply = await fetch(url, { redirect: 'manual' });
  const header = (name) => reply.headers.get(name);
  return {
    status: reply.status,
    headers: { 'content-type': header('content-type') || 'text/plain', 'access-control-allow-origin': '*', ...(header('location') && { location: header('location') }) },
    body: Buffer.from(await reply.arrayBuffer())
  };
};
const siteFile = (url, request) => {
  if (request.method() !== 'GET') return null;
  if (!files.has(url.href)) files.set(url.href, download(url));
  return files.get(url.href);
};
const json = (value, origin = '*') => ({
  status: 200,
  headers: { 'content-type': 'application/json', 'access-control-allow-origin': origin, 'access-control-allow-headers': '*, authorization, content-type, x-request-source', 'access-control-allow-methods': '*' },
  body: JSON.stringify(value)
});

const WISH_LIST = { id: 'list-1', name: 'Verjaardag', wishCount: 3, participantKey: '', active: true, owner: 'you', admins: [] };
const WISHES = [['Boek', 12.5], ['Fiets', 1234.56], ['Sokken', 0.99]].map(([itemName, price], index) => ({ id: `w${index}`, wishListID: 'list-1', itemName, itemDescription: '', price, itemUrl: '', imageUrl: '', markable: true }));
const verlanglijst = ({ pathname }) => {
  if (pathname.endsWith('/WishLists')) return json([WISH_LIST]);
  if (pathname.endsWith('/wishwishlist')) return json(WISHES);
  return json([]);
};

const zermelo = (url, request) => {
  if (!url.pathname.startsWith('/api/')) return siteFile(url, request);
  const monday = new Date();
  monday.setHours(8, 30, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const lesson = (day, hour, subject, extra) => ({
    appointmentInstance: day * 10 + hour, start: monday / 1000 + day * 86400 + (hour - 1) * 3000, end: monday / 1000 + day * 86400 + hour * 3000,
    startTimeSlotName: String(hour), endTimeSlotName: String(hour), subjects: [subject], groups: [`h4.${subject}`], locations: ['101'], teachers: ['abc'],
    onlineTeachers: [], onlineStudents: [], status: [], actions: [], appointmentType: 'lesson', cancelled: false, plannedAttendance: true, changeDescription: '', schedulerRemark: '', creator: '', ...extra
  });
  const lists = { employeeSchoolInSchoolYears: [], mainContractSchoolInSchoolYears: [], parentTeacherNightOfFamilyIds: [], schoolInSchoolYears: [1] };
  const answers = {
    '/api/v3/tokens/~current': [{ token: 'made-up', user: '1', expires: 4102444800, human: true, schedule: 'read' }],
    '/api/v3/users/~me': [{ code: '1', displayName: 'Sam', isStudent: true, isEmployee: false, isFamilyMember: false, ...lists }],
    '/api/v3/liveschedule': [{ week: url.searchParams.get('week'), user: '1', replacements: [], status: [], appointments: [0, 1, 2, 3, 4, 5, 6].flatMap((day) => [lesson(day, 1, 'wi'), lesson(day, 2, 'gs', { cancelled: true })]) }]
  };
  const data = answers[url.pathname] || [];
  return json({ response: { status: 200, message: '', details: '', startRow: 0, endRow: data.length, totalRows: data.length, data } });
};

const PRIVILEGES = ['Afspraken', 'Agenda', 'Absenties', 'Activiteiten', 'Berichten', 'Bronnen', 'Cijfers', 'DigitaalLesmateriaal', 'EloOpdracht', 'Leerling', 'Logboeken', 'Studiewijzers'];
const MAGISTER = [
  [/^\/api\/m6\/applicatietoegang/, { applicatie: 'lo' }],
  [/^\/api\/sessions\/current/, { id: 'made-up', isVerified: true, state: 'active', links: { account: { href: '/api/sessions/current/account' } } }],
  [/^\/api\/schoolconfiguratie/, { Licentie: 'Testschool' }],
  [/^\/api\/account(\?|$)/, { UuId: 'uuid-1', Persoon: { Id: 12345, Roepnaam: 'Sam', Achternaam: 'Vries', Geboortedatum: '2009-02-02T00:00:00Z' }, Groep: [{ Naam: 'Leerling', Privileges: PRIVILEGES.map((Naam) => ({ Naam, AccessType: ['Read', 'Create', 'Update', 'Delete'] })) }] }]
];
const magister = (url, request) => {
  if (!url.pathname.startsWith('/api/') && request.method() === 'GET') return siteFile(url, request);
  const path = url.pathname + url.search;
  const known = MAGISTER.find(([pattern]) => pattern.test(path));
  const answer = known ? null : apiReply(url, { authorization: TOKEN });
  if (answer?.status === 404) return answer;
  const reply = known ? known[1] : JSON.parse(answer?.body || '{}');
  for (const enrolment of /aanmeldingen/.test(path) ? reply.items || [reply] : []) Object.assign(enrolment, { profielen: [], links: { self: { href: `/api/aanmeldingen/${enrolment.id}` } } });
  return json(reply, `https://${MAGISTER_HOST}`);
};

for (const browserName of BROWSERS) {
  describe(`live sites (${browserName})`, { skip: !LIVE && 'npm run test:live' }, () => {
    let env;
    const opened = [];

    before(async () => (env = await createEnvironment(browserName)));
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (slug, url, hosts, seed) => {
      const tab = await env.open(url, { scripts: [await loadDist(slug)], hosts, beforeLoad: (page) => page.evaluate(seed.fill, seed.values) });
      opened.push(tab);
      return tab;
    };

    test('Live List Total on verlanglijst.online, clicked through from the homepage', async () => {
      const hosts = { 'verlanglijst.online': siteFile, 'api.verlanglijst.online': verlanglijst };
      const seed = {
        fill: () => {
          localStorage.setItem('auth_token', 'x.e30.y');
          localStorage.setItem('user', 'sam@example.com');
        }
      };
      const { page } = await open('live-list-total', 'https://verlanglijst.online/', hosts, seed);
      const banner = page.locator('#live-total-banner');
      await banner.waitFor({ state: 'attached' });
      assert.equal(await banner.isVisible(), false);
      await page.locator('a[href*="mijnlijstjes"]').first().evaluate((link) => link.click(), undefined, PATIENCE);
      await page.locator('button', { hasText: 'Naar verlanglijstje' }).first().evaluate((button) => button.click(), undefined, PATIENCE);
      await waitForValue(() => banner.textContent(), '€ 1248.05', { ...PATIENCE, message: 'total' });
      assert.deepEqual((await page.locator('span.product-price').allTextContents()).map((price) => price.replace(/\s/g, ' ')), ['€ 12,50', '€ 1.234,56', '€ 0,99']);
    });

    test('uitval on Zermelo', async () => {
      const { page } = await open('uitval', 'https://demo.zportal.nl/app/?access_token=made-up', { 'demo.zportal.nl': zermelo }, { fill: () => {} });
      const looks = (selector) => page.locator(`${selector} .appointmentBlock`).evaluateAll((blocks) => [...new Set(blocks.map((block) => getComputedStyle(block).backgroundColor))]);
      await page.locator('.appointmentItem').first().waitFor({ state: 'attached', ...PATIENCE });
      await waitUntil(async () => (await looks('.appointmentItem')).length === 1, { ...PATIENCE, message: 'every lesson the same' });
      const [cancelled] = await looks('.appointmentItem');
      await page.getByText('Week', { exact: true }).first().click();
      await page.locator('.compactAppointmentItem').first().waitFor({ state: 'attached', ...PATIENCE });
      await waitUntil(async () => (await looks('.compactAppointmentItem')).join() === cancelled, { message: 'week view' });
      await page.keyboard.press('Alt+Shift+KeyU');
      await waitUntil(async () => (await looks('.compactAppointmentItem')).length === 2, { message: 'the real timetable, with one lesson really cancelled' });
      assert.ok((await looks('.compactAppointmentItem')).includes(cancelled));
    });

    test('StudyTools on Magister', { skip: !MAGISTER_HOST && 'set MAGISTER_HOST' }, async () => {
      const hosts = Object.fromEntries([MAGISTER_HOST, ...['calendar', 'attendance', 'lockers', 'opp', 'learningmaterials'].map((name) => `${name}.magister.net`)].map((host) => [host, magister]));
      const token = TOKEN.slice('Bearer '.length);
      const seed = {
        values: [`oidc.user:https://accounts.magister.net:M6-${MAGISTER_HOST}`, { id_token: token, access_token: token, token_type: 'Bearer', scope: 'openid profile', profile: { sub: 'uuid-1' }, expires_at: 4102444800 }],
        fill: ([key, user]) => {
          sessionStorage.setItem('oidc-disable-checksession', '1');
          sessionStorage.setItem(key, JSON.stringify(user));
          document.cookie = 'HIDE_TOUR_COOKIE=true; path=/';
        }
      };
      const { page, errors } = await open('studytools', `https://${MAGISTER_HOST}/magister/#/vandaag`, hosts, seed);
      const shows = (selector, text) => page.locator(selector).filter({ hasText: text }).first().waitFor(PATIENCE);
      const visit = (hash) => page.evaluate((value) => (location.hash = value), hash);
      await shows('#st-start', 'Wiskunde B');
      await shows('#st-widgets', '7,4');
      await shows('.menu-host', 'Start');
      await visit('#/cijfers/cijferoverzicht');
      await shows('#st-grades', '4,9');
      await visit('#/elo/studiewijzer');
      await shows('#st-sg', 'Periode 1');
      for (const other of ['#/agenda', '#/afwezigheid', '#/elo/opdrachten', '#/leermiddelen', '#/berichten']) {
        await visit(other);
        await page.waitForTimeout(1500);
        assert.ok(await page.locator('.menu-host').isVisible(), other);
      }
      await page.locator('#st-userscript-settings').click();
      await page.getByRole('dialog').first().waitFor();
      // Its announcements come from the author's repository, which stays blocked here.
      assert.deepEqual(errors.filter((error) => /\[StudyTools\]/.test(error) && !/announcements/.test(error)), []);
    });
  });
}
