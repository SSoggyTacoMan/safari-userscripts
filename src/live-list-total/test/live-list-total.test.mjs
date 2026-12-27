// Node tests for the Live List Total userscript (pure logic + static checks).
// Run: node --test src/live-list-total/test/live-list-total.test.mjs
// No dependencies. `require('../src/index.js')` returns the pure helpers via the
// script's module.exports hook and never executes the DOM part in Node.

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const here = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(here, '..', 'src', 'index.js');
const distPath = path.join(here, '..', '..', '..', 'dist', 'live-list-total.user.js');

const {
  DEFAULT_SETTINGS,
  POSITIONS,
  THEMES,
  parsePrice,
  isListPage,
  formatTotal,
  clampInterval,
  sanitizeSettings
} = require(srcPath);

test('metadata header matches the plan and only uses allowed GM APIs', () => {
  const src = readFileSync(srcPath, 'utf8');
  assert.ok(src.startsWith('// ==UserScript==\n'), 'metadata block must be first');
  for (const line of [
    '// @name         Live List Total',
    '// @match        *://verlanglijst.online/*',
    '// @run-at       document-idle',
    '// @inject-into  auto',
    '// @grant        GM.getValue',
    '// @grant        GM.setValue',
    '// @grant        GM.addStyle',
    '// @noframes'
  ]) {
    assert.ok(src.includes(line), `missing metadata line: ${line}`);
  }
  const grants = [...src.matchAll(/^\/\/ @grant\s+(\S+)/gm)].map(m => m[1]);
  assert.deepEqual(grants, ['GM.getValue', 'GM.setValue', 'GM.addStyle']);

  // APIs that Userscripts does not support (or that were not planned) must not appear
  for (const bad of [
    'chrome.', 'browser.', 'GM_registerMenuCommand', 'GM_notification', 'GM_download',
    'GM_addValueChangeListener', 'GM.deleteValue', 'GM.listValues', 'GM.setClipboard',
    'setInterval', 'fetch(', 'XMLHttpRequest', 'eval('
  ]) {
    assert.ok(!src.includes(bad), `forbidden token present: ${bad}`);
  }

  // Storage goes through one prefixed GM key
  assert.ok(src.includes("'llt.settings'"));
});

test('defaults match content.js (not the popup display defaults)', () => {
  assert.deepEqual({ ...DEFAULT_SETTINGS }, {
    theme: 'dark',
    bgColor: null,
    interval: 200,
    position: 'bottom-right-fixed',
    currency: '€ ',
    fontSize: 14,
    border: true
  });
  assert.deepEqual(POSITIONS, ['bottom-right-fixed', 'bottom-right', 'bottom-left', 'top-right', 'top-left']);
  assert.deepEqual(THEMES, ['dark', 'light', 'custom']);
});

test('parsePrice reads prices the way the site prints them', () => {
  assert.equal(parsePrice('€ 1,50'), 1.5);
  assert.equal(parsePrice('€ 2,25'), 2.25);
  assert.equal(parsePrice('€ 10,00'), 10);
  assert.equal(parsePrice('€ 0,99'), 0.99);
  assert.equal(parsePrice('12,5'), 12.5);
  assert.equal(parsePrice('12.5'), 12.5);
  assert.equal(parsePrice('€1,50'), 1.5);
  assert.equal(parsePrice('  €  7,05  '), 7.05);
  // non-numeric text -> 0
  assert.equal(parsePrice('gratis'), 0);
  assert.equal(parsePrice(''), 0);
  assert.equal(parsePrice('-'), 0);
  // thousands: the original read these as 1.234
  assert.equal(parsePrice('€\u00a01.234,56'), 1234.56);
  assert.equal(parsePrice('€ 1,234.56'), 1234.56);
  assert.equal(parsePrice('€ 12.345.678,90'), 12345678.9);
  assert.equal(parsePrice('€ 1.000'), 1000);
  assert.equal(parsePrice('€ 1.250,-'), 1250);
  assert.equal(parsePrice('€ -5,00'), -5);
});

test('isListPage only accepts the list pages', () => {
  for (const path of ['/mijnlijstjes', '/mijnlijstjes/', '/mijnlijstjes/x']) assert.equal(isListPage(path), true, path);
  for (const path of ['/', '/catalogus', '/mijnlijstjesoverzicht', '/auth/inloggen']) assert.equal(isListPage(path), false, path);
});

test('formatTotal + sum: acceptance fixture 1,50 + 2,25 + 10,00 = 13.75 with default currency', () => {
  const prices = ['€ 1,50', '€ 2,25', '€ 10,00'];
  const sum = prices.map(parsePrice).reduce((tot, n) => tot + n, 0);
  assert.equal(sum, 13.75);
  // content.js: settings.currency + sum.toFixed(2)  ->  "€ 13.75" (dot, not comma)
  assert.equal(formatTotal('€ ', sum), '€ 13.75');
  assert.equal(formatTotal('€ ', 0), '€ 0.00');
  assert.equal(formatTotal('$', 2.5), '$2.50');
  assert.equal(formatTotal('', 3), '3.00');

  // empty / unparsable entries contribute 0, like content.js
  const withJunk = ['€ 1,50', 'gratis', '€ 2,25', '', '€ 10,00'].map(parsePrice).reduce((a, b) => a + b, 0);
  assert.equal(formatTotal('€ ', withJunk), '€ 13.75');
});

