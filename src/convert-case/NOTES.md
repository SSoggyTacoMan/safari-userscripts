# Convert Case v1 — port notes

Port of Firefox extension **Convert Case 2.6.0** (`{356d3987-45f1-4dd6-8fc2-4f03189e8812}.xpi`) to a single-file Safari Userscripts script.

## Files

- `src/convert-case/original/` — read-only XPI extract
- `src/convert-case/src/index.js` — userscript source
- `dist/convert-case.user.js` — install copy (byte-identical to `src/index.js`)
- `src/convert-case/test/cases.test.mjs` — engine differential tests vs the original XPI
- `src/convert-case/test/fake-dom.mjs` — dependency-free DOM stand-in
- `src/convert-case/test/glue.test.mjs` — shortcut / selection / clipboard glue tests
- `tests/tier1-convert-case.test.mjs` — the acceptance checks in WebKit and Chromium, with rich text compared to the extension's own code

Userscripts folder copy:

`~/Library/Containers/com.userscripts.macos.Userscripts-Extension/Data/Documents/scripts/convert-case.user.js`

## What the port does

On any `http`/`https` page, a non-collapsed selection can be converted with:

| Shortcut | Case |
|---|---|
| Alt+Shift+1 | lowercase |
| Alt+Shift+2 | UPPERCASE |
| Alt+Shift+3 | Title Case |
| Alt+Shift+4 | Sentence case |
| Alt+Shift+5 | camelCase |
| Alt+Shift+6 | snake_case |
| Alt+Shift+7 | kebab-case |
| Alt+Shift+8 | CONSTANT_CASE |
| Alt+Shift+9 | slug |
| Alt+Shift+0 | inverse |

- Editable `input` / `textarea`: replace in place (`execCommand('insertText')`, fallback `setRangeText`) so undo stays available.
- `contenteditable`: the extension's own code, copied like the case engine. It changes the text nodes one by one, so bold text, links and paragraphs stay.
- Plain page text / readonly fields: `GM.setClipboard` + toast `Copied: <case>`.
- Password fields are ignored.
- Floating toolbar on selection: lower / UPPER / Title / snake, and a menu (also Alt+Shift+,) with the other twelve cases and the settings.
- Settings in GM storage under `cc.settings`: `toolbar`, `language`, `properNouns`, `offSites` (all in the menu) and `enabled`.

## Deviations from the Firefox extension

- No toolbar popup, options page, context menus, or background page.
- No editor for shortcuts, own names or Title Case words. No "copy after conversion".
- Page text is copied; the extension changes it on the page.
- Case engine is the original pure block, kept verbatim (including the guarded `typeof chrome` i18n language check).
- `@noframes` — original ran in all frames.

## Fixed 2026-12-26

- **Rich text lost its layout.** Version 0.1.0 replaced the whole selection in a mail or document with plain text: bold, links and
  other markup were gone.
- **The settings could not be reached.** Nothing in Userscripts edits GM storage, so the toolbar could not be turned off.
- Copying says so when macOS did not take the text (`GM.setClipboard` answers `false` then).

## Checked

- `node src/convert-case/test/cases.test.mjs`: 96 assertions, 151848 comparisons with the original engine, 0 mismatches.
- `node src/convert-case/test/glue.test.mjs`: 25 assertions.
- `npm run test:suite -- tier1`: every shortcut with undo, rich text under a strict security policy with Trusted Types, the menu, the settings.
  Rich text gives the same result and selection as the extension's own code for 48 combinations of text and case.
- Automated WebKit undoes everything since the page opened in one go. Whether ⌘Z in Safari takes back only the conversion is on the list
  in `ACCEPTANCE-TIER1.md`.
- On 2026-12-25 the script was listed under `disabled` in Userscripts. Turn it on in the popup.
