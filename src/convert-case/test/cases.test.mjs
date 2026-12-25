// Unit + differential tests for the Convert Case engine.
//
//   node test/cases.test.mjs
//
// The ported engine (extracted from src/index.js between the @engine-start /
// @engine-end markers) is compared against the *original* XPI code: the raw
// pure-function block is sliced out of original/content/main.js and evaluated
// in a separate Node vm context, so every result is checked against the real
// upstream implementation, not against hand-written guesses.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(here, '..');
const userscriptPath = path.join(projectDir, 'src', 'index.js');
const originalPath = path.join(projectDir, 'original', 'content', 'main.js');

const source = fs.readFileSync(userscriptPath, 'utf8');

const EXPORT_FNS = [
  ['toLowerCase', 'me'],
  ['toUpperCase', 'Se'],
  ['toSentenceCase', 'Me'],
  ['toCapitalizedCase', 'Pe'],
  ['toAlternatingCase', 'Le'],
  ['toInverseCase', 'Re'],
  ['toTitleCase', 'Ie'],
  ['toSlug', 'rt'],
  ['toCamelCase', 'Ve'],
  ['toPascalCase', 'He'],
  ['toSnakeCase', 'Ue'],
  ['toConstantCase', 'We'],
  ['toKebabCase', 'Ge'],
  ['toDotCase', 'Ke'],
  ['toNoAccents', 'it'],
  ['toNoCase', 'qe'],
  ['applyProperNouns', 'w'],
  ['withEdges', 'pe'],
  ['transliterations', 'et'],
];

function loadPorted(navigatorLanguage = 'en-US') {
  const startMarker = '// @engine-start';
  const endMarker = '// @engine-end';
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker);
  assert.ok(start !== -1 && end > start, 'src/index.js contains @engine-start / @engine-end markers');
  const chunk = source.slice(start + startMarker.length, end);
  const ctx = { navigator: { language: navigatorLanguage } };
  return vm.runInNewContext(`${chunk}\n;cases;`, ctx, { filename: 'ported-engine.js' });
}

function loadOriginal(navigatorLanguage = 'en-US') {
  const raw = fs.readFileSync(originalPath, 'utf8');
  const a = raw.indexOf('var m=`.NET,3G');
  const b = raw.indexOf('var z={getSelection:lt');
  assert.ok(a !== -1 && b > a, 'located the pure engine block in original/content/main.js');
  const exported = `;({${EXPORT_FNS.map(([name, orig]) => `${name}:${orig}`).join(',')},TITLE_CASE_EXCEPTIONS:C});`;
  const ctx = { navigator: { language: navigatorLanguage } };
  return vm.runInNewContext(raw.slice(a, b) + exported, ctx, { filename: 'original-engine.js' });
}

const ported = loadPorted('en-US');
const original = loadOriginal('en-US');

let checks = 0;
function check(condition, message) {
  checks++;
  assert.ok(condition, message);
}
function plain(value) {
  // Normalise cross-realm (vm) arrays/objects so deepEqual compares content only.
  return value === undefined ? value : JSON.parse(JSON.stringify(value));
}
function same(actual, expected, label) {
  checks++;
  assert.deepEqual(plain(actual), plain(expected), label);
}

// ---------------------------------------------------------------------------
// 1. Shape of the exported `cases` object
// ---------------------------------------------------------------------------

same(Object.keys(ported).sort(), [...EXPORT_FNS.map(([n]) => n), 'TITLE_CASE_EXCEPTIONS'].sort(), 'cases export keys');
same(ported.TITLE_CASE_EXCEPTIONS, original.TITLE_CASE_EXCEPTIONS, 'title-case exception list');
for (const [name] of EXPORT_FNS) {
  same(typeof ported[name], 'function', `cases.${name} is a function`);
}
same(ported.transliterations(), original.transliterations(), 'transliteration table');

