# Safari userscripts

Eight Firefox extensions, rebuilt as userscripts for Safari on the Mac, and one of our own. They run in the free app
[Userscripts](https://github.com/quoid/userscripts) (tested against 4.8.6, Safari 27.4).

These are unofficial ports. The ideas and most of the code come from the original authors, see [Credits](#credits-and-licences).
If something breaks in a port, please report it here and not to them.

| Script | What it does | Port of |
|---|---|---|
| [uitval](#uitval) | Makes your whole Zermelo timetable look cancelled | uitval 1.1 |
| [Live List Total](#live-list-total) | Running total of a wishlist on verlanglijst.online | Live List Total 2.3.0 |
| [Claude Counter](#claude-counter) | Token count, cache timer and usage bars on claude.ai | Claude Counter 0.4.2, the official userscript, repaired |
| [Convert Case](#convert-case) | Changes selected text to UPPER, Title, camelCase and more | Convert Case 2.6.0 |
| [GlazenBol](#glazenbol) | Hides ads and junk listings on bol.com | GlazenBol 0.1.4 |
| [AI-Chat-Export](#ai-chat-export) | Saves AI chats as Markdown, JSON, HTML, DOCX or text | AI-Chat-Export 1.0.0 |
| [Cleanplaats](#cleanplaats) | Filters ads, sellers and words on Marktplaats | Cleanplaats 3.0.4 |
| [StudyTools](#studytools) | Themes, start page and grade tools for Magister | Study Tools 3.16.3 |
| [Google Dark Mode](#google-dark-mode) | Dark Docs, Sheets, Slides, Forms and Drive when macOS is dark | (new) |

**Status:** every script is tested automatically in WebKit, Safari's engine, with made-up data. The last checks in Safari itself
are still open, and StudyTools has **not been tried with a real Magister account yet**.

## Install

1. Install [Userscripts](https://github.com/quoid/userscripts) from the App Store and turn it on in Safari → Settings → Extensions.
2. Download the script you want from [`dist/`](dist) and put it in the Userscripts folder (its popup can open that folder).
3. **Open the Userscripts popup once.** Safari keeps using the old code until you do.
4. Toggle the script on, allow Userscripts on the site, reload the page.

To build it yourself (Node 26):

- `npm install && npm run build` (or `npm run build -- glazenbol` for one script). Output: `dist/<slug>.user.js`.
- `npm run install:safari -- glazenbol` copies it into the Userscripts folder. Without a name it updates the scripts that are
  already there, with `-- --dry-run` it only says what would change.
  Pointing the app's save location at `dist/` also works, but scripts that are only in the current folder then disappear.

Repeat steps 2 to 4 after every update. Safari profiles share the script files, but Userscripts has to be enabled per profile
(Settings → Profiles → *profile* → Extensions). Private windows need "Allow in Private Browsing".

Settings are stored under the script's **file name**. Renaming `glazenbol.user.js` starts it with empty settings.

## Layout

- `src/<slug>/original/` is the unpacked XPI. Read-only reference.
- `src/<slug>/src/` is the port, `src/<slug>/meta.txt` its metadata block, `src/<slug>/NOTES.md` what changed and why.
- `shared/` holds the modules the four bundled ports use. The other scripts are one file each, which the build copies to `dist/`.
- `tests/` runs the built scripts in WebKit and compares them with the original extensions in Chromium: `npm test`
  (`BROWSERS=webkit,chromium npm test` runs everything in both, `SKIP_DIFFERENTIAL=1` leaves the comparison out).
  `npm run test:suite -- tier1 glazenbol` runs a part of it, `npm run test:tier1` only the quick Tier 1 logic.
- GitHub Actions (`.github/workflows/tests.yml`) runs everything in both browsers for each pull request.
- `npm run test:live` runs Live List Total and uitval on the pages the sites serve today, with made-up answers from their servers.
  `MAGISTER_HOST=<school>.magister.net npm run test:live` adds StudyTools. A failure usually means that a site has changed.
- What still needs a real Safari: `tests/manual-checklists.md`, and `ACCEPTANCE-TIER1.md` for the first four scripts ("Tier 1").

## Facts about Userscripts 4.8.6 that shaped the ports

Read from the extension's own content script and background page:

- Injection is asynchronous, also for `@run-at document-start`. Page scripts can run first.
- Any `@grant` moves an `auto` script to the content world. It shares the DOM with the page, not its JavaScript objects.
  Without grants it runs in the page itself, or in the content world when the page's security policy forbids that.
- Scripts are chosen once, when a page loads. If a site then changes its own address, a script that only matches the new address
  never starts. So match the whole site and look at the address in the script.
- `GM.addStyle` inserts CSS with `cssOrigin: "user"`. Every rule without `!important` then loses to the page's own CSS, and
  the CSS cannot be removed. The ports use `shared/styles.js` (constructed stylesheets), which also works under a strict CSP
  and does not touch the DOM that React hydrates.
- `GM.xmlHttpRequest` stringifies missing options, so an omitted `method` is sent as `undefined`. `gmFetch` in `shared/gm.js`
  passes all of them.
- Patching `history.pushState` in the content world never sees the page's calls. `onUrlChange` uses the Navigation API.
- `GM.setClipboard` answers `false` when copying failed, it does not throw.
- GM storage has no change events. `shared/storage-area.js` imitates `chrome.storage`: it notifies this tab, tells other tabs of
  the same origin through a `BroadcastChannel`, and re-reads when a tab becomes visible.

## uitval

Makes every appointment in Zermelo (`*.zportal.nl/app`) look cancelled. Option+Shift+U switches it off and on.

| | |
|---|---|
| Kept | The look, copied class for class |
| Lost | Nothing |
| Changed | Runs by itself instead of after a click on the toolbar button; reacts to page changes instead of checking twice a second |
| Added | Switching it off shows your real timetable at once, with a message |

Details: `src/uitval/NOTES.md`.

## Live List Total

Shows the running total of a wishlist on `verlanglijst.online/mijnlijstjes`. The gear next to it opens the settings.

| | |
|---|---|
| Kept | Total, currency, position, theme, own colour, font size, border, Reset |
| Lost | Syncing settings between devices; the drawn colour wheel is now the system colour picker |
| Fixed | Prices from € 1.000 counted as € 1; the total was missing when you clicked through from the homepage |

Details: `src/live-list-total/NOTES.md`.

## Claude Counter

Token count, cache timer and usage bars on claude.ai. This is the project's own userscript, repaired: claude.ai's redesign of
August 2026 broke it, and the project has not fixed that yet.

| | |
|---|---|
| Kept | Everything |
| Changed | New places on the redesigned page; counts again after every reply, also on accounts with the newest interface |
| Needs | The tokenizer, which Userscripts downloads from unpkg.com once; without it the count stays at 0 |

Source: <https://github.com/she-llac/claude-counter>. Details: `src/claude-counter/NOTES.md`.

## Convert Case

Select text on any page and press Option+Shift+1 to 0: lower, UPPER, Title, Sentence, camel, snake, kebab, CONSTANT, slug,
inverse. In a text field the text is replaced (undo works, and bold text and links stay), elsewhere the result is copied.
Option+Shift+, or the last button of the toolbar opens a menu with the other cases and the settings.

| | |
|---|---|
| Kept | All sixteen conversions and the code for rich text, unchanged; language and names settings |
| Lost | Context menu, own shortcuts, own word lists, "copy after conversion", frames inside a page, Google Docs |
| Added | A small toolbar on the selection, which you can turn off; switching off per site |

Password fields are left alone. Details: `src/convert-case/NOTES.md`.

## GlazenBol

Hides sponsored products, ad blocks and "Merkloos" products on bol.com, with a panel to switch filters, block sellers and
brands, set a default sort order and turn on dark mode.

| | |
|---|---|
| Kept | All filters, block lists, "Alles behalve…", counts, panel and bubble, welcome overlay, empty-page toast, dark mode |
| Lost | Syncing settings between devices |
| Added | Filters pause in hidden tabs |
| Fixed | Open tabs share their switches and block lists; in the extension the last tab to save wiped what you blocked in another |

Source: <https://github.com/Aron220/GlazenBol>. Details: `src/glazenbol/NOTES.md`.


## AI-Chat-Export

Exports Claude, ChatGPT, Gemini, DeepSeek, Mistral, Meta AI, Perplexity, Qwen and Google Search AI chats from an in-page
Export button to Markdown, text, JSON, HTML or DOCX, copies Markdown, or uploads the chat to `ai.ssoggy.com` for a share link.

| | |
|---|---|
| Kept | All nine parsers, same message/JSON shape, thinking blocks, all five download formats plus copy, share upload and link |
| Lost | Toolbar popup (replaced by the floating Export button and dialog) |
| Added | Drag-to-move button position, `qwenlm.ai` host, escaping fixes for HTML/DOCX/math, quoted-excerpt detection |
| Fixed | Artifacts on claude.ai since its redesign of August 2026 |

The share upload needs Userscripts to allow requests to `ai.ssoggy.com`. Source: <https://github.com/SSoggyTacoMan/AI-Chat-Export>
(GPL-3.0, Turndown MIT). Details: `src/ai-chat-export/NOTES.md`.

## Cleanplaats

Filters Marktplaats, 2dehands and 2ememain: paid ads, sellers, words, categories, bids, reserved items, dark mode.

| | |
|---|---|
| Kept | All filters and the panel, onboarding, results per page, default sorting, export/import, seller checks, search alerts |
| Lost | Blocking ad and tracker requests (they are hidden instead) |
| Changed | Alerts consent is asked in the panel and stored by the script |

Search alerts send your e-mail address, searches and filters to `api.cleanplaats.com`, only after you give consent there.
Licence: MPL-2.0, `src/cleanplaats/LICENSE`. Source: <https://github.com/Aron220/Cleanplaats>. Details: `src/cleanplaats/NOTES.md`.

## StudyTools

Themes, a Start page with schedule and widgets, a grade overview with calculator and backup, study guides and more for Magister.
Settings open from "Study Tools" in Magister's left bar (on the login page: the footer).

| | |
|---|---|
| Kept | Themes and `.sttheme` files, Start page, grades, study guides, books, shortcuts, hotkeys, login autofill |
| Lost | Toolbar popup and its theme previews, settings sync, the study-tools.nl theme store (that site is gone) |
| Changed | The sign-in token is read in the page and kept in memory only; every part can be switched off in the settings |
| Broken | Renaming books, also in the extension: Magister replaced its "Leermiddelen" page |

To bring your settings from Firefox: in the extension's popup, Over → "Voorkeuren kopiëren/plakken", copy the text, save it as a
`.json` file and open that with "Importeren" in the settings.

This is school software: try it read-only first, in a separate Safari profile, and keep the Firefox extension until the
checklist passes. Source: <https://github.com/QkeleQ10/Study-Tools> (AGPL-3.0).
Details: `src/studytools/NOTES.md`.

## Google Dark Mode

Makes Google Docs, Sheets, Slides, Forms and Drive dark while macOS is in dark appearance, and light again when it is not, without
a reload. Option+Shift+D, or the small button in the bottom corner, switches between following macOS, always dark and off.

| | |
|---|---|
| How | Turns the page's colours around and turns pictures and video back, so it does not depend on Google's class names |
| Switch | Option+Shift+D, or the corner button (keys cannot be heard while a frame from another site has focus) |
| Limits | Pictures inside a document or sheet are inverted too; a brief white flash on load is possible |

Replaces "Google Docs Dark Mode for Safari" and "Google Docs Dark Mode" (Greasy Fork), which only covered Docs.
Details: `src/google-dark-mode/NOTES.md`.

## Credits and licences

Thank you to the people who made the originals. Every port keeps the licence of its original, including its built file in `dist/`.

| Port | Original by | Licence |
|---|---|---|
| uitval | [Siemvk](https://github.com/siemvk) | none |
| Live List Total | [SSoggyTacoMan](https://github.com/SSoggyTacoMan/Verlanglijst.online-Rekenmachine) | [MIT](src/live-list-total/LICENSE) |
| Claude Counter | [she-llac and contributors](https://github.com/she-llac/claude-counter) | [MIT](src/claude-counter/LICENSE) |
| Convert Case | [convertcase.net](https://convertcase.net/) | none |
| GlazenBol | [Aron220](https://github.com/Aron220/GlazenBol) | none |
| AI-Chat-Export | [SSoggyTacoMan](https://github.com/SSoggyTacoMan/AI-Chat-Export) | [GPL-3.0](src/ai-chat-export/LICENSE) |
| Cleanplaats | [Aron220](https://github.com/Aron220/Cleanplaats) | [MPL-2.0](src/cleanplaats/LICENSE) |
| StudyTools | [Quinten Althues (QkeleQ10)](https://github.com/QkeleQ10/Study-Tools) | [AGPL-3.0](src/studytools/LICENSE) |

"None" means there is no verifiable open-source licence.

Also included: [Turndown](https://github.com/mixmark-io/turndown) (MIT) in AI-Chat-Export,
[DOMPurify](https://github.com/cure53/DOMPurify) (Apache-2.0 or MPL-2.0) in Cleanplaats,
[gpt-tokenizer](https://github.com/niieani/gpt-tokenizer) (MIT) with Claude Counter, and the fonts
[Gabarito](https://github.com/naipefoundry/gabarito) and [Nunito Sans](https://github.com/Fonthausen/NunitoSans) (OFL) in the
original Convert Case.

Not affiliated with bol.com, Marktplaats, Magister, Zermelo, Anthropic, Google or any other site these scripts run on.

AI Notice: This repo and all it's files were fully generated by an LLM. 
