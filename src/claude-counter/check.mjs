// Sanity checks for Claude Counter: the official userscript with local fixes for the claude.ai redesign.
// Run with: node src/claude-counter/check.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const files = {
  upstream: join(here, 'upstream/claude-counter.user.js'),
  src: join(here, 'src/index.js'),
};

// SHA-256 of upstream userscript/claude-counter.user.js at commit 18b18ebc4d3e59ca3f7912a7109b2f6a24ab1fb0 (main HEAD, 2026-03-21).
const UPSTREAM_SHA256 = '9e7bd60a89329c0f5dcc2464a2008eaea03b466af9bdd1e59fc6342a41a843fb';

let failures = 0;
function check(cond, label, detail = '') {
  if (cond) {
    console.log(`PASS ${label}`);
  } else {
    failures++;
    console.error(`FAIL ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

const upstreamSha = createHash('sha256').update(readFileSync(files.upstream)).digest('hex');
check(upstreamSha === UPSTREAM_SHA256, 'upstream: byte-identical to upstream commit 18b18eb', upstreamSha);
check(readFileSync(files.src).equals(readFileSync(join(here, '../../dist/claude-counter.user.js'))), 'dist: byte-identical to src');

for (const [label, path] of Object.entries(files)) {
  const text = readFileSync(path, 'utf8');

  const headerMatch = text.match(/^\/\/ ==UserScript==\n([\s\S]*?)\n\/\/ ==\/UserScript==\n/);
  check(!!headerMatch, `${label}: has UserScript metadata block`);
  const lines = (headerMatch?.[1] || '').split('\n').map((l) => l.replace(/^\/\/\s?/, '').trim());
  const meta = new Map();
  for (const line of lines) {
    const m = line.match(/^@(\S+)(?:\s+(.*))?$/);
    if (!m) continue;
    if (!meta.has(m[1])) meta.set(m[1], []);
    meta.get(m[1]).push((m[2] || '').trim());
  }

  const one = (k) => meta.get(k) || [];
  check(one('name').length === 1 && one('name')[0] === 'Claude Counter', `${label}: @name Claude Counter`);
  const version = label === 'upstream' ? '0.4.2-userscript' : '0.4.2-userscript.1';
  check(one('version').length === 1 && one('version')[0] === version, `${label}: @version ${version}`);
  check(one('match').length === 1 && one('match')[0] === 'https://claude.ai/*', `${label}: @match https://claude.ai/*`);
  check(one('grant').length === 1 && one('grant')[0] === 'none', `${label}: @grant none`);
  check(one('run-at').length === 1 && one('run-at')[0] === 'document-start', `${label}: @run-at document-start`);
  check(
    one('require').length === 1 && one('require')[0] === 'https://unpkg.com/gpt-tokenizer@2.9.0/dist/o200k_base.js',
    `${label}: single expected @require (gpt-tokenizer@2.9.0 o200k_base)`
  );
  check(one('connect').length === 0, `${label}: no @connect`);
  check(one('resource').length === 0, `${label}: no @resource`);
  check(one('updateURL').length === 0 && one('downloadURL').length === 0, `${label}: no @updateURL/@downloadURL`);

  // Version numeric prefix >= 0.4.2
  const v = (one('version')[0] || '').match(/^(\d+)\.(\d+)\.(\d+)/);
  const ge042 = !!v && (
    Number(v[1]) > 0 ||
    (Number(v[1]) === 0 && Number(v[2]) > 4) ||
    (Number(v[1]) === 0 && Number(v[2]) === 4 && Number(v[3]) >= 2)
  );
  check(ge042, `${label}: version numeric part >= 0.4.2`);

  // No forbidden / unexpected APIs in script body
  const body = text.slice(headerMatch?.[0].length || 0);
  const forbidden = [
    ['chrome.*', /\bchrome\./],
    ['browser.*', /\bbrowser\./],
    ['GM_* legacy', /\bGM_[A-Za-z]/],
    ['GM.*', /\bGM\.[A-Za-z]/],
    ['GM_registerMenuCommand', /GM_registerMenuCommand/],
    ['GM_notification', /GM_notification/],
    ['sendBeacon', /sendBeacon/],
    ['WebSocket', /WebSocket/],
    ['EventSource', /EventSource/],
    ['XMLHttpRequest', /XMLHttpRequest/],
    ['eval(', /\beval\s*\(/],
    ['new Function', /new Function\b/],
    ['innerHTML', /innerHTML/],
    ['outerHTML', /outerHTML/],
    ['insertAdjacentHTML', /insertAdjacentHTML/],
    ['document.write', /document\.write/],
    ['localStorage', /localStorage/],
    ['sessionStorage', /sessionStorage/],
    ['indexedDB', /indexedDB/],
    ['postMessage', /postMessage/],
  ];
  for (const [name, re] of forbidden) {
    check(!re.test(body), `${label}: no ${name} in script body`);
  }

  // All literal http(s) URLs in the whole file must be expected ones.
  const urls = [...new Set(text.match(/https?:\/\/[^\s'"`)<]+/g) || [])].sort();
  const allowedUrls = [
    'https://claude.ai/*', // @match
    'https://github.com/she-llac/claude-counter', // @namespace
    'https://unpkg.com/gpt-tokenizer@2.9.0/dist/o200k_base.js', // @require
    'https://claude.ai/api/organizations/${orgId}/usage', // runtime fetch (template)
    'https://claude.ai/api/organizations/${orgId}/chat_conversations/${conversationId}?tree=true&rendering_mode=messages&render_all_tools=true', // runtime fetch (template)
    'https://claude.ai${input}', // toAbsoluteUrl template
  ].sort();
  check(
    JSON.stringify(urls) === JSON.stringify(allowedUrls),
    `${label}: literal URLs are exactly the expected set`,
    `got ${JSON.stringify(urls, null, 2)}`
  );
  check(!/https?:\/\/(?!claude\.ai|github\.com|unpkg\.com)/.test(text), `${label}: no other hosts referenced`);
}

if (failures > 0) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}
console.log('\nAll metadata / safety checks passed.');
