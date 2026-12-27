import assert from 'node:assert/strict';
import { after, afterEach, before, describe, test } from 'node:test';
import { PAGE, ZERMELO } from './fixtures/uitval/mock.mjs';
import { BROWSERS, createEnvironment, evalInContent, gmStore, loadDist, waitUntil } from './helpers/browser.mjs';

const TOGGLE = 'Alt+Shift+KeyU';
const PINK = 'rgb(251, 225, 225)';
const WHITE = 'rgb(255, 255, 255)';

for (const browserName of BROWSERS) {
  describe(`uitval (${browserName})`, () => {
    let env;
    let script;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName);
      script = await loadDist('uitval');
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (options) => {
      const tab = await env.open(`${ZERMELO}/app/`, { scripts: [script], hosts: { 'school.zportal.nl': () => PAGE }, ...options });
      opened.push(tab);
      return tab;
    };
    const colors = (page) => page.$$eval('.appointmentBlock', (blocks) => blocks.map((block) => getComputedStyle(block).backgroundColor));
    const looks = (page, expected, message) => waitUntil(async () => (await colors(page)).join() === expected.join(), { message });
    // The page draws the timetable again a moment after the click.
    const show = async (page, button) => {
      const old = await page.$('.appointmentBlock');
      await page.getByRole('button', { name: button, exact: true }).click();
      await waitUntil(() => old.evaluate((block) => !block.isConnected), { message: `new timetable after ${button}` });
    };
    const allCancelled = [PINK, PINK, PINK];
    const real = [WHITE, WHITE, PINK];

    test('U1 + U2: every lesson looks cancelled, also after switching week and view', async () => {
      const { page } = await open();
      await looks(page, allCancelled, 'day view');
      for (const button of ['Volgende week', 'Week', 'Volgende week', 'Dag']) {
        await show(page, button);
        await looks(page, allCancelled, button);
      }
      assert.equal(await page.locator('.appointmentList').getAttribute('class'), 'appointmentList');
    });

    test('U3: Option+Shift+U shows the real timetable and back, and the choice survives a reload', async () => {
      const { page } = await open();
      await looks(page, allCancelled, 'on at first');
      await page.getByText('wi', { exact: true }).click();
      await looks(page, allCancelled, 'still cancelled after selecting a lesson');

      await page.keyboard.press(TOGGLE);
      await looks(page, real, 'real timetable');
      await page.getByText('uitval uit: dit is je echte rooster').waitFor();
      assert.deepEqual(await page.$$eval('.appointmentItem', (items) => items.map((item) => item.className)), [
        'appointmentItem enrolledMandatory lesson',
        'appointmentItem enrolledMandatory lesson scheduleInfoAvailable',
        'appointmentItem enrolledMandatory cancelled free lesson studentConflict'
      ]);
      await show(page, 'Volgende week');
      await page.waitForTimeout(500);
      assert.deepEqual(await colors(page), real);
      assert.deepEqual(await gmStore(page, 'uitval.user.js'), { 'uitval.enabled': false });
      await page.reload();
      await page.waitForTimeout(500);
      assert.deepEqual(await colors(page), real);

      await page.keyboard.press(TOGGLE);
      await looks(page, allCancelled, 'on again');
      await page.reload();
      await looks(page, allCancelled, 'on after a reload');
      await waitUntil(async () => !(await page.getByText('uitval aan').count()), { message: 'toast gone' });
    });

    test('U4: no errors, no requests and nothing happens while the page is idle', async () => {
      const { page, errors, external } = await open();
      await looks(page, allCancelled, 'on');
      await page.waitForTimeout(400);
      const changes = await evalInContent(page, async () => {
        let count = 0;
        const observer = new MutationObserver((records) => (count += records.length));
        observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
        await new Promise((resolve) => setTimeout(resolve, 2000));
        return count;
      });
      assert.equal(changes, 0);
      assert.deepEqual(errors, []);
      assert.deepEqual(external, []);
    });
  });
}
