# Google Dark Mode — notes

Not a port. It replaces two scripts that were in the Userscripts folder:

- "Google Docs Dark Mode for Safari" 1.0.0 by Farazzmaldi (MIT): about a hundred selectors for Docs only, and a `<style>` tag put
  back by a MutationObserver that watches the whole document. The copy that was installed had half its code pasted twice after
  the end.
- "Google Docs Dark Mode" 0.1 from Greasy Fork (MIT): `@run-at context-menu`, which Userscripts does not run, and `GM_addStyle`.

Neither was copied. Both named Google's class names, which Google changes, and neither left pictures alone.

## Files

- `src/google-dark-mode/src/index.js`: the script. `dist/google-dark-mode.user.js` is a copy of it.
- `tests/tier1-google-dark-mode.test.mjs`: WebKit and Chromium, on a white page and a dark page under Google's addresses.

## How it works

- Turns the whole page around with `filter: invert(1) hue-rotate(180deg) contrast(0.9)` on `<html>`. Hue stays (a blue link
  stays blue), white becomes near black, black text becomes light grey. Pictures, video and SVG `<image>` get the same
  filter once more, so they look as they are.
- `@media (prefers-color-scheme: dark)` does "auto": it follows macOS straight away, without a reload or a listener.
- A constructed stylesheet in `document.adoptedStyleSheets`: no DOM node for Google to remove, no observer needed.
- Option+Shift+D cycles auto → always dark → off, with a short message. Saved in `GM.setValue('mode')`.
- If `<body>` already has a dark background (Google turning on its own dark theme), it does nothing.
- `@noframes`: frames are turned around with the page; running in them too would turn them back to light.

## Known limits

- Pictures inside a document are drawn on a canvas in Docs and Sheets, so they are inverted with the text.
- Slides are inverted too, and presenting full screen shows the real colours (full screen is drawn outside the filter).
- While you type in a document the keys go to a hidden frame of Docs, so Option+Shift+D does nothing there. Click the menu bar
  or toolbar first.
- A short white flash on load is possible: Userscripts injects later than an extension does.
