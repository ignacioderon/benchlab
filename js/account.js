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

  function renderBadge() {
    const u = Cloud.user(), b = $('#btnAccount');
    if (!b) return;
    const [icon] = statusText();
    b.innerHTML = u ? `<span class="acc-avatar">${esc(u.email[0].toUpperCase())}</span><span class="acc-dot">${icon}</span>` : '👤 <span class="acc-label">Entrar</span>';
    b.title = u ? `${u.email} · ${statusText()[1]}` : 'Iniciar sesión o crear cuenta';
    const h = $('#homeAccount');
    if (h) {
      h.innerHTML = u
        ? `${statusText()[0]} Conectado como <b>${esc(u.email)}</b> · <button class="linkbtn" id="homeAccBtn">Mi cuenta</button>`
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
    const u = Cloud.user();
    const [icon, txt] = statusText();
    Modal.open(`<div class="modal-head"><h3>Mi cuenta</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        <div class="acc-card"><span class="acc-avatar big">${esc(u.email[0].toUpperCase())}</span><div><b>${esc(u.email)}</b><div class="muted">${icon} ${esc(txt)}</div>
          ${Cloud.status().status === 'error' ? `<small class="muted">${esc(Cloud.status().msg)}</small>` : ''}</div></div>
        <p class="muted" style="margin:0">Tus datos se guardan en este dispositivo y en la nube. Si inicias sesión en otro dispositivo (iPad, iPhone, ordenador) verás lo mismo.</p>
        <button class="btn primary" id="accSync">🔄 Sincronizar ahora</button>
        <button class="btn" id="accPass">🔑 Cambiar contraseña</button>
        <button class="btn" id="accOut">Cerrar sesión</button>
        <button class="btn danger" id="accDel">Borrar mi cuenta y todos mis datos</button>
      </div>`, box => {
      $('#accSync', box).onclick = async () => { const b = $('#accSync', box); b.disabled = true; b.textContent = 'Sincronizando…'; await Cloud.syncNow(); accountDialog(); };
      $('#accPass', box).onclick = () => newPasswordDialog();
      $('#accOut', box).onclick = async () => { Modal.close(); await Cloud.signOut(); };
      $('#accDel', box).onclick = async () => {
        if (!(await confirmDialog('Se borrarán tu cuenta y TODAS tus sesiones, pizarras y ejercicios guardados en la nube y en este dispositivo. No se puede deshacer. ¿Continuar?'))) return;
        try { await Cloud.deleteAccount(); } catch (e) { toast(niceError(e)); }
      };
    }, { anchor: $('#btnAccount') });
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
