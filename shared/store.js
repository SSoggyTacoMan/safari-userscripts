import { createStorageArea } from './storage-area.js';

const KEY = 'settings';
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createStore(prefix, defaults) {
  const area = createStorageArea(prefix, 'settings');
  const subscribers = new Set();
  let overrides = {};

  const get = (key) => (key === undefined ? { ...defaults, ...overrides } : (overrides[key] ?? defaults[key]));

  const readOverrides = async () => (await area.get(KEY))[KEY] || {};

  const save = (next) =>
    area.set({
      [KEY]: Object.fromEntries(
        Object.entries(next).filter(([key, value]) => value !== undefined && value !== null && !equal(defaults[key], value))
      )
    });

  area.onChanged.addListener((changes) => {
    if (!changes[KEY]) return;
    overrides = changes[KEY].newValue || {};
    subscribers.forEach((subscriber) => subscriber(get()));
  });

  return {
    defaults,
    get,
    load: async () => {
      overrides = await readOverrides();
      return get();
    },
    set: async (patch) => save({ ...(await readOverrides()), ...patch }),
    reset: () => save({}),
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    }
  };
}
