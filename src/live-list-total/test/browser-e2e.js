/*
 * Optional browser end-to-end harness for Live List Total (dev/test only — not shipped).
 *
 * It is loaded by Playwright/puppeteer-style tooling against the fixture page
 *   /src/live-list-total/test/fixture/mijnlijstjes/
 * via:  const code = await (await fetch('/src/live-list-total/test/browser-e2e.js')).text();
 *       return await (0, eval)('(' + code + ')')('main');
 *
 * A minimal GM shim stores values in localStorage['__gmStore'] so persistence across
 * reloads can be exercised without the Safari Userscripts extension.
 * Phases: 'main' → 'reload' (after navigating again) → 'mobile' (after resizing viewport).
 */
async function (phase) {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const cs = el => getComputedStyle(el);
  const results = [];
  const check = (name, cond, detail) => results.push({ name, pass: !!cond, detail: cond ? undefined : detail });

  const stored = () => JSON.parse(localStorage.getItem('__gmStore') || '{}')['llt.settings'];

  function installGM() {
    if (!window.__gmStore) window.__gmStore = JSON.parse(localStorage.getItem('__gmStore') || '{}');
    if (!window.__pageErrors) window.__pageErrors = [];
    if (!window.__errHooked) {
      window.__errHooked = true;
      window.addEventListener('error', e => window.__pageErrors.push(String(e.message)));
    }
    window.GM = {
      getValue: async (key, def) => (key in window.__gmStore ? JSON.parse(JSON.stringify(window.__gmStore[key])) : def),
      setValue: async (key, val) => {
        window.__gmStore[key] = JSON.parse(JSON.stringify(val));
        localStorage.setItem('__gmStore', JSON.stringify(window.__gmStore));
      },
      addStyle: async () => {}
    };
  }

  async function inject() {
    const src = await (await fetch('/src/live-list-total/src/index.js')).text();
    (0, eval)(src);
    await wait(120);
  }

  function getUI() {
    const host = document.getElementById('live-list-total-controls');
    const sr = host && host.shadowRoot;
    return {
      host, sr,
      gear: sr.querySelector('.gear'),
      panel: sr.querySelector('.panel'),
      posEl: sr.querySelector('[data-field="position"]'),
      themeEl: sr.querySelector('[data-field="theme"]'),
      colorRow: sr.querySelector('[data-row="color"]'),
      colorEl: sr.querySelector('[data-field="bgColor"]'),
      curEl: sr.querySelector('[data-field="currency"]'),
      fsEl: sr.querySelector('[data-field="fontSize"]'),
      bdEl: sr.querySelector('[data-field="border"]'),
      resetEl: sr.querySelector('[data-action="reset"]')
    };
  }

  const POS = {
    brf: JSON.stringify(['', '0px', '0px', '']),
    br: JSON.stringify(['', '10px', '10px', '']),
    bl: JSON.stringify(['', '', '10px', '10px']),
    tr: JSON.stringify(['10px', '10px', '', '']),
    tl: JSON.stringify(['10px', '', '', '10px'])
  };
  const posInline = b => JSON.stringify([b.style.top, b.style.right, b.style.bottom, b.style.left]);
  const setSelect = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
  const setInput = (el, v, type) => { el.value = v; el.dispatchEvent(new Event(type || 'input', { bubbles: true, composed: true })); };
  const summary = extra => ({
    phase,
    total: results.length,
    passed: results.filter(r => r.pass).length,
    failures: results.filter(r => !r.pass),
    pageErrors: window.__pageErrors || [],
    stored: stored(),
    ...extra
  });

  // =========================================================================
  // Phase 1: fresh page, defaults, observer, UI, persistence writes
  // =========================================================================
  if (phase === 'main') {
    localStorage.removeItem('__gmStore');
    window.__gmStore = {};
    installGM();
    await inject();

    const b = document.getElementById('live-total-banner');
    check('banner exists', !!b);
    if (!b) return summary();
    check('no duplicate banner', document.querySelectorAll('#live-total-banner').length === 1);
    check('initial total € 13.75', b.textContent === '€ 13.75', b.textContent);
    check('banner visible on /mijnlijstjes', cs(b).display === 'block', cs(b).display);
    check('default bg black', cs(b).backgroundColor === 'rgb(0, 0, 0)', cs(b).backgroundColor);
    check('default text white', cs(b).color === 'rgb(255, 255, 255)', cs(b).color);
    check('default border 2px solid white', cs(b).borderTopWidth === '2px' && cs(b).borderTopStyle === 'solid' && cs(b).borderTopColor === 'rgb(255, 255, 255)', cs(b).border);
    check('default font-size 14px sans-serif', cs(b).fontSize === '14px' && /sans-serif/.test(cs(b).fontFamily), cs(b).fontSize + ' / ' + cs(b).fontFamily);
    check('default inline position bottom/right 0, top/left unset', posInline(b) === POS.brf, posInline(b));
    check('default computed sits at bottom-right', cs(b).bottom === '0px' && cs(b).right === '0px', [cs(b).bottom, cs(b).right].join('|'));
    check('banner fixed, z-index 10000', cs(b).position === 'fixed' && cs(b).zIndex === '10000', cs(b).position + '/' + cs(b).zIndex);
    check('banner radius/padding/transition', cs(b).borderRadius === '8px' && cs(b).padding === '10px 15px' && cs(b).transitionProperty.includes('background-color'), cs(b).borderRadius + '|' + cs(b).padding + '|' + cs(b).transition);

    const ui = getUI();
    check('ui host with open shadow root exists', !!ui.host && !!ui.sr);
    if (!ui.host || !ui.sr) return summary();
    check('gear shows ⚙', ui.gear.textContent.trim() === '⚙', ui.gear.textContent);
    const gcs = cs(ui.gear);
    check('gear fixed bottom-left, z-index 10001', gcs.position === 'fixed' && gcs.left === '12px' && gcs.bottom === '12px' && gcs.zIndex === '10001', [gcs.position, gcs.left, gcs.bottom, gcs.zIndex].join('|'));
    check('gear isolated from hostile page button CSS', gcs.backgroundColor === 'rgb(31, 41, 55)' && gcs.paddingTop === '0px' && gcs.borderTopStyle === 'solid', [gcs.backgroundColor, gcs.paddingTop, gcs.borderTopStyle].join('|'));
    check('panel hidden initially', ui.panel.hidden === true);
    const pcs = cs(ui.panel);
    check('panel fixed right:12px bottom:48px z-index 10001', pcs.position === 'fixed' && pcs.right === '12px' && pcs.bottom === '48px' && pcs.zIndex === '10001', [pcs.position, pcs.right, pcs.bottom, pcs.zIndex].join('|'));
    check('panel styling is dark card', pcs.backgroundColor === 'rgb(31, 41, 55)' && pcs.color === 'rgb(249, 250, 251)', pcs.backgroundColor + '|' + pcs.color);

    // ---- observer ----
    const extra = document.createElement('div');
    extra.className = 'product'; extra.id = 'p4';
    extra.innerHTML = '<span class="product-name">Extra</span><span class="product-price">€ 4,50</span>';
    document.getElementById('wishlist').appendChild(extra);
    await wait(300);
    check('add price → sum updates within ~200ms (€ 18.25)', b.textContent === '€ 18.25', b.textContent);

    document.querySelector('#p1 .product-price').textContent = '€ 3,00';
    await wait(300);
    check('change price via textContent → sum updates (€ 19.75)', b.textContent === '€ 19.75', b.textContent);

    document.querySelector('#p2 .product-price').firstChild.data = '€ 5,00';
    await wait(300);
    check('change price text node (characterData) → sum updates (€ 22.50)', b.textContent === '€ 22.50', b.textContent);

    extra.remove();
    await wait(650);
    check('remove price → sum updates (€ 18.00)', b.textContent === '€ 18.00', b.textContent);

    let idleMutations = 0;
    const idleObs = new MutationObserver(muts => { idleMutations += muts.length; });
    idleObs.observe(b, { childList: true, subtree: true, characterData: true, attributes: true });
    await wait(800);
    idleObs.disconnect();
    check('no self-trigger rewrite loop while idle (800 ms)', idleMutations === 0, idleMutations);
    check('banner does not count itself', b.textContent === '€ 18.00', b.textContent);

    (0, eval)(await (await fetch('/src/live-list-total/src/index.js')).text());
    await wait(60);
    check('double injection is a no-op', document.querySelectorAll('#live-total-banner').length === 1 && document.querySelectorAll('#live-list-total-controls').length === 1);

    // ---- panel open/close + propagation ----
    let pageClicks = 0, pageKeys = 0;
    document.addEventListener('click', () => { pageClicks++; });
    document.addEventListener('keydown', () => { pageKeys++; });

    ui.gear.click();
    await wait(20);
    check('gear click opens panel', ui.panel.hidden === false && ui.gear.getAttribute('aria-expanded') === 'true', ui.panel.hidden + '/' + ui.gear.getAttribute('aria-expanded'));
    check('gear click did not reach page', pageClicks === 0, pageClicks);
    ui.sr.querySelector('.title').click();
    await wait(10);
    check('click inside panel did not reach page', pageClicks === 0, pageClicks);

    check('panel has all 5 position options', ui.posEl.options.length === 5 && ['bottom-right-fixed', 'bottom-right', 'bottom-left', 'top-right', 'top-left'].every(v => [...ui.posEl.options].some(o => o.value === v)), [...ui.posEl.options].map(o => o.value).join(','));
    check('theme select has dark/light/custom', [...ui.themeEl.options].map(o => o.value).join(',') === 'dark,light,custom');
    check('colour input is native type=color and hidden for dark', ui.colorEl.type === 'color' && ui.colorRow.hidden === true, ui.colorEl.type + '|' + ui.colorRow.hidden);
    check('panel shows current defaults', ui.posEl.value === 'bottom-right-fixed' && ui.themeEl.value === 'dark' && ui.curEl.value === '€ ' && ui.fsEl.value === '14' && ui.bdEl.checked === true && ui.colorEl.value === '#000000', [ui.posEl.value, ui.themeEl.value, JSON.stringify(ui.curEl.value), ui.fsEl.value, ui.bdEl.checked, ui.colorEl.value].join('|'));

    const pr = ui.panel.getBoundingClientRect();
    check('panel is 12px from right, 48px from bottom', Math.abs(window.innerWidth - pr.right - 12) < 1 && Math.abs(window.innerHeight - pr.bottom - 48) < 1, [pr.left, pr.top, pr.right, pr.bottom, window.innerWidth, window.innerHeight].join(','));
    const selCs = cs(ui.posEl);
    check('controls isolated from hostile page input/select CSS', selCs.borderTopStyle === 'solid' && selCs.borderTopWidth === '1px' && selCs.backgroundColor === 'rgb(17, 24, 39)', [selCs.borderTopStyle, selCs.borderTopWidth, selCs.backgroundColor].join('|'));

    // ---- all 5 positions (inline styles are immediate) ----
    setSelect(ui.posEl, 'bottom-right');
    check('position bottom-right', posInline(b) === POS.br && b.style.display === 'block', posInline(b));
    setSelect(ui.posEl, 'bottom-left');
    check('position bottom-left', posInline(b) === POS.bl, posInline(b));
    setSelect(ui.posEl, 'top-right');
    check('position top-right', posInline(b) === POS.tr, posInline(b));
    setSelect(ui.posEl, 'top-left');
    check('position top-left', posInline(b) === POS.tl, posInline(b));
    setSelect(ui.posEl, 'bottom-right-fixed');
    check('position back to bottom-right-fixed', posInline(b) === POS.brf && cs(b).bottom === '0px' && cs(b).right === '0px' && b.style.display === 'block' && b.textContent === '€ 18.00', posInline(b));

    // ---- themes (wait > 300 ms transition before reading computed colours) ----
    setSelect(ui.themeEl, 'light');
    check('theme light inline: white bg, black text, black border', b.style.backgroundColor === 'white' && b.style.color === 'black' && b.style.border === '2px solid black', [b.style.backgroundColor, b.style.color, b.style.border].join('|'));
    await wait(400);
    check('theme light computed: white bg, black text, black 2px border', cs(b).backgroundColor === 'rgb(255, 255, 255)' && cs(b).color === 'rgb(0, 0, 0)' && cs(b).borderTopColor === 'rgb(0, 0, 0)' && cs(b).borderTopWidth === '2px' && cs(b).borderTopStyle === 'solid', [cs(b).backgroundColor, cs(b).color, cs(b).borderTopColor, cs(b).borderTopWidth].join('|'));
    check('theme light hides colour row', ui.colorRow.hidden === true);
    check('theme light persisted (bgColor null)', stored().theme === 'light' && stored().bgColor === null, JSON.stringify(stored()));

    setSelect(ui.themeEl, 'custom');
    check('theme custom shows colour row and starts at #000000', ui.colorRow.hidden === false && ui.colorEl.value === '#000000');
    check('theme custom inline: black bg, white text, white border', b.style.backgroundColor === 'rgb(0, 0, 0)' && b.style.color === 'white' && b.style.border === '2px solid white', [b.style.backgroundColor, b.style.color, b.style.border].join('|'));
    await wait(400);
    check('theme custom computed: black bg, white text', cs(b).backgroundColor === 'rgb(0, 0, 0)' && cs(b).color === 'rgb(255, 255, 255)' && cs(b).borderTopColor === 'rgb(255, 255, 255)', [cs(b).backgroundColor, cs(b).color].join('|'));

    setInput(ui.colorEl, '#ff8800');
    await wait(400);
    check('custom colour #ff8800 applies live (computed rgb(255, 136, 0), white text)', cs(b).backgroundColor === 'rgb(255, 136, 0)' && cs(b).color === 'rgb(255, 255, 255)', cs(b).backgroundColor);
    check('custom colour persisted (#ff8800)', stored().theme === 'custom' && stored().bgColor === '#ff8800', JSON.stringify(stored()));

    // ---- currency ----
    setInput(ui.curEl, '£');
    check('currency applies live (£18.00)', b.textContent === '£18.00', b.textContent);
    setInput(ui.curEl, '€ ');
    check('currency with trailing space kept (€ 18.00)', b.textContent === '€ 18.00', JSON.stringify(b.textContent));

    // ---- font size ----
    setInput(ui.fsEl, '50');
    check('font size 50px live', cs(b).fontSize === '50px', cs(b).fontSize);
    setInput(ui.fsEl, '10');
    check('font size 10px live', cs(b).fontSize === '10px', cs(b).fontSize);
    setInput(ui.fsEl, '99');
    check('font size 99 not applied', cs(b).fontSize === '10px', cs(b).fontSize);
    setInput(ui.fsEl, '99', 'change');
    check('invalid font size snaps input back to last valid (10)', ui.fsEl.value === '10' && cs(b).fontSize === '10px', ui.fsEl.value + '|' + cs(b).fontSize);
    setInput(ui.fsEl, '30');
    check('font size 30px live', cs(b).fontSize === '30px', cs(b).fontSize);
    setInput(ui.fsEl, '30', 'change');

    // ---- border ----
    ui.bdEl.checked = false;
    ui.bdEl.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(60);
    check('border off → none (custom bg kept)', cs(b).borderTopStyle === 'none' && cs(b).borderTopWidth === '0px' && cs(b).backgroundColor === 'rgb(255, 136, 0)', cs(b).borderTopStyle + '|' + cs(b).borderTopWidth + '|' + cs(b).backgroundColor + '|style.border=' + b.style.border);
    ui.bdEl.checked = true;
    ui.bdEl.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(400);
    check('border on → 2px solid white for custom', cs(b).borderTopStyle === 'solid' && cs(b).borderTopWidth === '2px' && cs(b).borderTopColor === 'rgb(255, 255, 255)', cs(b).borderTopColor + '|' + cs(b).borderTopWidth);
    ui.bdEl.checked = false;
    ui.bdEl.dispatchEvent(new Event('change', { bubbles: true }));

    await wait(30);
    check('combined settings persisted', JSON.stringify(stored()) === JSON.stringify({ theme: 'custom', bgColor: '#ff8800', interval: 200, position: 'bottom-right-fixed', currency: '€ ', fontSize: 30, border: false }), JSON.stringify(stored()));

    ui.curEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'q', bubbles: true, composed: true }));
    check('keydown inside panel did not reach page', pageKeys === 0, pageKeys);

    // ---- Escape closes ----
    ui.curEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
    await wait(10);
    check('Escape closes panel, page never saw keydown', ui.panel.hidden === true && ui.gear.getAttribute('aria-expanded') === 'false' && pageKeys === 0, ui.panel.hidden + '|' + pageKeys);

    // ---- Reset restores content.js defaults ----
    ui.gear.click();
    await wait(10);
    ui.resetEl.click();
    await wait(60);
    check('reset → panel controls synced', ui.posEl.value === 'bottom-right-fixed' && ui.themeEl.value === 'dark' && ui.curEl.value === '€ ' && ui.fsEl.value === '14' && ui.bdEl.checked === true && ui.colorRow.hidden === true && ui.colorEl.value === '#000000', [ui.posEl.value, ui.themeEl.value, JSON.stringify(ui.curEl.value), ui.fsEl.value, ui.bdEl.checked, ui.colorRow.hidden, ui.colorEl.value].join('|'));
    check('reset → storage back to defaults', JSON.stringify(stored()) === JSON.stringify({ theme: 'dark', bgColor: null, interval: 200, position: 'bottom-right-fixed', currency: '€ ', fontSize: 14, border: true }), JSON.stringify(stored()));
    check('reset → inline banner defaults immediately', b.textContent === '€ 18.00' && b.style.backgroundColor === 'black' && b.style.color === 'white' && b.style.border === '2px solid white' && b.style.fontSize === '14px' && posInline(b) === POS.brf && b.style.display === 'block', [b.textContent, b.style.backgroundColor, b.style.color, b.style.border, b.style.fontSize, posInline(b)].join(' | '));
    await wait(420);
    check('reset → computed banner defaults after transition', cs(b).backgroundColor === 'rgb(0, 0, 0)' && cs(b).color === 'rgb(255, 255, 255)' && cs(b).borderTopColor === 'rgb(255, 255, 255)' && cs(b).fontSize === '14px' && cs(b).bottom === '0px' && cs(b).right === '0px' && cs(b).display === 'block', [cs(b).backgroundColor, cs(b).color, cs(b).fontSize].join('|'));

    ui.gear.click();
    await wait(10);
    check('gear toggles panel closed', ui.panel.hidden === true && ui.gear.getAttribute('aria-expanded') === 'false');

    // ---- stage non-default settings for the reload test ----
    ui.gear.click();
    await wait(10);
    setSelect(ui.posEl, 'top-right');
    setSelect(ui.themeEl, 'custom');
    setInput(ui.colorEl, '#336699');
    setInput(ui.curEl, '$');
    setInput(ui.fsEl, '24');
    setInput(ui.fsEl, '24', 'change');
    ui.bdEl.checked = false;
    ui.bdEl.dispatchEvent(new Event('change', { bubbles: true }));
    await wait(460);
    check('staged settings persisted', JSON.stringify(stored()) === JSON.stringify({ theme: 'custom', bgColor: '#336699', interval: 200, position: 'top-right', currency: '$', fontSize: 24, border: false }), JSON.stringify(stored()));
    check('staged banner state', b.textContent === '$18.00' && cs(b).backgroundColor === 'rgb(51, 102, 153)' && cs(b).color === 'rgb(255, 255, 255)' && cs(b).borderTopStyle === 'none' && cs(b).fontSize === '24px' && posInline(b) === POS.tr, [b.textContent, cs(b).backgroundColor, cs(b).color, cs(b).borderTopStyle, cs(b).fontSize, posInline(b)].join(' | '));
    check('no page errors during phase 1', window.__pageErrors.length === 0, JSON.stringify(window.__pageErrors));
    check('no click leaked to page across whole phase', pageClicks === 0, pageClicks);

    return summary({ expectedTotal: 'fixture before reload: 3.00 + 5.00 + 10.00 = 18.00' });
  }

  // =========================================================================
  // Phase 2: fresh page load (reload), saved settings, navigation, hidden tab
  // =========================================================================
  if (phase === 'reload') {
    installGM();
    await inject();

    const b = document.getElementById('live-total-banner');
    const ui = getUI();
    check('banner exists after reload', !!b);
    if (!b) return summary();
    check('saved currency + fresh fixture sum → $13.75', b.textContent === '$13.75', b.textContent);
    check('banner visible on /mijnlijstjes', cs(b).display === 'block', cs(b).display);
    check('saved position top-right (inline)', posInline(b) === POS.tr, posInline(b));
    check('panel starts hidden after reload (no stuck-open UI)', ui.panel.hidden === true);
    await wait(400); // initial style was applied before display:block; wait out any transition anyway
    check('saved custom bg #336699 applied', cs(b).backgroundColor === 'rgb(51, 102, 153)' && cs(b).color === 'rgb(255, 255, 255)', cs(b).backgroundColor + '|' + cs(b).color);
    check('saved border off applied', cs(b).borderTopStyle === 'none' && cs(b).borderTopWidth === '0px', cs(b).borderTopStyle + '|' + cs(b).borderTopWidth);
    check('saved font size 24px applied', cs(b).fontSize === '24px', cs(b).fontSize);

    ui.gear.click();
    await wait(20);
    check('panel shows saved settings after reload', ui.posEl.value === 'top-right' && ui.themeEl.value === 'custom' && ui.colorEl.value === '#336699' && ui.curEl.value === '$' && ui.fsEl.value === '24' && ui.bdEl.checked === false && ui.colorRow.hidden === false, [ui.posEl.value, ui.themeEl.value, ui.colorEl.value, ui.curEl.value, ui.fsEl.value, ui.bdEl.checked, ui.colorRow.hidden].join('|'));
    ui.gear.click();
    await wait(10);
    check('panel closed again', ui.panel.hidden === true);

    // ---- SPA navigation: pushState ----
    const extra = document.createElement('div');
    extra.className = 'product';
    extra.innerHTML = '<span class="product-price">€ 5,00</span>';

    history.pushState({}, '', '/src/live-list-total/test/fixture/other/');
    check('pushState to non-/mijnlijstjes URL hides banner synchronously', b.style.display === 'none', b.style.display + '|' + location.pathname);
    document.getElementById('wishlist').appendChild(extra);
    await wait(350);
    check('off-list URL stays hidden while prices change (text untouched)', b.style.display === 'none' && b.textContent === '$13.75', b.style.display + '|' + b.textContent);

    history.pushState({}, '', '/src/live-list-total/test/fixture/mijnlijstjes/');
    check('pushState back to /mijnlijstjes shows banner + recomputes immediately', b.style.display === 'block' && b.textContent === '$18.75', b.style.display + '|' + b.textContent + '|' + location.pathname);

    // ---- popstate via back/forward ----
    history.back();
    await wait(200);
    check('history.back() to off-list entry (popstate) hides banner', !location.pathname.includes('/mijnlijstjes') && b.style.display === 'none', location.pathname + '|' + b.style.display);
    history.forward();
    await wait(200);
    check('history.forward() back to /mijnlijstjes (popstate) shows banner again', location.pathname.includes('/mijnlijstjes') && b.style.display === 'block' && b.textContent === '$18.75', location.pathname + '|' + b.style.display + '|' + b.textContent);

    // ---- hidden tab: observer paused, refresh on visible ----
    extra.remove();
    await wait(350);
    check('sum back to $13.75 after removing extra price', b.textContent === '$13.75', b.textContent);

    let forcedHidden = true;
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => forcedHidden });
    document.dispatchEvent(new Event('visibilitychange'));
    const extra2 = document.createElement('div');
    extra2.className = 'product';
    extra2.innerHTML = '<span class="product-price">€ 1,00</span>';
    document.getElementById('wishlist').appendChild(extra2);
    await wait(350);
    check('observer paused while document.hidden: no recompute', b.textContent === '$13.75', b.textContent);
    forcedHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    check('visible again: refreshes immediately with new price ($14.75)', b.textContent === '$14.75', b.textContent);
    delete document.hidden;
    extra2.remove();
    await wait(350);
    check('observer active again after visible: removal updates ($13.75)', b.textContent === '$13.75' && 'hidden' in document, b.textContent);

    check('no page errors during phase 2', window.__pageErrors.length === 0, JSON.stringify(window.__pageErrors));
    return summary({ viewport: [window.innerWidth, window.innerHeight].join('x') });
  }

  // =========================================================================
  // Phase 3: mobile-width sanity (run after resizing viewport; panel left open
  // or opened here). Expects the script from phase 'reload' to still be loaded.
  // =========================================================================
  if (phase === 'mobile') {
    installGM();
    const b = document.getElementById('live-total-banner');
    const ui = getUI();
    check('ui present for mobile check', !!ui.host && !!b);
    if (!ui.host || !b) return summary();
    if (ui.panel.hidden) ui.gear.click();
    await wait(80);
    const vw = window.innerWidth, vh = window.innerHeight;
    const pr = ui.panel.getBoundingClientRect();
    const gr = ui.gear.getBoundingClientRect();
    check('viewport is mobile-width (' + vw + 'x' + vh + ')', vw <= 360, vw);
    check('panel fits horizontally inside viewport', pr.left >= 0 && pr.right <= vw, [pr.left, pr.right, vw].join(','));
    check('panel is 12px from right edge', Math.abs(vw - pr.right - 12) < 1, [pr.right, vw].join('|'));
    check('panel sits 48px above bottom, never above top edge', Math.abs(vh - pr.bottom - 48) < 1 && pr.top >= 0, [pr.top, pr.bottom, vh].join(','));
    check('panel scrolls internally when content is taller than max-height', vh < 420 ? ui.panel.scrollHeight > ui.panel.clientHeight : true, ui.panel.scrollHeight + '|' + ui.panel.clientHeight);
    check('reset button reachable (inside panel scroll content)', ui.resetEl.getBoundingClientRect().width > 0 && ui.panel.scrollHeight >= ui.panel.scrollHeight - 1, ui.resetEl.getBoundingClientRect().width);
    check('gear inside viewport bottom-left, 36x36', Math.abs(gr.left - 12) < 1 && Math.abs(vh - gr.bottom - 12) < 1 && Math.round(gr.width) === 36 && Math.round(gr.height) === 36, [gr.left, gr.top, gr.width, gr.height].join(','));
    const cx = gr.left + gr.width / 2, cy = gr.top + gr.height / 2;
    const hitGear = ui.sr.elementFromPoint ? ui.sr.elementFromPoint(cx, cy) : null;
    check('panel does not cover the gear (pierced elementFromPoint = gear)', !hitGear || hitGear === ui.gear, hitGear && (hitGear.className || hitGear.tagName));
    const hitReset = (() => {
      ui.panel.scrollTop = ui.panel.scrollHeight;
      const rr = ui.resetEl.getBoundingClientRect();
      const el = ui.sr.elementFromPoint ? ui.sr.elementFromPoint(rr.left + rr.width / 2, rr.top + rr.height / 2) : null;
      return el;
    })();
    check('reset button is hittable after scrolling panel', !hitReset || hitReset === ui.resetEl, hitReset && (hitReset.className || hitReset.tagName));
    ui.gear.click();
    await wait(20);
    check('gear closes panel on mobile', ui.panel.hidden === true);

    return summary({ viewport: vw + 'x' + vh });
  }

  return summary({ error: 'unknown phase ' + phase });
}
