import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';

export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const SLUGS = ['glazenbol', 'ai-chat-export', 'cleanplaats', 'studytools'];
// Tier 1: one hand-written file each, dist/ holds a copy.
export const SINGLE_FILES = ['uitval', 'live-list-total', 'claude-counter', 'convert-case', 'google-dark-mode'];
export const ALIAS = { '@shared': path.join(ROOT, 'shared') };

const META_KEYS = new Set([
  'name', 'namespace', 'version', 'description', 'author', 'license', 'icon', 'match', 'exclude-match', 'include',
  'exclude', 'inject-into', 'run-at', 'weight', 'require', 'updateURL', 'downloadURL', 'noframes', 'grant'
]);
const GM_APIS = new Set([
  'getValue', 'setValue', 'deleteValue', 'listValues', 'addStyle', 'setClipboard', 'openInTab', 'closeTab', 'getTab',
  'saveTab', 'xmlHttpRequest'
]);
const RUN_AT = new Set(['document-start', 'document-end', 'document-idle']);
const INJECT_INTO = new Set(['auto', 'content', 'page']);
const MATCH_PATTERN = /^(\*|https?):\/\/(\*|(\*\.)?[^/*:]+)\/\S*$/;

export const distPath = (slug) => path.join(ROOT, 'dist', `${slug}.user.js`);
const entryPath = (slug) => path.join(ROOT, 'src', slug, 'src', 'index.js');
const metaPath = (slug) => path.join(ROOT, 'src', slug, 'meta.txt');
const partsPath = (slug) => path.join(ROOT, 'src', slug, 'parts.mjs');

export function parseMeta(source) {
  const block = source.match(/^\/\/ ==UserScript==\r?\n([\s\S]*?)\r?\n\/\/ ==\/UserScript==/);
  if (!block) throw new Error('metadata block missing at the top of the file');
  const meta = {};
  for (const line of block[1].split(/\r?\n/)) {
    const [, key, value = ''] = line.match(/^\/\/ @([\w-]+)(?:\s+(.*\S))?\s*$/) || [];
    if (!key) throw new Error(`unreadable metadata line: ${line}`);
    (meta[key] ||= []).push(value);
  }
  return meta;
}

export function validateMeta(meta, { takenNames = [] } = {}) {
  const problems = [];
  const single = (key) => {
    if (meta[key]?.length !== 1 || !meta[key][0]) problems.push(`@${key} must appear exactly once`);
    return meta[key]?.[0];
  };
  for (const key of Object.keys(meta)) if (!META_KEYS.has(key)) problems.push(`@${key} is not supported by Userscripts`);
  const name = single('name');
  single('version');
  single('description');
  if (takenNames.includes(name)) problems.push(`@name "${name}" is already used by another script`);
  if (!RUN_AT.has(single('run-at'))) problems.push(`unknown @run-at ${meta['run-at']}`);
  if (!INJECT_INTO.has(single('inject-into'))) problems.push(`unknown @inject-into ${meta['inject-into']}`);
  if (!meta.match?.length) problems.push('at least one @match is required');
  for (const pattern of meta.match || []) if (!MATCH_PATTERN.test(pattern)) problems.push(`invalid @match ${pattern}`);
  for (const grant of meta.grant || []) {
    if (!grant.startsWith('GM.') || !GM_APIS.has(grant.slice(3))) problems.push(`unsupported @grant ${grant}`);
  }
  return problems;
}

export function checkGrants(meta, code) {
  const used = new Set([...code.matchAll(/\bGM\.(\w+)/g)].map(([, api]) => api).filter((api) => GM_APIS.has(api)));
  const granted = new Set((meta.grant || []).map((grant) => grant.slice(3)));
  return [
    ...[...used].filter((api) => !granted.has(api)).map((api) => `GM.${api} is used without @grant`),
    ...[...granted].filter((api) => !used.has(api)).map((api) => `@grant GM.${api} is never used`)
  ];
}

async function namesTakenByOthers(slug) {
  const files = (await readdir(path.join(ROOT, 'dist')).catch(() => [])).filter((file) => file.endsWith('.user.js'));
  const names = [];
  for (const file of files) {
    if (file === `${slug}.user.js`) continue;
    const [, name] = (await readFile(path.join(ROOT, 'dist', file), 'utf8')).match(/^\/\/ @name\s+(.*\S)/m) || [];
    if (name) names.push(name);
  }
  return names;
}

async function assemble(slug, banner, options) {
  const directory = path.join(ROOT, 'src', slug);
  const file = async (name) =>
    (await readFile(path.join(directory, name), 'utf8')).replace(/^\/\/# sourceMappingURL=.*$/gm, '').trimEnd();
  const { default: parts } = await import(pathToFileURL(partsPath(slug)));
  const body = await parts({
    file,
    literal: async (variable, name) => `var ${variable} = ${JSON.stringify(await file(name))};`,
    esm: async (entry, globalName) =>
      (await build({ ...options, entryPoints: [path.join(directory, entry)], globalName })).outputFiles[0].text.trimEnd()
  });
  return `${banner}\n\n(() => {\n${body.join('\n')}\n})();\n`;
}

export async function bundle(slug) {
  if (SINGLE_FILES.includes(slug)) return readFile(entryPath(slug), 'utf8');
  if (!SLUGS.includes(slug)) throw new Error(`unknown script "${slug}", expected one of: ${[...SINGLE_FILES, ...SLUGS].join(', ')}`);
  const banner = (await readFile(metaPath(slug), 'utf8')).trim();
  const meta = parseMeta(banner);
  const problems = validateMeta(meta, { takenNames: await namesTakenByOthers(slug) });

  const options = {
    absWorkingDir: ROOT,
    bundle: true,
    write: false,
    alias: ALIAS,
    format: 'iife',
    platform: 'browser',
    target: 'safari16',
    charset: 'utf8',
    legalComments: 'inline',
    logLevel: 'warning',
    loader: { '.page.js': 'text', '.css': 'text', '.svg': 'text', '.html': 'text', '.png': 'dataurl', '.ttf': 'dataurl' },
    define: {
      __SCRIPT_NAME__: JSON.stringify(meta.name?.[0]),
      __SCRIPT_VERSION__: JSON.stringify(meta.version?.[0])
    }
  };

  const code = existsSync(partsPath(slug))
    ? await assemble(slug, banner, options)
    : (await build({ ...options, entryPoints: [entryPath(slug)], banner: { js: `${banner}\n` } })).outputFiles[0].text;
  new Function(code);
  problems.push(...checkGrants(meta, code));
  if (problems.length) throw new Error(`${slug}:\n  - ${problems.join('\n  - ')}`);
  return code;
}

async function main(args) {
  const check = args.includes('--check');
  const requested = args.filter((arg) => !arg.startsWith('--'));
  const slugs = requested.length ? requested : [...SINGLE_FILES, ...SLUGS];

  await mkdir(path.join(ROOT, 'dist'), { recursive: true });
  for (const slug of slugs) {
    const code = await bundle(slug);
    const target = distPath(slug);
    if (check) {
      const current = await readFile(target, 'utf8').catch(() => null);
      if (current !== code) throw new Error(`dist/${slug}.user.js is out of date, run: npm run build -- ${slug}`);
    } else {
      await writeFile(target, code);
    }
    console.log(`${check ? 'up to date' : 'built'}  dist/${slug}.user.js  ${(Buffer.byteLength(code) / 1024).toFixed(0)} KB`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
