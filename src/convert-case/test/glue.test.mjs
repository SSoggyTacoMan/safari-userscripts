// Glue tests for Convert Case v1: load src/index.js against the fake DOM.
// Run: node test/glue.test.mjs
// No npm deps. Covers shortcuts, password skip, editable replace, copy+toast,
// and settings.enabled = false.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createFakeEnvironment } from './fake-dom.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const srcPath = path.join(here, '..', 'src', 'index.js');
const source = fs.readFileSync(srcPath, 'utf8');

let passed = 0;
function check(cond, msg) {
  passed++;
  assert.ok(cond, msg);
}
function same(actual, expected, msg) {
  passed++;
  assert.equal(actual, expected, msg);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function boot({ stored = null } = {}) {
  const fake = createFakeEnvironment();
  const store = new Map();
  if (stored) store.set('cc.settings', stored);
  const clipboard = [];
  const GM = {
    async getValue(key, fallback) {
      return store.has(key) ? store.get(key) : fallback;
    },
    async setValue(key, value) {
      store.set(key, value);
    },
    async setClipboard(text) {
      clipboard.push(String(text));
    },
  };
  const context = {
    window: fake.window,
    document: fake.document,
    GM,
    navigator: { language: 'en-US' },
    Event: fake.FakeEvent,
    setTimeout,
    clearTimeout,
    console,
  };
  context.globalThis = context;
  vm.runInNewContext(source, context, { filename: 'convert-case.user.js' });
  await sleep(20);
  return { fake, store, clipboard, GM };
}

function keydown(fake, { code, key, target }) {
  const ev = new fake.FakeEvent('keydown', {
    bubbles: true,
    cancelable: true,
    altKey: true,
    shiftKey: true,
    code,
    key: key || '',
  });
  (target || fake.window).dispatchEvent(ev);
  return ev;
}

{
  const src = fs.readFileSync(srcPath, 'utf8');
  check(src.startsWith('// ==UserScript==\n'), 'metadata block is first');
  for (const line of [
    '// @name         Convert Case',
    '// @match        *://*/*',
    '// @grant        GM.getValue',
    '// @grant        GM.setValue',
    '// @grant        GM.setClipboard',
    '// @noframes',
  ]) {
    check(src.includes(line), `missing metadata: ${line}`);
  }
  for (const bad of ['browser.', 'GM_registerMenuCommand', 'GM_notification', 'setInterval']) {
    check(!src.includes(bad), `forbidden token: ${bad}`);
  }
}

{
  const { fake } = await boot();
  const input = fake.document.createElement('input');
  input.value = 'Hello World';
  fake.document.body.appendChild(input);
  fake.selectInput(input, 0, 0);
  const ev = keydown(fake, { code: 'Digit2', key: '2', target: input });
  await sleep(20);
  same(input.value, 'Hello World', 'collapsed selection is a no-op');
  check(!ev.defaultPrevented, 'collapsed selection does not preventDefault');
}

{
  const { fake } = await boot();
  const input = fake.document.createElement('input');
  input.type = 'password';
  input.value = 'Secret';
  fake.document.body.appendChild(input);
  fake.selectInput(input, 0, 6);
  const ev = keydown(fake, { code: 'Digit2', key: '2', target: input });
  await sleep(20);
  same(input.value, 'Secret', 'password field is left untouched');
  check(!ev.defaultPrevented, 'password shortcut is not swallowed');
}

{
  const { fake } = await boot();
  const input = fake.document.createElement('input');
  input.value = 'hello world';
  fake.document.body.appendChild(input);
  fake.selectInput(input, 0, 11);
  const ev = keydown(fake, { code: 'Digit2', key: '2', target: input });
  await sleep(20);
  same(input.value, 'HELLO WORLD', 'input selection converts to UPPERCASE');
  check(ev.defaultPrevented, 'handled shortcut calls preventDefault');
  same(input.selectionStart, 0, 'converted input selection start kept');
  same(input.selectionEnd, 11, 'converted input selection end kept');
}

{
  const { fake } = await boot();
  const area = fake.document.createElement('textarea');
  area.value = 'Hello World';
  fake.document.body.appendChild(area);
  fake.selectInput(area, 0, 11);
  keydown(fake, { code: 'Digit6', key: '6', target: area });
  await sleep(20);
  same(area.value, 'hello_world', 'textarea selection converts to snake_case');
}

{
  const { fake } = await boot();
  const editable = fake.document.createElement('div');
  editable.setAttribute('contenteditable', 'true');
  const text = fake.document.createTextNode('Hello World');
  editable.appendChild(text);
  fake.document.body.appendChild(editable);
  fake.document.activeElement = editable;
  fake.setPageSelection(editable, text, 0, text, 11);
  keydown(fake, { code: 'Digit1', key: '1', target: editable });
  await sleep(20);
  same(text.data, 'hello world', 'contenteditable converts to lowercase');
}

{
  const { fake, clipboard } = await boot();
  const p = fake.document.createElement('p');
  const text = fake.document.createTextNode('Hello World');
  p.appendChild(text);
  fake.document.body.appendChild(p);
  fake.document.activeElement = fake.document.body;
  fake.setPageSelection(p, text, 0, text, 11);
  keydown(fake, { code: 'Digit3', key: '3', target: p });
  await sleep(20);
  same(clipboard[0], 'Hello World', 'page text copies Title Case to clipboard');
  const toast = fake.document.getElementById('convert-case-toast-host');
  check(!!toast, 'toast host is created for page-text conversion');
  const toastText = toast.shadowRoot ? toast.shadowRoot.textContent : toast.textContent;
  check(String(toastText).includes('Copied:'), 'toast reports Copied');
}

{
  const { fake } = await boot({ stored: { enabled: false, toolbar: false } });
  const input = fake.document.createElement('input');
  input.value = 'hello world';
  fake.document.body.appendChild(input);
  fake.selectInput(input, 0, 11);
  const ev = keydown(fake, { code: 'Digit2', key: '2', target: input });
  await sleep(20);
  same(input.value, 'hello world', 'enabled=false leaves the selection alone');
  check(!ev.defaultPrevented, 'disabled script does not preventDefault');
}

console.log(`glue.test.mjs: OK — ${passed} assertions`);
