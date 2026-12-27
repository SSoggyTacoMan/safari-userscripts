# AI-Chat-Export port notes

Port of AI-Chat-Export 1.0.0 (`ai-chat-export@ai.ssoggy.me.xpi`) to one userscript, `dist/ai-chat-export.user.js`.
Upstream: <https://github.com/SSoggyTacoMan/AI-Chat-Export> (GPL-3.0). Turndown is MIT (<https://github.com/mixmark-io/turndown>).
The XPI itself has no licence file.

## What changed

`src/content/main.js`, `parsers/`, `utils/html-to-markdown.js` and `lib/turndown.js` are the original ES modules.
The parsers still run verbatim; only the parts below differ.

| File | Change |
|---|---|
| `index.js` | New entry point: floating Export button, parser detection, Google AI answer check, URL-change tracking. Replaces `content/loader.js` and the toolbar popup. |
| `ui.js`, `ui.css` | Modal in a shadow root with the same actions as `popup.html`: Share Online, Copy as Markdown, `.MD`, `.TXT`, `.JSON`, `.HTML`, `.DOCX`. Shows the extraction/upload errors in the same place. |
| `content/main.js` | `chrome.runtime.onMessage` (`getMessages`) becomes the exported `getMessages()`. The parser is re-detected on every call, so SPA navigation works. |
| `content/parsers/claude.js`, `content/claude_react_reader.page.js` | `chrome.runtime.getURL(...)` + `<script src>` becomes `shared/inject-page.js` (reuses a CSP nonce). When the CSP blocks it, artifacts fall back to the title-only line, as in the original. |
| the same two files | claude.ai renamed its artifact cards in August 2026 (`artifact-block-cell` is now `group/artifact-block`), so artifacts were left out. Both names work now. The artifact itself moved to a component around the card. Read from claude.ai's public files of 2026-12-01 and tested on a copy of that markup, not on a logged-in page. |
| `content/parsers/qwen.js` | Also matches `chat.qwenlm.ai` (the host in the manifest) in addition to `chat.qwen.ai`. Attachments are found whatever hash Qwen's build puts behind the class name. |
| `export-utils.js` | `downloadFile` moved to `shared/download.js`. Tables end with a blank line so the text after them is still parsed; the table pattern no longer backtracks badly on a line full of `|`; links are rendered and non-http(s) schemes become `#`; raw HTML in messages is escaped for the HTML export. |
| `content/utils/html-to-markdown.js` | Text inside `$...$` / `$$...$$` is not Markdown-escaped, so `\log` or `x_1` stay valid LaTeX. Code blocks are untouched. |
| `excerpt-utils.js` | Also recognises the Turndown-escaped header (`excerpt\_from\_previous\_claude\_message.txt:`), which is what Claude actually emits. |
| `share.js` | `fetch` → `GM.xmlHttpRequest` through `gmFetch`, same path and body, but on `https://ai.ssoggy.com`: `ai.ssoggy.me` now answers with a 301, which turns the upload into a GET and breaks it (the Firefox extension has the same problem today). |

Dropped: `content/loader.js` (manifest dynamic import), `popup.html`, `popup.js` (replaced by the in-page dialog), `formatters/*` (unused by the popup).

## Parity

Works as in the extension: all nine parsers (Claude, ChatGPT, Gemini, DeepSeek, Mistral, Meta AI, Perplexity, Qwen, Google Search AI),
same message/thinking shape and JSON schema, Markdown/Text/HTML/DOCX output, filename rules, clipboard copy, Share Online upload with
link copy + new tab, and the same error messages.

Lost: the toolbar popup (now an in-page Export button at the bottom corner; drag it to move it, the position is remembered).
Google Search AI only shows the button while an AI answer is present on the page.

Fixed while porting, and still broken in the Firefox extension: the upload and share link use `ai.ssoggy.com`, raw HTML and `javascript:` links are neutralised in the HTML
export, quoted excerpts are recognised on Claude, and math is no longer escaped in Markdown.

## Checked

- `tests/ai-chat-export.test.mjs`: 18 behaviour tests in WebKit. Each parser is compared message-for-message with the original
  extension's `content/main.js`; Markdown, JSON, TXT, HTML and DOCX downloads are checked (DOCX unzipped); copy, share upload,
  server errors, ChatGPT scroll/unmounted turns and SPA navigation, Google answer gating, empty chats, strict CSP.
- `tests/build.test.mjs`: metadata, granted APIs, dist up to date, no unexpected hosts.
- Left alone for 5 minutes on the ChatGPT fixture (Chromium): memory flat at 1.8 MB, 0.00 % script time. The script compiles in
  2 ms (WebKit).

Not checked: a real Safari and live accounts on each site. See `tests/manual-checklists.md`.
