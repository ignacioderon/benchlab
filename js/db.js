/* Almacenamiento local (IndexedDB).
   Sin cuenta: base de datos "pizarra-fc" (solo este dispositivo).
   Con cuenta: una base de datos por usuario, que se sincroniza con la nube (ver sync.js). */
const DB = (() => {
  const GUEST = 'pizarra-fc';
  const VERSION = 1;
  const STORES = ['sessions', 'exercises', 'boards'];
  let name = GUEST;
  let dbp = null;
  const listeners = [];

  function openDB(dbName) {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(dbName, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        STORES.forEach(s => { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function open() { return dbp || (dbp = openDB(name)); }

  async function tx(store, mode, fn, db) {
    db = db || await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const r = fn(t.objectStore(store));
      t.oncomplete = () => resolve(r && 'result' in r ? r.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }
  const emit = (store, op, id) => listeners.forEach(fn => { try { fn(store, op, id); } catch (e) { console.error(e); } });

  return {
    STORES, GUEST,
    name: () => name,
    isGuest: () => name === GUEST,
    /* Cambia de base de datos (invitado ↔ usuario). */
    use(dbName) { if (dbName !== name) { name = dbName; dbp = null; } },
    all: store => tx(store, 'readonly', s => s.getAll()).then(r => r || []),
    get: (store, id) => tx(store, 'readonly', s => s.get(id)),
    /* silent: escritura que viene de la nube (no vuelve a subirse y conserva su fecha). */
    async put(store, obj, { silent = false } = {}) {
      if (!silent) { obj.updatedAt = Date.now(); if (!obj.createdAt) obj.createdAt = obj.updatedAt; }
      await tx(store, 'readwrite', s => s.put(obj));
      if (!silent) emit(store, 'put', obj.id);
    },
    async del(store, id, { silent = false } = {}) {
      await tx(store, 'readwrite', s => s.delete(id));
      if (!silent) emit(store, 'del', id);
    },
    onChange: fn => listeners.push(fn),
    /* Lee todo el contenido de otra base de datos local (p. ej. la de invitado). */
    async dumpOf(dbName) {
      const db = await openDB(dbName), out = {};
      for (const s of STORES) out[s] = (await tx(s, 'readonly', st => st.getAll(), db)) || [];
      db.close();
      return out;
    },
    deleteDatabase: dbName => new Promise(res => { const r = indexedDB.deleteDatabase(dbName); r.onsuccess = r.onerror = r.onblocked = () => res(); }),
  };
})();

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
