const FALLBACK_PREFIX = '__userscript_gm__:';

const hasGM = (name) => typeof GM === 'object' && GM !== null && typeof GM[name] === 'function';

export async function gmGet(key, defaultValue) {
  if (hasGM('getValue')) return GM.getValue(key, defaultValue);
  const raw = localStorage.getItem(FALLBACK_PREFIX + key);
  return raw === null ? defaultValue : JSON.parse(raw);
}

export async function gmSet(key, value) {
  if (hasGM('setValue')) return GM.setValue(key, value);
  localStorage.setItem(FALLBACK_PREFIX + key, JSON.stringify(value));
}

export async function gmDel(key) {
  if (hasGM('deleteValue')) return GM.deleteValue(key);
  localStorage.removeItem(FALLBACK_PREFIX + key);
}

export async function gmList() {
  if (hasGM('listValues')) return GM.listValues();
  return Object.keys(localStorage)
    .filter((key) => key.startsWith(FALLBACK_PREFIX))
    .map((key) => key.slice(FALLBACK_PREFIX.length));
}

export async function copyText(text) {
  // Userscripts answers false when the copy did not work.
  if (hasGM('setClipboard') && (await GM.setClipboard(text, 'text/plain')) !== false) return;
  await navigator.clipboard.writeText(text);
}

export async function gmFetch(url, { method = 'GET', headers = {}, body, timeout = 30000 } = {}) {
  if (!hasGM('xmlHttpRequest')) return fetch(url, { method, headers, body });

  const response = await GM.xmlHttpRequest({
    url,
    method,
    headers,
    data: body,
    timeout,
    responseType: 'text',
    overrideMimeType: '',
    user: '',
    password: ''
  });
  if (!response?.status) throw new TypeError(`Network request failed: ${method} ${url}`);

  const text = response.responseText ?? response.response ?? '';
  return {
    ok: response.status >= 200 && response.status < 300,
    status: response.status,
    statusText: response.statusText || '',
    url: response.responseURL || url,
    text: async () => text,
    json: async () => JSON.parse(text)
  };
}