test('clampInterval enforces 100-2000 ms with 200 fallback', () => {
  assert.equal(clampInterval(200), 200);
  assert.equal(clampInterval(100), 100);
  assert.equal(clampInterval(2000), 2000);
  assert.equal(clampInterval(50), 100);
  assert.equal(clampInterval(0), 100);
  assert.equal(clampInterval(-500), 100);
  assert.equal(clampInterval(5000), 2000);
  assert.equal(clampInterval(150.4), 150);
  assert.equal(clampInterval('350'), 350);
  assert.equal(clampInterval('abc'), 200);
  assert.equal(clampInterval(undefined), 200);
  assert.equal(clampInterval(null), 200);
  assert.equal(clampInterval(''), 200);
  assert.equal(clampInterval(NaN), 200);
  assert.equal(clampInterval(Infinity), 200);
  assert.equal(clampInterval(true), 200);
});

test('sanitizeSettings merges stored values over defaults', () => {
  assert.deepEqual(sanitizeSettings(undefined), { ...DEFAULT_SETTINGS });
  assert.deepEqual(sanitizeSettings(null), { ...DEFAULT_SETTINGS });
  assert.deepEqual(sanitizeSettings('junk'), { ...DEFAULT_SETTINGS });
  assert.deepEqual(sanitizeSettings({}), { ...DEFAULT_SETTINGS });

  // partial stored object keeps defaults for the rest
  assert.deepEqual(sanitizeSettings({ theme: 'light', fontSize: 22 }), {
    ...DEFAULT_SETTINGS, theme: 'light', fontSize: 22
  });

  // full valid custom settings survive untouched (plus unknown keys are dropped)
  assert.deepEqual(sanitizeSettings({
    theme: 'custom',
    bgColor: '#123ABC',
    interval: 500,
    position: 'top-left',
    currency: '$ ',
    fontSize: 30,
    border: false,
    unknown: 'ignored'
  }), {
    theme: 'custom',
    bgColor: '#123ABC',
    interval: 500,
    position: 'top-left',
    currency: '$ ',
    fontSize: 30,
    border: false
  });

  // border false and empty currency are valid
  const off = sanitizeSettings({ border: false, currency: '' });
  assert.equal(off.border, false);
  assert.equal(off.currency, '');
});

test('sanitizeSettings rejects or clamps invalid values', () => {
  assert.equal(sanitizeSettings({ theme: 'neon' }).theme, 'dark');
  assert.equal(sanitizeSettings({ position: 'middle' }).position, 'bottom-right-fixed');
  assert.equal(sanitizeSettings({ bgColor: 'red' }).bgColor, null);
  assert.equal(sanitizeSettings({ bgColor: '#fff' }).bgColor, null);
  assert.equal(sanitizeSettings({ bgColor: '#12345g' }).bgColor, null);
  assert.equal(sanitizeSettings({ bgColor: 123 }).bgColor, null);
  assert.equal(sanitizeSettings({ currency: 5 }).currency, '€ ');
  assert.equal(sanitizeSettings({ fontSize: 4 }).fontSize, 10);
  assert.equal(sanitizeSettings({ fontSize: 99 }).fontSize, 50);
  assert.equal(sanitizeSettings({ fontSize: '17' }).fontSize, 17);
  assert.equal(sanitizeSettings({ fontSize: 17.6 }).fontSize, 18);
  assert.equal(sanitizeSettings({ fontSize: 'abc' }).fontSize, 14);
  assert.equal(sanitizeSettings({ interval: 1 }).interval, 100);
  assert.equal(sanitizeSettings({ interval: 99999 }).interval, 2000);
  assert.equal(sanitizeSettings({ border: 'false' }).border, true);
  assert.equal(sanitizeSettings({ border: 0 }).border, true);
  assert.equal(sanitizeSettings({ border: true }).border, true);
});

test('bottom-left banner clears the gear button', () => {
  const src = readFileSync(srcPath, 'utf8');
  const num = re => Number(src.match(re)[1]);
  const gearRight = num(/\.gear \{[^}]*?left: (\d+)px;/) + num(/\.gear \{[^}]*?width: (\d+)px;/);
  const bannerLeft = num(/case 'bottom-left':[^}]*?banner\.style\.left = '(\d+)px';/);
  assert.ok(bannerLeft >= gearRight, `banner starts at ${bannerLeft}px, gear ends at ${gearRight}px`);
});

test('dist copy is byte-identical to src when present', () => {
  if (!existsSync(distPath)) return;
  assert.equal(readFileSync(distPath, 'utf8'), readFileSync(srcPath, 'utf8'));
});