// The only edits to the verbatim block are \uXXXX escapes for invisible
// combining marks; make sure none slipped back in as raw characters.
const engineChunk = source.slice(source.indexOf('// @engine-start'), source.indexOf('// @engine-end'));
check(!/[\u0300-\u036f]/.test(engineChunk), 'engine block has no raw combining marks (all escaped)');

// ---------------------------------------------------------------------------
// 2. Documented expectations for the ten shortcut conversions
// ---------------------------------------------------------------------------

const EN = { language: 'en' };
const expectations = [
  ['toLowerCase', 'Hello World', {}, 'hello world'],
  ['toLowerCase', 'İSTANBUL', {}, 'istanbul'],
  ['toUpperCase', 'Hello World', {}, 'HELLO WORLD'],
  ['toUpperCase', 'straße', { language: 'de' }, 'STRAẞE'],
  ['toTitleCase', 'hello world', EN, 'Hello World'],
  ['toTitleCase', 'github copilot is cool', EN, 'GitHub Copilot Is Cool'],
  ['toTitleCase', 'iphone and macos at github', EN, 'iPhone and macOS at GitHub'],
  ['toTitleCase', 'the lord of the rings: the fellowship of the ring', EN, 'The Lord of the Rings: The Fellowship of the Ring'],
  ['toTitleCase', 'a tale of two cities', EN, 'A Tale of Two Cities'],
  ['toTitleCase', 'war and peace', EN, 'War and Peace'],
  ['toTitleCase', 'the quick brown fox jumps over the lazy dog', EN, 'The Quick Brown Fox Jumps Over the Lazy Dog'],
  ['toTitleCase', 'hello_world foo-bar', EN, 'Hello_world Foo-Bar'],
  ['toTitleCase', 'power rangers', { language: 'en', proper_nouns_enabled: false }, 'Power Rangers'],
  ['toSentenceCase', 'hello world. this is a test! is it? yes.', EN, 'Hello world. This is a test! Is it? Yes.'],
  ['toSentenceCase', 'i love new york', EN, 'I love New York'],
  ['toSentenceCase', 'i am here', { language: 'nl' }, 'I am here'],
  ['toCamelCase', 'Hello World', {}, 'helloWorld'],
  ['toCamelCase', 'helloWorld foo-bar_baz', {}, 'helloWorldFooBarBaz'],
  ['toSnakeCase', 'helloWorld foo-bar', {}, 'hello_world_foo_bar'],
  ['toSnakeCase', 'helloWorld foo-bar_baz', {}, 'hello_world_foo_bar_baz'],
  ['toKebabCase', 'helloWorld foo_bar', {}, 'hello-world-foo-bar'],
  ['toKebabCase', 'helloWorld foo-bar_baz', {}, 'hello-world-foo-bar-baz'],
  ['toConstantCase', 'helloWorld foo-bar', {}, 'HELLO_WORLD_FOO_BAR'],
  ['toSlug', 'café naïve résumé', EN, 'cafe-naive-resume'],
  ['toSlug', 'Hello, World! 100% & more', EN, 'hello-world-100-and-more'],
  ['toSlug', 'Привет мир', EN, 'privet-mir'],
  ['toInverseCase', 'Hello World', {}, 'hELLO wORLD'],
  ['toCapitalizedCase', 'hello world', {}, 'Hello World'],
  ['toAlternatingCase', 'Hello World', {}, 'hElLo wOrLd'],
  ['toAlternatingCase', 'istanbul', { language: 'tr' }, 'İsTaNbUl'],
  ['toPascalCase', 'hello_world-foo bar', {}, 'HelloWorldFooBar'],
  ['toDotCase', 'helloWorld foo_bar', {}, 'hello.world.foo.bar'],
  ['toNoCase', 'helloWorld foo_bar', {}, 'hello world foo bar'],
  ['toNoAccents', 'café naïve résumé', EN, 'cafe naive resume'],
];
for (const [fn, input, opts, expected] of expectations) {
  same(ported[fn](input, opts), expected, `${fn}(${JSON.stringify(input)}, ${JSON.stringify(opts)})`);
  same(original[fn](input, opts), expected, `original sanity: ${fn}(${JSON.stringify(input)})`);
}

