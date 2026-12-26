const DB_NAME = 'cleanplaats';
const STORE = 'sellerAds';
const RECORD_KEY = 'current';
const VERSION_KEY = 'version';
const LEASE_KEY = 'lease';
const LEASE_MS = 30 * 1000;

let database = null;

function openDatabase() {
  database ||= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = null;
    throw error;
  });
  return database;
}

async function transact(mode, operate) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    let result;
    operate(transaction.objectStore(STORE), (value) => (result = value));
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

const read = (store, key, then) => {
  store.get(key).onsuccess = (event) => then(event.target.result);
};

const claim = (token) =>
  transact('readwrite', (store, done) =>
    read(store, LEASE_KEY, (lease) => {
      const granted = !(lease && lease.token !== token && lease.until > Date.now());
      if (granted) store.put({ token, until: Date.now() + LEASE_MS }, LEASE_KEY);
      done(granted);
    })
  );

const release = (token) =>
  transact('readwrite', (store) =>
    read(store, LEASE_KEY, (lease) => {
      if (lease?.token === token) store.delete(LEASE_KEY);
    })
  );

const renew = (store, token) => {
  if (!token) return;
  read(store, LEASE_KEY, (lease) => {
    if (lease?.token === token) store.put({ token, until: Date.now() + LEASE_MS }, LEASE_KEY);
  });
};

const load = (version, token) =>
  transact('readwrite', (store, done) => {
    renew(store, token);
    read(store, VERSION_KEY, (stored = 1) => {
      if (stored === version) done({ version: stored });
      else read(store, RECORD_KEY, (record) => done(record || { version: 1, data: null }));
    });
  });

const save = (data, token) =>
  transact('readwrite', (store, done) => {
    renew(store, token);
    read(store, VERSION_KEY, (stored = 1) => {
      const version = stored + 1;
      store.put({ version, data }, RECORD_KEY);
      store.put(version, VERSION_KEY);
      done({ version });
    });
  });

export async function answerSellerAdsMessage(message) {
  try {
    switch (message.action) {
      case 'sellerAds:claim':
        return { granted: await claim(message.token) };
      case 'sellerAds:release':
        await release(message.token);
        return { released: true };
      case 'sellerAds:load':
        return await load(message.version, message.token);
      case 'sellerAds:save':
        return await save(message.data, message.token);
      default:
        throw new Error(`Unknown action ${message.action}`);
    }
  } catch (error) {
    console.error('Cleanplaats: Failed to read or save the ads of blocked sellers', error);
    return { error: String(error?.message || error) };
  }
}
