/* Pantallas de cuenta: iniciar sesión, crear cuenta, estado de sincronización, cerrar sesión. */
const AccountUI = (() => {
  const ERRORS = [
    [/invalid login credentials/i, 'Correo o contraseña incorrectos.'],
    [/email not confirmed/i, 'Todavía no has confirmado tu correo. Abre el enlace que te enviamos.'],
    [/already registered|already exists/i, 'Ya existe una cuenta con ese correo. Prueba a entrar.'],
    [/password should be at least|weak password/i, 'La contraseña es demasiado corta (mínimo 6 caracteres).'],
    [/rate limit|too many/i, 'Demasiados intentos. Espera unos minutos y vuelve a probar.'],
    [/invalid email|unable to validate email/i, 'El correo no es válido.'],
    [/failed to fetch|network/i, 'No hay conexión con el servidor. Revisa tu conexión a internet.'],
    [/same password/i, 'La nueva contraseña debe ser distinta de la anterior.'],
  ];
  const niceError = e => { const m = e?.message || String(e); return (ERRORS.find(([re]) => re.test(m)) || [0, m])[1]; };

  const STATUS = {
    local: ['⚪', 'Sin cuenta · los datos se guardan solo en este dispositivo'],
    synced: ['🟢', 'Sincronizado'],
    syncing: ['🔄', 'Sincronizando…'],
    offline: ['🟠', 'Sin conexión · se sincronizará al volver la conexión'],
    error: ['🔴', 'Error de sincronización'],
  };

  function statusText() {
    const u = Cloud.user();
    if (!u) return STATUS.local;
    const st = Cloud.status();
    const s = !navigator.onLine ? 'offline' : st.status;
    const [icon, txt] = STATUS[s] || STATUS.synced;
    return [icon, `${txt}${st.pending && s !== 'syncing' ? ` · ${st.pending} cambios pendientes` : ''}`];
  }

  const initial = () => (Cloud.displayName() || '?')[0].toUpperCase();

  function renderBadge() {
    const u = Cloud.user(), b = $('#btnAccount');
    if (!b) return;
    const [icon] = statusText();
    b.innerHTML = u ? `<span class="acc-avatar">${esc(initial())}</span><span class="acc-dot">${icon}</span>` : '👤 <span class="acc-label">Entrar</span>';
    b.title = u ? `${Cloud.displayName()} · ${statusText()[1]}` : 'Iniciar sesión o crear cuenta';
    const h = $('#homeAccount');
    if (h) {
      h.innerHTML = u
        ? `${statusText()[0]} Conectado como <b>${esc(Cloud.displayName())}</b> · <button class="linkbtn" id="homeAccBtn">Mi cuenta</button>`
        : `Usando BenchLab sin cuenta: tus datos se guardan solo en este dispositivo. <button class="linkbtn" id="homeAccBtn">Inicia sesión</button> para tenerlos en todos tus dispositivos.`;
      $('#homeAccBtn').onclick = dialog;
    }
  }

  function dialog() {
    if (!Cloud.available()) { toast('Las cuentas no están disponibles ahora mismo.'); return; }
    return Cloud.user() ? accountDialog() : loginDialog('in');
  }

  function loginDialog(mode) {
    const isIn = mode === 'in';
    Modal.open(`<div class="modal-head"><h3>${isIn ? 'Iniciar sesión' : 'Crear cuenta'}</h3><button class="btn small" data-close>✕</button></div>
      <form class="modal-body auth-form" id="authForm" autocomplete="on">
        <div class="seg"><button type="button" class="${isIn ? 'on' : ''}" data-mode="in">Entrar</button><button type="button" class="${!isIn ? 'on' : ''}" data-mode="up">Crear cuenta</button></div>
        <div class="field"><label>Correo electrónico</label><input class="input" type="email" id="aEmail" autocomplete="email" required></div>
        <div class="field"><label>Contraseña</label><input class="input" type="password" id="aPass" autocomplete="${isIn ? 'current-password' : 'new-password'}" minlength="6" required>
          ${isIn ? '<button type="button" class="linkbtn" id="aForgot" style="margin-top:6px">¿Has olvidado la contraseña?</button>' : '<small class="muted">Mínimo 6 caracteres.</small>'}</div>
        <p class="auth-msg" id="aMsg"></p>
        <button class="btn primary" type="submit" id="aSubmit">${isIn ? 'Entrar' : 'Crear cuenta'}</button>
        <button class="btn" type="button" data-close>Seguir sin cuenta</button>
        <p class="muted small-print">Con una cuenta, tus sesiones, pizarras y ejercicios se guardan también en la nube (servidor en la UE) para usarlos en cualquier dispositivo.
          Solo tú puedes verlos. Puedes borrar tu cuenta y todos sus datos cuando quieras desde «Mi cuenta».${isIn ? '' : ' Te enviaremos un correo para confirmar la dirección.'}</p>
      </form>`, box => {
      $$('[data-mode]', box).forEach(b => b.onclick = () => loginDialog(b.dataset.mode));
      const msg = (t, ok) => { const m = $('#aMsg', box); m.textContent = t; m.className = 'auth-msg' + (ok ? ' ok' : ''); };
      $('#aEmail', box).focus();
      $('#aForgot', box)?.addEventListener('click', async () => {
        const email = $('#aEmail', box).value.trim();
        if (!email) { msg('Escribe tu correo y vuelve a pulsar «¿Has olvidado la contraseña?».'); return; }
        try { await Cloud.resetPassword(email); msg('Te hemos enviado un correo para cambiar la contraseña.', true); } catch (e) { msg(niceError(e)); }
      });
      $('#authForm', box).onsubmit = async ev => {
        ev.preventDefault();
        const email = $('#aEmail', box).value.trim(), pass = $('#aPass', box).value;
        const btn = $('#aSubmit', box); btn.disabled = true; btn.textContent = 'Un momento…'; msg('');
        try {
          if (isIn) { await Cloud.signIn(email, pass); return; }
          const r = await Cloud.signUp(email, pass);
          if (r === 'confirm') {
            $('#authForm', box).innerHTML = `<div style="text-align:center;padding:10px 0"><div style="font-size:2.6rem">📧</div>
              <h3 style="margin:8px 0">Revisa tu correo</h3><p>Te hemos enviado un enlace a <b>${esc(email)}</b>.<br>Ábrelo en este dispositivo para activar tu cuenta.</p>
              <p class="muted">Si no lo ves, mira en la carpeta de spam.</p><button class="btn primary" type="button" data-close>Entendido</button></div>`;
            $$('[data-close]', box).forEach(b => b.onclick = () => Modal.close());
          }
        } catch (e) { msg(niceError(e)); btn.disabled = false; btn.textContent = isIn ? 'Entrar' : 'Crear cuenta'; }
      };
    }, { anchor: $('#btnAccount') });
  }

  function accountDialog() {
    const u = Cloud.user(), p = Cloud.profile();
    const [icon, txt] = statusText();
    const sub = [p.team, p.category].filter(Boolean).join(' · ');
    Modal.open(`<div class="modal-head"><h3>Mi cuenta</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        <div class="acc-card"><span class="acc-avatar big">${esc(initial())}</span><div style="min-width:0">
          <b class="ellipsis">${esc(Cloud.displayName())}</b>
          ${Cloud.displayName() !== u.email ? `<div class="muted ellipsis">${esc(u.email)}</div>` : ''}
          ${sub ? `<div class="muted ellipsis">${esc(sub)}</div>` : ''}
          <div class="muted">${icon} ${esc(txt)}</div>
          ${Cloud.status().status === 'error' ? `<small class="muted">${esc(Cloud.status().msg)}</small>` : ''}</div></div>
        <button class="btn" id="accData">👤 Mis datos</button>
        <button class="btn" id="accSync">🔄 Sincronizar ahora</button>
        <button class="btn" id="accPass">🔑 Cambiar contraseña</button>
        <button class="btn" id="accOut">Cerrar sesión</button>
        <div class="acc-danger"><button class="linkbtn muted-link" id="accDel">Borrar cuenta…</button></div>
      </div>`, box => {
      $('#accData', box).onclick = profileDialog;
      $('#accSync', box).onclick = async () => { const b = $('#accSync', box); b.disabled = true; b.textContent = 'Sincronizando…'; await Cloud.syncNow(); accountDialog(); };
      $('#accPass', box).onclick = () => newPasswordDialog();
      $('#accOut', box).onclick = async () => { Modal.close(); await Cloud.signOut(); };
      $('#accDel', box).onclick = deleteAccountDialog;
    }, { anchor: $('#btnAccount') });
  }

  /* ---------- Mis datos ---------- */
  const PROFILE_FIELDS = [
    ['firstName', 'Nombre', 'text', 'given-name'], ['lastName', 'Apellidos', 'text', 'family-name'],
    ['role', 'Cargo', 'role'],
    ['club', 'Club', 'text', 'organization'], ['team', 'Equipo', 'text'],
    ['category', 'Categoría', 'category'], ['license', 'Titulación', 'license'],
    ['phone', 'Teléfono (opcional)', 'tel', 'tel'],
  ];
  const ROLES = ['Entrenador/a principal', 'Segundo/a entrenador/a', 'Preparador/a físico/a', 'Entrenador/a de porteros', 'Analista', 'Coordinador/a', 'Delegado/a', 'Otro'];
  const LICENSES = ['Sin titulación', 'Monitor/a', 'UEFA C / Nivel 1', 'UEFA B / Nivel 2', 'UEFA A / Nivel 3', 'UEFA Pro', 'Otra'];

  function profileDialog() {
    const p = Cloud.profile();
    const field = ([k, label, type, ac]) => {
      const v = p[k] || '';
      let input;
      if (type === 'category') input = `<select class="input" data-p="${k}">${optionList(CATALOG.categories, v, '—')}</select>`;
      else if (type === 'role') input = `<select class="input" data-p="${k}">${optionList(ROLES, v, '—')}</select>`;
      else if (type === 'license') input = `<select class="input" data-p="${k}">${optionList(LICENSES, v, '—')}</select>`;
      else input = `<input class="input" data-p="${k}" type="${type}" value="${esc(v)}" maxlength="60" ${ac ? `autocomplete="${ac}"` : ''}>`;
      return `<div class="field"><label>${label}</label>${input}</div>`;
    };
    Modal.open(`<div class="modal-head"><button class="btn small" id="pdBack" title="Volver">←</button><h3 style="flex:1;margin-left:8px">Mis datos</h3><button class="btn small" data-close>✕</button></div>
      <form class="modal-body" id="pdForm">
        <div class="pd-grid">${PROFILE_FIELDS.map(field).join('')}</div>
        <p class="muted small-print">Estos datos se guardan en tu cuenta y se ven en todos tus dispositivos. El equipo, la categoría y el nombre se usan para rellenar las sesiones nuevas.</p>
        <p class="auth-msg" id="pdMsg"></p>
        <button class="btn primary" type="submit" id="pdSave">Guardar</button>
      </form>`, box => {
      $('#pdBack', box).onclick = accountDialog;
      $('[data-p="firstName"]', box).focus();
      $('#pdForm', box).onsubmit = async ev => {
        ev.preventDefault();
        const np = {};
        $$('[data-p]', box).forEach(el => { const v = el.value.trim(); if (v) np[el.dataset.p] = v; });
        const btn = $('#pdSave', box); btn.disabled = true; btn.textContent = 'Guardando…';
        try {
          await Cloud.saveProfile(np);
          renderBadge(); App.renderGreeting();
          toast('Datos guardados'); accountDialog();
        } catch (e) { $('#pdMsg', box).textContent = niceError(e); btn.disabled = false; btn.textContent = 'Guardar'; }
      };
    }, { anchor: $('#btnAccount') });
  }

  /* ---------- Borrar cuenta: hay que escribir la frase exacta ---------- */
  const DELETE_PHRASE = 'Quiero borrar la cuenta';
  function deleteAccountDialog() {
    const u = Cloud.user();
    Modal.open(`<div class="modal-head"><h3>Borrar cuenta</h3><button class="btn small" data-close>✕</button></div>
      <form class="modal-body" id="delForm">
        <div class="danger-box">
          <b>Esta acción no se puede deshacer.</b>
          <p style="margin:6px 0 0">Se borrarán por completo la cuenta <b>${esc(u.email)}</b>, tus datos personales y todas tus sesiones, pizarras y ejercicios, en la nube y en este dispositivo.</p>
        </div>
        <div class="field"><label>Para confirmarlo, escribe: <b>${DELETE_PHRASE}</b></label>
          <input class="input" id="delPhrase" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${DELETE_PHRASE}"></div>
        <p class="auth-msg" id="delMsg"></p>
        <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap">
          <button class="btn" type="button" data-close>Cancelar</button>
          <button class="btn danger-fill" type="submit" id="delGo" disabled>Borrar cuenta definitivamente</button>
        </div>
      </form>`, box => {
      const inp = $('#delPhrase', box), go = $('#delGo', box);
      const ok = () => inp.value.trim() === DELETE_PHRASE;
      inp.oninput = () => { go.disabled = !ok(); };
      inp.onpaste = ev => ev.preventDefault();   // hay que escribirlo, no pegarlo
      inp.focus();
      $('#delForm', box).onsubmit = async ev => {
        ev.preventDefault();
        if (!ok()) { $('#delMsg', box).textContent = `Escribe exactamente: ${DELETE_PHRASE}`; return; }
        go.disabled = true; go.textContent = 'Borrando…';
        try { await Cloud.deleteAccount(); }
        catch (e) { $('#delMsg', box).textContent = niceError(e); go.disabled = false; go.textContent = 'Borrar cuenta definitivamente'; }
      };
    });
  }


  /* Cambio de contraseña.
     - Desde «Mi cuenta»: es obligatorio escribir la contraseña actual, que se comprueba con el servidor antes de cambiarla.
     - Desde el enlace de «¿Has olvidado la contraseña?» (recovery): no se conoce la actual; el enlace del correo ya acredita al usuario. */
  function newPasswordDialog({ recovery = false } = {}) {
    Modal.open(`<div class="modal-head"><h3>${recovery ? 'Nueva contraseña' : 'Cambiar contraseña'}</h3><button class="btn small" data-close>✕</button></div>
      <form class="modal-body" id="npForm">
        ${recovery ? '' : `<div class="field"><label>Contraseña actual *</label><input class="input" type="password" id="np0" autocomplete="current-password" required></div>`}
        <div class="field"><label>Nueva contraseña *</label><input class="input" type="password" id="np1" autocomplete="new-password" minlength="6" required><small class="muted">Mínimo 6 caracteres.</small></div>
        <div class="field"><label>Repite la nueva contraseña *</label><input class="input" type="password" id="np2" autocomplete="new-password" minlength="6" required></div>
        <p class="auth-msg" id="npMsg"></p><button class="btn primary" type="submit" id="npSave">Guardar contraseña</button></form>`, box => {
      (recovery ? $('#np1', box) : $('#np0', box)).focus();
      const msg = t => { $('#npMsg', box).textContent = t; };
      $('#npForm', box).onsubmit = async ev => {
        ev.preventDefault();
        const cur = recovery ? null : $('#np0', box).value, a = $('#np1', box).value, b = $('#np2', box).value;
        if (!recovery && !cur) { msg('Escribe tu contraseña actual.'); return; }
        if (a.length < 6) { msg('La nueva contraseña debe tener al menos 6 caracteres.'); return; }
        if (a !== b) { msg('La nueva contraseña y su confirmación no coinciden.'); return; }
        if (!recovery && a === cur) { msg('La nueva contraseña debe ser distinta de la actual.'); return; }
        const btn = $('#npSave', box); btn.disabled = true; btn.textContent = 'Comprobando…'; msg('');
        try {
          if (!recovery && !(await Cloud.verifyPassword(cur))) {
            msg('La contraseña actual no es correcta. No se ha cambiado nada.');
            $('#np0', box).value = ''; $('#np0', box).focus();
            return;
          }
          await Cloud.updatePassword(a);
          Modal.close(); toast('Contraseña actualizada');
        } catch (e) { msg(niceError(e)); }
        finally { btn.disabled = false; btn.textContent = 'Guardar contraseña'; }
      };
    }, { anchor: $('#btnAccount') });
  }


  function init() {
    $('#btnAccount').onclick = dialog;
    Cloud.onStatus(renderBadge);
    window.addEventListener('online', renderBadge);
    window.addEventListener('offline', renderBadge);
    renderBadge();
  }

  return { init, dialog, renderBadge, newPasswordDialog };
})();
