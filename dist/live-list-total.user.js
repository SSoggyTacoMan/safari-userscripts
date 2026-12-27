// ==UserScript==
// @name         Live List Total
// @namespace    local.maaren.userscripts
// @version      0.2.0
// @description  Live total of all product prices on verlanglijst.online wishlists (port of Live List Total 2.3.0)
// @match        *://verlanglijst.online/*
// @run-at       document-idle
// @inject-into  auto
// @grant        GM.getValue
// @grant        GM.setValue
// @grant        GM.addStyle
// @noframes
// ==/UserScript==

// Port of the Firefox extension "Live List Total" v2.3.0
// (original by SSoggyTacoMan / mariomaaren, https://github.com/mariomaaren/Verlanglijst.online-Rekenmachine/).
// Banner, price parsing, sum, theme and position logic are ported from the original js/content.js.
// The toolbar popup (popup.html + js/popup.js + js/colorWheel.js) is replaced by an in-page gear + settings panel.

(async function () {
  'use strict';

  // ---------------------------------------------------------------------------
  // Pure logic (no DOM; shared with the Node test via the module.exports hook below)
  // ---------------------------------------------------------------------------

  const DEFAULT_SETTINGS = Object.freeze({
    theme: 'dark',
    bgColor: null,
    interval: 200,
    position: 'bottom-right-fixed',
    currency: '€ ',
    fontSize: 14,
    border: true
  });
  const POSITIONS = ['bottom-right-fixed', 'bottom-right', 'bottom-left', 'top-right', 'top-left'];
  const THEMES = ['dark', 'light', 'custom'];
  const HEX_COLOR = /^#[0-9a-f]{6}$/i;

  // From original/js/content.js, except that a dot or comma in front of exactly three digits separates thousands.
  // The site prints "€ 1.234,56", which the original read as 1.234.
  function parsePrice(text) {
    const num = text.replace(/[^\d,.-]/g, '').replace(/[.,](?=\d{3}(?!\d))/g, '').replace(',', '.');
    return parseFloat(num) || 0;
  }

  // The script runs on the whole site: the lists are usually opened by clicking through from another page, and
  // Userscripts only looks at the address when a page really loads.
  function isListPage(path) {
    return path === '/mijnlijstjes' || path.startsWith('/mijnlijstjes/');
  }

  // Same expression as content.js: `settings.currency + sum.toFixed(2)`
  function formatTotal(currency, sum) {
    return currency + sum.toFixed(2);
  }

  // Plan: debounce uses settings.interval (default 200 ms), clamped to 100-2000 ms
  function clampInterval(value) {
    if (value === null || value === '' || typeof value === 'boolean') return DEFAULT_SETTINGS.interval;
    const n = Number(value);
    if (!Number.isFinite(n)) return DEFAULT_SETTINGS.interval;
    return Math.min(2000, Math.max(100, Math.round(n)));
  }

  // Merge stored/patched values over the content.js defaults and reject out-of-range junk
  function sanitizeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const out = { ...DEFAULT_SETTINGS, ...src };

    if (!THEMES.includes(out.theme)) out.theme = DEFAULT_SETTINGS.theme;
    if (!POSITIONS.includes(out.position)) out.position = DEFAULT_SETTINGS.position;
    if (typeof out.bgColor !== 'string' || !HEX_COLOR.test(out.bgColor)) out.bgColor = null;
    if (typeof out.currency !== 'string') out.currency = DEFAULT_SETTINGS.currency;
    const size = Number(out.fontSize);
    out.fontSize = Number.isFinite(size) ? Math.min(50, Math.max(10, Math.round(size))) : DEFAULT_SETTINGS.fontSize;
    out.interval = clampInterval(out.interval);
    if (typeof out.border !== 'boolean') out.border = DEFAULT_SETTINGS.border;

    return {
      theme: out.theme,
      bgColor: out.bgColor,
      interval: out.interval,
      position: out.position,
      currency: out.currency,
      fontSize: out.fontSize,
      border: out.border
    };
  }

  // Node test hook: `require('./index.js')` returns the pure helpers and never touches the DOM.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      DEFAULT_SETTINGS,
      POSITIONS,
      THEMES,
      parsePrice,
      isListPage,
      formatTotal,
      clampInterval,
      sanitizeSettings
    };
    return;
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // ---------------------------------------------------------------------------
  // Browser only
  // ---------------------------------------------------------------------------

  if (document.getElementById('live-total-banner')) return; // already injected in this page

  const STORAGE_KEY = 'llt.settings';
  const OBSERVER_OPTIONS = { childList: true, subtree: true, characterData: true };

  let settings = { ...DEFAULT_SETTINGS };
  let updateTimer = null;
  let persistChain = Promise.resolve();

  function whenBodyReady() {
    if (document.body) return Promise.resolve();
    return new Promise(resolve => {
      document.addEventListener('DOMContentLoaded', () => resolve(), { once: true });
    });
  }

  await whenBodyReady();

  // --- Banner: created exactly like original/js/content.js (hidden until settings are loaded) ---
  const banner = document.createElement('div');
  banner.id = 'live-total-banner';
  Object.assign(banner.style, {
    position: 'fixed',
    padding: '10px 15px',
    borderRadius: '8px',
    boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
    zIndex: 10000,
    fontFamily: 'sans-serif',
    fontSize: '14px',
    backgroundColor: 'black',
    color: 'white',
    border: '2px solid white',
    bottom: '0',
    right: '0',
    display: 'none',
    transition: 'background-color 0.3s ease, color 0.3s ease, border 0.3s ease'
  });
  document.body.appendChild(banner);

  // --- Theme / position / sum logic: ported from content.js ---

  function applyThemeSettings() {
    if (settings.theme === 'custom' && settings.bgColor) {
      banner.style.backgroundColor = settings.bgColor;
      banner.style.color = 'white';
    } else if (settings.theme === 'light') {
      banner.style.backgroundColor = 'white';
      banner.style.color = 'black';
    } else {
      banner.style.backgroundColor = 'black';
      banner.style.color = 'white';
    }

    if (settings.border) {
      if (settings.theme === 'light') {
        banner.style.border = '2px solid black';
      } else {
        banner.style.border = '2px solid white';
      }
    } else {
      banner.style.border = 'none';
    }

    banner.style.fontSize = settings.fontSize + 'px';
  }

  function applyPositionSetting() {
    banner.style.top = '';
    banner.style.bottom = '';
    banner.style.left = '';
    banner.style.right = '';

    if (settings.position === 'bottom-right-fixed') {
      banner.style.bottom = '0';
      banner.style.right = '0';
    } else {
      switch (settings.position) {
        case 'bottom-right':
          banner.style.bottom = '10px';
          banner.style.right = '10px';
          break;
        case 'bottom-left':
          banner.style.bottom = '10px';
          banner.style.left = '56px';
          break;
        case 'top-right':
          banner.style.top = '10px';
          banner.style.right = '10px';
          break;
        case 'top-left':
          banner.style.top = '10px';
          banner.style.left = '10px';
          break;
      }
    }
  }

  function applySettings() {
    applyThemeSettings();
    applyPositionSetting();
  }

  function collectPrices() {
    return Array.from(
      document.querySelectorAll('span.product-price')
    ).filter(el => !el.closest('#live-total-banner'));
  }

  function calculateSum() {
    const els = collectPrices();
    const sum = els.reduce((tot, el) => tot + parsePrice(el.textContent), 0);
    const nextText = formatTotal(settings.currency, sum);
    // content.js assigned banner.textContent unconditionally, which re-triggered its own
    // MutationObserver every `interval` ms forever. Only write when the text changed.
    if (banner.textContent !== nextText) {
      banner.textContent = nextText;
    }
  }

  function updateBanner() {
    const visible = isListPage(window.location.pathname);
    controls.host.style.display = visible ? '' : 'none';
    banner.style.display = visible ? 'block' : 'none';
    if (visible) calculateSum();
    else controls.close();
  }

  function scheduleUpdate() {
    if (document.hidden) return;
    clearTimeout(updateTimer);
    updateTimer = setTimeout(updateBanner, settings.interval);
  }

  // --- Storage (replaces the extension's sync storage + storage.onChanged listener) ---

  async function loadSettings() {
    const before = settings;
    try {
      const stored = await GM.getValue(STORAGE_KEY, {});
      // A setting changed while this was being read is newer than what was read.
      if (settings === before) settings = sanitizeSettings(stored);
    } catch (err) {
      console.warn('[Live List Total] Could not load settings:', err);
    }
  }

  // Merge a patch, apply + recompute immediately, then persist the whole object (writes serialized)
  function saveSettings(patch) {
    settings = sanitizeSettings({ ...settings, ...patch });
    applySettings();
    updateBanner();
    const snapshot = { ...settings };
    persistChain = persistChain
      .then(() => GM.setValue(STORAGE_KEY, snapshot))
      .catch(err => console.warn('[Live List Total] Could not save settings:', err));
    return persistChain;
  }

  // --- In-page settings UI (replaces popup.html, popup.js and colorWheel.js) ---

  const UI_STYLE = `
:host { all: initial; }
[hidden] { display: none !important; }

.gear {
  position: fixed;
  left: 12px;
  bottom: 12px;
  z-index: 10001;
  box-sizing: border-box;
  width: 36px;
  height: 36px;
  margin: 0;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border: 1px solid rgba(255, 255, 255, 0.25);
  border-radius: 50%;
  background: #1f2937;
  color: #f9fafb;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  -webkit-tap-highlight-color: transparent;
}
.gear:hover { background: #374151; }
.gear:active { transform: scale(0.96); }

.panel {
  position: fixed;
  right: 12px;
  bottom: 48px;
  z-index: 10001;
  box-sizing: border-box;
  width: 264px;
  max-width: calc(100vw - 24px);
  max-height: calc(100vh - 64px);
  overflow-y: auto;
  padding: 14px 16px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 10px;
  background: #1f2937;
  color: #f9fafb;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  color-scheme: dark;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  font-size: 13px;
  line-height: 1.35;
  text-align: left;
  -webkit-text-size-adjust: 100%;
}

.title {
  margin: 0;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
}

.field {
  display: block;
  margin: 10px 0 0;
  color: #d1d5db;
  font-size: 12px;
}
.field > span { display: block; margin-bottom: 4px; }

.field select,
.field input[type="text"],
.field input[type="number"] {
  display: block;
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding: 6px 8px;
  border: 1px solid #4b5563;
  border-radius: 6px;
  background: #111827;
  color: #f9fafb;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.3;
}
.field input[type="color"] {
  display: block;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  margin: 0;
  padding: 2px;
  border: 1px solid #4b5563;
  border-radius: 6px;
  background: #111827;
  cursor: pointer;
}
.field-check {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.field-check > span { margin-bottom: 0; }
.field-check input[type="checkbox"] {
  width: 16px;
  height: 16px;
  margin: 0;
  accent-color: #4CAF50;
  cursor: pointer;
}

.gear:focus-visible,
.field select:focus-visible,
.field input:focus-visible,
.reset:focus-visible {
  outline: 2px solid #60a5fa;
  outline-offset: 1px;
}

.reset {
  display: block;
  box-sizing: border-box;
  width: 100%;
  margin: 14px 0 0;
  padding: 8px 10px;
  border: 0;
  border-radius: 6px;
  background: #4CAF50;
  color: #ffffff;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
}
.reset:hover { background: #45a049; }
.reset:active { background: #3d8b40; }
`;

  function createSettingsUI() {
    const host = document.createElement('div');
    host.id = 'live-list-total-controls';
    host.style.cssText = 'all: initial;';
    const shadow = host.attachShadow({ mode: 'open' });

    shadow.innerHTML = `
      <style>${UI_STYLE}</style>
      <button type="button" class="gear" aria-label="Live List Total settings" title="Live List Total settings" aria-expanded="false">⚙</button>
      <div class="panel" role="dialog" aria-label="Live List Total settings" hidden>
        <div class="title">Live List Total</div>
        <label class="field">
          <span>Position</span>
          <select data-field="position">
            <option value="bottom-right-fixed">Bottom Right (Fixed)</option>
            <option value="bottom-right">Bottom Right</option>
            <option value="bottom-left">Bottom Left</option>
            <option value="top-right">Top Right</option>
            <option value="top-left">Top Left</option>
          </select>
        </label>
        <label class="field">
          <span>Theme</span>
          <select data-field="theme">
            <option value="dark">Dark</option>
            <option value="light">Light</option>
            <option value="custom">Custom</option>
          </select>
        </label>
        <label class="field" data-row="color" hidden>
          <span>Background colour</span>
          <input type="color" data-field="bgColor" value="#000000">
        </label>
        <label class="field">
          <span>Currency symbol</span>
          <input type="text" data-field="currency" maxlength="3" placeholder="€" autocomplete="off" spellcheck="false">
        </label>
        <label class="field">
          <span>Font size (px, 10–50)</span>
          <input type="number" data-field="fontSize" min="10" max="50" step="1" inputmode="numeric">
        </label>
        <label class="field field-check">
          <span>Show border</span>
          <input type="checkbox" data-field="border">
        </label>
        <button type="button" class="reset" data-action="reset">Reset to defaults</button>
      </div>
    `;

    const gear = shadow.querySelector('.gear');
    const panel = shadow.querySelector('.panel');
    const colorRow = shadow.querySelector('[data-row="color"]');
    const positionEl = shadow.querySelector('[data-field="position"]');
    const themeEl = shadow.querySelector('[data-field="theme"]');
    const colorEl = shadow.querySelector('[data-field="bgColor"]');
    const currencyEl = shadow.querySelector('[data-field="currency"]');
    const fontSizeEl = shadow.querySelector('[data-field="fontSize"]');
    const borderEl = shadow.querySelector('[data-field="border"]');
    const resetEl = shadow.querySelector('[data-action="reset"]');

    // Mirror current settings into the controls (only on open / reset, never while typing)
    function syncPanel() {
      positionEl.value = settings.position;
      themeEl.value = settings.theme;
      colorEl.value = settings.bgColor || '#000000';
      colorRow.hidden = settings.theme !== 'custom';
      currencyEl.value = settings.currency;
      fontSizeEl.value = String(settings.fontSize);
      borderEl.checked = settings.border;
    }

    function setOpen(open) {
      panel.hidden = !open;
      gear.setAttribute('aria-expanded', String(open));
      if (open) syncPanel();
    }

    // Gear toggles the panel
    gear.addEventListener('click', e => {
      e.stopPropagation();
      setOpen(panel.hidden);
    });

    // Clicks / keystrokes inside the UI must not reach page handlers
    ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel'].forEach(type => {
      panel.addEventListener(type, e => e.stopPropagation());
      gear.addEventListener(type, e => e.stopPropagation());
    });
    ['keyup', 'keypress', 'input', 'change'].forEach(type => {
      panel.addEventListener(type, e => e.stopPropagation());
    });
    gear.addEventListener('keydown', e => e.stopPropagation());
    panel.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') close(e);
    });
    // Safari does not give a clicked button the focus, so Escape often arrives at the page instead of the panel.
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !panel.hidden) close(e);
    });
    document.addEventListener('pointerdown', e => {
      if (!panel.hidden && !e.composedPath().includes(host)) setOpen(false);
    });
    function close(e) {
      e.preventDefault();
      setOpen(false);
      gear.focus();
    }

    // Position
    positionEl.addEventListener('change', () => {
      saveSettings({ position: positionEl.value });
    });

    // Theme (+ custom colour row)
    themeEl.addEventListener('change', () => {
      const theme = themeEl.value;
      if (theme === 'custom') {
        if (!HEX_COLOR.test(colorEl.value)) colorEl.value = '#000000';
        colorRow.hidden = false;
        saveSettings({ theme: 'custom', bgColor: colorEl.value });
      } else {
        colorRow.hidden = true;
        saveSettings({ theme, bgColor: null });
      }
    });

    // Custom background colour (native colour picker input, replaces the canvas colour wheel)
    colorEl.addEventListener('input', () => {
      saveSettings({ theme: 'custom', bgColor: colorEl.value });
    });

    // Currency symbol (live as you type)
    currencyEl.addEventListener('input', () => {
      saveSettings({ currency: currencyEl.value });
    });

    // Font size: apply live for 10-50, snap back to the last valid value otherwise
    fontSizeEl.addEventListener('input', () => {
      const size = parseInt(fontSizeEl.value, 10);
      if (!isNaN(size) && size >= 10 && size <= 50) {
        saveSettings({ fontSize: size });
      }
    });
    fontSizeEl.addEventListener('change', () => {
      const size = parseInt(fontSizeEl.value, 10);
      if (!isNaN(size) && size >= 10 && size <= 50) {
        fontSizeEl.value = String(size);
        saveSettings({ fontSize: size });
      } else {
        fontSizeEl.value = String(settings.fontSize);
      }
    });

    // Border on/off
    borderEl.addEventListener('change', () => {
      saveSettings({ border: borderEl.checked });
    });

    // Reset to defaults (original popup reset, but to the content.js defaults)
    resetEl.addEventListener('click', async () => {
      await saveSettings({ ...DEFAULT_SETTINGS });
      syncPanel();
    });

    host.style.display = 'none';
    document.body.appendChild(host);
    return { host, refresh: () => panel.hidden || syncPanel(), close: () => setOpen(false) };
  }

  // --- Observer + SPA navigation (ported from content.js, paused while the tab is hidden) ---

  const observer = new MutationObserver(scheduleUpdate);

  console.info(`[Live List Total] v${GM.info?.script?.version} loaded`);
  const controls = createSettingsUI();

  // Wait for saved settings before the banner is ever shown (no flash of the wrong theme)
  await loadSettings();
  applySettings();
  updateBanner();

  if (!document.hidden) {
    observer.observe(document.body, OBSERVER_OPTIONS);
  }

  // content.js patched history.pushState, but calls made by the page never reach this script's own copy of it.
  window.addEventListener('popstate', updateBanner);
  window.navigation?.addEventListener('currententrychange', updateBanner);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearTimeout(updateTimer);
      updateTimer = null;
      observer.disconnect();
    } else {
      observer.observe(document.body, OBSERVER_OPTIONS);
      updateBanner();
      // Settings may have changed in another tab; the extension heard about that through storage.onChanged.
      persistChain.then(loadSettings).then(() => {
        applySettings();
        updateBanner();
        controls.refresh();
      });
    }
  });
})();
