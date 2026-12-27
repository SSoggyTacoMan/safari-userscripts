import { gmDel, gmGet, gmList, gmSet } from './gm.js';
import { onVisible } from './dom.js';

// A save is not always readable in this tab yet when the message about it arrives, so it looks again a little later.
const LOOK_AGAIN_MS = [100, 1000];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const changeOf = (oldValue, newValue) => ({
  ...(oldValue !== undefined && { oldValue }),
  ...(newValue !== undefined && { newValue })
});

export function createStorageArea(prefix, areaName = 'local') {
  const known = new Map();
  const listeners = new Set();
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(`userscript:${prefix}${areaName}`) : null;
  const fullKey = (key) => `${prefix}${key}`;

  // Unlike chrome.storage, listeners also hear whether the change came from another tab.
  const emit = (changes, { remote }) => {
    if (Object.keys(changes).length === 0) return;
    for (const listener of [...listeners]) {
      try {
        listener(changes, areaName, { remote });
      } catch (error) {
        console.error(`[${prefix}storage] change listener failed`, error);
      }
    }
  };

  const pull = async (keys, { announceNew = false } = {}) => {
    const values = {};
    const changes = {};
    await Promise.all(
      keys.map(async (key) => {
        const value = await gmGet(fullKey(key));
        const oldValue = known.get(key);
        if ((announceNew || known.has(key)) && !same(oldValue, value)) changes[key] = changeOf(oldValue, value);
        known.set(key, value);
        values[key] = value;
      })
    );
    emit(changes, { remote: true });
    return values;
  };

  const getItems = async (query) => {
    let keys;
    let defaults = {};
    if (query === null || query === undefined) {
      keys = (await gmList()).filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
    } else if (typeof query === 'string') {
      keys = [query];
    } else if (Array.isArray(query)) {
      keys = query;
    } else {
      keys = Object.keys(query);
      defaults = query;
    }

    const items = {};
    for (const [key, stored] of Object.entries(await pull(keys))) {
      const value = stored === undefined ? defaults[key] : stored;
      if (value !== undefined) items[key] = value;
    }
    return items;
  };

  const write = async (entries) => {
    const changes = {};
    await Promise.all(
      entries.map(async ([key, value]) => {
        const oldValue = known.has(key) ? known.get(key) : await gmGet(fullKey(key));
        await (value === undefined ? gmDel(fullKey(key)) : gmSet(fullKey(key), value));
        known.set(key, value);
        if (!same(oldValue, value)) changes[key] = changeOf(oldValue, value);
      })
    );
    // Another tab may hold a different value even when this tab sees no change.
    channel?.postMessage(entries.map(([key]) => key));
    emit(changes, { remote: false });
  };

  const removeItems = (keys) => write(keys.map((key) => [key, undefined]));

  const withCallback = (promise, callback) => {
    if (typeof callback !== 'function') return promise;
    promise.then(callback, (error) => {
      console.error(`[${prefix}storage]`, error);
      callback();
    });
    return undefined;
  };

  const refresh = () => pull([...known.keys()]);

  channel?.addEventListener('message', ({ data }) => {
    if (!Array.isArray(data)) return;
    const look = () => pull(data.filter((key) => typeof key === 'string'), { announceNew: true });
    look();
    for (const delay of LOOK_AGAIN_MS) setTimeout(look, delay);
  });
  onVisible(refresh);

  return {
    get: (query, callback) =>
      typeof query === 'function' ? withCallback(getItems(null), query) : withCallback(getItems(query), callback),
    set: (items, callback) => withCallback(write(Object.entries(JSON.parse(JSON.stringify(items)))), callback),
    remove: (keys, callback) => withCallback(removeItems([].concat(keys)), callback),
    clear: (callback) =>
      withCallback(
        getItems(null).then((items) => removeItems(Object.keys(items))),
        callback
      ),
    refresh,
    onChanged: {
      addListener: (listener) => listeners.add(listener),
      removeListener: (listener) => listeners.delete(listener),
      hasListener: (listener) => listeners.has(listener)
    }
  };
}
