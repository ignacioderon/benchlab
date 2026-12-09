/* Utilidades compartidas: modal, toast, escape, catálogos. */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const CATALOG = {
  types: ['Rondo', 'Posesión', 'Juego de posición', 'Oleada', 'Partido condicionado', 'Juego reducido', 'Circuito técnico',
    'Finalización', 'Centros y remates', 'Salida de balón', 'ABP ofensiva', 'ABP defensiva', 'Transiciones',
    'Presión', 'Calentamiento', 'Físico / condicional', 'Porteros', 'Vuelta a la calma'],
  phases: ['Ataque organizado', 'Defensa organizada', 'Transición ataque-defensa', 'Transición defensa-ataque', 'Balón parado', 'Global'],
  categories: ['Prebenjamín', 'Benjamín', 'Alevín', 'Infantil', 'Cadete', 'Juvenil', 'Amateur', 'Profesional', 'Femenino'],
  strategies: ['Global', 'Analítica', 'Mixta', 'Oleada', 'Descubrimiento guiado', 'Resolución de problemas', 'Asignación de tareas', 'Mando directo'],
  situations: ['Individual', 'Grupal', 'Sectorial', 'Intersectorial', 'Colectiva'],
  coordination: ['Jugador', 'Jugador-balón', 'Jugador-compañero', 'Jugador-adversario', 'Equipo'],
  conditional: ['-', 'Fuerza', 'Resistencia aeróbica', 'Resistencia anaeróbica', 'Velocidad', 'Flexibilidad', 'Coordinación', 'Agilidad'],
  sessionParts: ['Calentamiento', 'Parte principal', 'Vuelta a la calma'],
};

const optionList = (arr, selected, placeholder) =>
  (placeholder !== undefined ? `<option value="">${esc(placeholder)}</option>` : '') +
  arr.map(v => `<option ${v === selected ? 'selected' : ''}>${esc(v)}</option>`).join('');

const datalist = (id, arr) => `<datalist id="${id}">${arr.map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

const Modal = {
  locked: false,
  anchor: null,
  /* anchor: elemento bajo el que se despliega (menú de perfil). Sin anchor: ventana centrada. */
  open(html, onMount, { locked = false, anchor = null } = {}) {
    Modal.locked = locked;
    Modal.anchor = anchor;
    $('#modalBox').innerHTML = html;
    $('#modal').classList.toggle('popover', !!anchor);
    Modal.place();
    $('#modal').classList.remove('hidden');
    $$('[data-close]', $('#modalBox')).forEach(b => b.onclick = () => Modal.close());
    onMount && onMount($('#modalBox'));
  },
  place() {
    const box = $('#modalBox');
    if (!Modal.anchor) { box.style.top = box.style.right = ''; return; }
    const r = Modal.anchor.getBoundingClientRect();
    box.style.top = Math.round(r.bottom + 8) + 'px';
    box.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
  },
  close() { Modal.anchor = null; Modal.locked = false; $('#modal').classList.add('hidden'); $('#modalBox').innerHTML = ''; },
};
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !Modal.locked && !$('#modal').classList.contains('hidden')) Modal.close(); });
window.addEventListener('resize', () => { if (Modal.anchor) Modal.place(); });
$('#modal').addEventListener('pointerdown', e => { if (e.target.id === 'modal' && !Modal.locked) Modal.close(); });

function confirmDialog(text) {
  return new Promise(res => {
    Modal.open(`<div class="modal-body"><p style="margin:0;font-size:1.05rem">${esc(text)}</p></div>
      <div class="modal-foot"><button class="btn" id="cNo">Cancelar</button><button class="btn primary" id="cYes">Aceptar</button></div>`, box => {
      $('#cNo', box).onclick = () => { Modal.close(); res(false); };
      $('#cYes', box).onclick = () => { Modal.close(); res(true); };
    });
  });
}

function readFileAsDataURL(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}

/* Reduce imágenes grandes para no saturar el almacenamiento. */
function shrinkImage(dataUrl, maxW = 1400) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxW) return res(dataUrl);
      const c = document.createElement('canvas');
      c.width = maxW; c.height = Math.round(img.height * maxW / img.width);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => res(dataUrl);
    img.src = dataUrl;
  });
}

function pickImageFile() {
  return new Promise(res => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = async () => { const f = inp.files[0]; if (!f) return res(null); res(await shrinkImage(await readFileAsDataURL(f))); };
    inp.click();
  });
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

const safeName = s => (s || 'documento').replace(/[\\/:*?"<>|]+/g, '').trim().slice(0, 80) || 'documento';
const fmtDate = d => d ? new Date(d + 'T00:00').toLocaleDateString('es-ES', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }) : '';
