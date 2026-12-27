import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { after, afterEach, before, describe, test } from 'node:test';
import { ROOT } from '../build.mjs';
import { BROWSERS, bundleForTest, createEnvironment, loadDist, waitUntil } from './helpers/browser.mjs';

const ORIGINAL = path.join(ROOT, 'src', 'ai-chat-export', 'original');
const FIXTURES = path.join(ROOT, 'tests', 'fixtures', 'ai-chat-export');

const SITES = {
  claude: { url: 'https://claude.ai/chat/1', messages: 7, csp: "script-src 'nonce-fixture' 'strict-dynamic'; style-src 'self'" },
  chatgpt: { url: 'https://chatgpt.com/c/rome', messages: 8, csp: "script-src 'nonce-fixture' 'strict-dynamic'; style-src 'unsafe-inline'" },
  gemini: { url: 'https://gemini.google.com/app/1', messages: 6, csp: "require-trusted-types-for 'script'; script-src 'nonce-fixture'" },
  deepseek: { url: 'https://chat.deepseek.com/a/chat/s/1', messages: 4 },
  mistral: { url: 'https://chat.mistral.ai/chat/1', messages: 2 },
  qwen: { url: 'https://chat.qwen.ai/c/1', messages: 2 },
  meta: { url: 'https://www.meta.ai/c/1', messages: 2 },
  perplexity: { url: 'https://www.perplexity.ai/search/1', messages: 2 },
  google: { url: 'https://www.google.com/search?q=why+is+the+sky+blue', messages: 2 }
};

// The port deliberately leaves $...$ math unescaped; the original runs Turndown's escaping over it.
const unescapeMath = (markdown) =>
  markdown.replace(/(```[\s\S]*?```)|\$([^$\n]+)\$/g, (match, code, math) => code || `$${math.replace(/\\(.)/g, '$1')}$`);

const AI_ANSWER = '<div data-container-id="main-col"><p>Because of <strong>Rayleigh scattering</strong>.</p></div>';

