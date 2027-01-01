import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, test } from 'node:test';

const require = createRequire(import.meta.url);
require('../../src/ai-chat-export/src/excerpt-utils.js');
const { splitTextOnExcerpts, transformExcerptBlocks } = globalThis.AIChatExportExcerptUtils;
const { convertToDOCX, convertToHTML, convertToJSON, convertToMarkdown, convertToText, sanitizeFilename } = require('../../src/ai-chat-export/src/export-utils.js');
const HEADER = 'excerpt_from_previous_claude_message.txt:\n\n';

function readStoredZip(buffer) {
  const entries = {};
  let offset = 0;
  while (offset + 4 <= buffer.length && buffer.readUInt32LE(offset) === 0x04034b50) {
    const size = buffer.readUInt32LE(offset + 18);
    const nameLength = buffer.readUInt16LE(offset + 26);
    const extraLength = buffer.readUInt16LE(offset + 28);
    const name = buffer.subarray(offset + 30, offset + 30 + nameLength).toString();
    const start = offset + 30 + nameLength + extraLength;
    entries[name] = buffer.subarray(start, start + size).toString();
    offset = start + size;
  }
  return entries;
}

describe('excerpt utilities', () => {
  test('leaves text without excerpts unchanged', () => {
    assert.deepEqual(splitTextOnExcerpts('plain text'), [{ type: 'markdown', content: 'plain text' }]);
    assert.deepEqual(splitTextOnExcerpts(''), [{ type: 'markdown', content: '' }]);
  });

  test('splits fenced excerpts and preserves surrounding markdown', () => {
    const text = `Before\n\n${HEADER}\`\`\`txt\nQuoted <text>\n\`\`\`\nAfter`;
    assert.deepEqual(splitTextOnExcerpts(text), [
      { type: 'markdown', content: 'Before\n\n' },
      { type: 'excerpt', content: 'Quoted <text>' },
      { type: 'markdown', content: '\nAfter' }
    ]);
  });

  test('splits plain excerpts at the next paragraph', () => {
    assert.deepEqual(splitTextOnExcerpts(`${HEADER}plain quote\n\nafter`), [
      { type: 'excerpt', content: 'plain quote' },
      { type: 'markdown', content: '\n\nafter' }
    ]);
  });

  test('transforms only excerpt blocks', () => {
    const text = `Before${HEADER}\`\`\`\nquoted\n\`\`\``;
    assert.equal(transformExcerptBlocks(text, (content) => `> ${content}`), 'Before> quoted');
  });
});

describe('export conversion utilities', () => {
  test('Markdown includes roles, thinking, and normalized excerpts', () => {
    const result = convertToMarkdown('Demo', [
      { source: 'user', message: 'Hello **world**' },
      { source: 'claude', message: `${HEADER}\`\`\`\nquoted\n\`\`\``, thinking: 'First\nSecond' },
      { source: 'unknown', message: 'Other' }
    ]);
    assert.match(result, /^# Demo\n\n## You\n\nHello \*\*world\*\*/);
    assert.match(result, /## Claude\n\n\n> \*\*Thinking:\*\*\n> First\n> Second\n> \*\*Quoted excerpt\*\*\n>\n> quoted/);
    assert.match(result, /## Assistant\n\nOther/);
  });

  test('plain text removes Markdown formatting but keeps content and links', () => {
    const result = convertToText('Demo', [{
      source: 'user',
      message: '# Title\n\n**Bold** and [site](https://example.com).\n\n```js\nconst x = 1;\n```'
    }]);
    assert.match(result, /^Demo\n====\n\nYou:\n/);
    assert.match(result, /Title/);
    assert.match(result, /Bold and site \(https:\/\/example\.com\)\./);
    assert.match(result, /const x = 1;/);
    assert.doesNotMatch(result, /\*\*|```|# Title/);
  });

  test('HTML escapes raw markup and blocks unsafe link schemes', () => {
    const result = convertToHTML('<Demo>', [{
      source: 'user',
      message: 'Raw <img src=x> & **bold** [bad](javascript:alert(1)) [good](https://example.com?a=1&b=2)\n\n```js\nif (1 < 2) {\n```'
    }]);
    assert.match(result, /<title>&lt;Demo&gt;<\/title>/);
    assert.match(result, /Raw &lt;img src=x> &amp; <strong>bold<\/strong>/);
    assert.match(result, /href="#"/);
    assert.match(result, /href="https:\/\/example\.com\?a=1&amp;b=2"/);
    assert.match(result, /<pre><code class="language-js">if \(1 &lt; 2\) \{<\/code><\/pre>/);
    assert.doesNotMatch(result, /<img src=x>/);
  });

  test('JSON has a timestamp and normalized messages without thinking', () => {
    const result = JSON.parse(convertToJSON('Demo', [{ source: 'user', message: `${HEADER}\`\`\`\nquoted\n\`\`\``, thinking: 'ignored' }]));
    assert.equal(result.title, 'Demo');
    assert.ok(Number.isFinite(Date.parse(result.exportedAt)));
    assert.deepEqual(result.messages, [{ source: 'user', message: '> **Quoted excerpt**\n>\n> quoted' }]);
  });

  test('DOCX is a stored ZIP package with escaped document XML', () => {
    const buffer = Buffer.from(convertToDOCX('A <B>', [{ source: 'user', message: 'Hello **world** & all' }]));
    const entries = readStoredZip(buffer);
    assert.deepEqual(Object.keys(entries), ['[Content_Types].xml', '_rels/.rels', 'word/document.xml', 'word/_rels/document.xml.rels']);
    assert.match(entries['[Content_Types].xml'], /wordprocessingml\.document\.main\+xml/);
    assert.match(entries['word/document.xml'], /A &lt;B&gt;/);
    assert.match(entries['word/document.xml'], /Hello world &amp; all/);
    assert.notEqual(buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])), -1);
  });

  test('filenames are portable, bounded, and never empty', () => {
    assert.equal(sanitizeFilename('Sorting: a list?'), 'Sorting_a_list');
    assert.equal(sanitizeFilename('my_file-name 2'), 'my_file-name_2');
    assert.equal(sanitizeFilename('***'), 'conversation');
    assert.equal(sanitizeFilename('a'.repeat(120)).length, 100);
  });
});
