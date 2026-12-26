# StudyTools port notes

Port of Study Tools 3.16.3 (`studytools@qkeleq10.dev.xpi`) by Quinten Althues to `dist/studytools.user.js`.
Upstream: <https://github.com/QkeleQ10/Study-Tools>. The XPI has no licence file: personal use only, do not redistribute.

## Recon: what the extension does outside the page scripts

| Where | Call | Purpose | In the port |
|---|---|---|---|
| `background.js` `webRequest.onBeforeSendHeaders` | reads `Authorization` and `/personen/<id>/` of Magister requests | the token and user ID every page script uses | `shim/auth.js` + `shim/auth-hook.page.js` |
| `background.js` `setDefaults` | writes default settings, drops obsolete keys | defaults | defaults are merged in when settings are read |
| `background.js` `popstateDetected` | keeps the service worker alive | nothing to do | dropped |
| `background.js` `openOptions` | opens the options tab | settings | in-page settings dialog |
| `background.js` `waitForRequestCompleted`, `uninstallSelf` | not used by 3.16.3 pages in Safari | | dropped |
| `onMessageExternal` `addPersonalTheme` | study-tools.nl theme store | a website cannot message a userscript | dropped with `theme-store.js` |
| `popup/` (Vue app) | settings | | `shim/settings-dialog.js`, built from the popup's own `settings.js` and `themePresets.js` |
| `util.js` `runtime.getURL` | loads language files | | nl, en, fr, de, sv, la are embedded |

### Sign-in token

Two sources, both from the signed-in page itself, kept in memory only and never written to storage:

1. A hook in the page's JavaScript world sees the `Authorization` header of Magister's own `fetch`/XHR calls, which is what the
   extension's `webRequest` listener saw.
2. Fallback for requests made before the userscript ran, or when the CSP blocks the hook: Magister's sign-in library keeps the
   token in `oidc.user:…` in the page's storage.

The user ID comes from the request URLs (hook or resource timing), otherwise from `api/account`, a call the extension makes
anyway.

## How it is built

`parts.mjs` concatenates the original content scripts in manifest order into one function, with the manifest's URL gating.
The CSS files are applied as one constructed stylesheet. `diff -r original/src/scripts src/scripts` shows every change:

| File | Change |
|---|---|
| `api.js` | Waits for the token before using it. The 200 ms retry loop, which never ends when signed out, backs off to 60 s. |
| `util.js` | Language data from the bundle; keeps the storage promise so page scripts start after it; repeating timers skip hidden tabs. |
| `main.js` | Removed the call to `handleSpecialDecoration`, which does not exist (it crashed the birthday greeting), and the 1-in-2000 easter egg that replaced the current view with a third-party game site. |
| `style.js` | Applies on DOM ready even when that has already passed; removed a document-wide `MutationObserver` that did nothing. |
| `login.js` | The footer link no longer reloads the page before its dialog can be read. |
| `books.js`, `main.js`, `studyguide.js`, `style.js` | `popstate()` renamed per file, since they now share one scope. |
| `theme-store.js` | Dropped. |

The original files run in separate script slots, so one failing at top level does not stop the next. Here they share one
function: a synchronous error at the top level of a page script would stop the later ones.

## Network

The same requests as the extension: Magister and `calendar.magister.net`; announcements, easter-egg texts and seasonal art from
the author's `raw.githubusercontent.com` repository; images of a theme preset if you pick one; a few easter-egg images and a
sound from other hosts. Nothing is sent to anyone else and there is no telemetry.

`calendar.magister.net` (electives) is another origin. Its preflight accepted a school origin with the `Authorization` and
`X-Request-Source` headers on 2026-12-26 (tried without signing in), so plain `fetch` should work there.

## Parity

Works: themes, colours, wallpapers, decorations, custom CSS, Start page with schedule and widgets, grade overview, calculator,
statistics and backup, study guides, book renaming, menu shortcuts and hotkeys, login autofill and Microsoft account picking.

Lost: the toolbar popup (now "Study Tools" in Magister's left bar), its theme preview pictures, `.sttheme` theme files and the
study-tools.nl theme store, settings sync through the browser account, and Polish and Russian (the popup never offered them).

## Checked

`tests/studytools.test.mjs`, against a mock Magister in `tests/fixtures/studytools/`:

- WebKit: Start page, both token sources, the token not stored, grades, study guides, books, settings applying live and
  surviving a reload, Start page off, login autofill and pause after logout, Microsoft account picking.
- Chromium: the Start page and the grade overview read the same as in the original extension.

Idle measurement on the mock (Chromium): 0.0 % script time on the Start page, grades and other pages.

**Not checked: the real Magister.** The mock follows the API shapes the code reads, not real responses. Try it read-only in a
separate Safari profile first and keep the Firefox extension until then; see `tests/manual-checklists.md`.
