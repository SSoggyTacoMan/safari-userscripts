import { createStorageArea } from './storage-area.js';

const KEY = 'settings';
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export function createStore(prefix, defaults) {
  const area = createStorageArea(prefix, 'settings');
  const subscribers = new Set();
  let overrides = {};
  let lastSave = Promise.resolve();

  const get = (key) => (key === undefined ? { ...defaults, ...overrides } : (overrides[key] ?? defaults[key]));

  const readOverrides = async () => (await area.get(KEY))[KEY] || {};

  const save = (next) =>
    area.set({
      [KEY]: Object.fromEntries(
        Object.entries(next).filter(([key, value]) => value !== undefined && value !== null && !equal(defaults[key], value))
      )
    });

  // Saving reads the stored settings first. Two at once would both start from the old ones, and the last would undo the first.
  const afterLastSave = (job) => (lastSave = lastSave.then(job, job));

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
    set: (patch) => afterLastSave(async () => save({ ...(await readOverrides()), ...patch })),
    reset: () => afterLastSave(() => save({})),
    subscribe: (subscriber) => {
      subscribers.add(subscriber);
      return () => subscribers.delete(subscriber);
    }
  };
}
