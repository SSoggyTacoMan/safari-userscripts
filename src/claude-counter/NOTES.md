# Claude Counter — Task 3 notes (install official userscript, no coding)

Date: 2026-12-22 · Tier 1, Task 3 · No source code was written or modified for this task.

## Result

Installed the official upstream userscript byte-for-byte.

| File | Purpose | SHA-256 |
|---|---|---|
| [`dist/claude-counter.user.js`](../../dist/claude-counter.user.js) | Final userscript for Safari Userscripts | `9e7bd60a89329c0f5dcc2464a2008eaea03b466af9bdd1e59fc6342a41a843fb` |
| [`src/claude-counter/src/index.js`](src/index.js) | Tracked copy of the same file (identical bytes) | `9e7bd60a89329c0f5dcc2464a2008eaea03b466af9bdd1e59fc6342a41a843fb` |
| `src/claude-counter/original/` | Read-only XPI extract (manifest 0.4.2 + src + LICENSE) | — |
| [`src/claude-counter/check.mjs`](check.mjs) | Reproducible metadata/safety checks (`node src/claude-counter/check.mjs`) | — |

- **Upstream project:** <https://github.com/she-llac/claude-counter> (MIT, 2,533 stars when checked, default branch `main`, last push 2026-03-21). Found via GitHub search because `original/README.md` only uses relative links (`./userscript/claude-counter.user.js`, `../../releases/download/v0.4.2/...`).
- **Source URL (pinned commit):** <https://raw.githubusercontent.com/she-llac/claude-counter/18b18ebc4d3e59ca3f7912a7109b2f6a24ab1fb0/userscript/claude-counter.user.js>
  - This is the file the repo README's "Install the userscript from `claude-counter.user.js`" link points to. `main` HEAD at download time was `18b18ebc4d3e59ca3f7912a7109b2f6a24ab1fb0` ("Merge pull request #5 from r00kieL/feat/countdown-seconds", 2026-03-21); it equals `main` byte-for-byte.
  - Size: 41,138 bytes, 1,246 lines.
