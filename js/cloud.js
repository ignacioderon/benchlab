/* Cuentas de usuario (Supabase Auth) y sincronización de datos con la nube.
   - Sin cuenta: todo sigue guardándose solo en el dispositivo, como siempre.
   - Con cuenta: los datos se guardan en el dispositivo (funciona sin conexión) y se sincronizan
     con la nube para verlos en cualquier dispositivo. Gana la última modificación. */
const Cloud = (() => {
  const ACCOUNT_KEY = 'bl-account';          // { id, email } de la cuenta activa en este dispositivo
  const TABLE = 'items';
  let sb = null, user = null, pushing = false, pulling = false, status = 'local', statusMsg = '', loggingIn = false, deferredLogin = null;
  const statusListeners = [];

  const ls = {
    get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (_) { return def; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* */ } },
    del(k) { try { localStorage.removeItem(k); } catch (_) { /* */ } },
  };
  const dbNameFor = id => 'benchlab-u-' + id;
  const pendingKey = () => 'bl-pending-' + user.id;
  const lastPullKey = () => 'bl-lastpull-' + user.id;

  function setStatus(s, msg = '') { status = s; statusMsg = msg; statusListeners.forEach(fn => fn(s, msg)); }

  /* ---------- Arranque ---------- */
  async function init() {
    if (!window.supabase || !CLOUD_CONFIG.url) return;
    const hash = location.hash, fromLink = /access_token=/.test(hash);
    if (/type=recovery/.test(hash)) { try { sessionStorage.setItem('bl-recovery', '1'); } catch (_) { /* */ } }
    sb = window.supabase.createClient(CLOUD_CONFIG.url, CLOUD_CONFIG.publicKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' },
    });
    let session = null;
    try { session = (await sb.auth.getSession()).data.session; } catch (_) { /* sin conexión */ }
    const saved = ls.get(ACCOUNT_KEY, null);
    if (session?.user && fromLink && !saved) deferredLogin = session.user;   // llega desde el enlace del correo
    else if (session?.user) user = { id: session.user.id, email: session.user.email, profile: session.user.user_metadata?.profile || saved?.profile || {}, username: saved?.id === session.user.id ? saved.username : undefined };
    else if (saved && !navigator.onLine) user = saved;   // sin conexión: seguimos con la cuenta guardada
    if (user) { ls.set(ACCOUNT_KEY, user); DB.use(dbNameFor(user.id)); setStatus('synced'); }
    else ls.del(ACCOUNT_KEY);

    sb.auth.onAuthStateChange((event, s) => {
      // Sesión cerrada desde otro sitio (p. ej. cuenta borrada o caducada) → volver al modo sin cuenta
      if (event === 'SIGNED_OUT' && user && !loggingIn && navigator.onLine) { ls.del(ACCOUNT_KEY); location.reload(); }
      void s;
    });

    DB.onChange((store, op, id) => { if (user) { queue(store, id, op); schedulePush(); } });
    window.addEventListener('online', () => { if (user) syncNow(); });
    document.addEventListener('visibilitychange', () => { if (user && document.visibilityState === 'visible') syncNow(); });
    setInterval(() => { if (user && document.visibilityState === 'visible') syncNow(); }, 60000);
  }

  /* ---------- Cola de cambios pendientes de subir ---------- */
  function queue(store, id, op) {
    const p = ls.get(pendingKey(), {});
    p[store + '|' + id] = op;
    ls.set(pendingKey(), p);
  }
  const pendingCount = () => user ? Object.keys(ls.get(pendingKey(), {})).length : 0;
  let pushTimer = null;
  function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(push, 800); }

  async function push() {
    if (!user || pushing || !navigator.onLine) { if (user && !navigator.onLine) setStatus('offline'); return; }
    pushing = true;
    try {
      const p = ls.get(pendingKey(), {});
      const keys = Object.keys(p);
      if (!keys.length) return;
      setStatus('syncing');
      for (const key of keys) {
        const [store, id] = key.split('|');
        const obj = p[key] === 'put' ? await DB.get(store, id) : null;
        const row = obj
          ? { user_id: user.id, store, id, data: obj, deleted: false, client_updated_at: obj.updatedAt || Date.now() }
          : { user_id: user.id, store, id, data: null, deleted: true, client_updated_at: Date.now() };
        const { error } = await sb.from(TABLE).upsert(row, { onConflict: 'user_id,store,id' });
        if (error) throw error;
        const now = ls.get(pendingKey(), {});
        if (now[key] === p[key]) { delete now[key]; ls.set(pendingKey(), now); }
      }
      setStatus('synced');
    } catch (e) {
      console.warn('Sincronización (subida):', e);
      setStatus('error', e.message || String(e));
    } finally {
      pushing = false;
      if (pendingCount() && status !== 'error') schedulePush();
    }
  }

  /* ---------- Descarga de cambios desde la nube ---------- */
  async function pull() {
    if (!user || pulling || !navigator.onLine) return 0;
    pulling = true;
    let changed = 0;
    try {
      setStatus('syncing');
      let since = ls.get(lastPullKey(), '1970-01-01T00:00:00Z');
      const pending = ls.get(pendingKey(), {});
      for (;;) {
        const { data, error } = await sb.from(TABLE).select('store,id,data,deleted,client_updated_at,updated_at')
          .gte('updated_at', since).order('updated_at', { ascending: true }).limit(200);
        if (error) throw error;
        for (const r of data) {
          if (pending[r.store + '|' + r.id]) continue;   // hay un cambio local más reciente por subir
          const local = await DB.get(r.store, r.id);
          const localAt = local?.updatedAt || 0;
          if (r.deleted) { if (local && localAt <= r.client_updated_at) { await DB.del(r.store, r.id, { silent: true }); changed++; } }
          else if (r.data && (!local || localAt < r.client_updated_at)) { await DB.put(r.store, r.data, { silent: true }); changed++; }
        }
        if (data.length) since = data[data.length - 1].updated_at;
        if (data.length < 200) break;
      }
      ls.set(lastPullKey(), since);
      setStatus(pendingCount() ? 'syncing' : 'synced');
      return changed;
    } catch (e) {
      console.warn('Sincronización (descarga):', e);
      setStatus('error', e.message || String(e));
      return -1;
    } finally { pulling = false; }
  }

  async function syncNow() {
    await push();
    const n = await pull();
    if (n > 0) App.refreshAll();
    await push();
    return n;
  }

  /* ---------- Cuenta ---------- */
  const redirectTo = () => location.origin + location.pathname;

  async function signUp(email, password, username) {
    loggingIn = true;
    const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectTo(), data: { username } } });
    loggingIn = !!data?.session;
    if (error) throw error;
    if (data.session?.user) { await afterLogin(data.session.user); return 'in'; }
    return 'confirm';
  }
  async function signIn(email, password) {
    loggingIn = true;
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) { loggingIn = false; throw error; }
    await afterLogin(data.user);
  }
  async function resetPassword(email) {
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectTo() });
    if (error) throw error;
  }
  /* Comprueba con el servidor que la contraseña actual es correcta (sin cerrar la sesión si falla). */
  async function verifyPassword(password) {
    if (!user?.email) return false;
    const { error } = await sb.auth.signInWithPassword({ email: user.email, password });
    if (!error) return true;
    if (/invalid login credentials/i.test(error.message)) return false;
    throw error;
  }

  /* Datos personales del usuario: se guardan en su cuenta y aparecen en todos sus dispositivos. */
  async function saveProfile(profile) {
    const { data, error } = await sb.auth.updateUser({ data: { profile } });
    if (error) throw error;
    user.profile = data.user?.user_metadata?.profile || profile;
    ls.set(ACCOUNT_KEY, user);
  }
  const profile = () => user?.profile || {};
  const displayName = () => { const p = profile(); return ([p.firstName, p.lastName].filter(Boolean).join(' ') || user?.username || user?.email || '').trim(); };

  /* Nombres de usuario: únicos sin distinguir mayúsculas (tabla public.usernames). */
  const USERNAME_RE = /^[A-Za-z0-9._-]{3,20}$/;
  async function usernameAvailable(name) {
    const { data, error } = await sb.rpc('username_available', { p_username: name });
    if (error) throw error;
    return !!data;
  }
  async function loadUsername() {
    if (!user || !sb) return null;
    const { data, error } = await sb.from('usernames').select('username').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    user.username = data?.username || null; ls.set(ACCOUNT_KEY, user);
    return user.username;
  }
  async function setUsername(name) {
    const { error } = await sb.rpc('set_username', { p_username: name });
    if (error) throw error;
    user.username = name; ls.set(ACCOUNT_KEY, user);
  }

  async function updatePassword(password) {
    const { error } = await sb.auth.updateUser({ password });
    if (error) throw error;
  }

  /* Tras iniciar sesión: se cargan siempre y solo los datos guardados en la cuenta.
     Lo creado sin cuenta en este dispositivo no se mezcla: sigue disponible al usar la app sin cuenta. */
  async function afterLogin(u) {
    loggingIn = true;
    user = { id: u.id, email: u.email, profile: u.user_metadata?.profile || {} };
    ls.set(ACCOUNT_KEY, user);
    DB.use(dbNameFor(user.id));
    ls.del(lastPullKey());   // descarga completa de la cuenta
    await pull();
    await push();
    history.replaceState(null, '', location.pathname);
    location.reload();
  }

  /* Se llama cuando la interfaz ya está lista. */
  async function afterStartup() {
    if (deferredLogin) { const u = deferredLogin; deferredLogin = null; await afterLogin(u); return; }
    if (location.hash.includes('access_token') || location.hash.includes('error=')) {
      if (location.hash.includes('error=')) toast('El enlace del correo no es válido o ha caducado.');
      history.replaceState(null, '', location.pathname);
    }
    let rec = false; try { rec = sessionStorage.getItem('bl-recovery') === '1'; sessionStorage.removeItem('bl-recovery'); } catch (_) { /* */ }
    if (rec && user) AccountUI.newPasswordDialog({ recovery: true });
    if (user) { syncNow(); loadUsername().then(() => AccountUI.renderBadge()).catch(() => { /* sin conexión */ }); }
  }

  async function signOut() {
    if (pendingCount() && navigator.onLine) await push();
    const left = pendingCount();
    if (left && !(await confirmDialog(`Hay ${left} cambios sin sincronizar (no hay conexión). Si cierras sesión ahora se perderán. ¿Cerrar sesión igualmente?`))) return;
    const id = user.id;
    try { await sb.auth.signOut({ scope: 'local' }); } catch (_) { /* */ }
    ls.del(ACCOUNT_KEY); ls.del('bl-pending-' + id); ls.del('bl-lastpull-' + id);
    // Por privacidad (dispositivos compartidos) se borra la copia local de la cuenta: sigue a salvo en la nube.
    await DB.deleteDatabase(dbNameFor(id));
    location.reload();
  }

  async function deleteAccount() {
    const { error } = await sb.rpc('delete_my_account');
    if (error) throw error;
    const id = user.id;
    try { await sb.auth.signOut({ scope: 'local' }); } catch (_) { /* */ }
    ls.del(ACCOUNT_KEY); ls.del('bl-pending-' + id); ls.del('bl-lastpull-' + id);
    await DB.deleteDatabase(dbNameFor(id));
    location.reload();
  }

  return {
    init, afterStartup, syncNow, pull, signUp, signIn, signOut, resetPassword, verifyPassword, updatePassword, saveProfile, profile, displayName, usernameAvailable, loadUsername, setUsername, USERNAME_RE, deleteAccount, pendingCount,
    available: () => !!sb,
    user: () => user,
    status: () => ({ status, msg: statusMsg, pending: pendingCount() }),
    onStatus: fn => statusListeners.push(fn),
  };
})();
