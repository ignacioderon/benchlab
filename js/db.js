/* Almacenamiento local (IndexedDB). Todo se guarda en el dispositivo, sin servidor. */
const DB = (() => {
  const NAME = 'pizarra-fc';
  const VERSION = 1;
  const STORES = ['sessions', 'exercises', 'boards'];
  let dbp = null;

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbp;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const s = t.objectStore(store);
      const r = fn(s);
      t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }

  return {
    all: store => tx(store, 'readonly', s => s.getAll()).then(r => r || []),
    get: (store, id) => tx(store, 'readonly', s => s.get(id)),
    put: (store, obj) => { obj.updatedAt = Date.now(); if (!obj.createdAt) obj.createdAt = obj.updatedAt; return tx(store, 'readwrite', s => s.put(obj)); },
    del: (store, id) => tx(store, 'readwrite', s => s.delete(id)),
    clear: store => tx(store, 'readwrite', s => s.clear()),
    STORES,
  };
})();

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
