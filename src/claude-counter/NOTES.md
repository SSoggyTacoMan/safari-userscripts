# Claude Counter

Token count, cache timer and usage bars on claude.ai. The project's own userscript (MIT, <https://github.com/she-llac/claude-counter>),
version 0.4.2, with local fixes. It is the only script here that starts from someone else's userscript instead of a port.

| File | What it is |
|---|---|
| `upstream/claude-counter.user.js` | The official file, untouched: commit `18b18eb` (2026-03-21), SHA-256 `9e7bd60a…843fb`. Compare with `diff upstream/claude-counter.user.js src/index.js` |
| `src/index.js` | The same with the fixes below, version `0.4.2-userscript.1`. `dist/claude-counter.user.js` is a copy |
| `original/` | The Firefox extension 0.4.2, read-only |
| `check.mjs` | Checks both files: metadata, no other hosts, no risky APIs |

## Why it is not the official file any more

claude.ai was redesigned in August 2026 and the project has not had an update since March (issues #46, #47, #56, #59 there). Checked
against claude.ai's own front end of 2026-12-01 (build `9abbb1f586`, read from its public files), and seen failing in a copy of
that layout:

| Problem in the official script | Fix |
|---|---|
| `chat-menu-trigger` is gone, so the token count and cache timer never appear | They go next to the new title (`chat-title-split`) |
| The usage bars end up under the buttons of the message box, which are absolutely positioned now | They go at the bottom of `[data-cds="ChatComposer"]`, a plain column |
| After a reply the page reads back only the last messages (`bodies=window`), so the count dropped | Only complete conversations are counted |
| On accounts with the newest interface replies no longer arrive over `/completion`: count, timer and bars stood still | The page marks a reply in progress (`data-is-streaming`, `data-busy`). When that mark goes away the script reads the conversation again, and the usage unless the reply already reported it |
| An account without usage limits was asked for them every second, for as long as the tab was open | Once an hour, five minutes after a failure |
| Every `history.replaceState` of the page loaded the whole conversation again | Only when the address really changes |
| Tooltips had no background and dark text on "theme: system" was unreadable (colour classes that no longer exist, `data-mode="system"`) | Own colours, and the system setting is followed |
| Going to another version of a message did not change the count (the extension does this, the userscript never did) | The conversation is read again after that switch |

Nothing else changed: same tokenizer, same two addresses on claude.ai, no other hosts, no storage.

**Not seen on a logged-in claude.ai.** The page needs an account, so the layout in `tests/fixtures/claude-counter/mock.mjs` is rebuilt from
the site's code. `ACCEPTANCE-TIER1.md` says what to look at. If the project publishes a fixed version, use that one instead.

## How it runs

- `@grant none`, so Userscripts puts it in the page itself, where it wraps `fetch`. claude.ai's security policy allows that (tested with
  the policy it sent on 2026-12-01). If that ever changes, Userscripts runs it in its own world: the count then still follows
  replies and chats, because it no longer depends on `fetch` alone.
- `@require https://unpkg.com/gpt-tokenizer@2.9.0/dist/o200k_base.js`: Userscripts downloads this once and keeps it. It is
  byte-identical to the file in the npm package (checked 2026-12-22). Without it the count stays `~0`.
- Requests, all to claude.ai with your own session: `…/usage` and `…/chat_conversations/<id>?tree=true&rendering_mode=messages&render_all_tools=true`.
- The count leaves out the system prompt and is wrong after Claude compacts a long chat, as the tooltip says.

## Checked

`npm run test:suite -- tier1` runs it in WebKit and Chromium on that rebuilt page, with the real tokenizer. The official file fails
all of the first eight tests there.