- **Version:** `@version 0.4.2-userscript` (numeric prefix 0.4.2, matching the installed XPI's v0.4.2 version; passes the plan's "version ≥ 0.4.2" check).
- **Why not the release asset?** The v0.4.2 release also ships an official userscript asset (<https://github.com/she-llac/claude-counter/releases/download/v0.4.2/claude-counter.user.js>, 40,903 bytes, SHA-256 `4aacf11c382e9583417e012764bc9b1e8f78773006603159b4e98078921ce728`). It differs from the chosen file by exactly one upstream change (PR #5: `formatResetCountdown` shows seconds when under 1 minute, otherwise identical; `@version` was not bumped). The README points at the repo file, so that is what was installed. If exact parity with the Firefox v0.4.2 XPI is preferred, drop the release asset in instead; both pass all checks (the only failing assertion would be the pinned hash).

## Metadata summary (as shipped)

```
// @name         Claude Counter
// @namespace    https://github.com/she-llac/claude-counter
// @version      0.4.2-userscript
// @description  Shows token count, cache timer, and usage bars on claude.ai.
// @match        https://claude.ai/*
// @run-at       document-start
// @grant        none
// @require      https://unpkg.com/gpt-tokenizer@2.9.0/dist/o200k_base.js
```

- No `@connect`, `@resource`, `@updateURL`, `@downloadURL`, `@icon`, or explicit `@inject-into` (defaults to `auto`).
- **No GM APIs are used** (`GM.*` / `GM_*` appear nowhere); `@grant none` is respected, so Userscripts injects into page context — which the script needs because it patches `window.fetch` / `history.pushState` / `history.replaceState` and exposes `globalThis.ClaudeCounter`.
- Everything in the header is in Userscripts for Safari's supported set (plan §1.3): `@match`, `@run-at document-start`, `@grant none`, `@require` remote URL.

## Safety review

- **No `@connect`.** No unexpected grants.
- **One `@require`** (`https://unpkg.com/gpt-tokenizer@2.9.0/dist/o200k_base.js`) — expected for this userscript, not telemetry:
  - The XPI vendors `src/vendor/o200k_base.js` locally (2,052,391 bytes); the userscript externalises the same tokenizer as a pinned npm dependency.
  - Verified on 2026-12-22: URL returns HTTP 200, 2,055,815 bytes, SHA-256 `e0570775057b7d43d9bd78e47535623078a7c4e452154f36b6ef57fc8567cf43`, matching unpkg's `content-digest` header. Byte-identical to `package/dist/o200k_base.js` extracted from the official npm tarball `https://registry.npmjs.org/gpt-tokenizer/-/gpt-tokenizer-2.9.0.tgz` (`integrity sha512-YSpexBL/k4bfliAzMrRqn3M6+it02LutVyhVpDeMKrC/O9+pCe/5s8U2hYKa2vFLD5/vHhsKc8sOn/qGqII8Kg==`). UMD wrapper exports `GPTTokenizer_o200k_base` on `globalThis`, matching `getTokenizer()` in the script.
  - **Caveat vs. acceptance test "no requests to anything except claude.ai":** at runtime the script only talks to `claude.ai`, but Userscripts will fetch this `@require` from `unpkg.com` when injecting the script. That is a dependency fetch (version-pinned), not analytics/tracking. If unpkg is blocked/offline, `countTokens()` returns 0 and the token counter shows `~0 tokens`; cache timer and usage bars would still work.
- **Network calls in script code (all same-origin `claude.ai`, `credentials: 'include'`, via the captured original `fetch`):**
  - `GET https://claude.ai/api/organizations/{orgId}/usage` — same endpoint as XPI `src/injected/bridge.js`.
  - `GET https://claude.ai/api/organizations/{orgId}/chat_conversations/{id}?tree=true&rendering_mode=messages&render_all_tools=true` — same endpoint as XPI `bridge.js`.
  - Reads the `lastActiveOrg` cookie via `document.cookie` — same as XPI.
- **Scan for risky APIs came back clean:** no `sendBeacon`, `WebSocket`, `EventSource`, `XMLHttpRequest`, `eval`, `new Function`, `innerHTML`/`outerHTML`/`insertAdjacentHTML`, `document.write`, `localStorage`/`sessionStorage`/`indexedDB`, `postMessage`, dynamic `script`/`iframe`/`img` creation, `chrome.*`, `browser.*`, or GM APIs. Only hosts appearing anywhere in the file are `claude.ai`, `github.com` (namespace/comment), and `unpkg.com` (the `@require`).
- No analytics, no telemetry, no obfuscation; readable source, MIT license with `THIRD_PARTY_NOTICES.md` for gpt-tokenizer (MIT).

## Consistency with the Firefox XPI (v0.4.2)

Looks like the same program, adapted by upstream for page-context userscript execution:

- **Same logic/UIs:** `CC.DOM` selectors (`[data-testid="chat-menu-trigger"]`, `[data-testid="model-selector-dropdown"]`, `.chat-project-wrapper`), constants (`CACHE_WINDOW_MS` 5 min, `CONTEXT_LIMIT_TOKENS` 200000), colour palettes, token counting/cache-trunk logic, usage parsers (`five_hour`/`seven_day`, SSE `message_limit`), and `CounterUI` all match `src/content/{constants,tokens,ui}.js`. The injected `STYLES` string is byte-identical to the XPI's `src/styles.css` (2,174 bytes).
- **Bridge removed because page context is direct:** the XPI's isolated content script + `bridge-client.js` + injected `bridge.js` `postMessage` bridge is inlined into the first IIFE: same `toAbsoluteUrl`, `getConversationMeta`, `handleConversationResponse` (clones `/chat_conversations/...tree=` JSON) and `handleEventStream` (reads SSE `data:` lines for `type === "message_limit"`), plus the same `history.pushState`/`replaceState`/`popstate` hooks and POST `/completion` detection. The bridge's `cc:request` `usage`/`conversation` fetch handlers become direct `requestUsage()`/`requestConversation()` calls using the captured `originalFetch`.
- **Styling:** `injectStyles()` appends `<style id="cc-userscript-styles">` instead of relying on `content_scripts.css`.
- **Lifecycle:** runs `start()` on `DOMContentLoaded` (or immediately), registers the `CC._ccInternal` callbacks and a 1 s `setInterval(tick, 1000)`; single-instance guards `__ccUserscriptWrapped` / `__ccUserscriptStarted` prevent duplicate widgets on SPA navigation.
- **Only functional delta vs. installed XPI 0.4.2:** countdown shows seconds under 1 minute (upstream PR #5, not in XPI 0.4.2 because it post-dates the release).

## Checks run

- Extracted XPI with `unzip -oq ... -x '__MACOSX/*' 'META-INF/*'` into `src/claude-counter/original/`; read `README.md`, `manifest.json`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `src/injected/bridge.js`, and compared files with the userscript.
- `node --check dist/claude-counter.user.js` → OK; `node --check src/claude-counter/src/index.js` → OK.
- `node src/claude-counter/check.mjs` → all checks pass: hashes/size match upstream commit `18b18eb`, metadata assertions, version ≥ 0.4.2, no `@connect`/`@resource`, no forbidden APIs, literal URL allow-list.
- Verified unpkg `@require` URL equals npm `gpt-tokenizer@2.9.0` file and matches unpkg `content-digest`.
- Diffed release v0.4.2 asset vs `main` (single `formatResetCountdown` hunk).
- Did **not** automate or open Safari.

## Still needs a live Safari test (not verified here)

Follow plan §1.2 / §4 acceptance tests:

- [ ] Open Userscripts popup → `Claude Counter` appears from `dist/`; enable it; allow on `claude.ai`; reload.
- [ ] Confirm Userscripts actually resolves the `@require` from unpkg.com (network panel / no console errors) and that `@grant none` + `document-start` runs the script in page context early enough to wrap `fetch`/`history` before claude.ai captures them.
- [ ] Token count + mini bar appears next to the chat menu on a Claude chat and updates when a new message is sent; `~N tokens` is non-zero (proves tokenizer loaded).
- [ ] Cache timer counts down (`cached for X:XX`) and clears/refreshes on new assistant message.
- [ ] Usage row (Session / Weekly bars + reset countdowns) renders and click-to-refresh works (needs an active Claude org session; may be hidden on accounts without usage data).
- [ ] SPA navigation between chats / new chat keeps a single widget and no duplicates; sidebar/tooltip placement OK on light + dark themes.
- [ ] Network panel: only `claude.ai` API calls from the script plus the one `unpkg.com` `@require`; no console errors; idle CPU low.
- [ ] Note whether `@version 0.4.2-userscript` is displayed/handled cleanly by Safari Userscripts (update checks), and whether cached `@require` is re-fetched on every page load or cached by the extension.

## Open questions

1. **Release asset vs. `main`:** we installed `main` (README link, includes PR #5 seconds display). If you want the exact v0.4.2 XPI-parity build, swap in the release asset (hash above) — no other work needed.
2. **`unpkg.com` `@require`:** acceptable as the official mechanism (plan lists `@require` as supported), but if a strict "claude.ai-only" network rule matters, pinning/vendoring the 2 MB tokenizer would mean editing the official userscript — out of scope for Task 3 (frontier-tier if required).
