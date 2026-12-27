import assert from 'node:assert/strict';
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import playwright from 'playwright-core';
import { build } from 'esbuild';
import { ALIAS, distPath, parseMeta, ROOT } from '../../build.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIXTURES = path.join(HERE, '..', 'fixtures');
const RUNTIME = readFileSync(path.join(HERE, 'runtime.js'), 'utf8').trim();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };

export const BROWSERS = (process.env.BROWSERS || 'webkit').split(',');

export function matchesPattern(pattern, url) {
  const [, scheme, host, pathPattern] = pattern.match(/^(\*|https?):\/\/([^/]+)(\/.*)$/);
  const { protocol, hostname, pathname, search } = new URL(url);
  if (scheme === '*' ? !/^https?:$/.test(protocol) : protocol !== `${scheme}:`) return false;
  if (host !== '*' && host !== hostname && !(host.startsWith('*.') && (hostname === host.slice(2) || hostname.endsWith(host.slice(1))))) return false;
  const regex = new RegExp(`^${pathPattern.split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`);
  return regex.test(pathname + search);
}

export async function evalInContent(target, fn, arg) {
  const frame = target.mainFrame ? target.mainFrame() : target;
  const context = await frame._connection.toImpl(frame).utilityContext();
  const expression = typeof fn === 'function' ? `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})` : fn;
  return context.evaluateExpression(expression, { isFunction: false });
}

export async function bundleForTest(source) {
  const result = await build({
    stdin: { contents: source, resolveDir: ROOT, loader: 'js' },
    bundle: true,
    write: false,
    alias: ALIAS,
    format: 'iife',
    target: 'safari16',
    loader: { '.page.js': 'text', '.css': 'text', '.png': 'dataurl', '.svg': 'text' },
    define: { __SCRIPT_NAME__: '"test"', __SCRIPT_VERSION__: '"0"' }
  });
  return result.outputFiles[0].text;
}

// `requires` stands in for the files Userscripts downloads for @require and puts in front of the script.
export async function loadDist(slug, { requires = [] } = {}) {
  const script = await readFile(distPath(slug), 'utf8');
  const libraries = await Promise.all(requires.map((file) => readFile(path.join(ROOT, file), 'utf8')));
  return { file: `${slug}.user.js`, code: [...libraries, script].join('\n'), meta: parseMeta(script) };
}

async function startServer({ routes, gmXhr, requests }) {
  const server = http.createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const { pathname } = new URL(request.url, 'http://localhost');
    try {
      if (pathname === '/__gm_xhr') {
        const details = JSON.parse(Buffer.concat(chunks).toString());
        requests.push(details);
        const reply = (await gmXhr?.(details)) || { status: 0 };
        response.writeHead(200, { 'content-type': 'application/json' });
        response.end(JSON.stringify({ statusText: '', responseText: '', responseURL: details.url, ...reply }));
        return;
      }
      const route = routes[pathname];
      if (route) {
        const { body = '', type = 'text/html; charset=utf-8', headers = {}, status = 200 } = typeof route === 'function' ? route(request) : route;
        response.writeHead(status, { 'content-type': type, ...headers });
        response.end(body);
        return;
      }
      const filePath = path.join(FIXTURES, decodeURIComponent(pathname));
      const body = await readFile(filePath);
      response.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end('not found');
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

async function createTab(context, origin) {
  const page = await context.newPage();
  const tab = { page, context, scripts: [], hosts: {}, errors: [], external: [] };

  page.on('pageerror', (error) => tab.errors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') tab.errors.push(message.text());
  });

  await page.route(
    (target) => !target.href.startsWith(origin),
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const host = tab.hosts[url.host];
      if (host === undefined) {
        tab.external.push(url.href);
        return route.abort();
      }
      if (url.pathname === '/__blank') return route.fulfill({ contentType: 'text/html', body: '' });
      const target = url.pathname === '/__gm_xhr' ? '/__gm_xhr' : await host(url, request);
      if (!target) {
        tab.external.push(url.href);
        return route.abort();
      }
      if (typeof target === 'object') return route.fulfill(target);
      const reply = await fetch(origin + target, { method: request.method(), body: request.postData() ?? undefined });
      return route.fulfill({ status: reply.status, headers: Object.fromEntries(reply.headers), body: Buffer.from(await reply.arrayBuffer()) });
    }
  );

  // Userscripts decides once per document what to run. This event also fires for pushState and hash changes.
  const inject = async (frame) => {
    const url = frame.url();
    if (!/^https?:/.test(url) || !tab.scripts.length) return;
    const runs = tab.scripts
      .filter(({ meta }) => !meta.noframes || frame === page.mainFrame())
      .filter(({ meta, matchAll }) => matchAll || meta.match.some((pattern) => matchesPattern(pattern, url)))
      .map(({ file, code, meta }) => `(${RUNTIME})(${JSON.stringify({ file, code, meta })});`);
    try {
      await evalInContent(frame, `if (!globalThis.__documentSeen) { globalThis.__documentSeen = true; ${runs.join('\n')} }`);
    } catch (error) {
      if (!/navigat|closed|detached|destroyed/i.test(String(error))) tab.errors.push(`inject: ${error}`);
    }
  };
  page.on('framenavigated', (frame) => {
    const injected = inject(frame);
    if (frame === page.mainFrame()) tab.injected = injected;
  });
  return tab;
}

