# GlazenBol port notes

Port of the Firefox extension GlazenBol 0.1.4 (`glazenbol@glazenbol.dev.xpi`) to one userscript, `dist/glazenbol.user.js`.
Upstream: <https://github.com/Aron220/GlazenBol>. Neither the XPI nor the repository has a licence, so this is for personal use.

## What changed

`src/` mirrors `original/src/`. Files not listed here are byte-identical to the original.

| File | Change |
|---|---|
| `index.js` | New entry point: site fixes, theme, panel. Replaces the two manifest entries and `loader.js`. |
| `content/utils/storage.js` | `chrome.storage.sync` → GM storage, keys prefixed `glazenbol.`. Same `storageGet` / `storageSet` / `loadStorageValue`. |
| `content/theme.js`, `content/siteFixes.js` | CSS is bundled instead of loaded from an extension URL. |
| `content/main.js`, `content/ui/{panel,floatingButton,welcomeOverlay}.js` | Icons and `panel.css` are bundled. The version comes from `shared/constants.js`, there is no manifest. |
| `content/utils/dom.js` | `injectStylesheet` removed, unused now. |
| `content/utils/domWatcher.js`, `content/utils/hiddenStats.js`, `content/emptyPageMonitor.js`, `content/main.js` | Observers stop while the tab is hidden and do one catch-up scan when it becomes visible. |

Dropped: `background/index.js` (only logged "installed") and `content/loader.js`.

There was no runtime messaging to replace. All `runtime` calls were `getURL`, `getManifest` and `onInstalled`.

## Parity

Everything works as in the extension: the five filters, seller and brand blocking, "Alles behalve…", default sorting, counts,
panel and bubble, welcome overlay, empty-page toast, dark mode (also live in other bol.com tabs).

Lost: settings do not sync between devices.

Unchanged limitation of the original: every tab keeps its own copy of the block lists and saves the whole list. Block something
in tab A, then in tab B that was already open, and A's entry is gone.

## Checked

- `tests/glazenbol.test.mjs`: 12 behaviour tests in WebKit 27.2 (isolated world, stand-in GM API).
- The same file loads the original extension in Chromium and compares it with the port: hidden elements, block buttons, "Alles
  behalve…" rows, panel figures and sort value are equal on both fixtures and on a snapshot of a live search page
  (`tests/.artifacts/bol-search.html`, not in git; the test is skipped when it is missing).
- Live search page in Chromium on 2026-12-25: 8 products hidden, 49 block buttons, 6 "Alles behalve…" rows. After loading, 10 s
  of idling cost 0.18 % script time.

Not checked: a real Safari, the logged-in "Voor jou" feed (bol.com refuses headless browsers there) and real page-to-page
navigation. See `tests/manual-checklists.md`.
