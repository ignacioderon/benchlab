/* Hojas de sesión de entrenamiento agrupadas por microciclo. */
const Sessions = (() => {
  let list = [], current = null, saveTimer = null;

  const SESSION_FIELDS = [
    ['microcycle', 'Microciclo', 'p. ej. Microciclo 12 / Semana 3'], ['sessionNo', 'Nº sesión', '1'], ['date', 'Fecha', '', 'date'],
    ['team', 'Equipo', 'Infantil A'], ['category', 'Categoría', '', 'cat'], ['duration', 'Duración (min)', '90', 'number'],
    ['matchDay', 'Día respecto al partido', 'MD-3', 'md'], ['players', 'Nº jugadores', '18'], ['coach', 'Entrenador/a', ''],
    ['place', 'Lugar / instalación', ''], ['mainObjective', 'Objetivo principal', ''], ['secondaryObjective', 'Objetivos secundarios', ''],
    ['material', 'Material', 'Balones, conos, petos…'],
  ];

  const blankTask = () => ({ id: uid(), part: 'Parte principal', minutes: '', title: '', strategy: '', objectives: '', conditional: '-', time: '', space: '',
    situation: '', coordination: '', technical: '', tactical: '', collective: '', description: '', rules: '', instructions: '', image: null, board: null });

  const newSession = () => ({ id: uid(), title: '', microcycle: '', sessionNo: '', date: new Date().toISOString().slice(0, 10), team: '', category: '',
    duration: '', matchDay: '', players: '', coach: '', place: '', mainObjective: '', secondaryObjective: '', material: '', notes: '', tasks: [blankTask()] });

  async function refreshList() {
    list = await DB.all('sessions');
    renderList();
  }

  function renderList() {
    const q = $('#sessionSearch').value.trim().toLowerCase();
    const r = list.filter(s => !q || [s.title, s.team, s.microcycle, s.mainObjective, s.category].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.updatedAt - a.updatedAt);
    const groups = {};
    r.forEach(s => (groups[s.microcycle || 'Sin microciclo'] ??= []).push(s));
    $('#sessionList').innerHTML = r.length ? Object.entries(groups).map(([g, ss]) =>
      `<div class="list-group">${esc(g)}</div>` + ss.map(s => `<button class="list-item ${current?.id === s.id ? 'active' : ''}" data-sid="${s.id}">
        <b>${esc(s.title || 'Sesión sin título')}</b><small>${esc(fmtDate(s.date))}${s.team ? ' · ' + esc(s.team) : ''} · ${s.tasks?.length || 0} tareas</small></button>`).join('')).join('')
      : '<p class="muted">No hay sesiones todavía.</p>';
    $$('[data-sid]').forEach(b => b.onclick = () => open(b.dataset.sid));
  }

  async function open(id) {
    current = list.find(s => s.id === id) || await DB.get('sessions', id);
    renderEditor(); renderList();
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 500);
  }
  async function save() {
    if (!current) return;
    clearTimeout(saveTimer);
    await DB.put('sessions', current);
    const i = list.findIndex(s => s.id === current.id);
    if (i >= 0) list[i] = current; else list.push(current);
    renderList();
    const st = $('#saveState'); if (st) st.textContent = '✓ Guardado';
  }

  function sessionField([k, label, ph, kind]) {
    const v = esc(current[k]);
    let input;
    if (kind === 'cat') input = `<select class="input" data-s="${k}">${optionList(CATALOG.categories, current[k], '—')}</select>`;
    else if (kind === 'md') input = `<select class="input" data-s="${k}">${optionList(['MD-5', 'MD-4', 'MD-3', 'MD-2', 'MD-1', 'MD', 'MD+1', 'MD+2', 'Pretemporada'], current[k], '—')}</select>`;
    else input = `<input class="input" data-s="${k}" type="${kind || 'text'}" value="${v}" placeholder="${esc(ph)}" ${kind === 'text' || !kind ? 'list="dlMicro"' : ''}>`;
    if (k !== 'microcycle') input = input.replace(' list="dlMicro"', '');
    const wide = ['mainObjective', 'secondaryObjective', 'material'].includes(k) ? ' style="grid-column:span 2"' : '';
    return `<div class="field"${wide}><label>${label}</label>${input}</div>`;
  }

  function taskTotal() { return current.tasks.reduce((a, t) => a + (parseFloat(t.minutes) || 0), 0); }

  function taskHTML(t, i) {
    const inp = (k, cls = '', list) => `<input data-t="${k}" data-ti="${i}" value="${esc(t[k])}" class="${cls}" ${list ? `list="${list}"` : ''} placeholder="${k === 'conditional' ? '-' : ''}">`;
    return `<div class="card" data-task="${i}">
      <div class="card-head">
        <span>Tarea ${i + 1}</span>
        <select data-t="part" data-ti="${i}" class="input" style="width:auto;min-height:30px;padding:3px 6px;color:#222">${optionList(CATALOG.sessionParts, t.part)}</select>
        <input data-t="minutes" data-ti="${i}" type="number" min="0" value="${esc(t.minutes)}" placeholder="min" style="max-width:60px;background:rgba(255,255,255,.15);border-radius:6px;padding:4px 6px">
        <span style="flex:1"></span>
        <button class="btn small icon" data-act="up" data-ti="${i}" title="Subir">↑</button>
        <button class="btn small icon" data-act="down" data-ti="${i}" title="Bajar">↓</button>
        <button class="btn small" data-act="tolib" data-ti="${i}" title="Guardar en biblioteca">📚</button>
        <button class="btn small icon" data-act="dup" data-ti="${i}" title="Duplicar">⧉</button>
        <button class="btn small icon" data-act="del" data-ti="${i}" title="Eliminar">🗑</button>
      </div>
      <table class="ttable">
        <tr class="r2"><th class="left">Título</th><td colspan="4" class="left">${inp('title')}</td></tr>
        <tr class="r2"><th class="left">Estrategia didáctica</th><td colspan="4" class="left">${inp('strategy', '', 'dlStrat')}</td></tr>
        <tr class="r2"><th class="left">Objetivos</th><td colspan="4" class="left">${inp('objectives')}</td></tr>
        <tr><th>Contenido condicional</th><th>Tiempo</th><th>Espacio</th><th>Situación de juego</th><th>Coordinación</th></tr>
        <tr><td>${inp('conditional', '', 'dlCond')}</td><td>${inp('time')}</td><td>${inp('space')}</td><td>${inp('situation', '', 'dlSit')}</td><td>${inp('coordination', '', 'dlCoord')}</td></tr>
      </table>
      <table class="ttable" style="border-top:0">
        <tr><th style="width:33%">Acción técnica /<br>Habilidad coordinativa</th><th style="width:33%">Acción táctica /<br>Intención</th><th>Contenido<br>de juego colectivo</th></tr>
        <tr><td>${inp('technical')}</td><td>${inp('tactical')}</td><td>${inp('collective')}</td></tr>
      </table>
      <div class="task-bottom">
        <div class="task-graphic">
          <div class="img-slot" data-act="board" data-ti="${i}">${t.image ? `<img src="${t.image}" alt="">` : '<div>🟩<br>Toca para dibujar el ejercicio<br>en la pizarra</div>'}</div>
          <div class="row">
            <button class="btn small" data-act="board" data-ti="${i}">✎ ${t.board ? 'Editar en pizarra' : 'Dibujar en pizarra'}</button>
            <button class="btn small" data-act="upload" data-ti="${i}">📷 Subir imagen</button>
            ${t.image ? `<button class="btn small danger" data-act="noimg" data-ti="${i}">Quitar</button>` : ''}
          </div>
        </div>
        <div class="task-side">
          <div class="sec-title">Descripción</div>
          <textarea data-t="description" data-ti="${i}" placeholder="Explica el ejercicio (una idea por línea)">${esc(t.description)}</textarea>
          <div class="sec-title">Normas de provocación / Normativa</div>
          <textarea data-t="rules" data-ti="${i}" placeholder="Una norma por línea">${esc(t.rules)}</textarea>
          <div class="sec-title">Consignas</div>
          <textarea data-t="instructions" data-ti="${i}" placeholder="Una consigna por línea">${esc(t.instructions)}</textarea>
        </div>
      </div>
    </div>`;
  }

  function renderEditor() {
    const ed = $('#sessionEditor');
    if (!current) {
      ed.innerHTML = `<div class="empty"><div class="big">📋</div><h2>Crea tu primera hoja de sesión</h2>
        <p>Rellena los datos, añade tareas (o tráelas de tu biblioteca), dibuja cada ejercicio en la pizarra y expórtala a PDF o Word.</p>
        <button class="btn primary" id="emptyNew">+ Nueva sesión</button></div>`;
      $('#emptyNew').onclick = create;
      return;
    }
    const micros = [...new Set(list.map(s => s.microcycle).filter(Boolean))];
    ed.innerHTML = `
      ${datalist('dlMicro', micros)}${datalist('dlStrat', CATALOG.strategies)}${datalist('dlSit', CATALOG.situations)}${datalist('dlCoord', CATALOG.coordination)}${datalist('dlCond', CATALOG.conditional)}
      <div class="sheet-actions">
        <button class="btn primary" id="sPdf">⬇ PDF</button>
        <button class="btn primary" id="sDocx">⬇ Word</button>
        <button class="btn" id="sMicro" title="Exportar todas las sesiones del microciclo">⬇ Microciclo completo</button>
        <span class="spacer"></span>
        <small class="muted" id="saveState">✓ Guardado</small>
        <button class="btn" id="sDup">Duplicar</button>
        <button class="btn danger" id="sDel">Eliminar</button>
      </div>
      <div class="card">
        <div class="card-head"><input data-s="title" value="${esc(current.title)}" placeholder="Título de la sesión (p. ej. Sesión 3 · Ataque posicional)"></div>
        <div class="card-body"><div class="form-grid">${SESSION_FIELDS.map(sessionField).join('')}</div>
          <p class="muted" style="margin:10px 0 0">Tiempo total de tareas: <b id="totalMin">${taskTotal()}</b> min${current.duration ? ` de ${esc(current.duration)} previstos` : ''}</p></div>
      </div>
      <div id="tasks">${current.tasks.map(taskHTML).join('')}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:40px">
        <button class="btn primary" id="addTask">+ Añadir tarea</button>
        <button class="btn" id="addFromLib">📚 Añadir desde biblioteca</button>
      </div>
      <div class="card"><div class="card-head">Observaciones</div><div class="card-body"><textarea class="input" data-s="notes" rows="3" placeholder="Asistencia, incidencias, valoración de la sesión…">${esc(current.notes)}</textarea></div></div>`;

    ed.oninput = e => {
      const el = e.target;
      if (el.dataset.s) current[el.dataset.s] = el.value;
      else if (el.dataset.t) current.tasks[+el.dataset.ti][el.dataset.t] = el.value;
      else return;
      if (el.dataset.t === 'minutes') $('#totalMin').textContent = taskTotal();
      $('#saveState').textContent = 'Guardando…';
      scheduleSave();
    };
    ed.onchange = ed.oninput;
    ed.onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      taskAction(b.dataset.act, +b.dataset.ti);
    };
    $('#addTask').onclick = () => { current.tasks.push(blankTask()); save(); renderEditor(); scrollToTask(current.tasks.length - 1); };
    $('#addFromLib').onclick = async () => { const ex = await Library.pick(); if (ex) { current.tasks.push(fromExercise(ex)); await save(); renderEditor(); scrollToTask(current.tasks.length - 1); } };
    $('#sPdf').onclick = () => Exporter.pdf([current]);
    $('#sDocx').onclick = () => Exporter.docx([current]);
    $('#sMicro').onclick = () => exportMicro();
    $('#sDup').onclick = async () => {
      const c = JSON.parse(JSON.stringify(current)); c.id = uid(); c.title = (c.title || 'Sesión') + ' (copia)'; c.createdAt = 0;
      current = c; await save(); renderEditor(); toast('Sesión duplicada');
    };
    $('#sDel').onclick = async () => {
      if (!(await confirmDialog('¿Eliminar esta sesión? No se puede deshacer.'))) return;
      await DB.del('sessions', current.id); list = list.filter(s => s.id !== current.id); current = null; renderEditor(); renderList();
    };
  }

  function scrollToTask(i) { setTimeout(() => $(`[data-task="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); }

  async function taskAction(act, i) {
    const t = current.tasks[i];
    if (act === 'up' && i > 0) [current.tasks[i - 1], current.tasks[i]] = [current.tasks[i], current.tasks[i - 1]];
    else if (act === 'down' && i < current.tasks.length - 1) [current.tasks[i + 1], current.tasks[i]] = [current.tasks[i], current.tasks[i + 1]];
    else if (act === 'dup') current.tasks.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(t)), id: uid() });
    else if (act === 'del') { if (!(await confirmDialog(`¿Eliminar la tarea ${i + 1}?`))) return; current.tasks.splice(i, 1); }
    else if (act === 'upload') { const img = await pickImageFile(); if (!img) return; t.image = img; t.board = null; }
    else if (act === 'noimg') { t.image = null; t.board = null; }
    else if (act === 'tolib') { const { id, part, minutes, ...rest } = t; void id; void part; void minutes; Library.editExercise({ ...rest, id: undefined }); return; }
    else if (act === 'board') {
      const sid = current.id, taskId = t.id;
      if (t.image && !t.board && !(await confirmDialog('Esta tarea tiene una imagen subida. ¿Sustituirla por un dibujo de la pizarra?'))) return;
      Board.editFor({ data: t.board, title: t.title, onDone: async ({ board, image }) => {
        if (current?.id !== sid) await open(sid);
        const tt = current.tasks.find(x => x.id === taskId);
        if (tt) { tt.board = board; tt.image = image; }
        await save(); App.show('sessions'); renderEditor(); scrollToTask(current.tasks.indexOf(tt));
      } });
      return;
    } else return;
    await save(); renderEditor();
  }

  function fromExercise(ex) {
    const t = blankTask();
    Object.keys(TASK_FIELDS).forEach(k => { if (k in t) t[k] = ex[k] || t[k]; });
    t.image = ex.image || null; t.board = ex.board ? JSON.parse(JSON.stringify(ex.board)) : null;
    const m = String(ex.time || '').match(/(\d+)\s*[x×]\s*(\d+)/i), m2 = String(ex.time || '').match(/^(\d+)/);
    t.minutes = m ? String(+m[1] * +m[2]) : m2 ? m2[1] : '';
    if (ex.type === 'Calentamiento') t.part = 'Calentamiento';
    if (ex.type === 'Vuelta a la calma') t.part = 'Vuelta a la calma';
    if (!t.image && t.board) Board.renderPNG(t.board).then(png => { t.image = png; save(); });
    return t;
  }

  async function addExerciseToSession(ex) {
    await refreshList();
    const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12);
    Modal.open(`<div class="modal-head"><h3>Añadir "${esc(ex.title)}" a…</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body"><button class="btn primary" id="toNew">+ Nueva sesión</button>
      <div class="list">${sorted.map(s => `<button class="list-item" data-to="${s.id}"><b>${esc(s.title || 'Sesión sin título')}</b><small>${esc(s.microcycle || '')} · ${esc(fmtDate(s.date))}</small></button>`).join('')}</div></div>`, box => {
      const go = async s => {
        Modal.close(); current = s; current.tasks.push(fromExercise(ex));
        await save(); App.show('sessions'); renderEditor(); renderList(); scrollToTask(current.tasks.length - 1); toast('Ejercicio añadido a la sesión');
      };
      $('#toNew', box).onclick = () => { const s = newSession(); s.tasks = []; go(s); };
      $$('[data-to]', box).forEach(b => b.onclick = () => go(list.find(s => s.id === b.dataset.to)));
    });
  }

  function exportMicro() {
    const m = current.microcycle;
    const ss = m ? list.filter(s => s.microcycle === m).sort((a, b) => (a.date || '').localeCompare(b.date || '') || (+a.sessionNo || 0) - (+b.sessionNo || 0)) : [current];
    Modal.open(`<div class="modal-head"><h3>Exportar microciclo${m ? ': ' + esc(m) : ''}</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">${m ? '' : '<p class="muted">Esta sesión no tiene microciclo asignado. Escribe uno en «Microciclo» para agrupar varias sesiones.</p>'}
      <div class="list">${ss.map(s => `<label class="list-item chk"><input type="checkbox" checked data-ms="${s.id}"> <span><b>${esc(s.title || 'Sesión')}</b> <small>${esc(fmtDate(s.date))} · ${s.tasks.length} tareas</small></span></label>`).join('')}</div>
      <label class="chk"><input type="checkbox" id="mSummary" checked> Incluir tabla resumen del microciclo al inicio</label></div>
      <div class="modal-foot"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="mPdf">⬇ PDF</button><button class="btn primary" id="mDocx">⬇ Word</button></div>`, box => {
      const chosen = () => ss.filter(s => $(`[data-ms="${s.id}"]`, box).checked);
      const opts = () => ({ summary: $('#mSummary', box).checked, name: m });
      $('#mPdf', box).onclick = () => { const c = chosen(), o = opts(); Modal.close(); Exporter.pdf(c, o); };
      $('#mDocx', box).onclick = () => { const c = chosen(), o = opts(); Modal.close(); Exporter.docx(c, o); };
    });
  }

  async function create() {
    current = newSession();
    const last = [...list].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (last) { current.team = last.team; current.category = last.category; current.coach = last.coach; current.microcycle = last.microcycle; current.place = last.place; }
    const p = Cloud.profile();
    if (!current.team && p.team) current.team = p.team;
    if (!current.category && p.category) current.category = p.category;
    if (!current.coach) current.coach = [p.firstName, p.lastName].filter(Boolean).join(' ') || '';
    await save(); renderEditor(); renderList();
    $('[data-s="title"]')?.focus();
  }

  async function init() {
    $('#btnNewSession').onclick = create;
    $('#sessionSearch').oninput = renderList;
    await refreshList();
    const last = [...list].sort((a, b) => b.updatedAt - a.updatedAt)[0];
    if (last) await open(last.id); else renderEditor();
  }

  /* Si llegan cambios de la nube para la sesión abierta y no se está escribiendo, se recarga. */
  async function reloadCurrentIfIdle() {
    if (!current) return;
    const fresh = await DB.get('sessions', current.id);
    if (!fresh) { current = null; renderEditor(); return; }
    if (fresh.updatedAt === current.updatedAt) return;
    if ($('#sessionEditor').contains(document.activeElement) && document.activeElement.matches('input, textarea, select')) return;
    current = fresh; renderEditor();
  }

  return { init, open, reloadCurrentIfIdle, addExerciseToSession, refreshList, renderEditor };
})();
