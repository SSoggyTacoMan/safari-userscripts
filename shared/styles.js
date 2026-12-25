const canAdopt = () =>
  typeof CSSStyleSheet === 'function' &&
  'replaceSync' in CSSStyleSheet.prototype &&
  'adoptedStyleSheets' in Document.prototype;

export function addStyle(css, root = document) {
  if (canAdopt()) {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(css);
    const attach = () => {
      if (!root.adoptedStyleSheets.includes(sheet)) root.adoptedStyleSheets = [...root.adoptedStyleSheets, sheet];
    };
    attach();
    return {
      attach,
      remove: () => {
        root.adoptedStyleSheets = root.adoptedStyleSheets.filter((other) => other !== sheet);
      }
    };
  }

  const style = document.createElement('style');
  style.textContent = css;
  const attach = () => {
    if (!style.isConnected) (root === document ? document.head || document.documentElement : root).append(style);
  };
  attach();
  return { attach, remove: () => style.remove() };
}
