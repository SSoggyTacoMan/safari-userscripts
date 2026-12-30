# Checks that need a real Safari

The automated tests run the built scripts in Playwright's WebKit, in an isolated world, with a stand-in for the GM API.
They cannot prove that the Userscripts extension itself loads the script, and they do not use your accounts.

For every script, after installing it as described in the README:

1. The Userscripts popup lists the script on the target site, with the toggle on.
2. The console shows `[<name>] v<version> loaded` and no errors.
3. Settings survive a reload and a full Safari restart.
4. Toggling the script off and reloading removes everything it did.
5. Web Inspector → Timelines, 60 s without touching the page: CPU stays near 0 %.
6. It works in a second Safari profile that has Userscripts enabled.

## StudyTools (Magister): read-only first, separate Safari profile

- [ ] Sign in (normal or Microsoft): you land in Magister as usual, also with auto-fill off.
- [ ] Start page: today's lessons, homework and widgets match Magister's own agenda. No endless loading.
- [ ] Grades: every number matches Magister's own overview; calculator and statistics open.
- [ ] Study guides render. Messages, absence, agenda and the book list still work as before. (Renaming books no longer works, in the
      extension either.)
- [ ] "Study Tools" in the left bar opens the settings; a theme change applies and survives a Safari restart.
- [ ] Console: no errors from StudyTools; CPU near 0 % while idle.
- [ ] Only then try anything that writes: elective enrolment (KWT), marking homework done.

If a page breaks, switch parts off in the settings to find out which one does it.

## Cleanplaats (marktplaats.nl)

- [ ] Search and category page: top ads, Dagtoppers and business ads are gone, the panel counts them.
- [ ] Homepage "Voor jou" feed: filtered while scrolling.
- [ ] Block a seller and a word, reload: still hidden. Unblock restores them.
- [ ] Results per page 100 and a default sorting: applied on the search page and after clicking to page 2.
- [ ] Dark mode toggles and stays after a reload, also in "Mijn Marktplaats".
- [ ] Export settings, import the file again.
- [ ] Only if you use alerts: consent, log in, and see your alerts.
- [ ] A 2dehands.be search filters too.

## GlazenBol (bol.com)

- [ ] Search page: sponsored and "Merkloos" products are gone, the panel shows how many.
- [ ] Homepage "Voor jou" feed, a category page and a product page: junk hidden, the product itself stays.
- [ ] Click from search to a product, back, and to page 2: filters keep working without a reload.
- [ ] Hover a product, click "Blokkeer" next to the seller. Reload: still hidden. Unblock it in the panel.
- [ ] Two search pages in two tabs: block a seller in one, then a brand in the other. Both stay blocked.
- [ ] Collapse the panel, reload: still collapsed.
- [ ] Settings → "Donkere modus voor bol.com": the page turns dark and stays dark after a reload. A short white flash on load is
      expected, Userscripts injects later than an extension does.

## AI-Chat-Export (Claude, ChatGPT, Gemini; then the others you use)

- [ ] A chat of five or more messages: the Export button is in the bottom corner. The Markdown file has every message, with who
      said it and the code blocks.
- [ ] A long ChatGPT chat: messages far off screen are in the file too, and the page scrolls back to where you were.
- [ ] Start a new chat without reloading: the export has the new chat.
- [ ] Copy, then paste somewhere.
- [ ] Google AI Mode: the button is there with an AI answer and absent on a normal results page.
- [ ] Only if you use it: Share uploads the chat to ai.ssoggy.com and the link opens.

## Google Dark Mode (Docs, Sheets, Slides, Forms, Drive)

- [ ] macOS in dark appearance: a document, a spreadsheet, a presentation, a form and Drive are dark. Pictures in Drive look normal.
- [ ] Switch macOS to light appearance: the open pages turn light without a reload, and dark again when you switch back.
- [ ] Click the menu bar, press Option+Shift+D three times: always dark, off, follows macOS. The choice survives a reload.
- [ ] Menus, the share dialog and comments are readable.
