// npm run test:suite -- tier1 glazenbol   runs tests/tier1-*.test.mjs and tests/glazenbol.test.mjs, one file at a time.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TESTS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const suites = process.argv.slice(2);
const files = readdirSync(TESTS).filter((file) => suites.some((suite) => file === `${suite}.test.mjs` || (file.startsWith(`${suite}-`) && file.endsWith('.test.mjs'))));
if (!files.length) throw new Error(`no test files for: ${suites.join(', ') || '(no suite given)'}`);
const { status } = spawnSync(process.execPath, ['--test', '--test-concurrency=1', ...files.map((file) => path.join(TESTS, file))], { stdio: 'inherit' });
process.exitCode = status ?? 1;
