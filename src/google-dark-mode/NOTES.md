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
- Option+Shift+D cycles auto → always dark → off, with a short message. Saved in `GM.setValue('mode')`. Other open Docs or
  Drive tabs hear the change over a `BroadcastChannel` and follow.
- A small button in the bottom corner does the same for when the keyboard is not an option: keys pressed while a frame from
  another origin has focus never reach this document. It sits semi-transparent in the corner until hovered.
- The place you type in a document is a frame, where the shortcut would not be heard, so there is no `@noframes`. In a frame
  the script only listens for the key and posts it to the top; it applies no CSS, because the top's filter already darkens the
  frame and a second one would turn it back to light.
- If `<body>` already has a dark background (Google turning on its own dark theme), it does nothing. At `document-start` there
  is no `<body>` yet, so a MutationObserver retries once it appears.
- The default is applied before `GM.getValue` resolves; Userscripts' call is asynchronous and waiting for it shows the light
  page first.

## Known limits

- Pictures inside a document are drawn on a canvas in Docs and Sheets, so they are inverted with the text.
- Slides are inverted too, and presenting full screen shows the real colours (full screen is drawn outside the filter).
- A short white flash on load is still possible: Userscripts injects after the page has started drawing. The style is set
  the moment the script runs, so what is left is the extension's own delay.
