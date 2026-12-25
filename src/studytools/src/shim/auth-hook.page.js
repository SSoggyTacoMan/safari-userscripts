(() => {
  if (window.__studytoolsAuthHook) return;
  window.__studytoolsAuthHook = true;

  const resolve = (url) => {
    try {
      const parsed = new URL(url, location.href);
      return /(^|\.)magister\.net$/.test(parsed.hostname) ? parsed.href : null;
    } catch {
      return null;
    }
  };
  const post = (url, authorization) => window.postMessage({ source: 'studytools-auth', url, authorization }, location.origin);

  const requests = new WeakMap();
  const { open, setRequestHeader } = XMLHttpRequest.prototype;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    requests.set(this, resolve(String(url)));
    return open.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.setRequestHeader = function (name, value) {
    const url = requests.get(this);
    if (url && String(name).toLowerCase() === 'authorization') post(url, String(value));
    return setRequestHeader.call(this, name, value);
  };

  const originalFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      const url = resolve(typeof input === 'string' || input instanceof URL ? String(input) : input.url);
      if (url) post(url, new Headers(init?.headers || input.headers).get('authorization'));
    } catch {}
    return originalFetch.apply(this, arguments);
  };
})();
