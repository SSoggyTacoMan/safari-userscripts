const CONTENT_SCRIPTS = [
  'shared', 'theme', 'storage', 'notifications', 'seller-verification', 'feed-sellers', 'feed-loader', 'bid-listings',
  'cleanup', 'range-filters', 'blacklist', 'categories', 'settings-transfer', 'alerts', 'ui', 'observers', 'init'
];

export default async ({ file, literal, esm }) => [
  'var browser, chrome;',
  'if (window.__cleanplaatsUserscript) return;',
  'window.__cleanplaatsUserscript = true;',
  await esm('src/shim/index.js', 'cleanplaatsShim'),
  await literal('cleanplaatsDarkModeCss', 'src/dark-mode.css'),
  await literal('cleanplaatsContentCss', 'src/content.css'),
  await literal('cleanplaatsBridgeSource', 'src/content/search-bridge.js'),
  'cleanplaatsShim.startPage({ darkModeCss: cleanplaatsDarkModeCss, bridgeSource: cleanplaatsBridgeSource });',
  await file('src/theme-init.js'),
  'cleanplaatsShim.whenReady(cleanplaatsContentCss, () => {',
  'var DOMPurify = (() => { var module = { exports: {} }, exports = module.exports;',
  await file('src/purify.min.js'),
  'return module.exports; })();',
  ...(await Promise.all(CONTENT_SCRIPTS.map((name) => file(`src/content/${name}.js`)))),
  await file('src/content.js'),
  '});'
];
