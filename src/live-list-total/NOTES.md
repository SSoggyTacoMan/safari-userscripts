# Live List Total — port notes

Port of Firefox extension **Live List Total 2.3.0** (`{1bff8652-949b-4092-b703-1876cbf23e81}.xpi`) to a single-file Safari Userscripts script.

## Files

- `src/live-list-total/original/` — read-only XPI extract
- `src/live-list-total/src/index.js` — userscript source
- `dist/live-list-total.user.js` — install copy (byte-identical to `src/index.js`)
- `src/live-list-total/test/live-list-total.test.mjs` — pure-logic + metadata tests
- `src/live-list-total/test/fixture/mijnlijstjes/index.html` — local markup fixture
- `tests/tier1-live-list-total.test.mjs` — the acceptance checks in WebKit and Chromium
- `src/live-list-total/test/browser-e2e.js` — older Chromium helper, not part of any test run

Userscripts folder copy:

`~/Library/Containers/com.userscripts.macos.Userscripts-Extension/Data/Documents/scripts/live-list-total.user.js`

## What the port does

On `verlanglijst.online/mijnlijstjes*` (the script itself runs on the whole site, see below):

- Fixed `#live-total-banner` showing the live sum of `span.product-price` values.
- Defaults from original `content.js`: dark theme, `€ `, font 14, border on, bottom-right-fixed, 200 ms debounce.
- Price parse is the original (strip non-numeric chars, first comma → decimal point, `parseFloat || 0`), except for thousands, see below.
- Settings live in GM storage under `llt.settings`.
- In-page gear + panel replaces the toolbar popup: position, theme, custom colour (`<input type="color">`), currency, font size 10–50, border, reset.
- Banner and gear are hidden until settings load, and on every other page of the site.

## Deviations from the original

- `chrome.storage` → `GM.getValue` / `GM.setValue`.
- Popup + canvas colour wheel → in-page panel + native colour input.
- Observer also watches `characterData` so price text edits update the total (original only watched childList/subtree).
- Banner text is written only when it changed, to avoid a self-triggering observer loop.
- Observer pauses while `document.hidden`.
- Currency field `maxlength="3"` matches the original popup. Default `'€ '` is 2 characters, so it is not truncated.

## Fixed 2026-12-25 and 2026-12-26

- **Prices from 1,000 up.** The site prints `€ 1.234,56`. The original reads that as 1.234, so a € 1,234.56 wish counted as € 1.23.
  A dot or comma in front of exactly three digits is now a thousands separator.
- **Nothing after clicking through.** The site is one Angular app. Coming from the homepage, the lists open without a page load, and
  Userscripts (like Firefox) only looks at the address when a page loads. The script now matches the whole site and shows itself on
  the lists only. The extension has the same flaw.
- **Bottom Left** put the banner under the gear. It now starts at `left: 56px`, beside it. The extension had no gear and used 10px.
- **Escape** did not close the panel: Safari gives a clicked button no focus, so the key went to the page. A click outside closes it too.
- **Other tabs** take over changed settings when you go to them. The extension did that through `storage.onChanged`.

The total still prints with a dot (`€ 1248.05`), like the extension.

## Checked

- `npm run test:tier1` (logic) and `npm run test:suite -- tier1` (browsers).
- On the live site, 2026-12-26: its own front end with a made-up account and wishes of € 12,50, € 1.234,56 and € 0,99, opened from the
  homepage. Banner `€ 1248.05`, hidden on the homepage and the help page. Not yet in Safari itself: `ACCEPTANCE-TIER1.md`.
