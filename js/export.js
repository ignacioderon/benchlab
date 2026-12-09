/* Exportación de hojas de sesión a PDF (html2pdf) y Word (docx). */
const Exporter = (() => {
  const lines = s => String(s || '').split('\n').map(x => x.replace(/^[\s•·\-–]+/, '').trim()).filter(Boolean);
  const bullets = s => { const l = lines(s); return l.length ? `<ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '-'; };
  const dash = v => (v && String(v).trim()) ? esc(v) : '-';
  const fileBase = (sessions, opts) => safeName(opts?.name || (sessions.length === 1 ? (sessions[0].title || 'Sesion') : 'Microciclo'));

  /* ---------- HTML imprimible (PDF) ---------- */
  function sessionHeader(s) {
    const r = (a, av, b, bv) => `<tr><th class="left">${a}</th><td>${dash(av)}</td><th class="left">${b}</th><td>${dash(bv)}</td></tr>`;
    return `<div class="phead"><span>${s.sessionNo ? 'Sesión ' + esc(s.sessionNo) + ' · ' : ''}${esc(s.title || 'Sesión de entrenamiento')}</span><span>${esc(fmtDate(s.date))}</span></div>
      <table>${r('Equipo', s.team, 'Categoría', s.category)}${r('Microciclo', s.microcycle, 'Día', s.matchDay)}${r('Duración', s.duration ? s.duration + ' min' : '', 'Jugadores', s.players)}
      ${r('Entrenador/a', s.coach, 'Lugar', s.place)}
      <tr><th class="left">Objetivo principal</th><td colspan="3">${dash(s.mainObjective)}</td></tr>
      ${s.secondaryObjective ? `<tr><th class="left">Objetivos secundarios</th><td colspan="3">${esc(s.secondaryObjective)}</td></tr>` : ''}
      ${s.material ? `<tr><th class="left">Material</th><td colspan="3">${esc(s.material)}</td></tr>` : ''}</table>`;
  }

  function taskBlock(t, i) {
    return `<div class="ptask">
      <div class="ptitle">Tarea ${i + 1} · ${esc(t.part || '')}${t.minutes ? ' · ' + esc(t.minutes) + ' min' : ''}</div>
      <table>
        <tr><th class="left">Título</th><td colspan="4">${dash(t.title)}</td></tr>
        <tr><th class="left">Estrategia didáctica</th><td colspan="4">${dash(t.strategy)}</td></tr>
        <tr><th class="left">Objetivos</th><td colspan="4">${dash(t.objectives)}</td></tr>
        <tr><th>Contenido condicional</th><th>Tiempo</th><th>Espacio</th><th>Situación de juego</th><th>Coordinación</th></tr>
        <tr><td class="c">${dash(t.conditional)}</td><td class="c">${dash(t.time)}</td><td class="c">${dash(t.space)}</td><td class="c">${dash(t.situation).toUpperCase()}</td><td class="c">${dash(t.coordination).toUpperCase()}</td></tr>
      </table>
      <table style="border-top:0">
        <tr><th style="width:33%">Acción técnica /<br>Habilidad coordinativa</th><th style="width:33%">Acción táctica /<br>Intención</th><th>Contenido de juego colectivo</th></tr>
        <tr><td class="c">${dash(t.technical)}</td><td class="c">${dash(t.tactical)}</td><td class="c">${dash(t.collective)}</td></tr>
      </table>
      <table style="border-top:0"><tr>
        <td style="width:62%;padding:6px">${t.image ? `<img class="pimg" src="${t.image}">` : '<div style="height:200px;background:#4a8a2a"></div>'}</td>
        <td style="padding:0">
          <div style="background:var(--red-soft);text-align:center;font-weight:700;padding:6px;border-bottom:1px solid var(--line)">Descripción</div><div style="padding:6px 8px">${bullets(t.description)}</div>
          <div style="background:var(--red-soft);text-align:center;font-weight:700;padding:6px;border-top:1px solid var(--line);border-bottom:1px solid var(--line)">Normas de provocación / Normativa</div><div style="padding:6px 8px">${bullets(t.rules)}</div>
          <div style="background:var(--red-soft);text-align:center;font-weight:700;padding:6px;border-top:1px solid var(--line);border-bottom:1px solid var(--line)">Consignas</div><div style="padding:6px 8px">${bullets(t.instructions)}</div>
        </td></tr></table>
    </div>`;
  }

  function summaryTable(sessions, name) {
    return `<div class="phead"><span>Microciclo${name ? ': ' + esc(name) : ''}</span><span>${sessions.length} sesiones</span></div>
      <table><tr><th>Sesión</th><th>Fecha</th><th>Día</th><th>Objetivo principal</th><th>Tareas</th><th>Min</th></tr>
      ${sessions.map(s => `<tr><td>${esc(s.title || '-')}</td><td class="c">${esc(fmtDate(s.date))}</td><td class="c">${dash(s.matchDay)}</td><td>${dash(s.mainObjective)}</td>
        <td>${s.tasks.map((t, i) => `${i + 1}. ${esc(t.title || '-')}`).join('<br>')}</td><td class="c">${s.tasks.reduce((a, t) => a + (+t.minutes || 0), 0) || '-'}</td></tr>`).join('')}</table>
      <div class="html2pdf__page-break"></div>`;
  }

  async function pdf(sessions, opts = {}) {
    if (!sessions.length) return;
    toast('Generando PDF…');
    const area = $('#exportArea');
    area.innerHTML = `<div class="psheet">${opts.summary && sessions.length > 1 ? summaryTable(sessions, opts.name) : ''}${sessions.map((s, si) =>
      (si ? '<div class="html2pdf__page-break"></div>' : '') + sessionHeader(s) + (s.tasks || []).map(taskBlock).join('') +
      (s.notes ? `<div class="ptask"><div class="ptitle">Observaciones</div><table><tr><td class="pre">${esc(s.notes)}</td></tr></table></div>` : '')).join('')}</div>`;
    try {
      await html2pdf().set({
        margin: [8, 6, 10, 6], filename: fileBase(sessions, opts) + '.pdf',
        image: { type: 'jpeg', quality: 0.95 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 820 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['.ptask', 'tr'] },
      }).from(area.firstElementChild).save();
      toast('PDF descargado');
    } catch (e) { console.error(e); toast('No se pudo generar el PDF'); }
    area.innerHTML = '';
  }

  /* ---------- Word (.docx) ---------- */
  async function docx(sessions, opts = {}) {
    if (!sessions.length) return;
    toast('Generando Word…');
    const D = window.docx;
    const RED = '2B6CB0', SOFT = 'EDF3FA', LINE = 'A8C4E2', FULL = 10466;
    const border = { style: D.BorderStyle.SINGLE, size: 6, color: LINE };
    const borders = { top: border, bottom: border, left: border, right: border };
    const P = (text, o = {}) => new D.Paragraph({ alignment: o.center ? D.AlignmentType.CENTER : D.AlignmentType.LEFT, spacing: { before: 40, after: 40 },
      children: [new D.TextRun({ text: String(text ?? ''), bold: o.bold, color: o.color, size: o.size || 18, font: 'Calibri' })] });
    const bulletParas = s => { const l = lines(s); return l.length ? l.map(x => new D.Paragraph({ bullet: { level: 0 }, spacing: { after: 30 }, children: [new D.TextRun({ text: x, size: 18, font: 'Calibri' })] })) : [P('-')]; };
    const cell = (content, o = {}) => new D.TableCell({
      children: Array.isArray(content) ? content : [P(content || (o.head ? '' : '-'), { bold: o.head || o.bold, center: o.center, color: o.color, size: o.size })],
      columnSpan: o.span, width: o.w ? { size: o.w, type: D.WidthType.DXA } : undefined, borders,
      shading: o.fill ? { fill: o.fill, type: D.ShadingType.CLEAR, color: 'auto' } : undefined,
      verticalAlign: D.VerticalAlign.CENTER, margins: { top: 60, bottom: 60, left: 100, right: 100 },
    });
    const table = (rows, widths) => new D.Table({ rows: rows.map(r => new D.TableRow({ children: r, cantSplit: true })), width: { size: FULL, type: D.WidthType.DXA }, columnWidths: widths });
    const banner = (left, right) => table([[cell([new D.Paragraph({ children: [new D.TextRun({ text: left, bold: true, color: 'FFFFFF', size: 24, font: 'Calibri' }), ...(right ? [new D.TextRun({ text: '\t' + right, color: 'FFFFFF', size: 20, font: 'Calibri' })] : [])], tabStops: [{ type: D.TabStopType.RIGHT, position: FULL - 300 }] })], { fill: RED, w: FULL })]], [FULL]);
    const spacer = () => new D.Paragraph({ spacing: { after: 120 }, children: [] });

    async function imageRun(dataUrl, maxW = 370) {
      const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = dataUrl; });
      if (!img) return null;
      const bytes = Uint8Array.from(atob(dataUrl.split(',')[1]), c => c.charCodeAt(0));
      const w = maxW, h = Math.round(img.height * maxW / img.width);
      return new D.ImageRun({ data: bytes, transformation: { width: w, height: h } });
    }

    const children = [];
    if (opts.summary && sessions.length > 1) {
      children.push(banner('Microciclo' + (opts.name ? ': ' + opts.name : ''), sessions.length + ' sesiones'));
      const w = [2200, 1500, 900, 2800, 2366, 700];
      children.push(table([
        ['Sesión', 'Fecha', 'Día', 'Objetivo principal', 'Tareas', 'Min'].map((h, i) => cell(h, { head: true, fill: SOFT, center: true, w: w[i] })),
        ...sessions.map(s => [cell(s.title, { w: w[0] }), cell(fmtDate(s.date), { w: w[1], center: true }), cell(s.matchDay, { w: w[2], center: true }), cell(s.mainObjective, { w: w[3] }),
          cell(s.tasks.map((t, i) => P(`${i + 1}. ${t.title || '-'}`)), { w: w[4] }), cell(String(s.tasks.reduce((a, t) => a + (+t.minutes || 0), 0) || '-'), { w: w[5], center: true })]),
      ], w));
      children.push(new D.Paragraph({ children: [new D.PageBreak()] }));
    }

    for (const [si, s] of sessions.entries()) {
      if (si) children.push(new D.Paragraph({ children: [new D.PageBreak()] }));
      children.push(banner((s.sessionNo ? 'Sesión ' + s.sessionNo + ' · ' : '') + (s.title || 'Sesión de entrenamiento'), fmtDate(s.date)));
      const q = [2000, 3233, 2000, 3233];
      const r4 = (a, av, b, bv) => [cell(a, { head: true, fill: SOFT, w: q[0] }), cell(av, { w: q[1] }), cell(b, { head: true, fill: SOFT, w: q[2] }), cell(bv, { w: q[3] })];
      const r2 = (a, v) => [cell(a, { head: true, fill: SOFT, w: q[0] }), cell(v, { span: 3, w: FULL - q[0] })];
      const rows = [r4('Equipo', s.team, 'Categoría', s.category), r4('Microciclo', s.microcycle, 'Día', s.matchDay),
        r4('Duración', s.duration ? s.duration + ' min' : '', 'Jugadores', s.players), r4('Entrenador/a', s.coach, 'Lugar', s.place), r2('Objetivo principal', s.mainObjective)];
      if (s.secondaryObjective) rows.push(r2('Objetivos secundarios', s.secondaryObjective));
      if (s.material) rows.push(r2('Material', s.material));
      children.push(table(rows, q), spacer());

      for (const [i, t] of (s.tasks || []).entries()) {
        children.push(banner(`Tarea ${i + 1} · ${t.part || ''}${t.minutes ? ' · ' + t.minutes + ' min' : ''}`));
        const c5 = [2300, 2041, 2041, 2042, 2042];
        const lab = (l, v) => [cell(l, { head: true, fill: SOFT, w: c5[0] }), cell(v, { span: 4, w: FULL - c5[0] })];
        children.push(table([
          lab('Título', t.title), lab('Estrategia didáctica', t.strategy), lab('Objetivos', t.objectives),
          ['Contenido condicional', 'Tiempo', 'Espacio', 'Situación de juego', 'Coordinación'].map((h, k) => cell(h, { head: true, fill: SOFT, center: true, w: c5[k] })),
          [t.conditional, t.time, t.space, (t.situation || '').toUpperCase(), (t.coordination || '').toUpperCase()].map((v, k) => cell(v, { center: true, w: c5[k] })),
        ], c5));
        const c3 = [3489, 3489, 3488];
        children.push(table([
          ['Acción técnica / Habilidad coordinativa', 'Acción táctica / Intención', 'Contenido de juego colectivo'].map((h, k) => cell(h, { head: true, fill: SOFT, center: true, w: c3[k] })),
          [t.technical, t.tactical, t.collective].map((v, k) => cell(v, { center: true, w: c3[k] })),
        ], c3));
        const run = t.image ? await imageRun(t.image) : null;
        const c2 = [6100, 4366];
        const head = txt => P(txt, { bold: true, center: true });
        children.push(new D.Table({
          width: { size: FULL, type: D.WidthType.DXA }, columnWidths: c2,
          rows: [new D.TableRow({ cantSplit: true, children: [
            cell([new D.Paragraph({ alignment: D.AlignmentType.CENTER, children: run ? [run] : [new D.TextRun({ text: '(sin gráfico)', color: '888888' })] })], { w: c2[0] }),
            cell([head('Descripción'), ...bulletParas(t.description), head('Normas de provocación / Normativa'), ...bulletParas(t.rules), head('Consignas'), ...bulletParas(t.instructions)], { w: c2[1] }),
          ] })],
        }));
        children.push(spacer());
      }
      if (s.notes) children.push(banner('Observaciones'), table([[cell(lines(s.notes).map(l => P(l)), { w: FULL })]], [FULL]));
    }

    try {
      const doc = new D.Document({
        creator: 'BenchLab', title: fileBase(sessions, opts),
        styles: { default: { document: { run: { font: 'Calibri', size: 18 } } } },
        sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 720, bottom: 720, left: 720, right: 720 } } }, children }],
      });
      const blob = await D.Packer.toBlob(doc);
      downloadBlob(blob, fileBase(sessions, opts) + '.docx');
      toast('Word descargado');
    } catch (e) { console.error(e); toast('No se pudo generar el Word'); }
  }

  return { pdf, docx };
})();