// withEdges keeps leading/trailing whitespace outside the converter (used by the
// userscript so a selected trailing newline is not lost).
same(ported.withEdges('  hello world\n', (core) => ported.toUpperCase(core, EN)), '  HELLO WORLD\n', 'withEdges keeps edges');
same(ported.withEdges('   \n', (core) => ported.toUpperCase(core, EN)), '   \n', 'withEdges leaves whitespace-only text alone');

// ---------------------------------------------------------------------------
// 3. Differential fuzz vs. the original engine
// ---------------------------------------------------------------------------

const CURATED = [
  '', ' ', '  ', '\n', 'hello', 'hello world', 'Hello World', 'HELLO WORLD',
  'helloWorld foo-bar_baz', 'snake_case_to-camel Case', 'XMLHttpRequest parser', 'foo2bar 3g',
  '  hello world  ', '\n hello \t\n', 'hello\nworld\n  indented', 'mixed lines\r\nsecond line',
  'hello   world', 'one.two.three', 'one/two\\three', 'a & b', 'AT&T and P&L', 'hello-world-foo',
  'github copilot is cool', 'i love new york', 'i am', 'i', 'I', 'İ', 'ı', 'İSTANBUL', 'istanbul',
  'this is a test: the beginning', 'the end. the beginning', 'A tale of two cities: a story',
  "O'Brien's cat", 'McDonald’s and iPhone', 'van gogh and da vinci', 'new york city',
  'the lord of the rings', 'a trip to the moon', 'war and peace', 'convert case', 'stack overflow',
  'hugging face', 'civil war', 'dark ages', 'ice age', '3g 4g 5g', 'openai chatgpt npm react typescript',
  'Hello. i am here. e.g. this is fine. what about this? yes!', 'dr. smith went to the u.s. on jan 5th.',
  'is this a question? i think so!', '“quoted text” and "more"', 'almost "this" (that) [these]',
  'café naïve résumé', 'Ærøskøbing ß ı İstanbul', 'ΣΟΦΟΣ ΟΔΟΣ', 'σοφος οδος', 'Ελληνικά κείμενο',
  'ΣΟΦΟΣ, ΟΔΟΣ ΚΑΙ ΣΟΦΙΑ', 'ΆΈΉΊΌΎΏ ΐ Ϊ Ϋ', 'ǆungla ǉubav ǌiva', 'ﬁle ﬂow', 'emoji 😀 test',
  'Привет мир ёж', 'Привет, мир! Ёж в тумане', 'є ї й ю я ґ і', 'Ελλάδα και Κύπρος',
  'l\'amour de la vie', 'd\'accord', 'les misérables', 'die Straße ist groß', 'el niño y la niña',
  'il gatto e il cane', 'I am I', 'i am i', 'A', 'an', 'the', 'of', 'and', 'to', 'in', 'on',
  'THE QUICK BROWN FOX', 'the quick brown fox', 'a1 b2 c3', 'x_y-z w', '-leading and trailing-',
  '(hello) [world] {again}', 'hello... world?! yes', 'hello\rworld', 'tab\tseparated\tvalues',
  'multiple    spaces   between', 'MiXeD CaSe StRiNg', 'camelCase', 'PascalCase', 'kebab-case',
  'CONSTANT_CASE', 'dot.case', 'Title Case', 'Sentence case', 'slug-ify me', 'no accents: à é î õ ü ç ñ',
  'u\u0308 combining', 'e\u0301clair', 'Ω ohm', 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ', 'αβγδεζηθικλμνξοπρστυφχψω',
  'ς σ Σ', 'Half-Life 2', 'C++ and C#', 'F#', '.NET', 'Node.js', 'Next.js', 'Vue.js', 'three.js',
  'foo\'s bar\'s', 'rock ’n’ roll', '’quoted’', '«guillemets»', '¿qué?', '¡hola!',
];

