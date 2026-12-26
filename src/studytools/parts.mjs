const CSS = ['main', 'today/today', 'today/schedule', 'today/widgets', 'gamification', 'grades', 'studyguide'];
const APP_SCRIPTS = [
  'main', 'today/schedule', 'today/widgets', 'today/today', 'gamification', 'grades/grades', 'grades/list', 'grades/backup',
  'grades/statistics', 'grades/calculator', 'studyguide', 'books'
];

export default async ({ file, literal, esm }) => {
  const script = (name) => file(`src/scripts/${name}.js`);
  const styles = await Promise.all(CSS.map((name) => file(`src/styles/${name}.css`)));
  return [
    'var chrome, browser;',
    'if (window.__studytoolsUserscript || window.top !== window.self) return;',
    'window.__studytoolsUserscript = true;',
    await esm('src/shim/index.js', 'studytoolsShim'),
    'chrome = studytoolsShim.chrome;',
    'var onMagister = /(^|\\.)magister\\.net$/.test(location.hostname);',
    `var studytoolsCss = ${JSON.stringify(styles.join('\n'))};`,
    await literal('magisterElementsCss', 'src/styles/shadow-elements.css'),
    await literal('studytoolsHook', 'src/shim/auth-hook.page.js'),
    "studytoolsShim.start(onMagister ? { css: studytoolsCss, hook: studytoolsHook } : {});",
    '(async () => {',
    await script('api'),
    await script('util'),
    'if (!onMagister) {',
    'await Promise.all([studytoolsReady, studytoolsShim.domReady()]);',
    await script('microsoft-login'),
    'return;',
    '}',
    await script('style'),
    'await Promise.all([studytoolsReady, studytoolsShim.domReady()]);',
    "if (location.hostname === 'accounts.magister.net') {",
    "if (location.pathname.toLowerCase().startsWith('/account/login')) {",
    await script('login'),
    '}',
    'return;',
    '}',
    "if (!location.pathname.startsWith('/magister/')) return;",
    ...(await Promise.all(APP_SCRIPTS.map(script))),
    '})();'
  ];
};
