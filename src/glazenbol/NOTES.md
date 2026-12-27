# GlazenBol port notes

Port of the Firefox extension GlazenBol 0.1.4 (`glazenbol@glazenbol.dev.xpi`) to one userscript, `dist/glazenbol.user.js`.
Upstream: <https://github.com/Aron220/GlazenBol>. Neither the XPI nor the repository has a licence; the port is published with the author's permission.

## What changed

`src/` mirrors `original/src/`. Files not listed here are byte-identical to the original.

| File | Change |
|---|---|
| `index.js` | New entry point: site fixes, theme, panel. Replaces the two manifest entries and `loader.js`. |
| `content/utils/storage.js` | `chrome.storage.sync` → GM storage, keys prefixed `glazenbol.`. Same `storageGet` / `storageSet` / `loadStorageValue`. |
| `content/theme.js`, `content/siteFixes.js` | CSS is bundled instead of loaded from an extension URL. |
| `content/main.js`, `content/ui/{panel,floatingButton,welcomeOverlay}.js` | Icons and `panel.css` are bundled. The version comes from `shared/constants.js`, there is no manifest. |
| `content/utils/dom.js` | `injectStylesheet` removed, unused now. |
| `content/state/*.js`, `content/main.js`, `content/ui/panel.js` | A change in one tab reaches the switches, block lists and dark mode switch in the others. |
| `content/utils/domWatcher.js`, `content/utils/hiddenStats.js`, `content/emptyPageMonitor.js`, `content/main.js` | Observers stop while the tab is hidden and do one catch-up scan when it becomes visible. |

Dropped: `background/index.js` (only logged "installed") and `content/loader.js`.

There was no runtime messaging to replace. All `runtime` calls were `getURL`, `getManifest` and `onInstalled`.

## Parity

Everything works as in the extension: the five filters, seller and brand blocking, "Alles behalve…", default sorting, counts,
panel and bubble, welcome overlay, empty-page toast, dark mode (also live in other bol.com tabs).

Lost: settings do not sync between devices.

Fixed on 2026-12-26: in the extension every tab keeps its own copy of the switches and block lists and saves all of it. Block
something in tab A, then in tab B that was already open, and A's entry is gone. Here the tabs follow each other, and opening a
page no longer writes the lists back.

Unchanged limitation of the original: blocking by seller or brand does nothing on the homepage.

## Checked

- `tests/glazenbol.test.mjs`: 16 behaviour tests in WebKit 27.2 (isolated world, stand-in GM API), including going from the
  homepage to a search and a product without a reload.
- The same file loads the original extension in Chromium and compares it with the port: hidden elements, block buttons, "Alles
  behalve…" rows, panel figures and sort value are equal on both fixtures, with a blocked seller and brand on a search,
  category and homepage address, and on a snapshot of a live search page
  (`tests/.artifacts/bol-search.html`, not in git; the test is skipped when it is missing).
- Live search page in Chromium on 2026-12-25: 8 products hidden, 49 block buttons, 6 "Alles behalve…" rows. After loading, 10 s
  of idling cost 0.18 % script time.
- The same page left alone for 5 minutes on 2026-12-26: memory flat, 1.5 MB more than without the script, no measurable extra
  script time. The script compiles in 2 ms (WebKit). A live category page also loaded without errors from the script, with 6
  elements hidden.

Not checked: a real Safari, the real homepage and its "Voor jou" feed (bol.com refuses headless browsers there) and bol.com's own
page-to-page navigation. See `tests/manual-checklists.md`.