function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const POOL = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q', 'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
  '0', '1', '2', '3', '9', ' ', ' ', ' ', '-', '_', '.', ',', '!', '?', ':', ';', '/', '\\', '&', '(', ')', '"', "'",
  '’', '‘', '“', '”', '–', '—', '\n', '\t', 'é', 'ü', 'ß', 'İ', 'ı', 'Σ', 'σ', 'ς', 'Ж', 'ж', 'ё', '😀',
];
const rng = makeRng(0xC0FFEE);
const FUZZ = [];
for (let i = 0; i < 140; i++) {
  const len = Math.floor(rng() * 34);
  let s = '';
  for (let j = 0; j < len; j++) s += POOL[Math.floor(rng() * POOL.length)];
  FUZZ.push(s);
}
const CORPUS = [...CURATED, ...FUZZ];

const OPTION_SETS = [
  undefined,
  {},
  { language: 'en' },
  { language: 'en-GB' },
  { language: 'nl' },
  { language: 'de' },
  { language: 'tr' },
  { language: 'el' },
  { language: 'fr' },
  { language: 'sl' },
  { language: 'it' },
  { language: 'es' },
  { language: 'en', proper_nouns_enabled: false },
  { language: 'en', ignore_list: [] },
  { language: 'en', ignore_list: ['hello', 'world', 'the'] },
  { ignore_list: ['a', 'an', 'and', 'as', 'at', 'but', 'by', 'en', 'for', 'if', 'in', 'is', 'of', 'on', 'or', 'the', 'to', 'via', 'vs'] },
  { proper_nouns_custom: ['mybrand', 'Foo Bar', 'GitHub'] },
];

const FUNCTION_NAMES = EXPORT_FNS.filter(([name]) => name !== 'withEdges' && name !== 'transliterations').map(([name]) => name);

const mismatches = [];
let compared = 0;
for (const fn of FUNCTION_NAMES) {
  for (const input of CORPUS) {
    for (const opts of OPTION_SETS) {
      compared++;
      const a = ported[fn](input, opts);
      const b = original[fn](input, opts);
      if (a !== b) mismatches.push({ fn, input, opts, ported: a, original: b });
    }
  }
}
check(mismatches.length === 0, `differential mismatches (options matrix): ${JSON.stringify(mismatches.slice(0, 5))}`);

// navigator.language ("auto" mode) variation, including Greek/Turkish/German paths.
for (const lang of ['en-US', 'en-GB', 'nl-NL', 'de-DE', 'tr-TR', 'el-GR', 'fr-FR', 'sl-SI']) {
  const p = loadPorted(lang);
  const o = loadOriginal(lang);
  for (const fn of FUNCTION_NAMES) {
    for (const input of CORPUS.slice(0, 180)) {
      for (const opts of [{}, { language: 'auto' }, { language: 'en' }]) {
        compared++;
        const a = p[fn](input, opts);
        const b = o[fn](input, opts);
        if (a !== b) mismatches.push({ fn, input, opts, lang, ported: a, original: b });
      }
    }
  }
}
check(mismatches.length === 0, `differential mismatches (auto language): ${JSON.stringify(mismatches.slice(0, 5))}`);

// withEdges + real converters, exactly how the userscript invokes the engine.
for (const input of CORPUS) {
  for (const fn of ['toLowerCase', 'toUpperCase', 'toTitleCase', 'toSentenceCase', 'toCamelCase', 'toSnakeCase', 'toSlug', 'toInverseCase']) {
    compared++;
    const a = ported.withEdges(input, (core) => ported[fn](core, EN));
    const b = original.withEdges(input, (core) => original[fn](core, EN));
    if (a !== b) mismatches.push({ fn: `withEdges+${fn}`, input, ported: a, original: b });
  }
}
check(mismatches.length === 0, `differential mismatches (withEdges): ${JSON.stringify(mismatches.slice(0, 5))}`);

console.log(`cases.test.mjs: OK — ${checks} assertions, ${compared} differential comparisons, 0 mismatches.`);
