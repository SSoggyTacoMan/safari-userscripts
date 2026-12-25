# Convert Case v1 — port notes

Port of Firefox extension **Convert Case 2.6.0** (`{356d3987-45f1-4dd6-8fc2-4f03189e8812}.xpi`) to a single-file Safari Userscripts script.

## Files

- `src/convert-case/original/` — read-only XPI extract
- `src/convert-case/src/index.js` — userscript source
- `dist/convert-case.user.js` — install copy (byte-identical to `src/index.js`)
- `src/convert-case/test/cases.test.mjs` — engine differential tests vs the original XPI
- `src/convert-case/test/fake-dom.mjs` — dependency-free DOM stand-in
- `src/convert-case/test/glue.test.mjs` — shortcut / selection / clipboard glue tests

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
- `contenteditable`: `execCommand('insertText')`; if that fails, copy + toast.
- Plain page text / readonly fields: `GM.setClipboard` + toast `Copied: <case>`.
- Password fields are ignored.
- Optional floating toolbar on selection: lower / UPPER / Title / snake.
- Settings in GM storage under `cc.settings`: `enabled`, `toolbar`, `language`, `properNouns`.

## Deviations from the Firefox extension

- No toolbar popup, options page, context menus, or background page.
- No per-site disable list / custom shortcut editor (v1).
- Case engine is the original pure block, kept verbatim (including the guarded `typeof chrome` i18n language check).
- `@noframes` — original ran in all frames.

## Verified locally (2026-12-22)

- `node --check src/convert-case/src/index.js` — OK
- `node --check dist/convert-case.user.js` — OK
- `node src/convert-case/test/cases.test.mjs` — 96 assertions, 151848 differential comparisons, 0 mismatches
- `node src/convert-case/test/glue.test.mjs` — 26 assertions, including collapsed selection, password skip, input/textarea/contenteditable replace, page-text copy+toast, and `enabled=false`
- Installed copy in the Userscripts folder is byte-identical to `dist/convert-case.user.js`

## Found 2026-12-25

- **Test gap:** the `contenteditable` case in `test/glue.test.mjs` lowercases `hello world`, which is already lowercase, so it passes even if replacement does nothing. `contenteditable` replacement (Gmail compose) has no local coverage; the "26 assertions including contenteditable replace" line above overstates it. The script itself is not known to be broken.
- **Install state:** `convert-case.user.js` is listed under `disabled` in the Userscripts `manifest.json`. Enable it in the popup before testing.

## Still needs a live Safari test

1. Open the Userscripts popup, enable **Convert Case**, allow on websites, reload a page.
2. Select text in a textarea/input → each shortcut converts; ⌘Z restores.
3. Select text on a normal page → shortcut copies converted text and shows the toast.
4. Collapsed selection does nothing; password fields stay untouched.
5. Try Wikipedia, GitHub, and a Google Doc / Gmail compose field.
6. Confirm typing is unaffected and idle CPU stays ~0 %.
7. Confirm Userscripts lists `@grant GM.getValue` / `GM.setValue` / `GM.setClipboard`.
