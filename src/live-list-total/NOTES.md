# Live List Total — port notes

Port of Firefox extension **Live List Total 2.3.0** (`{1bff8652-949b-4092-b703-1876cbf23e81}.xpi`) to a single-file Safari Userscripts script.

## Files

- `src/live-list-total/original/` — read-only XPI extract
- `src/live-list-total/src/index.js` — userscript source
- `dist/live-list-total.user.js` — install copy (byte-identical to `src/index.js`)
- `src/live-list-total/test/live-list-total.test.mjs` — pure-logic + metadata tests
- `src/live-list-total/test/fixture/mijnlijstjes/index.html` — local markup fixture
- `src/live-list-total/test/browser-e2e.js` — fixture e2e helper used by the previous agent (Chromium, not Safari)

Userscripts folder copy:

`~/Library/Containers/com.userscripts.macos.Userscripts-Extension/Data/Documents/scripts/live-list-total.user.js`

## What the port does

On `verlanglijst.online/mijnlijstjes*`:

- Fixed `#live-total-banner` showing the live sum of `span.product-price` values.
- Defaults from original `content.js`: dark theme, `€ `, font 14, border on, bottom-right-fixed, 200 ms debounce.
- Price parse is the original: strip non-numeric chars, first comma → decimal point, `parseFloat || 0`.
- Settings live in GM storage under `llt.settings`.
- In-page gear + panel replaces the toolbar popup: position, theme, custom colour (`<input type="color">`), currency, font size 10–50, border, reset.
- Banner is hidden until settings load, and hidden when the URL does not include `/mijnlijstjes`.

## Deviations from the original

- `chrome.storage` → `GM.getValue` / `GM.setValue`.
- Popup + canvas colour wheel → in-page panel + native colour input.
- Observer also watches `characterData` so price text edits update the total (original only watched childList/subtree).
- Banner text is written only when it changed, to avoid a self-triggering observer loop.
- Observer pauses while `document.hidden`.
- Currency field `maxlength="3"` matches the original popup. Default `'€ '` is 2 characters, so it is not truncated.

## Verified locally (2026-12-22)

- `node --check src/live-list-total/src/index.js` — OK
- `node --check dist/live-list-total.user.js` — OK
- `node --test src/live-list-total/test/live-list-total.test.mjs` — 8/8 passing
- Previous Chromium fixture pass: `€ 1,50` + `€ 2,25` + `€ 10,00` → banner `€ 13.75`, settings panel usable at mobile width.
- Installed copy in the Userscripts folder is byte-identical to `dist/live-list-total.user.js`

## Known defect (found 2026-12-25 by reading the CSS; not yet seen in Safari)

- Position **Bottom Left**: the gear (`left: 12px; bottom: 12px`, 36×36, z-index 10001) sits on top of the banner (`left: 10px; bottom: 10px`, z-index 10000) and covers the start of the total. Text begins about 27px from the left edge, the gear reaches 48px. The local tests and `browser-e2e.js` do not check for overlap.
- Possible fix, not applied: when `position === 'bottom-left'`, offset the banner above the gear (`bottom: 56px`).

## Still needs a live Safari test

1. Open the Userscripts popup, enable **Live List Total**, allow on `verlanglijst.online`.
2. Open a real `/mijnlijstjes` page and confirm the banner total matches the listed prices.
3. Add / remove / edit a price → banner updates within ~200 ms; banner does not count itself.
4. Gear panel: each position, dark/light/custom colour, font 10 and 50, border off.
5. Reload → settings persist; Reset restores defaults.
6. Navigate away from `/mijnlijstjes` → banner hides; back → banner returns.
7. No console errors; idle CPU ≈ 0 %.
