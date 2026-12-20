// Хранилище данных на IndexedDB. Все данные живут только на устройстве.
const DB_NAME = 'stroyka-budget';
const DB_VERSION = 1;

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('operations')) {
        const s = db.createObjectStore('operations', { keyPath: 'id' });
        s.createIndex('date', 'date');
        s.createIndex('type', 'type');
      }
      if (!db.objectStoreNames.contains('photos')) {
        const s = db.createObjectStore('photos', { keyPath: 'id' });
        s.createIndex('opId', 'opId');
      }
      if (!db.objectStoreNames.contains('categories')) {
        db.createObjectStore('categories', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('База данных заблокирована другой вкладкой'));
  });
  return dbPromise;
}

function promisify(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Транзакция отменена'));
  });
}

export async function getAll(store) {
  const db = await openDB();
  return promisify(db.transaction(store).objectStore(store).getAll());
}

export async function get(store, key) {
  const db = await openDB();
  return promisify(db.transaction(store).objectStore(store).get(key));
}

export async function put(store, value) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await txDone(tx);
  return value;
}

export async function del(store, key) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await txDone(tx);
}

export async function getByIndex(store, index, value) {
  const db = await openDB();
  return promisify(db.transaction(store).objectStore(store).index(index).getAll(value));
}

/** Атомарно сохраняет операцию вместе с новыми фото и удаляет снятые фото. */
export async function saveOperationWithPhotos(op, newPhotos = [], removedPhotoIds = []) {
  const db = await openDB();
  const tx = db.transaction(['operations', 'photos'], 'readwrite');
  const ops = tx.objectStore('operations');
  const photos = tx.objectStore('photos');
  for (const p of newPhotos) photos.put(p);
  for (const id of removedPhotoIds) photos.delete(id);
  ops.put(op);
  await txDone(tx);
  return op;
}

export async function deleteOperation(id) {
  const db = await openDB();
  const tx = db.transaction(['operations', 'photos'], 'readwrite');
  tx.objectStore('operations').delete(id);
  const idx = tx.objectStore('photos').index('opId');
  const req = idx.openKeyCursor(IDBKeyRange.only(id));
  req.onsuccess = () => {
    const c = req.result;
    if (c) { tx.objectStore('photos').delete(c.primaryKey); c.continue(); }
  };
  await txDone(tx);
}

/** Полная замена данных (восстановление из резервной копии) одной транзакцией. */
export async function replaceAll({ operations, photos, categories, settings }) {
  const db = await openDB();
  const tx = db.transaction(['operations', 'photos', 'categories', 'settings'], 'readwrite');
  const o = tx.objectStore('operations');
  const p = tx.objectStore('photos');
  const c = tx.objectStore('categories');
  const s = tx.objectStore('settings');
  o.clear(); p.clear(); c.clear();
  // PIN-код и настройки безопасности текущего устройства сохраняются.
  const keep = ['pinHash', 'pinSalt', 'pinIter', 'autoLock'];
  const curReq = s.getAll();
  curReq.onsuccess = () => {
    const cur = curReq.result.filter((x) => keep.includes(x.key));
    s.clear();
    for (const x of cur) s.put(x);
    for (const x of settings) if (!keep.includes(x.key)) s.put(x);
  };
  for (const x of operations) o.put(x);
  for (const x of photos) p.put(x);
  for (const x of categories) c.put(x);
  await txDone(tx);
}

export async function clearAll() {
  const db = await openDB();
  const tx = db.transaction(['operations', 'photos', 'categories', 'settings'], 'readwrite');
  for (const n of ['operations', 'photos', 'categories', 'settings']) tx.objectStore(n).clear();
  await txDone(tx);
}

export async function getSetting(key, def = null) {
  const r = await get('settings', key);
  return r ? r.value : def;
}

export async function setSetting(key, value) {
  return put('settings', { key, value });
}
