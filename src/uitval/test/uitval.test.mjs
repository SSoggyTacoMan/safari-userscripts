// Minimal DOM/GM mock harness so the userscript's behaviour can be tested with plain `node --test`.
// No dependencies; not shipped to Safari.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '../src/index.js');
const code = fs.readFileSync(SRC, 'utf8');

const BIG = 'appointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable';
const SMALL = 'compactAppointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable';
const DEBOUNCE_MS = 150;

function createEnv({ storage = {}, hidden = false } = {}) {
  const els = [];
  const observer = { cb: null, target: null, options: null };
  let notify = false;

  function addEl(className) {
    let current = className;
    let writes = 0;
    const el = {
      get className() {
        return current;
      },
      set className(v) {
        if (v === current) return;
        current = String(v);
        writes++;
        if (notify && observer.cb) observer.cb([], observer);
      },
      setSilently(v) {
        current = String(v);
      },
      get writes() {
        return writes;
      },
    };
    els.push(el);
    return el;
  }

  const docListeners = new Map();
  const document = {
    hidden,
    documentElement: { tagName: 'HTML' },
    getElementsByClassName(token) {
      return els.filter((el) => el.className.split(/\s+/).includes(token));
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
  };
  function dispatchDoc(type) {
    for (const fn of docListeners.get(type) || []) fn({ type });
  }

  const winListeners = new Map();
  function dispatchWin(type, event) {
    for (const fn of winListeners.get(type) || []) fn(event);
  }
  const window = {
    addEventListener(type, fn) {
      if (!winListeners.has(type)) winListeners.set(type, []);
      winListeners.get(type).push(fn);
    },
  };
  const historyCalls = [];
  const history = {
    pushState(state, title, url) {
      historyCalls.push(url);
    },
  };
  window.history = history;

  class MutationObserver {
    constructor(cb) {
      observer.cb = cb;
    }
    observe(target, options) {
      observer.target = target;
      observer.options = options;
    }
    disconnect() {}
  }
  function fire() {
    if (observer.cb) observer.cb([], observer);
  }

  let timers = new Map();
  let nextTimerId = 1;
  const delays = [];
  function setTimeoutFake(fn, ms) {
    const id = nextTimerId++;
    timers.set(id, fn);
    delays.push(ms);
    return id;
  }
  function clearTimeoutFake(id) {
    timers.delete(id);
  }
  function pendingTimers() {
    return timers.size;
  }
  function flushTimers() {
    const due = [...timers.values()];
    timers = new Map();
    for (const fn of due) fn();
  }

  const store = new Map(Object.entries(storage));
  const logs = [];
  const sandbox = {
    window,
    document,
    history,
    MutationObserver,
    GM: {
      async getValue(key, def) {
        return store.has(key) ? store.get(key) : def;
      },
      async setValue(key, value) {
        store.set(key, value);
      },
    },
    setTimeout: setTimeoutFake,
    clearTimeout: clearTimeoutFake,
    console: {
      info: (...a) => logs.push(['info', ...a]),
      warn: (...a) => logs.push(['warn', ...a]),
      error: (...a) => logs.push(['error', ...a]),
    },
  };
  vm.createContext(sandbox);

  return {
    document,
    history,
    historyCalls,
    logs,
    store,
    observer,
    addEl,
    fire,
    dispatchDoc,
    dispatchWin,
    pendingTimers,
    flushTimers,
    delays,
    start() {
      notify = true;
      vm.runInContext(code, sandbox, { filename: 'index.js' });
    },
    async settle() {
      await new Promise((r) => setImmediate(r));
    },
    setHidden(v) {
      document.hidden = v;
    },
  };
}

test('metadata and Userscripts-safe APIs only', () => {
  assert.match(code, /^\/\/ ==UserScript==\n/);
  assert.match(code, /^\/\/ ==\/UserScript==\n/m);
  for (const line of [
    '// @name         uitval',
    '// @match        *://*.zportal.nl/app/*',
    '// @grant        GM.getValue',
    '// @grant        GM.setValue',
    '// @noframes',
  ]) {
    assert.ok(code.includes(line), `missing metadata line: ${line}`);
  }
  for (const banned of [
    'chrome.',
    'browser.',
    'GM_registerMenuCommand',
    'GM_notification',
    'GM_download',
    'GM_addValueChangeListener',
    'GM_addStyle',
    'setInterval',
    'localStorage',
    'sessionStorage',
    'fetch(',
    'XMLHttpRequest',
    'eval(',
  ]) {
    assert.ok(!code.includes(banned), `forbidden token present: ${banned}`);
  }
});

test('initial pass rewrites appointment items and leaves other elements alone', async () => {
  const env = createEnv();
  const big = env.addEl('appointmentItem lesson');
  const bigAlready = env.addEl(BIG);
  const small = env.addEl('compactAppointmentItem');
  const lookalike = env.addEl('appointmentItemExtra foo');
  const unrelated = env.addEl('foo bar');
  env.start();
  await env.settle();

  assert.equal(big.className, BIG);
  assert.equal(big.writes, 1);
  assert.equal(small.className, SMALL);
  assert.equal(small.writes, 1);
  assert.equal(bigAlready.writes, 0, 'already-correct element must not be rewritten');
  assert.equal(lookalike.className, 'appointmentItemExtra foo');
  assert.equal(unrelated.className, 'foo bar');
  assert.equal(env.observer.target, env.document.documentElement);
  const opts = env.observer.options;
  assert.equal(opts.childList, true);
  assert.equal(opts.subtree, true);
  assert.equal(opts.attributes, true);
  assert.equal(Array.from(opts.attributeFilter).join(','), 'class');
  assert.equal(env.store.size, 0, 'nothing written to storage unless toggled');
  assert.equal(env.pendingTimers(), 0);
});

test('observer is debounced and rewriting is idempotent (no self-trigger loop)', async () => {
  const env = createEnv();
  const big = env.addEl('appointmentItem');
  env.start();
  await env.settle();
  assert.equal(big.writes, 1);

  // A new item appears and several mutations fire in the same tick -> single 150 ms timer.
  const added = env.addEl('appointmentItem new');
  env.fire();
  env.fire();
  env.fire();
  assert.equal(env.pendingTimers(), 1);
  assert.deepEqual(env.delays, [DEBOUNCE_MS]);
  assert.equal(added.writes, 0, 'debounced: not applied synchronously');
  env.flushTimers();
  assert.equal(added.className, BIG);
  assert.equal(added.writes, 1);
  assert.equal(env.pendingTimers(), 1, 'self-write queued exactly one follow-up check');
  env.flushTimers();
  assert.equal(env.pendingTimers(), 0, 'follow-up check wrote nothing, so the chain stops');
  assert.equal(big.writes, 1);
  assert.equal(added.writes, 1);

  // The app resets a class -> observer fires -> we re-apply once -> one follow-up check -> stop.
  big.setSilently('appointmentItem');
  env.fire();
  assert.equal(env.pendingTimers(), 1);
  env.flushTimers();
  assert.equal(big.className, BIG);
  assert.equal(big.writes, 2);
  assert.equal(env.pendingTimers(), 1, 'self-write queued exactly one follow-up check');
  env.flushTimers();
  assert.equal(env.pendingTimers(), 0, 'follow-up check wrote nothing, so the chain stops');
  assert.equal(big.writes, 2);

  // Any further observer callbacks when everything already matches do zero writes.
  env.fire();
  env.flushTimers();
  assert.equal(big.writes, 2);
  assert.equal(added.writes, 1);
  assert.equal(env.pendingTimers(), 0);
});

test('pauses while the tab is hidden and catches up on visibilitychange', async () => {
  const env = createEnv();
  env.start();
  await env.settle();

  env.setHidden(true);
  const big = env.addEl('appointmentItem');
  const small = env.addEl('compactAppointmentItem');
  env.fire();
  assert.equal(env.pendingTimers(), 0, 'no timer while document.hidden');
  env.flushTimers();
  assert.equal(big.writes, 0);
  assert.equal(small.writes, 0);

  env.setHidden(false);
  env.dispatchDoc('visibilitychange');
  assert.equal(big.className, BIG);
  assert.equal(small.className, SMALL);
});

test('SPA triggers: pushState, popstate and hashchange schedule a debounced apply', async () => {
  const env = createEnv();
  const big = env.addEl('appointmentItem');
  env.start();
  await env.settle();

  big.setSilently('appointmentItem');
  env.history.pushState({}, '', '/app/rooster');
  assert.deepEqual(env.historyCalls, ['/app/rooster']);
  assert.equal(env.pendingTimers(), 1);
  env.flushTimers();
  assert.equal(big.className, BIG);

  big.setSilently('appointmentItem');
  env.dispatchWin('popstate', { type: 'popstate' });
  assert.equal(env.pendingTimers(), 1);
  env.flushTimers();
  assert.equal(big.className, BIG);

  big.setSilently('appointmentItem');
  env.dispatchWin('hashchange', { type: 'hashchange' });
  assert.equal(env.pendingTimers(), 1);
  env.flushTimers();
  assert.equal(big.className, BIG);
});

test('Alt+Shift+U toggles, persists, and ignores repeats/other keys', async () => {
  const env = createEnv();
  const big = env.addEl('appointmentItem');
  env.start();
  await env.settle();

  const key = (over = {}) => ({
    altKey: true,
    shiftKey: true,
    code: 'KeyU',
    repeat: false,
    prevented: false,
    preventDefault() {
      this.prevented = true;
    },
    ...over,
  });

  // Wrong combos do nothing.
  for (const ev of [key({ shiftKey: false }), key({ altKey: false }), key({ code: 'KeyI' })]) {
    env.dispatchWin('keydown', ev);
    await env.settle();
    assert.equal(ev.prevented, false);
    assert.equal(env.store.has('uitval.enabled'), false);
  }
  // Auto-repeat does nothing.
  const rep = key({ repeat: true });
  env.dispatchWin('keydown', rep);
  await env.settle();
  assert.equal(rep.prevented, false);
  assert.equal(env.store.has('uitval.enabled'), false);

  // Toggle off.
  const off = key();
  env.dispatchWin('keydown', off);
  await env.settle();
  assert.equal(off.prevented, true);
  assert.equal(env.store.get('uitval.enabled'), false);

  // Disabled: mutations schedule nothing and nothing is rewritten.
  const whileOff = env.addEl('appointmentItem');
  env.fire();
  assert.equal(env.pendingTimers(), 0);
  env.flushTimers();
  assert.equal(whileOff.writes, 0);
  assert.equal(whileOff.className, 'appointmentItem');

  // Toggle on: applies immediately and cancels nothing pending; storage updated.
  const on = key();
  env.dispatchWin('keydown', on);
  assert.equal(whileOff.className, BIG, 'applied synchronously on re-enable');
  await env.settle();
  assert.equal(env.store.get('uitval.enabled'), true);

  // Toggling off cancels a pending debounce timer.
  env.fire();
  assert.equal(env.pendingTimers(), 1);
  env.dispatchWin('keydown', key());
  await env.settle();
  assert.equal(env.pendingTimers(), 0, 'pending timer cleared on disable');
  assert.equal(env.store.get('uitval.enabled'), false);
  assert.equal(env.logs.filter((l) => l[0] === 'warn' || l[0] === 'error').length, 0);
  assert.ok(env.logs.some((l) => l[0] === 'info' && l[1] === '[uitval] enabled ='));
});

test('saved disabled state is honoured after reload; no duplicate init', async () => {
  const env = createEnv({ storage: { 'uitval.enabled': false } });
  const big = env.addEl('appointmentItem');
  env.start();
  await env.settle();
  env.fire();
  env.flushTimers();
  assert.equal(big.writes, 0);
  assert.equal(big.className, 'appointmentItem');

  // Running the script a second time in the same world must be a no-op.
  env.start();
  await env.settle();
  env.dispatchDoc('visibilitychange');
  assert.equal(big.writes, 0);

  // Enable via shortcut -> pending item is processed.
  env.dispatchWin('keydown', {
    altKey: true,
    shiftKey: true,
    code: 'KeyU',
    repeat: false,
    preventDefault() {},
  });
  await env.settle();
  assert.equal(big.className, BIG);
  assert.equal(env.store.get('uitval.enabled'), true);
});
