# uitval — port notes

Port of Firefox extension **uitval 1.1** (`{b9fb75dc-a2a3-44ed-a39e-7d61a91d43e5}.xpi`) to a single-file Safari Userscripts script.

## Files

- `src/uitval/original/` — read-only XPI extract: `manifest.json`, `background.js`, `uitval.js`, `zermelo.png`
- `src/uitval/src/index.js` — userscript source
- `dist/uitval.user.js` — install copy (byte-identical to `src/index.js`; open the Userscripts popup to pick it up)
- `src/uitval/test/uitval.test.mjs` — dependency-free Node test (vm + fake DOM/GM mocks; not shipped)

## What the original does

- `manifest.json`: MV2, name `uitval`, version `1.1`, description `laat alles uitvallen`, `browser_action` "Uitval activeren", permissions `activeTab`, `storage`, `*://*.zportal.nl/app/*`.
- `background.js`: on toolbar-icon click, if tab URL matches `^https?://.*\.zportal\.nl/app/.*$`, injects `uitval.js` into the tab (once; no toggle, no persistence despite the `storage` permission).
- `uitval.js`: every 500 ms, sets
  - every `.appointmentItem` → `className = "appointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable"`
  - every `.compactAppointmentItem` → `className = "compactAppointmentItem enrolledMandatory cancelled free lesson scheduleInfoAvailable"`

The target class strings in the userscript (`BIG` / `SMALL`) are copied verbatim from `original/uitval.js`.

## Userscript implementation

Header: `@name uitval`, `@namespace local.maaren.userscripts`, `@version 0.2.0`, `@match *://*.zportal.nl/app/*`, `@run-at document-idle`, `@inject-into auto`, `@grant GM.getValue`, `@grant GM.setValue`, `@noframes`. With `@grant GM.*` present, Userscripts resolves `@inject-into auto` to the `content` context, where `GM.getValue`/`GM.setValue` are available (confirmed against Userscripts docs). Only listed-in-plan GM APIs are used; no `chrome.*`, `browser.*`, `GM_registerMenuCommand`, `GM_notification`, etc.

Key choices / deviations from the original (all intentional, per plan §2):

- **Runs automatically** on matching pages instead of requiring a toolbar click.
- **Polling replaced by observation**: initial `apply()` + `MutationObserver` on `document.documentElement` (`childList`, `subtree`, `attributes`, `attributeFilter: ['class']`), debounced 150 ms. `apply()` skips elements whose `className` already equals the target, so self-triggered class mutations stop after one no-op follow-up check (no loop). No interval timers at all.
- **Hidden tabs**: `schedule()` does nothing while `document.hidden`; a `visibilitychange` listener calls `apply()` when the tab becomes visible again.
- **SPA navigation**: switching weeks or views changes the DOM, which the observer sees. Version 0.1.0 also wrapped `history.pushState`, but a script in the `content` context never sees calls made by the page, so that is gone.
- **Toggle `Alt+Shift+U`**: flips `enabled`, persists it with `GM.setValue('uitval.enabled', enabled)`, applies immediately when re-enabled, and cancels any pending debounce timer when disabled. Default is enabled. `e.preventDefault()` is called on the matching keydown so macOS does not type a dead-key character into a focused field; auto-repeat (`e.repeat`) and other key combos are ignored. State is restored on load via `GM.getValue('uitval.enabled', true)`.
- **Toggling off shows the real timetable at once** (since 0.2.0). The class list of each appointment is remembered when it is first overwritten and put back. A short message says which of the two you are looking at.
- **Disabled state**: when disabled, mutations are ignored and no timer is created; the observer stays connected so re-enabling is instant. Toggling on calls `apply()` synchronously before the storage write finishes.
- **`@noframes`** matches the original `tabs.executeScript` default (top frame only).
- Storage/API failures are caught and logged with `console.warn`; the script still runs (defaults to enabled) if `GM.getValue` rejects.
- `window.__uitvalLoaded` guard prevents duplicate initialisation if injected twice in the same world.

## Checked

- `npm run test:tier1` (logic with a stand-in DOM) and `npm run test:suite -- tier1` (WebKit and Chromium, small copy of the timetable page).
- On Zermelo's live front end 26.12.1, 2026-12-26, with a made-up pupil and timetable (every request to the server was answered by the
  test). The app still sets the same class names one by one: `enrolledMandatory`, `cancelled`, `free`, `lesson` and
  `scheduleInfoAvailable`. A really cancelled lesson has `enrolledMandatory cancelled free lesson`, so `BIG` and `SMALL` still fit.
  Every lesson got the same pink as the cancelled one, in day view and in week view; switching off and on worked; one DOM change in
  four idle seconds.
- Not yet with a real school account in Safari: `ACCEPTANCE-TIER1.md`.

## Risks

- **URL scope**: `@match *://*.zportal.nl/app/*` mirrors the original regex `/app/.*`; a URL ending in exactly `/app` does not match. Zermelo uses `/app/`.
- While the script is on, a selected lesson loses its highlight, like with the extension: the class list is replaced as a whole.
