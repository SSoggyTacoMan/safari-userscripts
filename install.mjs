// Copies built scripts into the folder Userscripts reads from.
//   npm run install:safari                    updates the scripts that are already there
//   npm run install:safari -- studytools      installs or updates only this one
//   npm run install:safari -- --dry-run       only says what would change
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { bundle, distPath, SINGLE_FILES, SLUGS } from './build.mjs';

const TARGET =
  process.env.USERSCRIPTS_FOLDER ||
  path.join(homedir(), 'Library/Containers/com.userscripts.macos.Userscripts-Extension/Data/Documents/scripts');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const wanted = args.filter((arg) => !arg.startsWith('--'));
const all = [...SINGLE_FILES, ...SLUGS];

const unknown = wanted.filter((slug) => !all.includes(slug));
if (unknown.length) throw new Error(`unknown script: ${unknown.join(', ')}. Choose from: ${all.join(', ')}`);
if (!existsSync(TARGET)) throw new Error(`Userscripts keeps its scripts somewhere else: ${TARGET} does not exist. Set USERSCRIPTS_FOLDER.`);

let copied = 0;
for (const slug of wanted.length ? wanted : all) {
  const target = path.join(TARGET, path.basename(distPath(slug)));
  const installed = existsSync(target);
  if (!installed && !wanted.length) {
    console.log(`not installed  ${slug}`);
    continue;
  }
  const code = await readFile(distPath(slug), 'utf8');
  if (code !== (await bundle(slug))) throw new Error(`dist/${slug}.user.js is out of date, run: npm run build -- ${slug}`);
  if (installed && code === (await readFile(target, 'utf8'))) {
    console.log(`up to date     ${slug}`);
    continue;
  }
  if (!dryRun) await writeFile(target, code);
  copied += 1;
  console.log(`${dryRun ? 'would copy' : installed ? 'updated' : 'installed'}`.padEnd(15) + slug);
}
if (copied && !dryRun) console.log('\nNow open the Userscripts popup in Safari once: until then Safari keeps running the old code.');
