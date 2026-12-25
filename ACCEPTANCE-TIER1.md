# Tier 1 live Safari acceptance checklist

The 20 boxes come from the "Acceptance tests" sections of `safari-userscripts-plan-cheap-models.md`.
Safari 27.4, Userscripts 4.8.6. Option = `Alt`.

**Local coverage** says what the existing local checks already exercise. It never replaces the Safari test.

- **Logic**: the logic runs in Node against a fake DOM or as pure functions.
- **Static**: only the file text or metadata is checked.
- **None**: manual only.

## 0. Setup (once)

1. Safari → Settings → Extensions: Userscripts is on and allowed for claude.ai, verlanglijst.online, zportal.nl and the sites used for Convert Case.
2. Safari → Settings → Profiles → School → Extensions: Userscripts is on there too.
3. Open the Userscripts popup. Check that `uitval`, `Live List Total`, `Claude Counter` and `Convert Case` are listed.
4. **Turn `Convert Case` on. It is currently disabled.**
5. Settings → Advanced → "Show features for web developers". Open Web Inspector with ⌥⌘I, Console tab.
6. Reload each target site after enabling.

For idle CPU: leave the page alone for 30 s, then look at its web content process in Activity Monitor, or record a CPU timeline in Web Inspector. It should be about 0 %. If the site itself is busy, turn the script off, reload and compare.

## 1. Claude Counter (claude.ai)

- [ ] **C1. Token count and context bar appear and update.** (None)
  1. Open an existing chat. A `~N tokens` count and mini bar appear near the chat title, with N above 0.
  2. Send a message. After the reply, N goes up.
  - `~0 tokens` means the tokenizer did not load. A widget that never updates may mean the script was not injected into the page context. Report either.
- [ ] **C2. Cache timer counts down and usage bars render.** (None)
  1. After the reply, the cache timer starts near 5:00 and counts down.
  2. Session and Weekly bars show with reset times (needs an active org session).
- [ ] **C3. One widget after switching chats.** (None)
  1. Switch between 3 chats in the sidebar, then start a new chat. No reload.
  2. There is never a second copy of the widget.
- [ ] **C4. No console errors, no requests outside claude.ai from the script.** (Static)
  1. Console: no errors from the script.
  2. Network tab, reload, filter `unpkg`: nothing. The tokenizer is already cached by Userscripts.
  - claude.ai makes its own third-party requests. Those do not count.

## 2. Live List Total (verlanglijst.online/mijnlijstjes)

- [ ] **L1. Correct sum, and updates within about 200 ms.** (Logic for the sum only)
  1. Open your list. Check the banner against the listed prices.
  2. Paste in the Console:
     ```js
     document.querySelectorAll('span.product-price').forEach(e => e.textContent = '€ 0,00');
     ['€ 1,50','€ 2,25','€ 10,00'].forEach(t => { const s = document.createElement('span'); s.className = 'product-price'; s.dataset.test = '1'; s.textContent = t; document.body.append(s); });
     ```
     Banner: `€ 13.75`. The dot is correct: the plan says `13,75`, but the original extension also prints a dot.
  3. `document.querySelector('[data-test]').textContent = '€ 3,00'` → `€ 15.25`.
  4. `document.querySelector('[data-test]').remove()` → `€ 12.25`.
  5. Reload to restore the page.
  - Known quirk copied from the original: `€ 1.234,56` counts as 1.234.
- [ ] **L2. Banner does not count itself.** (None)
  1. Watch the total for 10 s. It does not grow or flicker.
- [ ] **L3. Positions, themes, font sizes, border.** (Logic for value validation only)
  1. Click the ⚙ at bottom left.
  2. Try all 5 positions. In Bottom Left the banner sits to the right of the ⚙, not under it. (Fixed 2026-12-25; the fixed file is installed, and its source is on branch `fix/tier1-acceptance`.)
  3. Try Dark, Light, and Custom with a colour.
  4. Try font size 10 and 50.
  5. Turn the border off and on.
