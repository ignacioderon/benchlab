/* Biblioteca de ejercicios: base de datos con búsqueda, filtros y favoritos. */

/* Campos de una tarea/ejercicio (los mismos que la hoja de sesión). */
const TASK_FIELDS = {
  title: 'Título', strategy: 'Estrategia didáctica', objectives: 'Objetivos',
  conditional: 'Contenido condicional', time: 'Tiempo', space: 'Espacio', situation: 'Situación de juego', coordination: 'Coordinación',
  technical: 'Acción técnica / Habilidad coordinativa', tactical: 'Acción táctica / Intención', collective: 'Contenido de juego colectivo',
  description: 'Descripción', rules: 'Normas de provocación / Normativa', instructions: 'Consignas',
  players: 'Jugadores', material: 'Material',
};

const Library = (() => {
  let items = [], chipType = '', selectMode = false;
  const picked = new Set();

  async function refresh() { items = await DB.all('exercises'); renderGrid(); }

  function fillFilters() {
    $('#libFilterType').innerHTML = optionList(CATALOG.types, '', 'Todos los tipos');
    $('#libFilterPhase').innerHTML = optionList(CATALOG.phases, '', 'Todas las fases');
    $('#libFilterCat').innerHTML = optionList(CATALOG.categories, '', 'Todas las categorías');
  }

  function filtered() {
    const q = $('#libSearch').value.trim().toLowerCase();
    const type = chipType || $('#libFilterType').value, phase = $('#libFilterPhase').value, cat = $('#libFilterCat').value;
    const onlyFav = $('#libOnlyFav').checked, sort = $('#libSort').value;
    let r = items.filter(e =>
      (!type || e.type === type) && (!phase || e.phase === phase) && (!cat || (e.categories || []).includes(cat)) && (!onlyFav || e.fav) &&
      (!q || [e.title, e.objectives, e.description, e.technical, e.tactical, e.collective, e.type, e.phase, (e.tags || []).join(' ')].join(' ').toLowerCase().includes(q)));
    r.sort(sort === 'name' ? (a, b) => (a.title || '').localeCompare(b.title || '') :
      sort === 'fav' ? (a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || b.updatedAt - a.updatedAt : (a, b) => b.updatedAt - a.updatedAt);
    return r;
  }

  function thumb(e) {
    if (e.image) return `<img src="${e.image}" alt="">`;
    if (e.board) return Board.staticSVG(e.board).svg.replace('<svg ', '<svg style="width:100%;height:100%" preserveAspectRatio="xMidYMid slice" ');
    return '⚽';
  }

  function card(e) {
    return `<div class="ex-card" data-ex="${e.id}">
      <div class="ex-thumb">${thumb(e)}</div>
      <div class="ex-body">
        <h3><span>${esc(e.title || 'Sin título')}</span><span class="fav">${e.fav ? '★' : ''}</span></h3>
        <p>${esc(e.objectives || e.description || '')}</p>
        <div class="tags">${e.type ? `<span class="tag">${esc(e.type)}</span>` : ''}${e.phase ? `<span class="tag gray">${esc(e.phase)}</span>` : ''}
          ${e.time ? `<span class="tag gray">⏱ ${esc(e.time)}</span>` : ''}${(e.categories || []).slice(0, 2).map(c => `<span class="tag gray">${esc(c)}</span>`).join('')}</div>
      </div></div>`;
  }

  function renderChips() {
    const used = [...new Set(items.map(e => e.type).filter(Boolean))];
    $('#libChips').innerHTML = `<button class="chip ${!chipType ? 'active' : ''}" data-chip="">Todos (${items.length})</button>` +
      used.map(t => `<button class="chip ${chipType === t ? 'active' : ''}" data-chip="${esc(t)}">${esc(t)} (${items.filter(e => e.type === t).length})</button>`).join('');
    $$('[data-chip]').forEach(c => c.onclick = () => { chipType = c.dataset.chip; $('#libFilterType').value = ''; renderGrid(); });
  }

  function renderGrid() {
    renderChips();
    const r = filtered();
    $('#libGrid').innerHTML = r.length ? r.map(card).join('') :
      `<div class="empty" style="grid-column:1/-1"><div class="big">📚</div><p>${items.length ? 'Ningún ejercicio coincide con la búsqueda.' : 'Tu biblioteca está vacía. Crea tu primer ejercicio.'}</p></div>`;
    $('#libGrid').classList.toggle('selecting', selectMode);
    $$('[data-ex]', $('#libGrid')).forEach(c => {
      const id = c.dataset.ex;
      c.insertAdjacentHTML('afterbegin', '<button class="pick-mark" type="button" title="Marcar para borrar" aria-label="Marcar"></button>');
      c.classList.toggle('picked', picked.has(id));
      const toggle = () => {
        if (!selectMode) setSelectMode(true, false);
        picked.has(id) ? picked.delete(id) : picked.add(id);
        c.classList.toggle('picked', picked.has(id));
        updateSelBar();
      };
      $('.pick-mark', c).onclick = ev => { ev.stopPropagation(); toggle(); };
      c.onclick = () => selectMode ? toggle() : showDetail(items.find(e => e.id === id));
    });
    updateSelBar();
  }

  /* ---------- Selección múltiple ---------- */
  function setSelectMode(on, rerender = true) {
    selectMode = on; picked.clear();
    $('#libSelBar').classList.toggle('hidden', !on);
    $('#libSelect').classList.toggle('hidden', on);
    if (rerender) renderGrid(); else $('#libGrid').classList.toggle('selecting', on);
  }
  function updateSelBar() {
    if (!selectMode) return;
    [...picked].forEach(id => { if (!items.some(e => e.id === id)) picked.delete(id); });
    const n = picked.size;
    $('#libSelCount').textContent = n === 1 ? '1 seleccionado' : `${n} seleccionados`;
    $('#libSelDelete').disabled = !n;
    $('#libSelDelete').textContent = n ? `🗑 Borrar (${n})` : '🗑 Borrar';
  }
  async function deletePicked() {
    const n = picked.size;
    if (!n) return;
    if (!(await confirmDialog(`¿Borrar ${n === 1 ? 'este ejercicio' : `estos ${n} ejercicios`} de la biblioteca? No se puede deshacer.`))) return;
    for (const id of [...picked]) await DB.del('exercises', id);
    await refresh();
    setSelectMode(false);
    toast(n === 1 ? 'Ejercicio borrado' : `${n} ejercicios borrados`);
  }

  function showDetail(e) {
    const row = (k) => e[k] ? `<div><b>${TASK_FIELDS[k]}:</b> <span class="pre" style="white-space:pre-wrap">${esc(e[k])}</span></div>` : '';
    Modal.open(`<div class="modal-head"><h3>${e.fav ? '★ ' : ''}${esc(e.title)}</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        <div style="background:var(--green);border-radius:8px;overflow:hidden;max-height:420px;display:flex;justify-content:center">${e.image ? `<img src="${e.image}" style="max-width:100%;max-height:420px">` : e.board ? Board.staticSVG(e.board).svg.replace('<svg ', '<svg style="width:100%;height:auto;max-height:420px" ') : ''}</div>
        <div class="tags">${[e.type, e.phase, ...(e.categories || []), ...(e.tags || [])].filter(Boolean).map(t => `<span class="tag">${esc(t)}</span>`).join('')}</div>
        ${Object.keys(TASK_FIELDS).filter(k => k !== 'title').map(row).join('')}
        ${e.notes ? `<div><b>Notas:</b> ${esc(e.notes)}</div>` : ''}
      </div>
      <div class="modal-foot">
        <button class="btn danger" id="dDel">🗑 Eliminar</button>
        <button class="btn" id="dDup">Duplicar</button>
        <span class="spacer"></span>
        <button class="btn" id="dFav">${e.fav ? '☆ Quitar favorito' : '★ Favorito'}</button>
        <button class="btn" id="dSession">➕ Añadir a sesión</button>
        <button class="btn primary" id="dEdit">✎ Editar</button>
      </div>`, box => {
      $('#dEdit', box).onclick = () => editExercise(e);
      $('#dFav', box).onclick = async () => { e.fav = !e.fav; await DB.put('exercises', e); Modal.close(); refresh(); };
      $('#dDup', box).onclick = async () => { const c = { ...JSON.parse(JSON.stringify(e)), id: uid(), title: e.title + ' (copia)', createdAt: 0 }; await DB.put('exercises', c); Modal.close(); refresh(); toast('Ejercicio duplicado'); };
      $('#dDel', box).onclick = async () => { if (await confirmDialog(`¿Eliminar "${e.title}" de la biblioteca?`)) { await DB.del('exercises', e.id); refresh(); toast('Ejercicio eliminado'); } };
      $('#dSession', box).onclick = () => { Modal.close(); Sessions.addExerciseToSession(e); };
    });
  }

  /* Formulario de alta/edición. `prefill` puede venir de la pizarra o de una tarea de sesión. */
  function editExercise(prefill = {}) {
    const e = { categories: [], tags: [], ...JSON.parse(JSON.stringify(prefill)) };
    const isNew = !e.id || !items.some(i => i.id === e.id);
    const inp = (k, list) => `<div class="field"><label>${TASK_FIELDS[k]}</label><input class="input" data-k="${k}" value="${esc(e[k])}" ${list ? `list="${list}"` : ''}></div>`;
    const ta = (k) => `<div class="field"><label>${TASK_FIELDS[k]}</label><textarea class="input" data-k="${k}" rows="3" placeholder="Una idea por línea">${esc(e[k])}</textarea></div>`;
    Modal.open(`<div class="modal-head"><h3>${isNew ? 'Nuevo ejercicio' : 'Editar ejercicio'}</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        ${datalist('dlStrat', CATALOG.strategies)}${datalist('dlSit', CATALOG.situations)}${datalist('dlCoord', CATALOG.coordination)}${datalist('dlCond', CATALOG.conditional)}
        <div class="field"><label>Título *</label><input class="input" data-k="title" value="${esc(e.title)}" placeholder="p. ej. Rondo 4x2 con transición"></div>
        <div class="form-grid">
          <div class="field"><label>Tipo de ejercicio</label><select class="input" data-k="type">${optionList(CATALOG.types, e.type, '—')}</select></div>
          <div class="field"><label>Fase del juego</label><select class="input" data-k="phase">${optionList(CATALOG.phases, e.phase, '—')}</select></div>
          ${inp('strategy', 'dlStrat')}${inp('time')}${inp('space')}${inp('players')}${inp('situation', 'dlSit')}${inp('coordination', 'dlCoord')}${inp('conditional', 'dlCond')}${inp('material')}
        </div>
        <div class="field"><label>Categorías</label><div style="display:flex;flex-wrap:wrap;gap:8px">${CATALOG.categories.map(c => `<label class="chk"><input type="checkbox" data-cat="${esc(c)}" ${e.categories.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')}</div></div>
        ${inp('objectives')}
        <div class="form-grid">${inp('technical')}${inp('tactical')}${inp('collective')}</div>
        ${ta('description')}${ta('rules')}${ta('instructions')}
        <div class="field"><label>Etiquetas (separadas por comas)</label><input class="input" id="exTags" value="${esc((e.tags || []).join(', '))}" placeholder="presión tras pérdida, amplitud…"></div>
        <div class="field"><label>Gráfico</label>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <div id="exImgPrev" style="width:200px;aspect-ratio:16/10;background:var(--green);border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#dfefd6">${e.image ? `<img src="${e.image}" style="width:100%;height:100%;object-fit:contain">` : 'Sin gráfico'}</div>
            <button class="btn" id="exBoard">🟩 Dibujar en pizarra</button>
            <button class="btn" id="exUpload">📷 Subir imagen</button>
            <button class="btn danger" id="exNoImg">Quitar</button>
          </div></div>
        <div class="field"><label>Notas privadas</label><textarea class="input" data-k="notes" rows="2">${esc(e.notes)}</textarea></div>
        <label class="chk"><input type="checkbox" id="exFav" ${e.fav ? 'checked' : ''}> ★ Marcar como favorito</label>
      </div>
      <div class="modal-foot"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="exSave">Guardar en biblioteca</button></div>`, box => {
      const collect = () => {
        $$('[data-k]', box).forEach(el => e[el.dataset.k] = el.value.trim());
        e.categories = $$('[data-cat]', box).filter(c => c.checked).map(c => c.dataset.cat);
        e.tags = $('#exTags', box).value.split(',').map(s => s.trim()).filter(Boolean);
        e.fav = $('#exFav', box).checked;
      };
      const setImg = () => $('#exImgPrev', box).innerHTML = e.image ? `<img src="${e.image}" style="width:100%;height:100%;object-fit:contain">` : 'Sin gráfico';
      $('#exUpload', box).onclick = async () => { const img = await pickImageFile(); if (img) { e.image = img; e.board = null; setImg(); } };
      $('#exNoImg', box).onclick = () => { e.image = null; e.board = null; setImg(); };
      $('#exBoard', box).onclick = () => {
        collect(); Modal.close();
        Board.editFor({ data: e.board, title: e.title, onDone: ({ board, image }) => { e.board = board; e.image = image; App.show('library'); editExercise(e); } });
      };
      $('#exSave', box).onclick = async () => {
        collect();
        if (!e.title) { toast('Pon un título al ejercicio'); return; }
        e.id = e.id || uid();
        delete e.part; delete e.minutes;
        await DB.put('exercises', e);
        Modal.close(); await refresh(); App.show('library'); toast('Ejercicio guardado en la biblioteca');
      };
    });
  }

  /* Selector para insertar ejercicios en una sesión. Devuelve el ejercicio elegido. */
  async function pick() {
    await refresh();
    return new Promise(res => {
      const draw = (q = '', t = '') => {
        const r = items.filter(e => (!t || e.type === t) && (!q || [e.title, e.objectives, e.type].join(' ').toLowerCase().includes(q.toLowerCase())));
        $('#pickGrid').innerHTML = r.length ? r.map(card).join('') : '<p class="muted">No hay ejercicios.</p>';
        $$('[data-ex]', $('#pickGrid')).forEach(c => c.onclick = () => { Modal.close(); res(items.find(e => e.id === c.dataset.ex)); });
      };
      Modal.open(`<div class="modal-head"><h3>Elegir ejercicio de la biblioteca</h3><button class="btn small" data-close>✕</button></div>
        <div class="modal-body"><div style="display:flex;gap:8px"><input class="input" id="pickQ" placeholder="Buscar…"><select class="input" id="pickT" style="max-width:220px">${optionList(CATALOG.types, '', 'Todos los tipos')}</select></div>
        <div class="pick-grid" id="pickGrid"></div></div>`, box => {
        const upd = () => draw($('#pickQ', box).value, $('#pickT', box).value);
        $('#pickQ', box).oninput = upd; $('#pickT', box).onchange = upd; draw();
        $$('[data-close]', box).forEach(b => b.addEventListener('click', () => res(null)));
      });
    });
  }

  /* Las versiones anteriores creaban 3 ejercicios de ejemplo en el modo sin cuenta.
     Se quitan una sola vez, y solo si siguen exactamente como se crearon (nunca editados). */
  const EXAMPLE_TITLES = ['Oleada entrada', 'Rondo 4x2 con transición', 'Salida de balón 1-4-3-3 ante presión alta'];
  async function removeUntouchedExamples() {
    if (!DB.isGuest()) return;
    try { if (localStorage.getItem('bl-examples-removed')) return; } catch (_) { return; }
    for (const e of await DB.all('exercises')) {
      const isExample = e.id.startsWith('ejemplo-') || EXAMPLE_TITLES.includes(e.title);
      if (isExample && e.createdAt && e.updatedAt === e.createdAt) await DB.del('exercises', e.id);
    }
    try { localStorage.setItem('bl-examples-removed', '1'); } catch (_) { /* */ }
  }

  function init() {
    fillFilters();
    ['libSearch'].forEach(id => $('#' + id).oninput = renderGrid);
    ['libFilterType', 'libFilterPhase', 'libFilterCat', 'libSort', 'libOnlyFav'].forEach(id => $('#' + id).onchange = () => { if (id === 'libFilterType') chipType = ''; renderGrid(); });
    $('#libNew').onclick = () => editExercise({});
    $('#libSelCancel').onclick = () => setSelectMode(false);
    $('#libSelAll').onclick = () => { filtered().forEach(e => picked.add(e.id)); renderGrid(); };
    $('#libSelect').onclick = () => { setSelectMode(true, false); filtered().forEach(e => picked.add(e.id)); renderGrid(); };
    $('#libSelNone').onclick = () => { picked.clear(); renderGrid(); };
    $('#libSelDelete').onclick = deletePicked;
    return removeUntouchedExamples().then(refresh);
  }

  return { init, refresh, editExercise, pick };
})();
