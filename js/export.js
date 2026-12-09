/* Exportación de hojas de sesión a PDF (html2pdf) y Word (docx). */
const Exporter = (() => {
  const lines = s => String(s || '').split('\n').map(x => x.replace(/^[\s•·\-–]+/, '').trim()).filter(Boolean);
  const fileBase = (sessions, opts) => safeName(opts?.name || (sessions.length === 1 ? (sessions[0].title || 'Sesion') : 'Microciclo'));

  /* ---------- PDF dibujado directamente (texto y tablas reales, sin capturas de pantalla) ---------- */
  // jsPDF viene dentro de html2pdf: se pide un documento vacío y se le quita su primera página.
  async function newPdfDoc() {
    const doc = await html2pdf().set({ margin: 0, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true } }).from('<div></div>', 'string').toPdf().get('pdf');
    doc.addPage('a4', 'portrait');
    doc.deletePage(1);
    return doc;
  }
  // Las fuentes estándar del PDF solo admiten caracteres latinos: se quitan emojis y similares.
  const clean = v => String(v ?? '').replace(/\r/g, '').replace(/[^\n\t\x20-\x7e\xa0-\xff•–—‘’“”€…]/g, '').trim();
  const imgInfo = src => new Promise(res => {
    const i = new Image();
    i.onload = () => {
      let data = src, fmt = /^data:image\/png/i.test(src) ? 'PNG' : /^data:image\/jpe?g/i.test(src) ? 'JPEG' : null;
      if (!fmt) { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 0, 0); data = c.toDataURL('image/jpeg', 0.92); fmt = 'JPEG'; }
      res({ data, fmt, w: i.naturalWidth, h: i.naturalHeight });
    };
    i.onerror = () => res(null);
    i.src = src;
  });

  function pdfWriter(doc) {
    const PW = 210, PH = 297, M = 10, W = PW - 2 * M, TOP = 12, BOTTOM = PH - 14, PAD = 1.8;
    const C = { accent: [43, 108, 176], dark: [31, 84, 144], soft: [237, 243, 250], line: [168, 196, 226], text: [29, 35, 48], muted: [110, 118, 130], white: [255, 255, 255] };
    const LH = size => size * 0.3528 * 1.22;
    let y = TOP;
    doc.setLineWidth(0.25);
    doc.setLineHeightFactor(1.22);

    const newPage = () => { doc.addPage(); y = TOP; };
    const atTop = () => y <= TOP + 0.1;
    const ensure = h => { if (y + h > BOTTOM && !atTop()) newPage(); };

    /* Celda: { w, text | bullets, head, bold, align, size, fill } → líneas ya partidas al ancho */
    function prep(c) {
      const size = c.size || (c.head ? 8.6 : 9);
      doc.setFont('helvetica', c.head || c.bold ? 'bold' : 'normal'); doc.setFontSize(size);
      const inner = c.w - 2 * PAD;
      let lines;
      if (c.bullets !== undefined) {
        const items = clean(c.bullets).split('\n').map(x => x.replace(/^[\s•·\-–]+/, '').trim()).filter(Boolean);
        lines = items.length ? items.flatMap(it => doc.splitTextToSize(it, inner - 3.2).map((l, k) => (k ? '   ' : '• ') + l)) : ['-'];
      } else {
        const t = clean(c.text);
        lines = t ? doc.splitTextToSize(t, inner) : [c.head ? '' : '-'];
      }
      return { ...c, size, lines };
    }
    const heightOf = (P, lines = P.map(p => p.lines)) => Math.max(...lines.map((l, i) => l.length * LH(P[i].size))) + 2 * PAD;
    const measure = cells => heightOf(cells.map(prep));

    function drawCells(P, lines, h, x0) {
      let x = x0;
      P.forEach((p, i) => {
        const fill = p.fill || (p.head ? C.soft : C.white);
        doc.setFillColor(...fill); doc.setDrawColor(...C.line); doc.rect(x, y, p.w, h, 'FD');
        doc.setFont('helvetica', p.head || p.bold ? 'bold' : 'normal'); doc.setFontSize(p.size); doc.setTextColor(...(p.color || C.text));
        const align = p.align || (p.head ? 'center' : 'left');
        const tx = align === 'center' ? x + p.w / 2 : x + PAD;
        const blockH = lines[i].length * LH(p.size);
        const ty = p.middle === false ? y + PAD : y + (h - blockH) / 2;
        if (lines[i].length) doc.text(lines[i], tx, ty, { align, baseline: 'top' });
        x += p.w;
      });
    }

    /* Fila de tabla; si no cabe en lo que queda de página pasa a la siguiente o, si es muy alta, se parte */
    function row(cells, { x0 = M, minH = 0 } = {}) {
      const P = cells.map(prep);
      let rest = P.map(p => p.lines);
      for (;;) {
        const need = Math.max(heightOf(P, rest), minH);
        if (y + need <= BOTTOM) { drawCells(P, rest, need, x0); y += need; return; }
        if (!atTop() && need < 60) { newPage(); continue; }
        const avail = BOTTOM - y - 2 * PAD;
        const take = P.map(p => Math.max(1, Math.floor(avail / LH(p.size))));
        drawCells(P.map(p => ({ ...p, middle: false })), rest.map((l, i) => l.slice(0, take[i])), BOTTOM - y, x0);
        rest = rest.map((l, i) => l.slice(take[i]));
        newPage();
        if (rest.every(l => !l.length)) return;
      }
    }

    function bar(left, right, { size = 12, h = 10, fill = C.accent, gapBefore = 0 } = {}) {
      if (gapBefore && !atTop()) y += gapBefore;
      ensure(h + 12);
      doc.setFillColor(...fill); doc.rect(M, y, W, h, 'F');
      doc.setTextColor(...C.white); doc.setFont('helvetica', 'bold'); doc.setFontSize(size);
      const rW = right ? Math.min(doc.getTextWidth(clean(right)) + 2, W * 0.4) : 0;
      const l = doc.splitTextToSize(clean(left), W - rW - 8)[0] || '';
      doc.text(l, M + 3, y + h / 2, { baseline: 'middle' });
      if (right) { doc.setFont('helvetica', 'normal'); doc.setFontSize(size - 1.5); doc.text(clean(right), M + W - 3, y + h / 2, { baseline: 'middle', align: 'right' }); }
      y += h;
    }

    function footer(title) {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...C.muted);
        doc.text('BenchLab', M, PH - 7);
        if (title) doc.text(doc.splitTextToSize(clean(title), 110)[0] || '', PW / 2, PH - 7, { align: 'center' });
        doc.text(`Página ${i} de ${n}`, PW - M, PH - 7, { align: 'right' });
      }
    }

    return { doc, C, M, W, TOP, BOTTOM, PAD, row, bar, measure, ensure, newPage, footer, prep, heightOf,
      get y() { return y; }, set y(v) { y = v; }, atTop };
  }

  function pdfSessionHeader(P, s) {
    const { row, bar, W } = P;
    bar(`${s.sessionNo ? 'Sesión ' + s.sessionNo + ' · ' : ''}${s.title || 'Sesión de entrenamiento'}`, fmtDate(s.date), { size: 13, h: 11 });
    const L = 32, V = (W - 2 * L) / 2;
    const pair = (a, av, b, bv) => row([{ w: L, text: a, head: true, align: 'left' }, { w: V, text: av }, { w: L, text: b, head: true, align: 'left' }, { w: V, text: bv }]);
    pair('Equipo', s.team, 'Categoría', s.category);
    pair('Microciclo', s.microcycle, 'Día', s.matchDay);
    pair('Duración', s.duration ? s.duration + ' min' : '', 'Jugadores', s.players);
    pair('Entrenador/a', s.coach, 'Lugar', s.place);
    const wide = (a, v) => row([{ w: L, text: a, head: true, align: 'left' }, { w: W - L, text: v }]);
    wide('Objetivo principal', s.mainObjective);
    if (s.secondaryObjective) wide('Objetivos secundarios', s.secondaryObjective);
    if (s.material) wide('Material', s.material);
  }

  async function pdfTask(P, t, i) {
    const { row, bar, measure, ensure, W, M, C, PAD, doc } = P;
    const L = 40;
    const wide = (a, v) => [{ w: L, text: a, head: true, align: 'left' }, { w: W - L, text: v }];
    const c5 = W / 5, c3 = W / 3;
    const r5h = [['Contenido condicional', 'Tiempo', 'Espacio', 'Situación de juego', 'Coordinación'].map(x => ({ w: c5, text: x, head: true }))];
    const r5v = [[t.conditional, t.time, t.space, clean(t.situation).toUpperCase(), clean(t.coordination).toUpperCase()].map(x => ({ w: c5, text: x, align: 'center' }))];
    const r3h = [['Acción técnica / Habilidad coordinativa', 'Acción táctica / Intención', 'Contenido de juego colectivo'].map(x => ({ w: c3, text: x, head: true }))];
    const r3v = [[t.technical, t.tactical, t.collective].map(x => ({ w: c3, text: x, align: 'center' }))];
    const top = [wide('Título', t.title), wide('Estrategia didáctica', t.strategy), wide('Objetivos', t.objectives), ...r5h, ...r5v, ...r3h, ...r3v];
    // La cabecera de la tarea y sus tablas van juntas en la misma página si caben
    const topH = 9 + top.reduce((a, r) => a + measure(r), 0);
    const texts = [['Descripción', t.description], ['Normas de provocación / Normativa', t.rules], ['Consignas', t.instructions]];
    const img = t.image ? await imgInfo(t.image) : null;
    const LW = Math.round(W * 0.47), RW = W - LW;
    let iw = 0, ih = 0, sideH = 0, right = [];
    if (img) {
      iw = LW - 2 * PAD; ih = iw * img.h / img.w;
      if (ih > 120) { ih = 120; iw = ih * img.w / img.h; }
      right = texts.map(([h, v]) => [[{ w: RW, text: h, head: true }], [{ w: RW, bullets: v }]]);
      sideH = Math.max(ih + 2 * PAD, right.reduce((a, [hc, vc]) => a + measure(hc) + measure(vc), 0));
    } else {
      sideH = texts.reduce((a, [h, v]) => a + measure([{ w: W, text: h, head: true }]) + measure([{ w: W, bullets: v }]), 0);
    }
    // Si la tarea entera cabe en una página, no se parte; si no, al menos su cabecera va junta
    const pageH = P.BOTTOM - P.TOP;
    if (topH + sideH + 5 <= pageH) ensure(topH + sideH + 5);
    else if (topH < pageH) ensure(topH + 6);
    bar(`Tarea ${i + 1}${t.part ? ' · ' + t.part : ''}${t.title ? ' · ' + t.title : ''}`, t.minutes ? t.minutes + ' min' : '', { size: 10.5, h: 8.5, fill: C.dark, gapBefore: 5 });
    top.forEach(r => row(r));

    const stacked = () => texts.forEach(([h, v]) => {
      const hc = [{ w: W, text: h, head: true }], vc = [{ w: W, bullets: v }];
      ensure(measure(hc) + Math.min(measure(vc), 20)); row(hc); row(vc);
    });
    if (!img) { stacked(); return; }

    if (sideH <= P.BOTTOM - P.TOP) {
      ensure(sideH);
      const y0 = P.y;
      doc.setDrawColor(...C.line); doc.setFillColor(...C.white); doc.rect(M, y0, LW, sideH, 'FD');
      doc.addImage(img.data, img.fmt, M + (LW - iw) / 2, y0 + (sideH - ih) / 2, iw, ih, undefined, 'FAST');
      right.forEach(([hc, vc], k) => {
        P.row(hc, { x0: M + LW });
        const isLast = k === right.length - 1;
        P.row(vc.map(c => ({ ...c, middle: false })), { x0: M + LW, minH: isLast ? y0 + sideH - P.y : 0 });
      });
      P.y = y0 + sideH;
    } else {
      ensure(ih + 2 * PAD);
      doc.setDrawColor(...C.line); doc.rect(M, P.y, W, ih + 2 * PAD, 'S');
      doc.addImage(img.data, img.fmt, M + (W - iw) / 2, P.y + PAD, iw, ih, undefined, 'FAST');
      P.y += ih + 2 * PAD;
      stacked();
    }
  }

  function pdfSummary(P, sessions, name) {
    const { row, bar } = P;
    bar(`Microciclo${name ? ': ' + name : ''}`, `${sessions.length} sesiones`, { size: 13, h: 11 });
    const w = [38, 24, 16, 62, 38, 12];
    row(['Sesión', 'Fecha', 'Día', 'Objetivo principal', 'Tareas', 'Min'].map((x, i) => ({ w: w[i], text: x, head: true })));
    sessions.forEach(s => row([
      { w: w[0], text: s.title || '-' }, { w: w[1], text: fmtDate(s.date), align: 'center' }, { w: w[2], text: s.matchDay, align: 'center' },
      { w: w[3], text: s.mainObjective }, { w: w[4], text: (s.tasks || []).map((t, i) => `${i + 1}. ${t.title || '-'}`).join('\n') },
      { w: w[5], text: String((s.tasks || []).reduce((a, t) => a + (+t.minutes || 0), 0) || '-'), align: 'center' },
    ]));
  }

  async function pdf(sessions, opts = {}) {
    if (!sessions.length) return;
    toast('Generando PDF…');
    try {
      const P = pdfWriter(await newPdfDoc());
      let first = true;
      if (opts.summary && sessions.length > 1) { pdfSummary(P, sessions, opts.name); first = false; }
      for (const s of sessions) {
        if (!first) P.newPage();
        first = false;
        pdfSessionHeader(P, s);
        for (const [i, t] of (s.tasks || []).entries()) await pdfTask(P, t, i);
        if (s.notes) {
          P.bar('Observaciones', '', { size: 10.5, h: 8.5, fill: P.C.dark, gapBefore: 5 });
          P.row([{ w: P.W, text: s.notes }]);
        }
      }
      P.footer(sessions.length === 1 ? (sessions[0].title || '') : (opts.name || 'Microciclo'));
      P.doc.save(fileBase(sessions, opts) + '.pdf');
      toast('PDF descargado');
    } catch (e) { console.error(e); toast('No se pudo generar el PDF'); }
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
