import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { describe, test } from 'node:test';
import { bundle, checkGrants, distPath, parseMeta, SINGLE_FILES, SLUGS, validateMeta } from '../build.mjs';

const HEADER = `// ==UserScript==
// @name         Demo
// @version      0.1.0
// @description  A demo
// @match        https://example.com/*
// @run-at       document-idle
// @inject-into  auto
// @grant        GM.getValue
// @noframes
// ==/UserScript==`;

const FORBIDDEN = [
  'GM_registerMenuCommand', 'GM_notification', 'GM_download', 'GM_addValueChangeListener', 'GM_cookie', 'unsafeWindow',
  'sendBeacon', 'importScripts'
];

const SVG_NAMESPACE = 'www.w3.org';
const ALLOWED_HOSTS = {
  glazenbol: [SVG_NAMESPACE, 'github.com', 'www.buymeacoffee.com'],
  'ai-chat-export': [
    'claude.ai', 'chatgpt.com', 'chat.deepseek.com', 'chat.mistral.ai', 'gemini.google.com', 'chat.qwenlm.ai',
    'chat.qwen.ai', 'meta.ai', 'www.meta.ai', 'perplexity.ai', 'www.perplexity.ai', 'www.google.com', 'github.com',
    'ai.ssoggy.com', 'schemas.openxmlformats.org', SVG_NAMESPACE
  ],
  cleanplaats: [
    SVG_NAMESPACE, 'github.com', 'mozilla.org', 'fukuchi.org', 'www.hzcdn.io', 'addons.mozilla.org', 'chromewebstore.google.com',
    'api.cleanplaats.com', 'www.cleanplaats.com', 'www.marktplaats.nl', 'www.2dehands.be', 'www.2ememain.be', 't.me', 'buymeacoffee.com'
  ],
  // Links, theme preset images and seasonal art that the original extension ships.
  studytools: [
    SVG_NAMESPACE, 'github.com', 'raw.githubusercontent.com', 'wallpapers.com', 'static.vecteezy.com', 'encrypted-tbn0.gstatic.com',
    'i.imgur.com', 'unpkg.com', 'external-preview.redd.it', 'calendar.magister.net', 'www.myinstants.com', 'www.creativefabrica.com',
    'static.wikia.nocookie.net', 'chromewebstore.google.com', 'discord.gg', 'paypal.me', 'qkeleq10.github.io'
  ]
};

describe('build metadata checks', () => {
  test('a valid header passes', () => {
    const meta = parseMeta(HEADER);
    assert.deepEqual(meta.noframes, ['']);
    assert.deepEqual(validateMeta(meta), []);
  });

  test('problems are reported', () => {
    const broken = HEADER.replace('https://example.com/*', 'about:blank')
      .replace('GM.getValue', 'GM_notification')
      .replace('document-idle', 'whenever')
      .replace('// @version      0.1.0\n', '');
    const problems = validateMeta(parseMeta(broken), { takenNames: ['Demo'] }).join('\n');
    for (const expected of [/@version/, /already used/, /@run-at whenever/, /invalid @match about:blank/, /unsupported @grant GM_notification/]) {
      assert.match(problems, expected);
    }
    assert.throws(() => parseMeta('console.log(1)'), /metadata block missing/);
  });

  test('grants must match the APIs in the bundle', () => {
    const meta = parseMeta(HEADER);
    assert.deepEqual(checkGrants(meta, 'GM.getValue("a")'), []);
    assert.deepEqual(checkGrants(meta, 'GM.setValue("a", 1)'), ['GM.setValue is used without @grant', '@grant GM.getValue is never used']);
  });

  test('an unknown script is refused', async () => {
    await assert.rejects(bundle('uitvl'), /unknown script "uitvl"/);
  });

  test('the hand-written scripts are copied to dist unchanged', async () => {
    for (const slug of SINGLE_FILES) assert.ok((await bundle(slug)) === (await readFile(distPath(slug), 'utf8')), `run: npm run build -- ${slug}`);
  });
});

for (const slug of SLUGS.filter((name) => existsSync(distPath(name)))) {
  describe(`dist/${slug}.user.js`, async () => {
    const code = await readFile(distPath(slug), 'utf8');

    test('is up to date with src', async () => {
      assert.ok((await bundle(slug)) === code, `run: npm run build -- ${slug}`);
    });

    test('uses no API that Userscripts lacks', () => {
      for (const name of FORBIDDEN) assert.ok(!code.includes(name), name);
    });

    test('mentions no host that is not accounted for', () => {
      const hosts = new Set([...code.matchAll(/\bhttps?:\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map(([, host]) => host.toLowerCase()));
      const unexpected = [...hosts].filter((host) => !(ALLOWED_HOSTS[slug] || []).includes(host));
      assert.deepEqual(unexpected, []);
    });
  });
}
