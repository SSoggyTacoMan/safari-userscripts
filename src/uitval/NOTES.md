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

Header: `@name uitval`, `@namespace local.maaren.userscripts`, `@version 0.1.0`, `@match *://*.zportal.nl/app/*`, `@run-at document-idle`, `@inject-into auto`, `@grant GM.getValue`, `@grant GM.setValue`, `@noframes`. With `@grant GM.*` present, Userscripts resolves `@inject-into auto` to the `content` context, where `GM.getValue`/`GM.setValue` are available (confirmed against Userscripts docs). Only listed-in-plan GM APIs are used; no `chrome.*`, `browser.*`, `GM_registerMenuCommand`, `GM_notification`, etc.

Key choices / deviations from the original (all intentional, per plan §2):

- **Runs automatically** on matching pages instead of requiring a toolbar click.
- **Polling replaced by observation**: initial `apply()` + `MutationObserver` on `document.documentElement` (`childList`, `subtree`, `attributes`, `attributeFilter: ['class']`), debounced 150 ms. `apply()` skips elements whose `className` already equals the target, so self-triggered class mutations stop after one no-op follow-up check (no loop). No interval timers at all.
- **Hidden tabs**: `schedule()` does nothing while `document.hidden`; a `visibilitychange` listener calls `apply()` when the tab becomes visible again.
- **SPA navigation**: `popstate`, `hashchange`, and a `history.pushState` wrapper all call `schedule()`. In the `content` context the `pushState` wrapper only sees calls from the script's own world, so in practice DOM changes from the SPA are what trigger re-application (via the observer); the extra listeners are harmless belt-and-braces.
- **Toggle `Alt+Shift+U`**: flips `enabled`, persists it with `GM.setValue('uitval.enabled', enabled)`, applies immediately when re-enabled, and cancels any pending debounce timer when disabled. Default is enabled. `e.preventDefault()` is called on the matching keydown so macOS does not type a dead-key character into a focused field; auto-repeat (`e.repeat`) and other key combos are ignored. State is restored on load via `GM.getValue('uitval.enabled', true)`.
- **Toggling off does not revert** appointment elements that were already rewritten; it only stops further overwriting. The original classes are not recorded, and the site itself restores them on the next render (week/day switch, reload). Same semantics as the plan's reference implementation.
- **Disabled state**: when disabled, mutations are ignored and no timer is created; the observer stays connected so re-enabling is instant. Toggling on calls `apply()` synchronously before the storage write finishes.
- **`@noframes`** matches the original `tabs.executeScript` default (top frame only).
- Storage/API failures are caught and logged with `console.warn`; the script still runs (defaults to enabled) if `GM.getValue` rejects.
- `window.__uitvalLoaded` guard prevents duplicate initialisation if injected twice in the same world.

## Verified locally (2026-12-22)

- `unzip -oq "$PROFILE/extensions/{b9fb75dc-a2a3-44ed-a39e-7d61a91d43e5}.xpi" -d src/uitval/original -x '__MACOSX/*' 'META-INF/*'` — extracted; original `uitval.js` and `background.js` match the plan description.
- `node --check src/uitval/src/index.js` — OK.
- `node --check dist/uitval.user.js` — OK.
- `cmp src/uitval/src/index.js dist/uitval.user.js` — identical.
- `node --test src/uitval/test/uitval.test.mjs` — **7/7 passing**:
  1. metadata lines present and no forbidden tokens/APIs (`chrome.`, `browser.`, `GM_*` extras, `setInterval`, storage globals, network calls).
  2. initial pass rewrites `.appointmentItem` / `.compactAppointmentItem`, leaves already-correct elements and lookalike classes untouched, observer target/options correct, no storage write unless toggled.
  3. observer debounced to a single 150 ms timer for bursts; idempotent rewrite → exactly one follow-up check → stops; no self-trigger loop.
  4. no timers while `document.hidden`; `visibilitychange` back to visible applies immediately.
  5. `history.pushState`, `popstate`, `hashchange` each schedule a debounced apply.
  6. `Alt+Shift+U` toggles off/on, persists `uitval.enabled` (`false`/`true`), ignores wrong modifiers / other keys / key repeat, calls `preventDefault`, schedules nothing while disabled, applies immediately on re-enable, clears a pending timer on disable.
  7. saved `uitval.enabled = false` is honoured after reload; double init is a no-op; re-enable processes pending items.

All of the above is mock-based logic verification — **nothing has been run in Safari or against the real Zportal site yet.**

## Still needs a live Safari test

1. Open the Userscripts popup once, confirm `uitval` is listed and enabled, reload `https://<school>.zportal.nl/app/` (Safari → Settings → Extensions → Userscripts allowed for the site; School profile).
2. Confirm every appointment (big and compact) shows the cancelled/free styling; **inspect a genuinely cancelled/free appointment in Web Inspector** and compare its real class list + order with `BIG`/`SMALL`. If it differs, update the two constants at the top of `apply`/file.
3. Switch weeks/days and open/close appointment details (SPA) → newly rendered items also restyled without interaction.
4. Press `Alt+Shift+U` → stops overriding new/reset items; press again → applies immediately. Reload → chosen state persists. Check the shortcut does not collide with a Zermelo shortcut or the macOS dead-key behaviour in focused inputs.
5. Web Inspector console: no errors; `[uitval] enabled = true|false` logged on toggle only.
6. Idle CPU ≈ 0 % in Activity Monitor / Web Inspector timeline after 30 s (including with the tab backgrounded).
7. Confirm the header parses in Userscripts (metadata shown, `@grant GM.getValue`/`GM.setValue` recognised) and the script is injected in the content context.

## Open questions / risks

- **Class-name drift**: target class lists come from XPI v1.1 and have not been checked against the current Zportal markup. This is the most likely thing to need a tweak after the live test.
- **URL scope**: `@match *://*.zportal.nl/app/*` mirrors the original regex `/app/.*`; a URL ending in exactly `/app` (no trailing slash) does not match. Not expected in practice (Zermelo uses `/app/`), but note it if the live page redirects differently.
- **SPA coverage relies on the DOM observer** (content-context `history.pushState` wrapper cannot see page-world calls). Expected to be sufficient because switching weeks/days re-renders appointment DOM.
- Firefox extension is left untouched in the profile; disable/remove it manually if it is still installed and would otherwise conflict.
