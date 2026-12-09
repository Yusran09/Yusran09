
  /* ---------------------------------------------------------------- styled Excel exports (release 1.4)
     Every export in the hub ends in ADH.xlsx.book; it is replaced by a writer that keeps the same data and adds:
     a title band and a context line (project · scope · data date · cost cut-off · export time), coloured header row,
     banded rows, number formats per column (0.0 %, #,##0, signed pp, index 0.00, USD M, dates as real dates),
     the table's own traffic-light colours (the column heat rules the page uses, so the file shows what the screen shows),
     a diverging fill for variance columns, auto widths, frozen header, filter, landscape fit-to-width printing with
     repeated titles and page numbers, and a colour key. Colours come from the light (paper) tokens. If anything fails,
     the kit's plain writer still produces the file. */
  var XL = { ctx: null };
  var XNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
    PNS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  function xe(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function colL(i) { var s = ''; for (i++; i > 0;) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function argb(v) {
    v = String(v || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
    if (m) { var h = m[1]; if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); return 'FF' + h.toUpperCase(); }
    m = /^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:[ ,/]+([\d.]+%?))?\s*\)$/i.exec(v);
    if (!m) return null;
    var a = m[4] == null ? 1 : /%$/.test(m[4]) ? parseFloat(m[4]) / 100 : +m[4];
    return 'FF' + [m[1], m[2], m[3]].map(function (c) { var x = Math.round(255 - (255 - +c) * a); return ('0' + Math.max(0, Math.min(255, x)).toString(16)).slice(-2); }).join('').toUpperCase();   // over white paper
  }
  function paperPal() {                                            // the light (print) tokens, whatever theme the screen shows
    var el = doc.createElement('div'), o = {};
    el.className = 'ui-paper';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
    doc.body.appendChild(el);
    var cs = getComputedStyle(el);
    ['text', 'text-2', 'primary', 'on-primary', 'surface', 'surface-2', 'surface-3', 'border', 'accent', 'ok', 'ok-soft', 'warn', 'warn-soft', 'crit', 'crit-soft',
      'dv-n4', 'dv-n3', 'dv-n2', 'dv-n1', 'dv-0', 'dv-p1', 'dv-p2', 'dv-p3', 'dv-p4', 'dv-t3', 'dv-t4'].forEach(function (k) { o[k] = argb(cs.getPropertyValue('--' + k)); });
    doc.body.removeChild(el);
    o.text = o.text || o.primary; o['on-primary'] = o['on-primary'] || o.surface;
    return o;
  }

  /* style registry → styles.xml */
  function XStyles() { this.L = { fonts: [], fills: [], borders: [], xfs: [] }; this.ix = {}; this.nf = []; this.nfi = {}; }
  XStyles.prototype.add = function (k, x) { var key = k + x; if (this.ix[key] == null) { this.ix[key] = this.L[k].length; this.L[k].push(x); } return this.ix[key]; };
  XStyles.prototype.fmt = function (code) {
    var b = { General: 0, '0': 1, '0.00': 2, '#,##0': 3, '#,##0.00': 4, '0%': 9, '0.00%': 10 };
    if (!code) return 0;
    if (b[code] != null) return b[code];
    if (this.nfi[code] == null) { this.nfi[code] = 164 + this.nf.length; this.nf.push(code); }
    return this.nfi[code];
  };
  XStyles.prototype.xf = function (o) {
    var f = this.add('fonts', '<font>' + (o.b ? '<b/>' : '') + (o.i ? '<i/>' : '') + '<sz val="' + (o.sz || 10) + '"/>' + (o.c ? '<color rgb="' + o.c + '"/>' : '') + '<name val="Calibri"/><family val="2"/></font>');
    var fl = o.fill ? this.add('fills', '<fill><patternFill patternType="solid"><fgColor rgb="' + o.fill + '"/><bgColor indexed="64"/></patternFill></fill>') + 2 : 0;
    var bd = o.bb ? this.add('borders', '<border><left/><right/><top/><bottom style="' + (o.bw || 'thin') + '"><color rgb="' + o.bb + '"/></bottom><diagonal/></border>') + 1 : 0;
    var nf = this.fmt(o.nf), al = o.h || o.v || o.wrap || o.ind;
    return this.add('xfs', '<xf numFmtId="' + nf + '" fontId="' + f + '" fillId="' + fl + '" borderId="' + bd + '" xfId="0"' + (nf ? ' applyNumberFormat="1"' : '') + ' applyFont="1"' +
      (fl ? ' applyFill="1"' : '') + (bd ? ' applyBorder="1"' : '') + (al ? ' applyAlignment="1"><alignment' + (o.h ? ' horizontal="' + o.h + '"' : '') + (o.v ? ' vertical="' + o.v + '"' : '') +
        (o.wrap ? ' wrapText="1"' : '') + (o.ind ? ' indent="' + o.ind + '"' : '') + '/></xf>' : '/>'));
  };
  XStyles.prototype.xml = function () {
    var L = this.L;
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="' + XNS + '">' +
      (this.nf.length ? '<numFmts count="' + this.nf.length + '">' + this.nf.map(function (c, i) { return '<numFmt numFmtId="' + (164 + i) + '" formatCode="' + xe(c) + '"/>'; }).join('') + '</numFmts>' : '') +
      '<fonts count="' + L.fonts.length + '">' + L.fonts.join('') + '</fonts>' +
      '<fills count="' + (L.fills.length + 2) + '"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' + L.fills.join('') + '</fills>' +
      '<borders count="' + (L.borders.length + 1) + '"><border><left/><right/><top/><bottom/><diagonal/></border>' + L.borders.join('') + '</borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="' + L.xfs.length + '">' + L.xfs.join('') + '</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles><dxfs count="0"/><tableStyles count="0"/></styleSheet>';
  };

  /* what a column holds and how it is shown */
  var ISO = /^\d{4}-\d{2}-\d{2}$/;
  var RAGTXT = [[/^(on track|on plan|ahead( of plan)?|ok|pass(ed)?|done|achieved|complete(d)?|closed|green|ready|delivered|approved|in place)$/i, 'ok'],
    [/^(at risk|watch|warn(ing)?|amber|pending|minor|open|due soon|behind plan|in progress|partial)$/i, 'warn'],
    [/^(critical|fail(ed)?|late|overdue|blocked|red|behind|action|major|rejected|missing)$/i, 'crit']];
  function colInfo(c, j, rows, kc) {
    var lab = String(c.label || ''), t = c.type, kt = kc && kc.type, vals = rows.map(function (r) { return r[j]; }).filter(function (v) { return v != null && v !== ''; });
    var nums = vals.filter(function (v) { return typeof v === 'number' && isFinite(v); }), isDate = vals.length > 0 && vals.every(function (v) { return typeof v === 'string' && ISO.test(v); });
    var o = { lab: lab, date: isDate, num: nums.length > 0 && nums.length === vals.length, nf: null, rag: null, div: !!(c.v2 && c.v2.div), trend: !!(c.v2 && c.v2.trend) };
    o.numTxt = !o.num && vals.some(function (v) { return v !== '–'; }) && vals.every(function (v) { return typeof v === 'number' || v === '–' || NUMTXT.test(String(v)); });
    if (isDate) o.nf = 'dd mmm yyyy';
    else if (t === 'pct' || kt === 'pct') o.nf = '0.0%';
    else if (o.div || /\(pp\)|\bpp\b/i.test(lab)) o.nf = '+0.0;-0.0;0.0';
    else if (kt === 'idx' || /^(SPI|CPI|TCPI|SPI\b.*|CPI\b.*|BEI|CPLI)\b/i.test(lab)) o.nf = '0.00';
    else if (kt === 'usdM' || /USD M\b/i.test(lab)) o.nf = '#,##0.0';
    else if (kt === 'num1') o.nf = '#,##0.0';
    else if (kt === 'num2') o.nf = '#,##0.00';
    else if (t === 'int' || kt === 'int' || kt === 'days' || kt === 'mh' || kt === 'usd' || /\((d|wd|days?|MH|t|USD)\)|\bdays?\b|\bcount\b/i.test(lab)) o.nf = '#,##0';
    else if (t === 'num' || o.num) {                                   // decimals follow the size of the numbers
      var mx = nums.reduce(function (a, v) { return Math.max(a, Math.abs(v)); }, 0);
      o.nf = nums.every(function (v) { return Math.abs(v - Math.round(v)) < 1e-9; }) || mx >= 1000 ? '#,##0' : mx < 10 ? '0.00' : '#,##0.0';
    }
    if (o.trend) o.nf = '"▲ "+0.0;"▼ "-0.0;"► "0.0';
    if (kc && typeof kc.heat === 'function') o.heat = kc.heat;
    if (c.v2 && c.v2.rag === 'idx') o.rag = idxRag;
    else if (!o.heat && o.num && /^(SPI|CPI|TCPI)\b/i.test(lab)) o.rag = idxRag;
    else if (!o.heat && !o.num && /status|rag|result|health|state/i.test(lab)) o.rag = function (v) { var s = String(v).trim(), r = null; RAGTXT.forEach(function (x) { if (!r && x[0].test(s)) r = x[1]; }); return r; };
    o.unitCol = -1;
    return o;
  }
  function serial(iso) { var p = iso.split('-'); return (Date.UTC(+p[0], +p[1] - 1, +p[2]) - Date.UTC(1899, 11, 30)) / 864e5; }
  function xlLen(v, nf) {                                           // rough on-screen length for column widths
    if (v == null || v === '') return 0;
    if (typeof v !== 'number') return String(v).length;
    if (nf === 'dd mmm yyyy') return 11;
    if (nf === '0.0%') return F.num(v * 100, 1).length + 1;
    var dp = /0\.000/.test(nf || '') ? 3 : /0\.00/.test(nf || '') ? 2 : /0\.0/.test(nf || '') ? 1 : 0;
    return F.num(v, dp).length + (/▲/.test(nf || '') ? 3 : /^\+/.test(nf || '') ? 1 : 0);
  }
  var IDXNM = /\b(SPI|CPI|TCPI|BEI|CPLI|PI)\b/;
  function unitFmt(u, nm) {                                          // KPI lists: value + unit (+ name) columns
    u = String(u || '').toLowerCase();
    if (u === 'ratio') return IDXNM.test(String(nm || '')) ? '0.00' : '0.0%';
    return u === 'usd' ? '#,##0' : u === 'days' || u === 'count' || u === 'd' ? '#,##0' : /per 1 ?m/.test(u) ? '0.00' : u === '%' ? '0.0%' : null;
  }
  function kpiTone(nm, v) {
    nm = String(nm || '');
    if (/\b(SPI|CPI|TCPI)\b/.test(nm)) return idxRag(v);
    if (/^(VAC|CV|SV)\b/.test(nm)) return v < 0 ? 'crit' : 'ok';
    return null;
  }
  var NUMTXT = /^[-+–]?\d[\d,.]*\s?%?$/;
  function tidyTitle(t, ctx) {                                       // no repeats, and nothing the context line already says
    var seen = {}, cs = {};
    ctx.split(' · ').forEach(function (s) { cs[s.trim().toLowerCase()] = 1; });
    return String(t).split(' · ').map(function (s) { return s.replace(/\b\d{4}-\d{2}-\d{2}\b/g, function (d) { return F.date(d); }).trim(); })
      .filter(function (s) { var k = s.toLowerCase(); if (!s || seen[k] || cs[k]) return false; seen[k] = 1; return true; }).join(' · ');
  }
  function sheetName(s, i, opts) {                                   // readable tab names (the core passes a sanitised copy of the title)
    var nm = String(s.name || ''), t = String(s.title || ''), pre = opts.title ? String(opts.title) + ' · ' : '';
    if (pre && t.indexOf(pre) === 0) t = t.slice(pre.length);
    if (t && nm && t.replace(/[^\w &–-]/g, ' ').slice(0, 31) === nm) nm = t;
    nm = nm.replace(/[\\/?*[\]:]/g, ' ').replace(/\s+/g, ' ').trim();
    if (nm.length > 31) nm = nm.replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (nm.length > 31) { nm = nm.slice(0, 31); var k = nm.lastIndexOf(' '); if (k > 18) nm = nm.slice(0, k); }
    nm = nm.replace(/^'+|'+$/g, '').trim();
    return nm || 'Sheet' + (i + 1);
  }
  function absRef(ref) { return ref.split(':').map(function (x) { var m = /^([A-Z]+)(\d+)$/.exec(x); return m ? '$' + m[1] + '$' + m[2] : x; }).join(':'); }
  function nowTxt() { var d = new Date(); return F.date(d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2)) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
  function ctxLine() {
    var m = (H.data && H.data.meta) || {}, sc = H.scope, parts = [];
    var prj = (H.settings && H.settings.PROJECT) || '';
    if (prj) parts.push(prj);
    parts.push(!sc || sc === 'ALL' ? 'All contracts' : 'Contract ' + sc);
    if (m.data_date) parts.push('data date ' + F.date(m.data_date));
    if (m.cost_cutoff) parts.push('cost cut-off ' + F.date(m.cost_cutoff));
    parts.push('exported ' + nowTxt());
    return parts.join(' · ');
  }

  function xSheet(sh, opts, S, P, kctx) {
    var cols = (sh.cols && sh.cols.length ? sh.cols : [{ label: '', type: 'text' }]), rows = sh.rows || [], n = cols.length, last = colL(n - 1);
    var kcols = kctx ? kctx.o.columns.filter(function (c) { return c.export !== false; }) : null, krows = kctx && kctx.api && kctx.api.rows ? kctx.api.rows() : null;
    if (kcols && (kcols.length !== n || !krows || krows.length !== rows.length)) { kcols = null; krows = null; }
    var info = cols.map(function (c, j) { return colInfo(c, j, rows, kcols && kcols[j]); });
    var ui = -1, ni = -1;
    cols.forEach(function (c, j) { var l = String(c.label || ''); if (/^unit$/i.test(l)) ui = j; else if (/^(name|kpi name|indicator)$/i.test(l)) ni = j; });
    if (ui > 0 && info[ui - 1].num) info[ui - 1].unitCol = ui;
    var ctx = ctxLine(), title = tidyTitle((opts.banner || 'ADH PMIS Hub') + ' · ' + (sh.title || opts.title || sh.name || ''), ctx);
    var X = {
      note: S.xf({ i: 1, sz: 9, c: P['text-2'], v: 'top', wrap: 1 }),
      // header text sits at the top of a tall row: Excel's filter buttons take the bottom-right corner
      hd: function (j) { var rt = info[j].num || info[j].date || info[j].numTxt; return S.xf({ b: 1, sz: 10, c: P['on-primary'], fill: P.primary, bb: P.text, bw: 'medium', v: 'top', h: rt ? 'right' : 'left', ind: rt ? 0 : 1, wrap: 1 }); }
    };
    var used = { rag: 0, idx: 0, div: 0, trend: 0 };
    var widths = cols.map(function (c) {                              // the header may wrap onto two lines
      var l = String(c.label || ''), w = 0, ls = l.split('\n');
      if (ls.length > 1) return Math.max.apply(null, ls.map(function (x) { return x.length; })) + 2;
      l.split(/\s+/).forEach(function (x) { w = Math.max(w, x.length); });
      return Math.max(w + 2, Math.min(Math.ceil(l.length / 2) + 2, 18));
    });
    var out = [], r = 3;
    rows.forEach(function (row, i) {
      r++;
      var band = i % 2 ? P['surface-3'] : null, krow = krows ? krows[i] : null, cells = '';
      for (var j = 0; j < n; j++) {
        var v = row[j], I = info[j], ref = colL(j) + r, st = { sz: 10, c: P.text, fill: band, bb: P.border, v: 'center' }, tone = null;
        if (I.heat && krow) {
          var kc = kcols[j], raw = kc.get ? kc.get(krow) : krow[kc.key];
          try { tone = I.heat(raw, krow); } catch (e) { tone = null; }
        } else if (I.rag && v != null && v !== '') tone = I.rag(v);
        else if (I.unitCol >= 0 && ni >= 0 && typeof v === 'number') tone = kpiTone(row[ni], v);
        if (tone === 'ok' || tone === 'warn' || tone === 'crit') {
          st.fill = P[tone + '-soft']; st.c = P[tone]; st.b = 1; used.rag = 1;
          if (/\b(SPI|CPI|TCPI)\b/.test(I.lab) || (I.unitCol >= 0 && ni >= 0 && /\b(SPI|CPI|TCPI)\b/.test(String(row[ni])))) used.idx = 1;
        }
        if (I.div && typeof v === 'number') { var b = dvBin(v); if (b) { st.fill = P['dv-' + b]; st.c = /3$/.test(b) ? P['dv-t3'] : /4$/.test(b) ? P['dv-t4'] : P.text; st.b = 1; st.h = 'center'; used.div = 1; } }
        if (I.trend && typeof v === 'number') { st.c = v > 0.05 ? P.ok : v < -0.05 ? P.crit : P['text-2']; st.b = 1; used.trend = 1; }
        if (v == null || v === '' || (typeof v === 'number' && !isFinite(v))) { cells += '<c r="' + ref + '" s="' + S.xf(st) + '"/>'; continue; }
        if (typeof v === 'number' && isFinite(v)) {
          st.nf = I.unitCol >= 0 ? unitFmt(row[I.unitCol], ni >= 0 ? row[ni] : '') || I.nf : I.nf;
          if (!st.h) st.h = 'right';
          cells += '<c r="' + ref + '" s="' + S.xf(st) + '"><v>' + v + '</v></c>';
          widths[j] = Math.max(widths[j], xlLen(v, st.nf) + 2);
        } else if (I.date && ISO.test(String(v))) {
          st.nf = 'dd mmm yyyy'; st.h = 'right';
          cells += '<c r="' + ref + '" s="' + S.xf(st) + '"><v>' + serial(String(v)) + '</v></c>';
          widths[j] = Math.max(widths[j], 13);
        } else {
          var s = String(v), long = s.length > 48;
          if (long) st.wrap = 1;
          if (j === 0 && !tone) st.b = 1;
          if (j === ui) st.c = P['text-2'];
          if (j > 0 && !st.h && (NUMTXT.test(s) || (I.numTxt && s === '–'))) st.h = 'right';   // figures the core sends as text ("118.3%")
          if (!st.h) { st.h = 'left'; st.ind = 1; }                      // keeps text clear of a right-aligned figure next door
          cells += '<c r="' + ref + '" t="inlineStr" s="' + S.xf(st) + '"><is><t xml:space="preserve">' + xe(s) + '</t></is></c>';
          widths[j] = Math.max(widths[j], Math.min(s.length, 50) + 2);
        }
      }
      out.push('<row r="' + r + '">' + cells + '</row>');
    });
    var lastData = r, notes = [];
    if (used.rag) notes.push('Traffic lights follow the hub’s own rules: green = on track, amber = at risk, red = critical' + (used.idx ? ' (SPI / CPI: green ≥ 0.95, amber 0.90–0.95, red < 0.90)' : '') + '.');
    if (used.div) notes.push('Variance cells: brick = behind plan, spruce = ahead of plan, grey = within ±0.5 pp; darker = larger gap (0.5 · 2 · 5 · 10 pp steps).');
    if (used.trend) notes.push('▲ improving · ▼ worsening.');
    if (opts.v2 && opts.v2.note) notes.push(opts.v2.note);
    if (!rows.length) notes.push('No rows in the current selection.');
    var merges = ['A1:' + last + '1', 'A2:' + last + '2'];
    if (notes.length) {
      r += 2;
      out.push('<row r="' + r + '" ht="' + Math.min(90, 14 * Math.ceil(notes.join(' ').length / Math.max(60, widths.reduce(function (a, b) { return a + b; }, 0) * 1.1)) + 6) + '" customHeight="1"><c r="A' + r + '" t="inlineStr" s="' + X.note + '"><is><t xml:space="preserve">' + xe(notes.join(' ')) + '</t></is></c></row>');
      merges.push('A' + r + ':' + last + r);
    }
    widths = widths.map(function (w, j) { return Math.max(9, Math.min(info[j].num ? 22 : 60, Math.round(w * 1.05))); });
    // title band, context line and header – written last so narrow sheets can wrap them instead of cutting them off
    var tot = widths.reduce(function (a, b) { return a + b; }, 0), tW = title.length * 1.3 + 3 > tot, cW = ctx.length * 0.8 + 3 > tot;
    var xT = S.xf({ b: 1, sz: 14, c: P['on-primary'], fill: P.text, v: 'center', h: 'left', ind: 1, wrap: tW ? 1 : 0 }),
      xC = S.xf({ i: 1, sz: 9, c: P['text-2'], fill: P['surface-2'], v: 'center', h: 'left', ind: 1, wrap: cW ? 1 : 0 });
    var band = function (rr, ht, s, txt) {
      return '<row r="' + rr + '" ht="' + ht + '" customHeight="1"><c r="A' + rr + '" t="inlineStr" s="' + s + '"><is><t xml:space="preserve">' + xe(txt) + '</t></is></c>' +
        cols.slice(1).map(function (c, j) { return '<c r="' + colL(j + 1) + rr + '" s="' + s + '"/>'; }).join('') + '</row>';
    };
    out.unshift(band(1, tW ? 44 : 28, xT, title), band(2, cW ? 28 : 18, xC, ctx),
      '<row r="3" ht="36" customHeight="1">' + cols.map(function (c, j) { return '<c r="' + colL(j) + '3" t="inlineStr" s="' + X.hd(j) + '"><is><t xml:space="preserve">' + xe(c.label || '') + '</t></is></c>'; }).join('') + '</row>');
    var wide = n > 6 && !info[0].num, pane = wide ? '<pane xSplit="1" ySplit="3" topLeftCell="B4" activePane="bottomRight" state="frozen"/><selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="B4" sqref="B4"/>'
      : '<pane ySplit="3" topLeftCell="A4" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A4" sqref="A4"/>';
    var filt = rows.length ? 'A3:' + last + lastData : null;
    var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="' + XNS + '" xmlns:r="' + RNS + '">' +
      '<sheetPr><tabColor rgb="' + P.primary + '"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:' + last + Math.max(r, 3) + '"/>' +
      '<sheetViews><sheetView workbookViewId="0" zoomScale="100">' + pane + '</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>' +
      '<cols>' + widths.map(function (w, j) { return '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols>' +
      '<sheetData>' + out.join('') + '</sheetData>' + (filt ? '<autoFilter ref="' + filt + '"/>' : '') +
      '<mergeCells count="' + merges.length + '">' + merges.map(function (m) { return '<mergeCell ref="' + m + '"/>'; }).join('') + '</mergeCells>' +
      '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.25" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>' +
      '<headerFooter><oddFooter>' + xe('&L&8' + (title.length > 140 ? title.slice(0, 139) + '…' : title).replace(/&/g, '&&') + '&R&8Page &P of &N') + '</oddFooter></headerFooter></worksheet>';
    return { xml: xml, filt: filt };
  }

  function styledBook(sheets, opts) {
    var P = paperPal(), S = new XStyles(), seen = {}, kctx = XL.ctx && Date.now() - XL.ctx.t < 2000 && sheets.length === 1 ? XL.ctx : null;
    XL.ctx = null;
    S.xf({});                                                       // xf 0 = default
    var names = sheets.map(function (s, i) {
      var b = sheetName(s, i, opts), x = b, k = 2;
      while (seen[x.toLowerCase()]) x = b.slice(0, 28) + ' ' + k++;
      seen[x.toLowerCase()] = 1;
      return x;
    });
    var built = sheets.map(function (s) { return xSheet(s, opts, S, P, kctx); });
    var q = function (nm) { return "'" + nm.replace(/'/g, "''") + "'"; };
    var dn = [];
    built.forEach(function (b, i) {
      if (b.filt) dn.push('<definedName name="_xlnm._FilterDatabase" localSheetId="' + i + '" hidden="1">' + xe(q(names[i]) + '!' + absRef(b.filt)) + '</definedName>');
      dn.push('<definedName name="_xlnm.Print_Titles" localSheetId="' + i + '">' + xe(q(names[i]) + '!$1:$3') + '</definedName>');
    });
    var title = opts.title || (sheets[0] && (sheets[0].title || sheets[0].name)) || 'Export', iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    var files = [
      { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        sheets.map(function (s, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>' },
      { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + PNS + '"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>' },
      { name: 'docProps/core.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>' + xe(title) + '</dc:title><dc:creator>' + xe(opts.banner || 'ADH PMIS Hub') + '</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created></cp:coreProperties>' },
      { name: 'xl/workbook.xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="' + XNS + '" xmlns:r="' + RNS + '"><bookViews><workbookView activeTab="0"/></bookViews><sheets>' +
        names.map(function (nm, i) { return '<sheet name="' + xe(nm) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets>' + (dn.length ? '<definedNames>' + dn.join('') + '</definedNames>' : '') + '</workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="' + PNS + '">' +
        sheets.map(function (s, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
        '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' }
    ];
    built.forEach(function (b, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: b.xml }); });
    files.push({ name: 'xl/styles.xml', data: S.xml() });
    return zipStore(files);
  }

  /* stored (uncompressed) zip – the same container the kit writes */
  var CRC = (function () { var t = [], c, n, k; for (n = 0; n < 256; n++) { c = n; for (k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0, d = new Date();
    var tm = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dt = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    function hdr(len, fields) { var v = new DataView(new ArrayBuffer(len)); fields.forEach(function (f) { if (f[2] === 4) v.setUint32(f[0], f[1], true); else v.setUint16(f[0], f[1], true); }); return new Uint8Array(v.buffer); }
    files.forEach(function (f) {
      var nm = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, c = crc32(data);
      parts.push(hdr(30, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [8, 0, 2], [10, tm, 2], [12, dt, 2], [14, c, 4], [18, data.length, 4], [22, data.length, 4], [26, nm.length, 2], [28, 0, 2]]), nm, data);
      cen.push(hdr(46, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [12, tm, 2], [14, dt, 2], [16, c, 4], [20, data.length, 4], [24, data.length, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]]), nm);
      off += 30 + nm.length + data.length;
    });
    var cl = cen.reduce(function (a, u) { return a + u.length; }, 0);
    var end = hdr(22, [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cl, 4], [16, off, 4], [20, 0, 2]]);
    return new Blob(parts.concat(cen, [end]), { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  /* hooks: the table a click came from (its column rules), and the writer itself */
  function xlsxInstall() {
    if (A.table && !A.table._v2cap) {
      var tf = A.table, tw = function (el, o) {
        var api = tf.apply(this, arguments);
        try { if (el && el.nodeType === 1 && o && o.columns) el.__v2tbl = { o: o, api: api }; } catch (e) { /* never block a table */ }
        return api;
      };
      Object.keys(tf).forEach(function (p) { tw[p] = tf[p]; });
      tw._v2cap = true;
      A.table = tw;
    }
    doc.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-x]') : null, host = b && b.closest('.ui-tbl');
      XL.ctx = host && host.__v2tbl ? { t: Date.now(), o: host.__v2tbl.o, api: host.__v2tbl.api } : null;
    }, true);
    if (A.xlsx && A.xlsx.book && !A.xlsx._v2) {
      var kit = A.xlsx.book;
      A.xlsx.book = function (sheets, opts) {
        try { return styledBook(sheets || [], opts || {}); } catch (err) { if (H.errors) H.errors.push(err); XL.ctx = null; return kit.apply(this, arguments); }
      };
      A.xlsx._v2 = true;
      A.xlsx._kitBook = kit;
    }
  }

