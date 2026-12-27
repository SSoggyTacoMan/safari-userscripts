(function injectUserscript({ file, code, meta }) {
  const STORE = `__GM__${file}---`;
  // Every call goes through the extension's background page, which can take a while when Safari has put it to sleep.
  const tick = () => new Promise((resolve) => setTimeout(resolve, Number(localStorage.getItem('__GM_DELAY__')) || 1));
  const log = (name, entry) => {
    const key = `__GMLOG__${name}`;
    localStorage.setItem(key, JSON.stringify([...JSON.parse(localStorage.getItem(key) || '[]'), entry]));
  };

  const available = {
    getValue: async (key, defaultValue) => {
      const raw = localStorage.getItem(STORE + key);
      await tick();
      return raw === null ? defaultValue : JSON.parse(raw);
    },
    setValue: async (key, value) => {
      if (value === undefined) return;
      localStorage.setItem(STORE + key, JSON.stringify(value));
      await tick();
    },
    deleteValue: async (key) => {
      localStorage.removeItem(STORE + key);
      await tick();
    },
    listValues: async () => {
      await tick();
      return Object.keys(localStorage)
        .filter((key) => key.startsWith(STORE))
        .map((key) => key.slice(STORE.length));
    },
    setClipboard: async (data, type) => {
      if (localStorage.getItem('__GM_CLIPBOARD_FAILS__')) throw new Error('clipboard unavailable');
      log('clipboard', { data, type });
      return true;
    },
    openInTab: async (url, background = false) => log('openInTab', { url, background }),
    xmlHttpRequest: async (details) => {
      const response = await fetch('/__gm_xhr', {
        method: 'POST',
        body: JSON.stringify({
          url: String(details.url),
          method: String(details.method),
          headers: details.headers || {},
          data: details.data,
          user: String(details.user),
          password: String(details.password),
          overrideMimeType: String(details.overrideMimeType)
        })
      });
      return { readyState: 4, responseType: details.responseType, ...(await response.json()) };
    }
  };

  const GM = { info: { script: { name: meta.name?.[0], version: meta.version?.[0], filename: file } } };
  const grants = (meta.grant || []).includes('none') ? [] : meta.grant || [];
  for (const grant of grants) {
    const api = grant.replace(/^GM\./, '');
    if (available[api]) GM[api] = available[api];
  }

  // Userscripts runs scripts inside its own content script, where these are its extension APIs.
  globalThis.browser = globalThis.chrome = new Proxy({}, {
    get: (target, property) => {
      throw new Error(`extension API leaked into the script: ${String(property)}`);
    }
  });

  const source = `${code} //# sourceURL=${file}`;
  const runInContent = () => Function('{GM,GM_info}', source)({ GM, GM_info: GM.info });
  // A script without grants goes into the page itself, and into the content world only when the CSP refuses that.
  const runInPage = () => {
    const onViolation = (event) => {
      if (/^script-src(-elem)?$/.test(event.effectiveDirective)) runInContent();
    };
    document.addEventListener('securitypolicyviolation', onViolation, { once: true });
    const host = document.createElement('div');
    host.style.display = 'none';
    const script = document.createElement('script');
    script.textContent = source;
    host.attachShadow({ mode: 'closed' }).append(script);
    (document.body ?? document.head ?? document.documentElement).append(host);
  };
  const run = grants.length || meta['inject-into']?.[0] === 'content' ? runInContent : runInPage;
  const runAt = meta['run-at']?.[0];
  if (runAt === 'document-start') {
    run();
  } else if (runAt === 'document-end') {
    if (document.readyState !== 'loading') run();
    else document.addEventListener('DOMContentLoaded', run, { once: true });
  } else if (document.readyState === 'complete') {
    run();
  } else {
    document.addEventListener('readystatechange', function onReady() {
      if (document.readyState !== 'complete') return;
      document.removeEventListener('readystatechange', onReady);
      run();
    });
  }
})
