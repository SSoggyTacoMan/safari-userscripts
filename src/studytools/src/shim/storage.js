import { createStorageArea } from '@shared/storage-area.js';
import upstreamCategories from '../settings.js';
import modules from './modules.js';

export const categories = [...upstreamCategories, modules];
export const DEFAULTS = Object.fromEntries(
  categories.flatMap((category) => category.settings.map((setting) => [setting.id, setting.default]))
);

const keysOf = (query) =>
  query === null || query === undefined ? null : typeof query === 'object' && !Array.isArray(query) ? Object.keys(query) : [query].flat(2);

function layered(area, { defaults = {}, virtual = {} } = {}) {
  const get = async (query) => {
    const keys = keysOf(query);
    const items = await area.get(keys);
    for (const key of keys ?? Object.keys({ ...defaults, ...virtual })) {
      // Sign-in values only ever come from the page, never from something left in storage.
      const value = virtual[key] ? virtual[key]() : (items[key] ?? structuredClone(defaults[key]));
      if (virtual[key]) delete items[key];
      if (value !== undefined && value !== null) items[key] = value;
    }
    return items;
  };
  return {
    ...area,
    get: (query, callback) => {
      const result = get(query);
      if (typeof callback !== 'function') return result;
      result.then(callback, (error) => {
        console.error('[StudyTools] storage read failed', error);
        callback(structuredClone(defaults));
      });
      return undefined;
    }
  };
}

function sessionArea() {
  const prefix = 'studytools.session.';
  const read = (key) => {
    const raw = sessionStorage.getItem(prefix + key);
    return raw === null ? undefined : JSON.parse(raw);
  };
  return {
    get: async (query) =>
      Object.fromEntries((keysOf(query) || []).map((key) => [key, read(key)]).filter(([, value]) => value !== undefined)),
    set: (items, callback) => {
      for (const [key, value] of Object.entries(items)) sessionStorage.setItem(prefix + key, JSON.stringify(value));
      callback?.();
    }
  };
}

export function createStorage(auth) {
  const token = { token: auth.token, 'token-date': () => (auth.token() ? Date.now() : undefined) };
  return {
    sync: layered(createStorageArea('studytools.sync.', 'sync'), { defaults: DEFAULTS, virtual: { 'user-id': auth.userId } }),
    local: layered(createStorageArea('studytools.local.', 'local'), { virtual: token }),
    session: layered(sessionArea(), { virtual: token })
  };
}
