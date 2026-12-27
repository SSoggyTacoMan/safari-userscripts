# Tier 1 acceptance: what the tests cover, and what still needs your Safari

The 20 checks come from the "Acceptance tests" sections of `safari-userscripts-plan-cheap-models.md`.
Almost all of them now run by themselves, in WebKit and Chromium, on the files in `dist/`:

```bash
npm run test:tier1                                # logic only, a few seconds
npm run test:suite -- tier1                       # everything below, in both browsers
BROWSERS=webkit npm run test:suite -- tier1       # WebKit only
```

**Live site** means: also tried by hand on 2026-12-26 on the site's real pages, with a made-up account and made-up answers
from its server. That shows the script fits the site as it is today. It is not part of the tests, because sites change.

| Check | Tested by | Live site |
|---|---|---|
| **C1** Token count and bar appear and go up after a reply | `tier1-claude-counter` C1, also for the newest interface and for switching between versions of a message | no, needs a login |
| **C2** Cache timer counts down, usage bars with reset times | `tier1-claude-counter` C2, also in dark mode and on accounts without limits | no |
| **C3** One widget after switching chats | `tier1-claude-counter` C3, plus: covers nothing, also in a narrow window | no |
| **C4** No errors, only claude.ai requests | `tier1-claude-counter` C4, under the security policy claude.ai sent on 2026-12-01 | no |
| **L1** Right sum, follows changes | `tier1-live-list-total` L1, also for prices from 1,000 up | yes |
| **L2** Does not count itself | `tier1-live-list-total` L2 | no |
| **L3** Positions, themes, font sizes, border | `tier1-live-list-total` L3 | default only |
| **L4** Settings are kept, apply at once, Reset | `tier1-live-list-total` L4, also in a second tab | no |
| **L5** Hidden outside the lists | `tier1-live-list-total` L5, also when you come from the homepage | yes |
| **L6** No errors, quiet when idle, usable when narrow | `tier1-live-list-total` L2 and L6 | no errors |
| **U1** Every lesson looks cancelled | `tier1-uitval` U1 | yes, Zermelo 26.12.1 |
| **U2** Also after switching week or view | `tier1-uitval` U2 | view: yes |
| **U3** Option+Shift+U switches and is remembered | `tier1-uitval` U3 | yes, not the reload |
| **U4** No errors, quiet when idle | `tier1-uitval` U4 | yes |
| **U5** Works in the School profile | cannot be tested without Safari | no |
| **V1** Every shortcut converts, ⌘Z restores | `tier1-convert-case` V1, textarea and single-line field | no |
| **V2** Page text is copied, with a toast | `tier1-convert-case` V2 | no |
| **V3** Nothing without a selection or in password fields | `tier1-convert-case` V3 | no |
| **V4** Works on 3 sites, typing is left alone | `tier1-convert-case` V4, on simple test pages under the names of Gmail, Wikipedia and GitHub (GitHub with a strict security policy) | no |
| **V5** No errors, quiet when idle | `tier1-convert-case` V5 | no |

"Quiet when idle" means two things: not one change to the page in a few seconds, and busy for less than 1 % of the time
(`tier1-idle`, measured in Chromium, because WebKit does not report it).

## Left for you in Safari

The tests cannot load the Userscripts app itself or use your accounts.

**Once**

- [ ] Install the new versions (see the README) and open the Userscripts popup. `uitval`, `Live List Total`, `Claude Counter` and
      `Convert Case` are listed. **Turn `Convert Case` on**, it was off on 2026-12-25.
- [ ] Safari → Settings → Extensions: Userscripts is allowed on claude.ai, verlanglijst.online, zportal.nl and wherever you want
      Convert Case. Settings → Profiles → School → Extensions: on there too.

**Per script, with the Console open (⌥⌘I): no errors from the script**

- [ ] **Claude Counter:** open a chat. `~N tokens` (not `~0`) and the cache timer are next to the title, the Session and Weekly bars
      under the message box. Send a message: the count goes up within ten seconds. This is the check that matters most: the new
      layout was rebuilt from claude.ai's own code, not from a logged-in page.
- [ ] **Live List Total:** go to your list from the homepage. The total is right.
- [ ] **uitval (U5, School profile):** your timetable looks cancelled. Option+Shift+U shows the real one, and again hides it.
- [ ] **Convert Case:** in a Gmail draft, select text with bold in it and press Option+Shift+2. Bold stays. ⌘Z brings your text back,
      without taking away what you typed before.
- [ ] Leave each page alone for 30 s: its process in Activity Monitor is near 0 %. If not, turn the script off, reload and compare.
- [ ] Restart Safari: everything still works and the settings are still there.