export async function createEnvironment(browserName, { routes = {}, gmXhr } = {}) {
  const requests = [];
  const server = await startServer({ routes, gmXhr, requests });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright[browserName].launch();
  const context = await browser.newContext({ locale: 'nl-NL', viewport: { width: 1280, height: 860 }, acceptDownloads: true, serviceWorkers: 'block' });
  const idle = [];

  return {
    browser,
    context,
    origin,
    requests,
    async open(url, { scripts = [], hosts = {}, keepStorage = false, beforeLoad } = {}) {
      const tab = idle.pop() || (await createTab(context, origin));
      const target = url.startsWith('/') ? origin + url : url;
      tab.scripts = [];
      tab.hosts = hosts;
      await tab.page.goto(new URL('/__blank', target).href);
      if (!keepStorage) {
        await tab.page.evaluate(() => {
          localStorage.clear();
          sessionStorage.clear();
        });
      }
      tab.scripts = scripts;
      tab.errors.length = 0;
      tab.external.length = 0;
      await beforeLoad?.(tab.page);
      await tab.page.goto(target, { waitUntil: 'load' });
      // The page can finish loading before the script has been put in.
      await tab.injected;
      return tab;
    },
    async release(...tabs) {
      for (const tab of tabs) {
        tab.scripts = [];
        await tab.page.goto('about:blank');
        idle.push(tab);
      }
    },
    async close() {
      await browser.close();
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  };
}

export async function setHidden(page, hidden) {
  await evalInContent(
    page,
    (value) => {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
      Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (value ? 'hidden' : 'visible') });
      document.dispatchEvent(new Event('visibilitychange'));
    },
    hidden
  );
}

export const gmStore = (page, file) =>
  page.evaluate((prefix) => {
    const entries = Object.entries(localStorage).filter(([key]) => key.startsWith(prefix));
    return Object.fromEntries(entries.map(([key, value]) => [key.slice(prefix.length), JSON.parse(value)]));
  }, `__GM__${file}---`);

export const seedGmStore = (page, file, values) =>
  page.evaluate(
    ([prefix, entries]) => {
      for (const [key, value] of Object.entries(entries)) if (value !== null) localStorage.setItem(prefix + key, JSON.stringify(value));
    },
    [`__GM__${file}---`, values]
  );

export async function waitUntil(check, { timeout = 5000, interval = 50, message = 'condition' } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = await check();
    if (value) return value;
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${message}`);
    await new Promise((resolve) => setTimeout(resolve, interval));
  }
}

export async function waitForValue(read, expected, { timeout, message = 'value' } = {}) {
  let seen;
  try {
    await waitUntil(async () => (seen = await read()) === expected, { timeout });
  } catch (error) {
    assert.equal(seen, expected, message);
    throw error;
  }
}