- [ ] **L4. Settings persist, apply live, and Reset works.** (Logic for value validation only)
  1. Set a non-default position, theme and size. Each applies without reload.
  2. Reload. All are kept.
  3. Press "Reset to defaults": dark, bottom right flush with the corner, 14 px, border on. Reload and check again.
- [ ] **L5. Banner hidden outside `/mijnlijstjes`.** (None)
  1. Use the site's own links to leave the page. No banner.
  2. Go back. The banner returns.
  - Do not test this with `history.pushState` in the Console. The script cannot see that call.
- [ ] **L6. No console errors, idle CPU about 0 %, usable when narrow.** (None)
  1. Check the console and idle CPU.
  2. Make the window as narrow as it goes. The ⚙ and every panel control are still reachable.

## 3. uitval (School profile, `<school>.zportal.nl/app/`)

In the Christmas holiday the current week may be empty. Go to a week with lessons.

- [ ] **U1. All appointments show the cancelled/free style.** (Logic)
  1. Open the schedule. Every large and compact appointment looks cancelled/free.
  2. If one does not, or looks different from a really cancelled lesson, copy its `class` attribute with Web Inspector. The class list may have changed since the original extension.
- [ ] **U2. New items are styled after switching week or day.** (Logic)
  1. Switch week, day and view a few times. No reload.
- [ ] **U3. Option+Shift+U toggles and persists.** (Logic)
  1. Press it. The console logs `[uitval] enabled = false`.
  2. Items already restyled stay that way. Switch week: new items look normal.
  3. Reload. Still off.
  4. Press again: restyled at once. Reload. Still on.
- [ ] **U4. No console errors, idle CPU about 0 % after 30 s.** (None)
- [ ] **U5. Works in the School profile.** (None)
  1. Confirm U1 to U3 were done in a School profile window.

## 4. Convert Case

- [ ] **V1. Each shortcut converts in a text field, and ⌘Z restores.** (Logic for conversion and replacement; undo: none)
  1. In a plain textarea (for example a GitHub comment box, without submitting), type `hello big World`.
  2. For each row: ⌘A, press the shortcut, compare, then ⌘Z and check the original is back.

     | Option+Shift+ | Expected |
     |---|---|
     | 1 | `hello big world` |
     | 2 | `HELLO BIG WORLD` |
     | 3 | `Hello Big World` |
     | 4 | `Hello big world` |
     | 5 | `helloBigWorld` |
     | 6 | `hello_big_world` |
     | 7 | `hello-big-world` |
     | 8 | `HELLO_BIG_WORLD` |
     | 9 | `hello-big-world` |
     | 0 | `HELLO BIG wORLD` |

  3. Repeat one or two in a single-line input (for example Wikipedia search).
- [ ] **V2. Page text is copied, with a toast.** (Logic)
  1. Select some article text, press Option+Shift+2.
  2. A `Copied: …` toast shows, the page is unchanged, and ⌘V elsewhere pastes the uppercase text.
- [ ] **V3. No effect without a selection; password fields untouched.** (Logic)
  1. With only a caret in a field, press Option+Shift+2. Your text is not converted.
  2. On a login page, type the dummy value `abc` in the password field, ⌘A, press Option+Shift+2. In the Console, `document.querySelector('input[type=password]').value` is not `ABC`. Do not submit.
  - In both cases macOS may type its own Option+Shift symbol. That is expected.
- [ ] **V4. Works on 3 sites without breaking typing.** (None)
  1. Gmail compose (a draft, unsent): select text, try 1, 2 and 3, then ⌘Z. Local tests do not really cover this kind of rich-text field.
  2. Wikipedia and GitHub: repeat a shortcut on each.
  3. On each, type normally, select with the mouse and check the small toolbar (lower, UPPER, Title, snake) does not get in the way.
- [ ] **V5. No console errors, idle CPU about 0 %.** (None)
