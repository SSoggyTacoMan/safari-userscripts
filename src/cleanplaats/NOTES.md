# Cleanplaats port notes

Port of the Firefox extension Cleanplaats 3.0.4 (`cleanplaats@cleanplaats.dev.xpi`) to `dist/cleanplaats.user.js`.
Upstream: <https://github.com/Aron220/Cleanplaats>, **MPL-2.0** (`LICENSE` in this folder). The modified files stay MPL-2.0 and
their source is in `src/`. DOMPurify 3.2.5 is Apache-2.0 / MPL-2.0.

## How it is built

The content scripts share globals, so they are not bundled as modules. `parts.mjs` concatenates them in manifest order into one
function scope: the shim, both stylesheets and the page bridge first, `theme-init.js` at once, and everything that ran at
`document_end` after the DOM is ready. The files are copied as they are; `diff -r original src` shows every change.

## What changed

| File | Change |
|---|---|
| `shim/index.js` | New. Provides `browserAPI` (`storage.local`, `storage.onChanged`, `runtime.sendMessage`/`getURL`/`getManifest`) on GM storage, inline icons, and the answers the background gave. |
| `shim/seller-ads.js` | New. `background/seller-ads.js` in the page: same IndexedDB store and messages. The lease moved into the database so two tabs cannot both take it. The data is per site (marktplaats, 2dehands, 2ememain). |
| `shim/listing-url.js` | New. `getModifiedUrlIfNeeded` from `background/url-rules.js` (results per page and default sorting in the URL hash), run at load and after in-page navigation. |
| `content/shared.js` | `browserAPI` comes from the shim. |
| `theme-init.js` | Same, and its sorting rewrite is replaced by `listing-url.js`. |
| `content/search-bridge.js` | Also sets the chosen number of results on the site's own search requests (fetch and XHR). This replaces the `declarativeNetRequest` redirect rule. |
| `content/storage.js` | Mirrors the results-per-page setting to `localStorage` so it is known before storage loads. |
| `content/alerts.js` | Consent texts no longer mention Firefox; pressing the consent button continues at once. |
| `content/ui.js` | The "leave a review" link is removed: it pointed to the store listing of the extension. |

Dropped: `background/*`, `pages/data-consent.*`, and the keep-alive wake-ups (they become no-ops).

## Parity

Works as in the extension: all filters (top ads, Dagtoppers, business ads, stickers, reserved, bids, sellers, words,
categories, single listings; in the list, the photo grid and the homepage feed), the panel, onboarding and update notes, dark mode, results per page, default
sorting, settings export/import, seller verification, and the search alerts panel (Cleanplaats server, after consent).

Lost:

- **Network blocking.** The extension cancelled ad and tracker requests (Google Tag Manager, DoubleClick, Datadog, ...). A
  userscript cannot; the ads are only hidden. uBlock Origin Lite covers most of it.
- The cached ads of blocked sellers are in the site's own IndexedDB, so the site's scripts could read which sellers you
  blocked. The extension kept them in its own storage.
- Alerts consent is stored by the script instead of Firefox's data-collection permission.
- Settings sync between tabs of the same site at once, between sites (marktplaats ↔ 2dehands) when a tab becomes visible.
- Userscripts injects asynchronously. If the site asked for its results before the script was there, that one answer is missed:
  the page can show 30 results instead of 50 or 100, and filters that need the answer (categories, bids, and everything in
  the photo grid) skip those ads until the next search or page.

The search alerts call `api.cleanplaats.com` with plain `fetch`; its preflight accepted `https://www.marktplaats.nl` on
2026-12-26.

## Checked

`tests/cleanplaats.test.mjs`:

- In Chromium the port and the original extension hide exactly the same cards on the fixture (default settings; blocked
  seller, word and reserved; blocked description word) and on snapshots of live search pages of marktplaats.nl, 2dehands.be
  and 2ememain.be (in `tests/.artifacts/`, not in git).
- The same comparison on a small mock site (`tests/fixtures/cleanplaats/mock.mjs`) for the filters that need the site's own
  answers: photo grid, categories, bids, blocked sellers in the homepage feed, the button on a feed card, the seller check on
  an ad page, and a price range of 0. Port and original also ask the site for exactly the same things.
- In WebKit: the same mock site, filters and switches, seller and word blocks, export/import, results per page including the
  site's requests, sorting after in-page navigation, dark mode including frames, no request to `api.cleanplaats.com` before
  consent, two-tab sync, the seller ad store, and no DOM churn once settled.
- The URL rewrite is compared case by case with the original background code.

Live marktplaats.nl in Chromium on 2026-12-25: search, page 2 and homepage without errors from the script; 0.7 % script time
while idle. A search page left alone for 5 minutes on 2026-12-26: memory flat, 17 MB more than without the script; 0.44 % script
time against 0.40 % without it. The script compiles in 9 ms (WebKit). On the same day a category page, a 2dehands.be and a
2ememain.be search and the 2dehands.be homepage also loaded without errors from the script.

Not checked: a real Safari, a signed-in account, the alerts service with a real account.
