/* Navegación entre ventanas, copia de seguridad y arranque. */
const APP_VERSION = '17';
const App = (() => {
  function show(view) {
    $$('.tab').forEach(t => t.classList.toggle('active', t.dataset.view === view));
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    document.body.classList.toggle('on-home', view === 'home');
    if (view === 'library') Library.refresh();
    if (view === 'home') renderHome();
  }

  function backupDialog() {
    Modal.open(`<div class="modal-head"><h3>Copia de seguridad</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        <p style="margin:0">Todos tus datos (sesiones, pizarras y ejercicios) se guardan <b>en este dispositivo</b>. Descarga una copia para no perderlos o para pasarlos a otro dispositivo (ordenador, iPad, móvil…).</p>
        <button class="btn primary" id="bkExport">⬇ Descargar copia (.json)</button>
        <button class="btn" id="bkImport">⬆ Restaurar / importar copia</button>
        <p class="muted" style="margin:0">Al importar, los elementos se añaden o actualizan; no se borra nada de lo que ya tengas.</p>
      </div>`, box => {
      $('#bkExport', box).onclick = async () => {
        const data = { app: 'benchlab', version: 1, date: new Date().toISOString() };
        for (const s of DB.STORES) data[s] = await DB.all(s);
        downloadBlob(new Blob([JSON.stringify(data)], { type: 'application/json' }), `benchlab-copia-${new Date().toISOString().slice(0, 10)}.json`);
      };
      $('#bkImport', box).onclick = () => {
        const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
        inp.onchange = async () => {
          try {
            const data = JSON.parse(await inp.files[0].text());
            if (!['benchlab', 'pizarra-fc'].includes(data.app)) throw new Error('formato');
            let n = 0;
            for (const s of DB.STORES) for (const o of (data[s] || [])) { await DB.put(s, o); n++; }
            Modal.close(); toast(`${n} elementos importados`);
            await Sessions.refreshList(); Library.refresh();
          } catch (e) { toast('El archivo no es una copia válida'); }
        };
        inp.click();
      };
    });
  }

  function renderGreeting() {
    const h = new Date().getHours();
    const p = Cloud.profile(), name = p.firstName || '';
    $('#homeGreeting').textContent = (h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches') + (name ? ', ' + name : '') + '. ¿Qué quieres preparar hoy?';
  }

  async function renderHome() {
    const [ss, ex, bd] = await Promise.all(DB.STORES.map(s => DB.all(s)));
    const n = (k, one, many) => k ? `${k} ${k === 1 ? one : many}` : '';
    $('#hcSessions').textContent = n(ss.length, 'sesión', 'sesiones');
    $('#hcBoards').textContent = n(bd.length, 'pizarra guardada', 'pizarras guardadas');
    $('#hcExercises').textContent = n(ex.length, 'ejercicio', 'ejercicios');
    renderGreeting();
    const recent = ss.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 4);
    AccountUI.renderBadge();
    $('#homeRecent').innerHTML = recent.length ? `<h2>Continuar con</h2><div class="list">${recent.map(s =>
      `<button class="list-item" data-recent="${s.id}"><b>${esc(s.title || 'Sesión sin título')}</b><small>${esc(fmtDate(s.date))} · ${s.tasks?.length || 0} tareas</small></button>`).join('')}</div>` : '';
    $$('[data-recent]').forEach(b => b.onclick = async () => { await Sessions.open(b.dataset.recent); show('sessions'); });
  }

  /* Tras recibir cambios de la nube. */
  async function refreshAll() {
    await Sessions.refreshList();
    Library.refresh();
    if ($('#view-home').classList.contains('active')) renderHome();
    Sessions.reloadCurrentIfIdle();
  }

  async function init() {
    $$('.tab').forEach(t => t.onclick = () => show(t.dataset.view));
    $$('[data-go]').forEach(c => c.onclick = () => show(c.dataset.go));
    $('#brandHome').onclick = () => show('home');
    $('#btnBackup').onclick = backupDialog;
    await Cloud.init();
    AccountUI.init();
    // Con cuenta: traer primero lo último de la nube (máx. 8 s; si no hay conexión se sigue con lo local).
    let pulled = -1;
    if (Cloud.user() && navigator.onLine) pulled = await Promise.race([Cloud.pull(), new Promise(r => setTimeout(() => r(-1), 8000))]);
    Board.init();
    await Library.init();
    void pulled;
    await Sessions.init();
    show('home');
    await Cloud.afterStartup();
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      // Busca versión nueva en cada apertura; si la hay, recarga una vez para usarla.
      const hadController = !!navigator.serviceWorker.controller;
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
    }
    if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  }

  return { init, show, refreshAll, renderGreeting };
})();

App.init();
