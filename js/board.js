/* Pizarra táctica en SVG: jugadores, material, flechas (pase, conducción, desplazamiento), zonas y texto. */
const Board = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['#ffffff', '#111111', '#d32f3a', '#1e5bd8', '#f5c518', '#ff7a00', '#16a34a', '#9b5de5'];
  const TEAM = { a: '#d32f3a', b: '#1e5bd8', gk: '#f5c518', n: '#ff7a00' };

  const TOOLS = [
    { group: 'Mover', items: [
      { id: 'select', label: 'Mover', icon: '<path d="M6 3l14 8-6 2-3 6z" fill="#333"/>' },
      { id: 'erase', label: 'Borrar', icon: '<path d="M4 16l8-10 8 8-6 6H8z" fill="#f28b82" stroke="#333"/><path d="M4 20h16" stroke="#333"/>' },
    ]},
    { group: 'Jugadores', items: [
      { id: 'player-a', label: 'Equipo A', icon: `<circle cx="13" cy="13" r="9" fill="${TEAM.a}" stroke="#fff" stroke-width="2"/>` },
      { id: 'player-b', label: 'Equipo B', icon: `<circle cx="13" cy="13" r="9" fill="${TEAM.b}" stroke="#fff" stroke-width="2"/>` },
      { id: 'player-gk', label: 'Portero', icon: `<circle cx="13" cy="13" r="9" fill="${TEAM.gk}" stroke="#333" stroke-width="1.5"/>` },
      { id: 'player-n', label: 'Comodín', icon: `<circle cx="13" cy="13" r="9" fill="${TEAM.n}" stroke="#fff" stroke-width="2"/>` },
    ]},
    { group: 'Material', items: [
      { id: 'ball', label: 'Balón', icon: '<circle cx="13" cy="13" r="7" fill="#fff" stroke="#111" stroke-width="1.5"/><circle cx="13" cy="13" r="2.5" fill="#111"/>' },
      { id: 'cone', label: 'Cono', icon: '<path d="M13 4l7 16H6z" fill="#ff7a00" stroke="#333"/>' },
      { id: 'pole', label: 'Pica', icon: '<rect x="12" y="3" width="3" height="18" fill="#f5c518" stroke="#333"/>' },
      { id: 'minigoal', label: 'Portería', icon: '<path d="M5 8h16v10H5z" fill="none" stroke="#333" stroke-width="2"/><path d="M5 8l3 3h10l3-3" stroke="#999" fill="none"/>' },
      { id: 'hoop', label: 'Aro', icon: '<circle cx="13" cy="13" r="8" fill="none" stroke="#9b5de5" stroke-width="3"/>' },
      { id: 'dummy', label: 'Muñeco', icon: '<rect x="9" y="4" width="8" height="17" rx="3" fill="#333"/>' },
    ]},
    { group: 'Acciones', items: [
      { id: 'pass', label: 'Pase', icon: '<path d="M3 20L20 6" stroke="#111" stroke-width="2"/><path d="M20 6l-7 1 5 5z" fill="#111"/>' },
      { id: 'run', label: 'Desmarque', icon: '<path d="M3 20L20 6" stroke="#111" stroke-width="2" stroke-dasharray="3 3"/><path d="M20 6l-7 1 5 5z" fill="#111"/>' },
      { id: 'dribble', label: 'Conducción', icon: '<path d="M3 20l3-1 0-3 3-1 0-3 3-1 0-3 3-1" stroke="#111" fill="none" stroke-width="1.6"/><path d="M21 5l-7 1 5 5z" fill="#111"/>' },
      { id: 'shot', label: 'Tiro', icon: '<path d="M3 20L20 6" stroke="#111" stroke-width="4"/><path d="M22 4l-9 2 6 6z" fill="#111"/>' },
      { id: 'lane', label: 'Línea', icon: '<path d="M4 20L22 4" stroke="#d32f3a" stroke-width="2.5" stroke-dasharray="5 3"/>' },
      { id: 'zone', label: 'Zona', icon: '<rect x="4" y="6" width="18" height="14" fill="#f5c51866" stroke="#f5c518" stroke-width="2" stroke-dasharray="3 2"/>' },
      { id: 'text', label: 'Texto', icon: '<text x="13" y="19" text-anchor="middle" font-size="16" font-weight="700" fill="#333">T</text>' },
    ]},
  ];

  const FORMATIONS = {
    '1-4-3-3': [[.04,.5],[.25,.12],[.2,.37],[.2,.63],[.25,.88],[.45,.5],[.6,.3],[.6,.7],[.85,.15],[.92,.5],[.85,.85]],
    '1-4-4-2': [[.04,.5],[.25,.12],[.2,.37],[.2,.63],[.25,.88],[.55,.12],[.5,.38],[.5,.62],[.55,.88],[.88,.38],[.88,.62]],
    '1-4-2-3-1': [[.04,.5],[.25,.12],[.2,.37],[.2,.63],[.25,.88],[.42,.38],[.42,.62],[.7,.15],[.66,.5],[.7,.85],[.92,.5]],
    '1-3-5-2': [[.04,.5],[.2,.25],[.18,.5],[.2,.75],[.55,.07],[.45,.33],[.4,.5],[.45,.67],[.55,.93],[.88,.38],[.88,.62]],
    '1-3-4-3': [[.04,.5],[.2,.25],[.18,.5],[.2,.75],[.5,.1],[.45,.38],[.45,.62],[.5,.9],[.85,.15],[.92,.5],[.85,.85]],
    '1-5-3-2': [[.04,.5],[.3,.07],[.2,.28],[.18,.5],[.2,.72],[.3,.93],[.5,.3],[.45,.5],[.5,.7],[.85,.38],[.85,.62]],
  };

  let state = { id: null, title: '', field: 'full', items: [] };
  let tool = 'select', color = '#111111', selected = null;
  let undoStack = [], redoStack = [];
  let svg, layerItems, fieldInfo, drag = null, editCallback = null;

  /* ---------- Campo ---------- */
  function fieldSVG(kind) {
    const L = 'stroke="#fff" stroke-width="2.5" fill="none" stroke-opacity=".95"';
    const g1 = '#4a8a2a', g2 = '#549631';
    let W, H, m = 40, lines = '', vw, vh, stripesVertical = true;
    const stripes = (x, y, w, h, n, vertical) => {
      let s = '';
      for (let i = 0; i < n; i++) {
        s += vertical
          ? `<rect x="${x + i * w / n}" y="${y}" width="${w / n + .5}" height="${h}" fill="${i % 2 ? g1 : g2}"/>`
          : `<rect x="${x}" y="${y + i * h / n}" width="${w}" height="${h / n + .5}" fill="${i % 2 ? g1 : g2}"/>`;
      }
      return s;
    };
    const topGoalFeatures = (cx, top, pa = [403, 165], ga = [183, 55], spot = 110, goalW = 73.2, arcR = 91.5) => {
      let s = `<rect x="${cx - pa[0] / 2}" y="${top}" width="${pa[0]}" height="${pa[1]}" ${L}/>`;
      s += `<rect x="${cx - ga[0] / 2}" y="${top}" width="${ga[0]}" height="${ga[1]}" ${L}/>`;
      s += `<circle cx="${cx}" cy="${top + spot}" r="3" fill="#fff"/>`;
      const dy = pa[1] - spot;
      if (arcR > dy) { const dx = Math.sqrt(arcR * arcR - dy * dy); s += `<path d="M${cx - dx} ${top + pa[1]} A${arcR} ${arcR} 0 0 0 ${cx + dx} ${top + pa[1]}" ${L}/>`; }
      s += `<rect x="${cx - goalW / 2}" y="${top - 18}" width="${goalW}" height="18" fill="#fff" fill-opacity=".9" stroke="#fff"/>`;
      return s;
    };
    if (kind === 'full') {
      W = 1050; H = 680; vw = W + 2 * m; vh = H + 2 * m;
      const cy = m + H / 2, cx = m + W / 2;
      lines = stripes(m, m, W, H, 14, true);
      lines += `<rect x="${m}" y="${m}" width="${W}" height="${H}" ${L}/><line x1="${cx}" y1="${m}" x2="${cx}" y2="${m + H}" ${L}/>`;
      lines += `<circle cx="${cx}" cy="${cy}" r="91.5" ${L}/><circle cx="${cx}" cy="${cy}" r="3" fill="#fff"/>`;
      const dx = 55, ady = Math.sqrt(91.5 ** 2 - 55 ** 2);
      [[m, 1], [m + W, -1]].forEach(([x0, d]) => {
        lines += `<rect x="${d > 0 ? x0 : x0 - 165}" y="${cy - 201.5}" width="165" height="403" ${L}/>`;
        lines += `<rect x="${d > 0 ? x0 : x0 - 55}" y="${cy - 91.5}" width="55" height="183" ${L}/>`;
        lines += `<circle cx="${x0 + d * 110}" cy="${cy}" r="3" fill="#fff"/>`;
        lines += `<path d="M${x0 + d * 165} ${cy - ady} A91.5 91.5 0 0 ${d > 0 ? 1 : 0} ${x0 + d * 165} ${cy + ady}" ${L}/>`;
        lines += `<rect x="${d > 0 ? x0 - 18 : x0}" y="${cy - 36.6}" width="18" height="73.2" fill="#fff" fill-opacity=".9" stroke="#fff"/>`;
      });
      fieldInfo = { x: m, y: m, w: W, h: H, orient: 'h' };
      void dx;
    } else if (kind === 'half' || kind === 'third') {
      W = 680; H = kind === 'half' ? 525 : 350; vw = W + 2 * m; vh = H + 2 * m;
      const cx = m + W / 2;
      lines = stripes(m, m, W, H, kind === 'half' ? 8 : 5, false);
      lines += `<rect x="${m}" y="${m}" width="${W}" height="${H}" ${L}/>`;
      lines += topGoalFeatures(cx, m);
      if (kind === 'half') lines += `<path d="M${cx - 91.5} ${m + H} A91.5 91.5 0 0 1 ${cx + 91.5} ${m + H}" ${L}/><circle cx="${cx}" cy="${m + H}" r="3" fill="#fff"/>`;
      if (kind === 'third') { lines = lines.replace(`<rect x="${m}" y="${m}" width="${W}" height="${H}" ${L}/>`, `<path d="M${m} ${m + H} V${m} H${m + W} V${m + H}" ${L}/>`); }
      fieldInfo = { x: m, y: m, w: W, h: H, orient: 'v' };
    } else if (kind === 'futsal') {
      W = 650; H = 450; vw = W + 2 * m; vh = H + 2 * m;
      const cy = m + H / 2, cx = m + W / 2;
      lines = stripes(m, m, W, H, 10, true);
      lines += `<rect x="${m}" y="${m}" width="${W}" height="${H}" ${L}/><line x1="${cx}" y1="${m}" x2="${cx}" y2="${m + H}" ${L}/>`;
      lines += `<circle cx="${cx}" cy="${cy}" r="60" ${L}/><circle cx="${cx}" cy="${cy}" r="3" fill="#fff"/>`;
      [[m, 1], [m + W, -1]].forEach(([x0, d]) => {
        lines += `<rect x="${d > 0 ? x0 : x0 - 130}" y="${cy - 150}" width="130" height="300" ${L}/>`;
        lines += `<rect x="${d > 0 ? x0 : x0 - 50}" y="${cy - 75}" width="50" height="150" ${L}/>`;
        lines += `<circle cx="${x0 + d * 90}" cy="${cy}" r="3" fill="#fff"/>`;
        lines += `<rect x="${d > 0 ? x0 - 16 : x0}" y="${cy - 30}" width="16" height="60" fill="#fff" fill-opacity=".9" stroke="#fff"/>`;
      });
      fieldInfo = { x: m, y: m, w: W, h: H, orient: 'h' };
    } else {
      W = 800; H = 500; m = 20; vw = W + 2 * m; vh = H + 2 * m;
      lines = stripes(m, m, W, H, 10, true) + `<rect x="${m}" y="${m}" width="${W}" height="${H}" ${L} stroke-opacity=".5"/>`;
      fieldInfo = { x: m, y: m, w: W, h: H, orient: 'h' };
    }
    void stripesVertical;
    return { vw, vh, body: `<rect x="0" y="0" width="${vw}" height="${vh}" fill="${g1}"/>${lines}` };
  }

  /* ---------- Render ---------- */
  function markerDefs() {
    return COLORS.map(c => `<marker id="ah${c.slice(1)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('');
  }

  function wavyPath(x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy);
    if (len < 30) return `M${x1} ${y1}L${x2} ${y2}`;
    const ux = dx / len, uy = dy / len, nx = -uy, ny = ux, amp = 6, wl = 16, stop = len - 20;
    let d = `M${x1} ${y1}`;
    for (let t = wl / 2, i = 0; t < stop; t += wl / 2, i++) {
      const s = i % 2 ? -1 : 1, mx = x1 + ux * (t - wl / 4), my = y1 + uy * (t - wl / 4);
      d += `Q${mx + nx * amp * s} ${my + ny * amp * s} ${x1 + ux * t} ${y1 + uy * t}`;
    }
    return d + `L${x2} ${y2}`;
  }

  function itemSVG(it) {
    const sel = selected === it.id ? ' class="sel"' : '';
    const id = `data-id="${it.id}"${sel}`;
    const rot = it.rot ? ` transform="rotate(${it.rot} ${it.x} ${it.y})"` : '';
    switch (it.type) {
      case 'player': {
        const fill = TEAM[it.team] || it.color, txt = it.team === 'gk' ? '#111' : '#fff';
        return `<g ${id}><circle cx="${it.x}" cy="${it.y}" r="16" fill="${fill}" stroke="${it.team === 'gk' ? '#333' : '#fff'}" stroke-width="2.5"/>
          <text x="${it.x}" y="${it.y + 5}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="14" fill="${txt}" pointer-events="none">${esc(it.label || '')}</text>
          ${it.name ? `<text x="${it.x}" y="${it.y + 32}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="12" fill="#fff" stroke="#000" stroke-width="3" paint-order="stroke" pointer-events="none">${esc(it.name)}</text>` : ''}</g>`;
      }
      case 'ball': return `<g ${id}><circle cx="${it.x}" cy="${it.y}" r="8" fill="#fff" stroke="#111" stroke-width="1.5"/><circle cx="${it.x}" cy="${it.y}" r="3" fill="#111"/></g>`;
      case 'cone': return `<g ${id}><path d="M${it.x} ${it.y - 11}L${it.x + 9} ${it.y + 8}H${it.x - 9}Z" fill="${it.color}" stroke="#222" stroke-width="1.2"/></g>`;
      case 'pole': return `<g ${id}${rot}><rect x="${it.x - 2.5}" y="${it.y - 22}" width="5" height="40" fill="${it.color}" stroke="#222"/><ellipse cx="${it.x}" cy="${it.y + 18}" rx="7" ry="3" fill="#222" fill-opacity=".5"/></g>`;
      case 'hoop': return `<g ${id}><circle cx="${it.x}" cy="${it.y}" r="14" fill="transparent" stroke="${it.color}" stroke-width="4"/></g>`;
      case 'dummy': return `<g ${id}${rot}><rect x="${it.x - 7}" y="${it.y - 20}" width="14" height="40" rx="5" fill="${it.color === '#ffffff' ? '#333' : it.color}" stroke="#111"/></g>`;
      case 'minigoal': return `<g ${id}${rot}><rect x="${it.x - 22}" y="${it.y - 8}" width="44" height="16" fill="#ffffff55" stroke="#fff" stroke-width="3"/><path d="M${it.x - 22} ${it.y - 8}l4 -6h36l4 6" fill="none" stroke="#ddd" stroke-width="2"/></g>`;
      case 'text': return `<g ${id}><text x="${it.x}" y="${it.y}" text-anchor="middle" font-family="Arial" font-weight="700" font-size="${it.size || 20}" fill="${it.color}" stroke="${it.color === '#111111' ? '#fff' : '#000'}" stroke-width="3" paint-order="stroke">${esc(it.label)}</text></g>`;
      case 'zone': {
        const x = Math.min(it.x, it.x2), y = Math.min(it.y, it.y2), w = Math.abs(it.x2 - it.x), h = Math.abs(it.y2 - it.y);
        return `<g ${id}><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${it.color}" fill-opacity=".25" stroke="${it.color}" stroke-width="2.5" stroke-dasharray="8 5"/></g>`;
      }
      case 'line': {
        const mk = `ah${it.color.slice(1)}`;
        const st = it.style;
        const common = `stroke="${it.color}" fill="none" stroke-linecap="round"`;
        let body;
        if (st === 'dribble') body = `<path d="${wavyPath(it.x, it.y, it.x2, it.y2)}" ${common} stroke-width="2.5" marker-end="url(#${mk})"/>`;
        else if (st === 'run') body = `<line x1="${it.x}" y1="${it.y}" x2="${it.x2}" y2="${it.y2}" ${common} stroke-width="2.5" stroke-dasharray="9 7" marker-end="url(#${mk})"/>`;
        else if (st === 'shot') body = `<line x1="${it.x}" y1="${it.y}" x2="${it.x2}" y2="${it.y2}" ${common} stroke-width="5" marker-end="url(#${mk})"/>`;
        else if (st === 'lane') body = `<line x1="${it.x}" y1="${it.y}" x2="${it.x2}" y2="${it.y2}" ${common} stroke-width="4" stroke-dasharray="12 8"/>`;
        else body = `<line x1="${it.x}" y1="${it.y}" x2="${it.x2}" y2="${it.y2}" ${common} stroke-width="2.8" marker-end="url(#${mk})"/>`;
        const hit = `<line x1="${it.x}" y1="${it.y}" x2="${it.x2}" y2="${it.y2}" stroke="transparent" stroke-width="18"/>`;
        return `<g ${id}>${hit}${body}</g>`;
      }
    }
    return '';
  }

  function handlesSVG() {
    const it = state.items.find(i => i.id === selected);
    if (!it || !(it.type === 'line' || it.type === 'zone')) return '';
    const h = (x, y, n) => `<circle data-handle="${n}" cx="${x}" cy="${y}" r="9" fill="#ffeb3b" stroke="#333" stroke-width="1.5"/>`;
    return h(it.x, it.y, 1) + h(it.x2, it.y2, 2);
  }

  function render() {
    const f = fieldSVG(state.field);
    const stage = $('#boardStage');
    stage.innerHTML = `<svg xmlns="${NS}" viewBox="0 0 ${f.vw} ${f.vh}" width="${f.vw}" height="${f.vh}"><defs>${markerDefs()}</defs><g id="fieldLayer">${f.body}</g><g id="itemsLayer"></g></svg>`;
    svg = $('svg', stage);
    svg.style.setProperty('--ar', (f.vw / f.vh).toFixed(4));
    layerItems = $('#itemsLayer', svg);
    drawItems();
    bindPointer();
  }
  function drawItems() {
    // zonas primero, luego líneas, luego objetos
    const order = { zone: 0, line: 1 };
    const sorted = [...state.items].sort((a, b) => (order[a.type] ?? 2) - (order[b.type] ?? 2));
    layerItems.innerHTML = sorted.map(itemSVG).join('') + handlesSVG();
  }

  /* ---------- Historial ---------- */
  function snapshot() { undoStack.push(JSON.stringify(state.items)); if (undoStack.length > 80) undoStack.shift(); redoStack = []; }
  function undo() { if (!undoStack.length) return; redoStack.push(JSON.stringify(state.items)); state.items = JSON.parse(undoStack.pop()); selected = null; drawItems(); }
  function redo() { if (!redoStack.length) return; undoStack.push(JSON.stringify(state.items)); state.items = JSON.parse(redoStack.pop()); selected = null; drawItems(); }

  /* ---------- Interacción ---------- */
  function pt(e) {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const r = p.matrixTransform(svg.getScreenCTM().inverse());
    return { x: Math.round(r.x), y: Math.round(r.y) };
  }
  const LINE_TOOLS = { pass: 'pass', run: 'run', dribble: 'dribble', shot: 'shot', lane: 'lane' };

  function nextNumber(team) {
    const nums = state.items.filter(i => i.type === 'player' && i.team === team).map(i => parseInt(i.label) || 0);
    return String(nums.length ? Math.max(...nums) + 1 : (team === 'gk' ? 1 : team === 'n' ? '' : 1)) || '';
  }

  function bindPointer() {
    svg.addEventListener('pointerdown', onDown);
    svg.addEventListener('pointermove', onMove);
    svg.addEventListener('pointerup', onUp);
    svg.addEventListener('pointercancel', onUp);
  }

  function targetItem(e) {
    const g = e.target.closest('[data-id]');
    return g ? state.items.find(i => i.id === g.dataset.id) : null;
  }

  let lastTap = { t: 0, id: null };
  function onDown(e) {
    e.preventDefault();
    svg.setPointerCapture(e.pointerId);
    const p = pt(e);
    const handle = e.target.closest('[data-handle]');
    if (handle) { snapshot(); drag = { kind: 'handle', n: handle.dataset.handle, item: state.items.find(i => i.id === selected) }; return; }
    const hit = targetItem(e);

    if (tool === 'erase') { if (hit) { snapshot(); state.items = state.items.filter(i => i !== hit); selected = null; drawItems(); } return; }

    if (LINE_TOOLS[tool] || tool === 'zone') {
      snapshot();
      const it = tool === 'zone'
        ? { id: uid(), type: 'zone', x: p.x, y: p.y, x2: p.x, y2: p.y, color: color === '#111111' ? '#f5c518' : color }
        : { id: uid(), type: 'line', style: LINE_TOOLS[tool], x: p.x, y: p.y, x2: p.x, y2: p.y, color: tool === 'lane' && color === '#111111' ? '#d32f3a' : color };
      state.items.push(it); selected = it.id;
      drag = { kind: 'draw', item: it };
      drawItems();
      return;
    }

    if (hit) {
      // doble toque en pantallas táctiles → editar
      const now = Date.now();
      if (lastTap.id === hit.id && now - lastTap.t < 350) { editItem(hit); lastTap = { t: 0 }; return; }
      lastTap = { t: now, id: hit.id };
      snapshot();
      selected = hit.id;
      drag = { kind: 'move', item: hit, start: p, orig: { x: hit.x, y: hit.y, x2: hit.x2, y2: hit.y2 }, moved: false };
      drawItems(); updateSelPanel();
      return;
    }

    if (tool === 'select') { selected = null; drawItems(); updateSelPanel(); return; }

    // colocar objeto nuevo
    snapshot();
    let it;
    if (tool.startsWith('player-')) {
      const team = tool.split('-')[1];
      it = { id: uid(), type: 'player', team, x: p.x, y: p.y, label: team === 'n' ? '' : nextNumber(team) };
    } else if (tool === 'text') {
      it = { id: uid(), type: 'text', x: p.x, y: p.y, label: 'Texto', color: color === '#111111' ? '#ffffff' : color, size: 20 };
      state.items.push(it); selected = it.id; drawItems(); updateSelPanel(); editItem(it); return;
    } else {
      const defaults = { cone: '#ff7a00', pole: '#f5c518', hoop: '#9b5de5', dummy: '#333333', ball: '#ffffff', minigoal: '#ffffff' };
      it = { id: uid(), type: tool, x: p.x, y: p.y, color: color !== '#111111' ? color : defaults[tool] };
    }
    state.items.push(it); selected = it.id;
    drawItems(); updateSelPanel();
  }

  function onMove(e) {
    if (!drag) return;
    const p = pt(e);
    const it = drag.item;
    if (drag.kind === 'draw' || (drag.kind === 'handle' && drag.n === '2')) { it.x2 = p.x; it.y2 = p.y; }
    else if (drag.kind === 'handle') { it.x = p.x; it.y = p.y; }
    else if (drag.kind === 'move') {
      const dx = p.x - drag.start.x, dy = p.y - drag.start.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
      it.x = drag.orig.x + dx; it.y = drag.orig.y + dy;
      if (it.x2 !== undefined) { it.x2 = drag.orig.x2 + dx; it.y2 = drag.orig.y2 + dy; }
    }
    drawItems();
  }

  function onUp() {
    if (!drag) return;
    if (drag.kind === 'draw') {
      const it = drag.item;
      if (Math.hypot(it.x2 - it.x, it.y2 - it.y) < 12) { state.items = state.items.filter(i => i !== it); undoStack.pop(); selected = null; }
    }
    if (drag.kind === 'move' && !drag.moved) undoStack.pop();
    drag = null; drawItems(); updateSelPanel();
  }

  function editItem(it) {
    if (!['player', 'text'].includes(it.type)) return;
    Modal.open(`<div class="modal-head"><h3>${it.type === 'player' ? 'Editar jugador' : 'Editar texto'}</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">
        <div class="field"><label>${it.type === 'player' ? 'Dorsal / letra' : 'Texto'}</label><input class="input" id="eLabel" value="${esc(it.label)}" maxlength="${it.type === 'player' ? 3 : 60}"></div>
        ${it.type === 'player' ? `<div class="field"><label>Nombre (opcional)</label><input class="input" id="eName" value="${esc(it.name || '')}" maxlength="20"></div>` : `<div class="field"><label>Tamaño</label><input type="range" id="eSize" min="12" max="48" value="${it.size || 20}"></div>`}
      </div>
      <div class="modal-foot"><button class="btn" data-close>Cancelar</button><button class="btn primary" id="eOk">Aceptar</button></div>`, box => {
      const inp = $('#eLabel', box); inp.focus(); inp.select();
      const ok = () => {
        snapshot();
        it.label = inp.value;
        if (it.type === 'player') it.name = $('#eName', box).value; else it.size = +$('#eSize', box).value;
        Modal.close(); drawItems();
      };
      $('#eOk', box).onclick = ok;
      box.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
    });
  }

  /* ---------- Barra de herramientas ---------- */
  function buildToolbar() {
    const tb = $('#boardToolbar');
    tb.innerHTML = TOOLS.map(g => `<h4>${g.group}</h4><div class="tool-grid">${g.items.map(t =>
      `<button class="tool ${t.id === tool ? 'active' : ''}" data-tool="${t.id}" title="${t.label}"><svg viewBox="0 0 26 26">${t.icon}</svg>${t.label}</button>`).join('')}</div>`).join('')
      + `<h4>Color</h4><div class="color-row">${COLORS.map(c => `<button class="swatch ${c === color ? 'active' : ''}" data-color="${c}" style="background:${c}"></button>`).join('')}</div>
      <h4>Sistema</h4>
      <select class="input" id="formTeam"><option value="a">Equipo A</option><option value="b">Equipo B</option></select>
      <select class="input" id="formSel"><option value="">Insertar sistema…</option>${Object.keys(FORMATIONS).map(f => `<option>${f}</option>`).join('')}</select>
      <h4>Seleccionado</h4>
      <div class="tool-grid" id="selPanel">
        <button class="tool" id="bDup" title="Duplicar">⧉<span>Duplicar</span></button>
        <button class="tool" id="bRot" title="Girar">⟳<span>Girar</span></button>
        <button class="tool" id="bDel" title="Eliminar">🗑<span>Eliminar</span></button>
        <button class="tool" id="bEdit" title="Editar">✎<span>Editar</span></button>
      </div>
      <h4>Historial</h4>
      <div class="tool-grid">
        <button class="tool" id="bUndo">↶<span>Deshacer</span></button>
        <button class="tool" id="bRedo">↷<span>Rehacer</span></button>
        <button class="tool" id="bClear" style="grid-column:span 2">Limpiar todo</button>
      </div>`;
    $$('[data-tool]', tb).forEach(b => b.onclick = () => setTool(b.dataset.tool));
    $$('[data-color]', tb).forEach(b => b.onclick = () => {
      color = b.dataset.color;
      $$('.swatch', tb).forEach(s => s.classList.toggle('active', s === b));
      const it = state.items.find(i => i.id === selected);
      if (it && it.type !== 'player' && it.type !== 'ball') { snapshot(); it.color = color; drawItems(); }
    });
    $('#formSel', tb).onchange = e => { if (e.target.value) insertFormation(e.target.value, $('#formTeam', tb).value); e.target.value = ''; };
    $('#bUndo', tb).onclick = undo;
    $('#bRedo', tb).onclick = redo;
    $('#bClear', tb).onclick = async () => { if (state.items.length && await confirmDialog('¿Borrar todos los elementos de la pizarra?')) { snapshot(); state.items = []; selected = null; drawItems(); } };
    $('#bDel', tb).onclick = deleteSelected;
    $('#bDup', tb).onclick = () => {
      const it = state.items.find(i => i.id === selected); if (!it) return;
      snapshot(); const c = { ...it, id: uid(), x: it.x + 25, y: it.y + 25 };
      if (c.x2 !== undefined) { c.x2 += 25; c.y2 += 25; }
      if (c.type === 'player' && c.team !== 'n') c.label = nextNumber(c.team);
      state.items.push(c); selected = c.id; drawItems();
    };
    $('#bRot', tb).onclick = () => { const it = state.items.find(i => i.id === selected); if (!it) return; snapshot(); it.rot = ((it.rot || 0) + 45) % 360; drawItems(); };
    $('#bEdit', tb).onclick = () => { const it = state.items.find(i => i.id === selected); if (it) editItem(it); };
    updateSelPanel();
  }
  function updateSelPanel() {
    const p = $('#selPanel'); if (!p) return;
    p.style.opacity = selected ? 1 : .4;
  }
  function setTool(t) {
    tool = t;
    $$('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === t));
    const hints = {
      select: 'Arrastra cualquier elemento para moverlo. Doble toque en un jugador o texto para editarlo.',
      erase: 'Toca un elemento para borrarlo.',
      pass: 'Arrastra para dibujar un pase.', run: 'Arrastra para dibujar un desmarque / movimiento sin balón.',
      dribble: 'Arrastra para dibujar una conducción.', shot: 'Arrastra para dibujar un tiro.',
      lane: 'Arrastra para dibujar una línea divisoria (carriles, zonas…).', zone: 'Arrastra para marcar una zona.',
    };
    $('#boardHint').textContent = hints[t] || 'Toca el campo para colocar. Puedes arrastrar los elementos ya colocados.';
  }
  function deleteSelected() {
    if (!selected) return;
    snapshot(); state.items = state.items.filter(i => i.id !== selected); selected = null; drawItems(); updateSelPanel();
  }

  function insertFormation(name, team) {
    const f = fieldInfo, pos = FORMATIONS[name];
    snapshot();
    state.items = state.items.filter(i => !(i.type === 'player' && (i.team === team || (i.team === 'gk' && i.side === team))));
    pos.forEach(([nx, ny], idx) => {
      let x, y;
      if (f.orient === 'h') {
        const half = f.w / 2;
        x = team === 'a' ? f.x + nx * half * .96 : f.x + f.w - nx * half * .96;
        y = f.y + (team === 'a' ? ny : 1 - ny) * f.h;
      } else {
        // campo vertical con portería arriba: A ataca hacia arriba, B defiende la portería
        x = f.x + ny * f.w;
        y = team === 'a' ? f.y + f.h - nx * f.h * .9 : f.y + nx * f.h * .9;
        if (team === 'a' && idx === 0) y = f.y + f.h - 12;
      }
      const isGk = idx === 0;
      state.items.push({ id: uid(), type: 'player', team: isGk ? 'gk' : team, side: team, x: Math.round(x), y: Math.round(y), label: String(idx + 1) });
    });
    drawItems();
  }

  /* ---------- Exportar ---------- */
  function toPNG(scale = 2) {
    const prevSel = selected; selected = null; drawItems();
    const clone = svg.cloneNode(true);
    selected = prevSel; drawItems();
    return rasterize(new XMLSerializer().serializeToString(clone), +clone.getAttribute('width'), +clone.getAttribute('height'), scale);
  }
  /* SVG estático a partir de datos guardados (miniaturas, ejemplos). */
  function staticSVG(board) {
    const keepInfo = fieldInfo, keepSel = selected;
    selected = null;
    const f = fieldSVG(board.field || 'full');
    const order = { zone: 0, line: 1 };
    const items = [...(board.items || [])].sort((a, b) => (order[a.type] ?? 2) - (order[b.type] ?? 2)).map(itemSVG).join('');
    fieldInfo = keepInfo; selected = keepSel;
    return { svg: `<svg xmlns="${NS}" viewBox="0 0 ${f.vw} ${f.vh}" width="${f.vw}" height="${f.vh}"><defs>${markerDefs()}</defs>${f.body}${items}</svg>`, w: f.vw, h: f.vh };
  }
  function renderPNG(board, scale = 2) { const s = staticSVG(board); return rasterize(s.svg, s.w, s.h, scale); }
  function rasterize(data, w, h, scale) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
        const ctx = c.getContext('2d'); ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
        resolve(c.toDataURL('image/png'));
      };
      img.onerror = reject;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data);
    });
  }

  function getData() { return { id: state.id, title: $('#boardTitle').value.trim(), field: state.field, items: JSON.parse(JSON.stringify(state.items)) }; }
  function load(data) {
    state = { id: data?.id || null, title: data?.title || '', field: data?.field || 'full', items: JSON.parse(JSON.stringify(data?.items || [])) };
    selected = null; undoStack = []; redoStack = [];
    $('#boardTitle').value = state.title; $('#boardField').value = state.field;
    render();
  }

  async function save(silent) {
    const d = getData();
    if (!d.title) d.title = 'Pizarra ' + new Date().toLocaleDateString('es-ES');
    d.id = d.id || uid();
    d.thumb = await toPNG(0.6);
    const prev = await DB.get('boards', d.id);
    if (prev) d.createdAt = prev.createdAt;
    await DB.put('boards', d);
    state.id = d.id; $('#boardTitle').value = d.title;
    if (!silent) toast('Pizarra guardada');
    return d;
  }

  async function openDialog() {
    const boards = (await DB.all('boards')).sort((a, b) => b.updatedAt - a.updatedAt);
    Modal.open(`<div class="modal-head"><h3>Mis pizarras</h3><button class="btn small" data-close>✕</button></div>
      <div class="modal-body">${boards.length ? `<div class="pick-grid">${boards.map(b => `
        <div class="ex-card" data-open="${b.id}"><div class="ex-thumb">${b.thumb ? `<img src="${b.thumb}">` : '🟩'}</div>
        <div class="ex-body"><h3>${esc(b.title)}</h3><div class="row" style="display:flex;justify-content:space-between;align-items:center"><small class="muted">${new Date(b.updatedAt).toLocaleDateString('es-ES')}</small><button class="btn small danger" data-delb="${b.id}">🗑</button></div></div></div>`).join('')}</div>`
        : '<p class="empty">Aún no has guardado pizarras.</p>'}</div>`, box => {
      $$('[data-open]', box).forEach(c => c.onclick = e => {
        if (e.target.closest('[data-delb]')) return;
        load(boards.find(b => b.id === c.dataset.open)); Modal.close();
      });
      $$('[data-delb]', box).forEach(b => b.onclick = async e => {
        e.stopPropagation();
        if (await confirmDialog('¿Eliminar esta pizarra?')) { await DB.del('boards', b.dataset.delb); openDialog(); }
      });
    });
  }

  /* Abrir la pizarra para editar el gráfico de una tarea o ejercicio y devolver el resultado. */
  function editFor({ data, title, onDone }) {
    App.show('board');
    load({ ...(data || {}), id: null, title: title || data?.title || '' });
    editCallback = onDone;
    $('#boardDone')?.remove();
    const btn = document.createElement('button');
    btn.id = 'boardDone'; btn.className = 'btn primary'; btn.textContent = '✔ Usar este gráfico y volver';
    btn.onclick = async () => {
      const png = await toPNG(2);
      const d = getData();
      const cb = editCallback; editCallback = null; btn.remove();
      cb && cb({ board: { field: d.field, items: d.items }, image: png });
    };
    $('.board-head').prepend(btn);
  }

  function init() {
    buildToolbar();
    load({ field: 'full', items: [] });
    $('#boardField').onchange = e => {
      state.field = e.target.value; render();
    };
    $('#boardNew').onclick = async () => {
      if (state.items.length && !(await confirmDialog('¿Empezar una pizarra nueva? Los cambios no guardados se perderán.'))) return;
      load({ field: $('#boardField').value, items: [] });
    };
    $('#boardOpen').onclick = openDialog;
    $('#boardSave').onclick = () => save();
    $('#boardPng').onclick = async () => {
      const png = await toPNG(2);
      const blob = await (await fetch(png)).blob();
      downloadBlob(blob, safeName($('#boardTitle').value || 'pizarra') + '.png');
    };
    $('#boardToLibrary').onclick = async () => {
      const png = await toPNG(2), d = getData();
      Library.editExercise({ title: d.title, image: png, board: { field: d.field, items: d.items }, type: d.field === 'full' ? 'Salida de balón' : '' });
    };
    document.addEventListener('keydown', e => {
      if (!$('#view-board').classList.contains('active') || e.target.matches('input, textarea, select')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) { e.preventDefault(); deleteSelected(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
    });
  }

  return { init, load, getData, toPNG, editFor, staticSVG, renderPNG };
})();