for (const browserName of BROWSERS) {
  describe(`AI-Chat-Export (${browserName})`, () => {
    let env;
    let script;
    let originalContent;
    let xhr;
    const opened = [];

    before(async () => {
      env = await createEnvironment(browserName, { gmXhr: (details) => xhr(details) });
      script = await loadDist('ai-chat-export');
      originalContent = await bundleForTest(`import ${JSON.stringify(path.join(ORIGINAL, 'content', 'main.js'))};`);
    });
    afterEach(() => env.release(...opened.splice(0)));
    after(() => env.close());

    const open = async (site, { scripts = [script], csp = SITES[site].csp } = {}) => {
      const body = await readFile(path.join(FIXTURES, `${site}.html`), 'utf8');
      const reader = await readFile(path.join(ORIGINAL, 'content', 'claude_react_reader.js'), 'utf8');
      const serve = (url) =>
        url.pathname === '/content/claude_react_reader.js'
          ? { contentType: 'text/javascript', body: reader }
          : { contentType: 'text/html; charset=utf-8', body, headers: csp ? { 'content-security-policy': csp } : {} };
      const { url } = SITES[site];
      const tab = await env.open(url, { scripts, hosts: { [new URL(url).host]: serve } });
      opened.push(tab);
      if (site === 'google') await tab.page.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), AI_ANSWER);
      return tab;
    };

    const openDialog = async (page) => {
      await page.getByRole('button', { name: 'Export this chat' }).click();
      const dialog = page.getByRole('dialog', { name: 'AI-Chat-Export' });
      await dialog.waitFor();
      return dialog;
    };

    const download = async (page, dialog, label) => {
      const [file] = await Promise.all([page.waitForEvent('download'), dialog.getByRole('button', { name: label, exact: true }).click()]);
      return { name: file.suggestedFilename(), path: await file.path(), text: await readFile(await file.path(), 'utf8') };
    };

    const clipboard = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('__GMLOG__clipboard') || '[]').at(-1)?.data);

    const sharedMessages = async (page) => {
      const before = env.requests.length;
      xhr = () => ({ status: 201, responseText: '{"id":"abc123"}' });
      const dialog = await openDialog(page);
      await dialog.getByRole('button', { name: 'Share Online' }).click();
      await dialog.getByText('Link copied').waitFor({ timeout: 20000 });
      assert.equal(env.requests.length, before + 1);
      return JSON.parse(env.requests.at(-1).data);
    };

    const originalMessages = async (site) => {
      const { page } = await open(site, { scripts: [], csp: '' });
      return page.evaluate(async (code) => {
        let listener;
        window.chrome = {
          runtime: { getURL: (file) => `/${file}`, onMessage: { addListener: (callback) => (listener = callback) } }
        };
        new Function(code)();
        const response = await new Promise((resolve) => listener({ action: 'getMessages' }, {}, resolve));
        if (response.error) throw new Error(response.error);
        return response.messages;
      }, originalContent);
    };

    for (const [site, { messages: count }] of Object.entries(SITES)) {
      test(`${site}: reads the same messages as the original extension`, async () => {
        const { page, errors } = await open(site);
        const actual = await sharedMessages(page);
        assert.equal(actual.content.length, count);
        assert.deepEqual(errors, []);
        const expected = await originalMessages(site);
        if (site === 'qwen') for (const message of expected.content) if (message.source === 'claude') message.source = 'qwen';
        for (const message of expected.content) message.message = unescapeMath(message.message);
        assert.deepEqual(actual, expected);
      });
    }

    test('works on pages that forbid turning text into HTML', async () => {
      // Whether a browser holds scripts to that rule differs per version, so here the parser itself refuses.
      const refuses = { file: 'refuses.user.js', meta: { ...script.meta, 'run-at': ['document-start'] }, code: "DOMParser.prototype.parseFromString = Document.prototype.write = () => { throw new TypeError('This document requires TrustedHTML assignment.'); };" };
      for (const site of ['gemini', 'claude']) {
        const { page, errors } = await open(site, { scripts: [refuses, script] });
        assert.equal((await sharedMessages(page)).content.length, SITES[site].messages);
        assert.deepEqual(errors, []);
      }
    });

    test('claude: Markdown, JSON, text and DOCX files have the content and a sane name', async () => {
      const { page } = await open('claude');
      const dialog = await openDialog(page);

      const markdown = await download(page, dialog, '.MD');
      assert.equal(markdown.name, 'Sorting_a_list_in_Python_-_Claude.md');
      assert.match(markdown.text, /^# Sorting a list in Python - Claude\n\n## You\n\nHow do I sort a list in \*\*Python\*\*\?\n/);
      assert.match(markdown.text, /```python\nnumbers = \[3, 1, 2\]\nprint\(sorted\(numbers\)\)\nif 1 < 2 and 3 > 2:\n    print\("<b>ok<\/b>"\)\n```/);
      assert.match(markdown.text, /> \*\*Artifact: sort\.py\*\*\n```python\ndef sort\(x\):\n    return sorted\(x\)\n```/);
      assert.match(markdown.text, /\[Artifact: Unreadable - content extraction failed\]/);
      assert.match(markdown.text, /> \*\*Quoted excerpt\*\*\n>\n> sorts in place/);
      assert.match(markdown.text, /\| Call \| Result \|\n\| --- \| --- \|/);
      assert.match(markdown.text, /\$n \\log n\$/);
      assert.match(markdown.text, /\$x_1 \\cdot y\^\*\$/);
      assert.ok(markdown.text.includes('```bash\necho "$a\\\\$b" # x_1 * 2\n```'), markdown.text);

      const json = JSON.parse((await download(page, dialog, '.JSON')).text);
      assert.deepEqual(Object.keys(json), ['title', 'exportedAt', 'messages']);
      assert.deepEqual(json.messages.map(({ source }) => source), ['user', 'claude', 'user', 'claude', 'claude', 'claude', 'user']);

      const text = await download(page, dialog, '.TXT');
      assert.match(text.text, /^Sorting a list in Python - Claude\n=+\n\nYou:\nHow do I sort a list in Python\?/);

      const docx = await download(page, dialog, '.DOCX');
      assert.match(docx.name, /\.docx$/);
      assert.match(execFileSync('unzip', ['-p', docx.path, 'word/document.xml']).toString(), /How do I sort a list in Python\?/);
      execFileSync('unzip', ['-tq', docx.path]);
    });

    test('claude: artifacts are found on the redesigned page too', async () => {
      const { page } = await open('claude');
      await page.evaluate(() => {
        // The card as in claude.ai build 9abbb1f586 (December 2026): other class, and the artifact is a prop of the component around it.
        const card = (title) => `<div class="group/artifact-block relative isolate flex"><button aria-label="Open"></button><div><div>${title}</div><div>Code · Version 2</div></div></div>`;
        document.querySelectorAll('.artifact-block-cell').forEach((cell) => cell.remove());
        document.querySelectorAll('.font-claude-response')[1].insertAdjacentHTML('beforeend', card('sort.py'));
        document.querySelectorAll('.font-claude-response')[1].insertAdjacentHTML('afterend', card('Unreadable'));
        const [first, second] = document.querySelectorAll('[class~="group/artifact-block"]');
        const component = { memoizedProps: { properties: { id: 'a1', title: 'sort.py', language: 'python', content: 'def sort(x):\n    return sorted(x)', onOpen() {} } } };
        first.__reactFiber$abc = { memoizedProps: { children: [{ props: { artifactId: 'a1' } }] }, return: component };
        second.__reactFiber$abc = { memoizedProps: { children: [] }, return: { memoizedProps: {}, return: null } };
      });
      const dialog = await openDialog(page);
      const { text } = await download(page, dialog, '.MD');
      assert.equal(text.match(/sort\.py/g).length, 1);
      assert.match(text, /> \*\*Artifact: sort\.py\*\*\n```python\ndef sort\(x\):\n    return sorted\(x\)\n```/);
      assert.match(text, /\[Artifact: Unreadable - content extraction failed\]/);
    });

    test('claude: the text around an artifact is kept when only the fallback finds the reply', async () => {
      const { page } = await open('claude');
      await page.evaluate(() => {
        const reply = document.querySelectorAll('.font-claude-response')[1];
        reply.className = 'font-serif';
        reply.innerHTML = '<p>Text before the card.</p><div class="group/artifact-block"><div>sort.py</div></div><p>Text after the card.</p>';
      });
      const dialog = await openDialog(page);
      const { text } = await download(page, dialog, '.MD');
      assert.match(text, /Text before the card\.\s+Text after the card\./);
      assert.match(text, /Artifact: sort\.py/);
    });

    test('claude: the HTML file shows markup from the chat as text and drops script links', async () => {
      const { page } = await open('claude');
      const dialog = await openDialog(page);
      const html = await download(page, dialog, '.HTML');
      const { page: viewer } = await env.open('/plain', { scripts: [] }).catch(() => ({}));
      await viewer.setContent(html.text);
      const seen = await viewer.evaluate(() => ({
        pwned: window.pwned,
        images: document.images.length,
        links: [...document.links].map((link) => link.getAttribute('href')),
        code: document.querySelector('pre code').textContent,
        cells: [...document.querySelectorAll('td')].map((cell) => cell.textContent),
        text: document.body.textContent
      }));
      assert.equal(seen.pwned, undefined);
      assert.equal(seen.images, 0);
      assert.deepEqual(seen.links, ['https://docs.python.org/3/howto/sorting.html', '#']);
      assert.match(seen.code, /if 1 < 2 and 3 > 2:\n {4}print\("<b>ok<\/b>"\)/);
      assert.deepEqual(seen.cells, ['sorted(x)', 'new list', 'x.sort()', 'None<br>x changes']);
      assert.match(seen.text, /Raw text: <img src=x onerror="window\.pwned = 1"> and AT&T\./);
    });

    test('deepseek: <think> becomes thinking', async () => {
      const { page } = await open('deepseek');
      const { content } = await sharedMessages(page);
      assert.deepEqual(content[1], { source: 'deepseek', message: 'No, **91 = 7 × 13**.', thinking: '91 = 7 * 13' });
      const markdown = await download(page, page.getByRole('dialog', { name: 'AI-Chat-Export' }), '.MD');
      assert.match(markdown.text, /> \*\*Thinking:\*\*\n> 91 = 7/);
    });

    test('copy puts Markdown on the clipboard', async () => {
      const { page } = await open('mistral');
      const dialog = await openDialog(page);
      await dialog.getByRole('button', { name: 'Copy as Markdown' }).click();
      await dialog.getByText('Copied').waitFor();
      const copied = (await clipboard(page)) ?? (await page.evaluate(() => navigator.clipboard.readText()));
      assert.equal(copied, '# Cheese pairing\n\n## You\n\nWhich wine with Comté?\n\n---\n\n## Mistral\n\nVin jaune, or a *dry white*.\n\n---\n\n');
    });

    test('share uploads once, copies the link and opens it; failures are explained', async () => {
      const { page } = await open('meta');
      const messages = await sharedMessages(page);
      const request = env.requests.at(-1);
      assert.equal(request.method, 'POST');
      assert.equal(request.url, 'https://ai.ssoggy.com/api/chats');
      assert.equal(request.headers['Content-Type'], 'application/json');
      assert.equal(messages.title, 'Dog names');
      assert.equal((await clipboard(page)) ?? (await page.evaluate(() => navigator.clipboard.readText())), 'https://ai.ssoggy.com/c/abc123');
      assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('__GMLOG__openInTab'))), [{ url: 'https://ai.ssoggy.com/c/abc123', background: false }]);

      const dialog = page.getByRole('dialog', { name: 'AI-Chat-Export' });
      await page.evaluate(() => localStorage.setItem('__GM_CLIPBOARD_FAILS__', '1'));
      await dialog.getByRole('button', { name: 'Share Online' }).click();
      await dialog.getByText('Could not copy. Your link: https://ai.ssoggy.com/c/abc123').waitFor();
      await waitUntil(() => page.evaluate(() => JSON.parse(localStorage.getItem('__GMLOG__openInTab')).length === 2), { message: 'link still opened' });
      await page.evaluate(() => localStorage.removeItem('__GM_CLIPBOARD_FAILS__'));
      for (const [reply, expected] of [
        [{ status: 0 }, /Could not reach ai\.ssoggy\.com/],
        [{ status: 500, responseText: 'something went wrong!' }, /Server error: 500 - something went wrong!/],
        [{ status: 200, responseText: '{}' }, /did not return a link/]
      ]) {
        xhr = () => reply;
        await dialog.getByRole('button', { name: 'Share Online' }).click();
        await dialog.getByText(expected).waitFor();
        await waitUntil(() => dialog.getByRole('button', { name: 'Share Online' }).isEnabled(), { message: 'buttons enabled again' });
      }
    });

    test('chatgpt: collects unmounted turns, restores the scroll position and follows in-page navigation', async () => {
      const { page } = await open('chatgpt');
      const scrollTop = () => page.evaluate(() => document.getElementById('scroller').scrollTop);
      await page.evaluate(() => (document.getElementById('scroller').scrollTop = 1200));
      await page.waitForTimeout(500);
      const before = await scrollTop();
      assert.ok(before > 1000);
      const rome = await sharedMessages(page);
      assert.equal(rome.title, 'Trip to Rome');
      assert.deepEqual(rome.content.map(({ message }) => message.split('\n')[0]), [
        'Plan a trip to Rome', 'Day **1**: Colosseum', 'And day 2? See plan.pdf', 'Vatican', 'What about food?', 'Try *cacio e pepe*.', 'Budget?', 'About 300 euro.'
      ]);
      assert.ok(Math.abs((await scrollTop()) - before) < 20, `scroll restored to ${await scrollTop()}, was ${before}`);

      await page.keyboard.press('Escape');
      await page.evaluate(() => openChat('/c/paris', 'Trip to Paris'));
      const paris = await sharedMessages(page);
      assert.deepEqual(paris, {
        title: 'Trip to Paris',
        content: [
          { source: 'user', message: 'Plan a trip to Paris' },
          { source: 'chatgpt', message: 'Louvre first.' }
        ]
      });
    });

    test('google: the button only shows when there is an AI answer', async () => {
      const { url } = SITES.google;
      const body = await readFile(path.join(FIXTURES, 'google.html'), 'utf8');
      const tab = await env.open(url, { scripts: [script], hosts: { 'www.google.com': () => ({ contentType: 'text/html', body }) } });
      opened.push(tab);
      const button = tab.page.getByRole('button', { name: 'Export this chat' });
      await tab.page.waitForTimeout(500);
      assert.equal(await button.isVisible(), false);
      await tab.page.evaluate((html) => document.body.insertAdjacentHTML('beforeend', html), AI_ANSWER);
      await button.waitFor();
    });

    test('an empty chat gives a clear message, and the button survives a page that clears the body', async () => {
      const { page } = await open('mistral');
      await page.evaluate(() => document.body.replaceChildren());
      const dialog = await openDialog(page);
      await dialog.getByRole('button', { name: '.MD', exact: true }).click();
      await dialog.getByText('Conversation is empty or could not be extracted.').waitFor();
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'detached' });
    });
  });
}
