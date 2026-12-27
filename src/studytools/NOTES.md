# StudyTools port notes

Port of Study Tools 3.16.3 (`studytools@qkeleq10.dev.xpi`) by Quinten Althues to `dist/studytools.user.js`.
Upstream: <https://github.com/QkeleQ10/Study-Tools>. AGPL-3.0 there; the XPI has no licence file.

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
The CSS files are applied as one constructed stylesheet, except `shadow-elements.css`: it only recolours Magister's own calendar,
absence and learning material pages, so `style.js` applies it together with the rest of Magister's look.
`diff -r original/src/scripts src/scripts` shows every change:

| File | Change |
|---|---|
| `api.js` | Waits for the token before using it. The 200 ms retry loop, which never ends when signed out, backs off to 60 s. |
| `util.js` | Language data from the bundle; keeps the storage promise so page scripts start after it; repeating timers skip hidden tabs; `runModule()` starts each part, see below. |
| `main.js` | Removed the call to `handleSpecialDecoration`, which does not exist (it crashed the birthday greeting), and the 1-in-2000 easter egg that replaced the current view with a third-party game site. |
| `style.js` | Applies on DOM ready even when that has already passed; removed a document-wide `MutationObserver` that did nothing; leaves Magister's own look alone when `module-style` is off, including the experimental menu and the holiday decorations. |
| `grades/grades.js` | The introduction no longer throws when you leave the page within 200 ms. |
| `login.js` | The footer link no longer reloads the page before its dialog can be read. |
| `books.js`, `main.js`, `studyguide.js`, `style.js` | `popstate()` renamed per file, since they now share one scope. |
| `books.js` | Stops when the page has no list of books, instead of failing. |
| `theme-store.js` | Dropped. |

### Parts and their switches

In the extension every file runs in its own script slot. Here they share one function, so each part is started through
`runModule(name, start)`: an error is logged as `[StudyTools] <name> failed` and the other parts carry on. If the settings cannot
be read, the defaults are used.

Every part has a switch: Start page, grades, study guides, login and hotkeys through the extension's own settings, the rest under
"Onderdelen" (`shim/modules.js`): Magister's own look, renaming books, Wrapped, and the author's announcements.

### Settings

The settings dialog is generated from the extension's own list, so it has every setting the popup had. What the scripts read
beyond that list is set on the page itself or is a leftover without any control in 3.16.3 either:

| Key | Set by |
|---|---|
| `widget-<id>-<option>`, `widget-<id>-display`, `start-widget-order` | "Widgets bewerken" on the Start page |
| `start-teacher-names` | "Docentennamen aanpassen" on the Start page |
| `sg-override-subjects`, `sg-override-periods`, `sg-hidden-studyguides` | the study guide itself |
| `books` | the pencil next to a book |
| `cs`, `insuf-red` | nothing: leftovers from older versions |

## Network

The same requests as the extension: Magister and `calendar.magister.net`; announcements, easter-egg texts and seasonal art from
the author's `raw.githubusercontent.com` repository; images of a theme preset if you pick one; a few easter-egg images and a
sound from other hosts. Nothing is sent to anyone else and there is no telemetry.

Magister sends no Content-Security-Policy (checked on a school's public sign-in and app page on 2026-12-26), so the `<style>`
elements of `style.js` and the page hook are not blocked.

`calendar.magister.net` (electives) is another origin. Its preflight accepted a school origin with the `Authorization` and
`X-Request-Source` headers on 2026-12-26 (tried without signing in), so plain `fetch` should work there.

## Parity

Works: themes, colours, wallpapers, decorations, custom CSS, Start page with schedule and widgets, grade overview, calculator,
statistics and backup, study guides, menu shortcuts and hotkeys, login autofill and Microsoft account picking.

Does nothing any more, in the extension either: renaming books. Magister's "Leermiddelen" page is a new web component
(`lm-learning-materials-root`), and the script looks for the table that was there before.

Lost: the toolbar popup (now "Study Tools" in Magister's left bar) with its theme preview pictures and list of saved themes,
settings sync through the browser account, and Polish and Russian (the popup never offered them).

Settings can come along from Firefox. In the extension's popup, Over → "Voorkeuren kopiëren/plakken", copy the text, save it as a
`.json` file and open that with "Importeren" in the settings here. Names you gave books, teachers and study guides are not
settings and stay behind. A theme can also be moved on its own: Thema → Opgeslagen → export there, "Themabestand" here.

The study-tools.nl theme store is not ported because it is gone: the domain no longer exists (NXDOMAIN on 2026-12-26).

## Checked

`tests/studytools.test.mjs`, against a mock Magister in `tests/fixtures/studytools/`:

- One tour through every feature runs in WebKit on the port, and in Chromium on the port and the original extension, where
  everything on screen has to read the same: Start page, widget editor, hiding a widget, menu names, shortcut, hotkey, grade
  overview, calculator, statistics, backup file and importing it again, study guide with a section and its files, renaming a
  book, the colours of the absence page and the message frame, and no duplicates after going back and forth. The same goes for
  Wrapped, with the date moved to June.
- WebKit only: both token sources, the token not stored, settings applying live and surviving a reload, the switches, a
  failing part leaving the others working, login autofill and pause after logout, Microsoft account picking.

Idle measurement on the mock (Chromium): 0.0 % script time on the Start page, grades and other pages. The Start page left alone for
10 minutes on 2026-12-26: memory flat at 6 MB (0.6 MB without the script), 0.08 % script time. The script compiles in 8 ms (WebKit).

On 2026-12-26 also on Magister's real front end 6.4.51: the public files of one school, with a made-up pupil. The test answered every
call to the server, so nothing reached the school. Twelve pages were opened in WebKit, and in Chromium next to the original
extension: same menu, texts and elements on all twelve, except for the "Study Tools" button the port adds. Logbooks and messages
open in their frames. `MAGISTER_HOST=<school>.magister.net npm run test:live` repeats the main part of this.

**Not checked: a real account.** The answers follow the shapes the code reads, not real responses. Try it read-only in a separate
Safari profile first and keep the Firefox extension until then; see `tests/manual-checklists.md`.
