// ==UserScript==
// @name         Google Dark Mode
// @namespace    local.maaren.userscripts
// @version      0.1.0
// @description  Dark Google Docs, Sheets, Slides, Forms and Drive when macOS is dark. Option+Shift+D: auto, always dark, never dark
// @match        https://docs.google.com/*
// @match        https://drive.google.com/*
// @run-at       document-start
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// ==/UserScript==

(async () => {
  'use strict';
  if (window.__googleDarkModeLoaded) return;
  window.__googleDarkModeLoaded = true;

  const STORAGE_KEY = 'mode';
  const CHANNEL_NAME = 'google-dark-mode';
  const MODES = ['auto', 'dark', 'light'];
  const LABELS = { auto: 'Dark mode: follows macOS', dark: 'Dark mode: always', light: 'Dark mode: off' };
  // The whole page is turned around, then pictures and video are turned back. contrast() keeps black a little grey.
  // color-scheme: light, or Safari draws buttons and default text dark first and the filter turns them light.
  const FLIP = 'invert(1) hue-rotate(180deg)';
  const DARK = `
    html { filter: ${FLIP} contrast(0.9) !important; background-color: #fff !important; color-scheme: light !important; }
    img, video, svg image, embed, object { filter: ${FLIP} !important; }
    dialog:modal { filter: ${FLIP} contrast(0.9) !important; }
  `;
  const POPOVER = `:popover-open { filter: ${FLIP} contrast(0.9) !important; }`;

  const isTop = window.top === window;
  // Sends 'mode' to the other tabs (its own message does not come back). Frames talk to their own top with postMessage.
  const channel = new BroadcastChannel(CHANNEL_NAME);

  // Option+Shift+D: auto → always dark → never dark. capture: Docs handles keys itself and stops some of them.
  window.addEventListener(
    'keydown',
    async (e) => {
      if (e.repeat || !e.altKey || !e.shiftKey || e.metaKey || e.ctrlKey || e.code !== 'KeyD') return;
      e.preventDefault();
      e.stopPropagation();
      if (isTop) cycle();
      else window.top.postMessage({ gdm: 'next' }, '*');
    },
    true
  );

  // In a frame (the editor of Docs is one) only the shortcut matters: the top's filter already darkens it,
  // and a filter here would turn it back to light.
  if (!isTop) return;

  let mode = 'auto';

  // A constructed sheet: Google rebuilds parts of <head>, this cannot be removed by that and needs no DOM node.
  const canAdopt = typeof CSSStyleSheet === 'function' && 'replaceSync' in CSSStyleSheet.prototype && 'adoptedStyleSheets' in Document.prototype;
  const sheet = canAdopt ? new CSSStyleSheet() : document.createElement('style');
  const setCss = (css) => (canAdopt ? sheet.replaceSync(css) : (sheet.textContent = css));
  if (canAdopt) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  else (document.head || document.documentElement).append(sheet);

  // If Google ever draws this page dark itself, turning it around would make it light again.
  function alreadyDark() {
    if (!document.body) return false;
    const [r, g, b, a = 1] = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number);
    return a > 0.5 && 0.2126 * r + 0.7152 * g + 0.0722 * b < 100;
  }

  function apply() {
    let css = '';
    if (mode !== 'light' && !alreadyDark()) {
      const rules = `${DARK}\n${CSS.supports('selector(:popover-open)') ? POPOVER : ''}`;
      css = mode === 'auto' ? `@media (prefers-color-scheme: dark) {${rules}}` : rules;
    }
    setCss(css);
  }

  // Also clickable, because keys pressed while a frame from another origin has focus never reach this document.
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.setAttribute('aria-label', 'Google Dark Mode: switch between auto, always and off');
  chip.style.cssText =
    'position: fixed; right: 10px; bottom: 10px; z-index: 2147483647; padding: 5px 9px; border: 0; border-radius: 8px; ' +
    'background: #111827; color: #fff; font: 500 12px/1.3 -apple-system, sans-serif; opacity: .35; cursor: pointer';
  chip.addEventListener('mouseenter', () => (chip.style.opacity = '1'));
  chip.addEventListener('mouseleave', () => (chip.style.opacity = '.35'));
  chip.addEventListener('focus', () => (chip.style.opacity = '1'));
  chip.addEventListener('blur', () => (chip.style.opacity = '.35'));
  chip.addEventListener('click', () => cycle());
  const mountChip = () => {
    if (document.body && !chip.isConnected) document.body.append(chip);
  };
  const chipText = { auto: '◐ auto', dark: '● always', light: '○ off' };

  let toast = null;
  let toastTimer = null;
  function showToast(text) {
    if (!toast) {
      toast = document.createElement('div');
      toast.setAttribute('role', 'status');
      toast.style.cssText =
        'position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 2147483647; padding: 8px 14px; ' +
        'border-radius: 8px; background: #111827; color: #fff; font: 500 14px/1.4 -apple-system, sans-serif; pointer-events: none;';
    }
    if (!document.body) return; // a toggle before <body> exists must still save the mode
    toast.textContent = text;
    document.body.append(toast);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.remove(), 1500);
  }

  async function cycle() {
    mode = MODES[(MODES.indexOf(mode) + 1) % MODES.length];
    apply();
    chip.textContent = chipText[mode];
    showToast(LABELS[mode]);
    try {
      await GM.setValue(STORAGE_KEY, mode);
    } catch (err) {
      console.warn('[google-dark-mode] could not save mode', err);
    }
    // After the write, or other tabs re-read the old value.
    channel.postMessage('mode');
  }

  // The saved mode needs an asynchronous call; the default is applied first so the page never starts light.
  apply();
  try {
    const saved = await GM.getValue(STORAGE_KEY, 'auto');
    if (MODES.includes(saved)) mode = saved;
  } catch (err) {
    console.warn('[google-dark-mode] could not read saved mode, using auto', err);
  }
  apply();
  chip.textContent = chipText[mode];

  // <body> is not there yet at document-start: the page's colours and the button have to wait for it.
  mountChip();
  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        apply();
        mountChip();
      },
      { once: true }
    );
    if (!document.body) {
      const early = new MutationObserver(() => {
        if (document.body) {
          early.disconnect();
          apply();
          mountChip();
        }
      });
      early.observe(document.documentElement, { childList: true });
    }
  }

  // A frame's Option+Shift+D, and other tabs' saved modes.
  window.addEventListener('message', ({ data }) => {
    if (data?.gdm === 'next') cycle();
  });
  channel.addEventListener('message', ({ data }) => {
    if (data === 'mode') sync();
  });
  async function sync() {
    try {
      const saved = await GM.getValue(STORAGE_KEY, mode);
      if (MODES.includes(saved) && saved !== mode) {
        mode = saved;
        apply();
        chip.textContent = chipText[mode];
      }
    } catch {
      /* nothing to do */
    }
  }

  console.info(`[google-dark-mode] v${GM.info?.script?.version} loaded, mode ${mode}`);
})();
