"""P7 screening fixes – exact-match replacements on a copy of the uploaded hub (Tideline style and P7 standards).
usage: python -I p7_fix.py <in.html> <out.html>"""
import sys

src, dst = sys.argv[1:3]
s = open(src, encoding='utf-8').read()
api0 = [ln for ln in s.split('\n') if 'API_URL' in ln][:1]
DONE = []


def rep(old, new, count=1, tag=''):
    global s
    n = s.count(old)
    if n != count:
        raise SystemExit('PATCH FAIL [%s]: expected %d, found %d: %r' % (tag, count, n, old[:120]))
    s = s.replace(old, new)
    DONE.append(tag)


# ---------------------------------------------------------------- CSS: report / card tables like the kit tables
rep('.p7-rtbl{width:100%;border-collapse:collapse;font-size:var(--fs-12)}',
    '.p7-rtbl{width:100%;border-collapse:collapse;font-size:var(--fs-13)}', tag='css-rtbl')
rep('.p7-rtbl th,.p7-rtbl td{border-bottom:1px solid var(--border);padding:4px 6px;text-align:left;vertical-align:top}',
    '.p7-rtbl th,.p7-rtbl td{border-bottom:1px solid var(--hairline);padding:6px 10px;text-align:left;vertical-align:top;white-space:nowrap}', tag='css-cell')
rep('.p7-rtbl thead th{background:var(--primary);color:var(--on-primary);font-weight:600}',
    '.p7-rtbl thead th{position:sticky;top:0;z-index:1;background:var(--surface-3);color:var(--text-2);font-weight:600;font-size:var(--fs-12);vertical-align:bottom;box-shadow:inset 0 -1px 0 var(--border)}', tag='css-head')
rep('.p7-rtbl td.n,.p7-rtbl th.n{text-align:right;font-family:var(--font-mono);white-space:nowrap}',
    '.p7-rtbl td.n,.p7-rtbl th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}'
    '.p7-rtbl td.w,.p7-rtbl th.w{white-space:normal;min-width:200px}'
    '.p7-rtbl small{display:block;color:var(--text-2);font-size:var(--fs-11);white-space:normal}', tag='css-num')
rep('.ch-key.k-one{background:', '.ch-key.k-one{--k:var(--text-2);background:', tag='css-kone')
rep('.p7-tag[data-rag="ok"]{border-color:var(--ok);color:var(--ok)}',
    '.p7-tag[data-rag="ok"]{border-color:var(--ok);color:var(--ok)}'
    '.p7-more{margin-top:var(--sp-3)}'
    '.p7-more>summary{display:inline-flex;align-items:center;gap:8px;min-height:32px;cursor:pointer;color:var(--primary);font-weight:600;font-size:var(--fs-13);list-style:none}'
    '.p7-more>summary::-webkit-details-marker{display:none}'
    '.p7-more>summary::before{content:"";width:6px;height:6px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(-45deg);transition:transform .15s ease}'
    '.p7-more[open]>summary::before{transform:rotate(45deg)}'
    '.p7-more>summary:hover{color:var(--primary-hover)}'
    '.p7-more[open]>summary{margin-bottom:var(--sp-3)}', count=1, tag='css-more')

# ---------------------------------------------------------------- loader: a table or column the backend does not have never fails the whole model
rep("""      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c)) { P.missing[t] = 1; return undefined; }
      throw e;
    });
  }""", """      var msg = String((e && e.message) || '');
      if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND/.test(c) || (/VALIDATION/.test(c) && /unknown table|no such table|not found/i.test(msg))) { P.missing[t] = 1; return undefined; }
      if (/VALIDATION/.test(c) && /unknown column/i.test(msg)) {
        if (!q || !q.select || / in where/i.test(msg)) { P.missing[t] = 1; return undefined; }
        var q2 = {}; Object.keys(q).forEach(function (x) { if (x !== 'select') q2[x] = q[x]; });   // read the columns the table has; absent ones stay empty
        return H.read(t, q2).catch(function (e2) {
          var c2 = (e2 && e2.code) || '';
          if (/^FORBIDDEN/.test(c2)) { P.denied[t] = 1; return undefined; }
          if (/UNKNOWN_TABLE|BAD_QUERY|NOT_FOUND|VALIDATION/.test(c2)) { P.missing[t] = 1; return undefined; }
          throw e2;
        });
      }
      throw e;
    });
  }""", tag='loader')

# ---------------------------------------------------------------- engine
rep("commitment_src: lstk[k] ? 'ACA + approved VO (D-06)' : 'fact_commitment (PO / service orders)'",
    "commitment_src: lstk[k] ? 'ACA + approved VO' : 'Purchase and service orders'", tag='eng-commit')
rep("""      var drivers = lines.filter(function (l) { return l.company; }).slice().sort(function (a, b) { return b.usd - a.usd; }).slice(0, 2);""",
    """      var drvM = {}; comp.forEach(function (l) { var dk = l.ref || l.id, dv = drvM[dk] || (drvM[dk] = { ref: dk, title: l.title, usd: 0 }); dv.usd += l.usd || 0; });
      var drivers = Object.keys(drvM).map(function (dk) { return drvM[dk]; }).sort(function (a, b) { return b.usd - a.usd; }).slice(0, 2);""", tag='eng-drivers')
rep("' (linked ' + it.linked / 1e6 + ' M in EAC)'", "' (linked ' + (it.linked / 1e6).toFixed(1) + ' M in EAC)'", tag='eng-linked')
rep("""cpi_labelled: Object.keys(EAC).filter(function (k) { return /CPI/.test(EAC[k].eac_method || ''); }).length },""",
    """cpi_labelled: Object.keys(EAC).filter(function (k) { return /CPI/.test(EAC[k].eac_method || ''); }).length,
        mismatch: Object.keys(EAC).filter(function (k) { return /CPI/.test(EAC[k].eac_method || '') && X.ca && X.ca[k] && X.ca[k].cpi > 0 && X.ca[k].bac > 0; }).map(function (k) { var x = X.ca[k], ref = x.bac / x.cpi; return { ca: k, eac: x.eac, ref: ref, gap: x.eac / ref - 1 }; }).filter(function (o) { return isFinite(o.gap) && Math.abs(o.gap) > 0.05; }).sort(function (a, b) { return Math.abs(b.gap) - Math.abs(a.gap); }) },""", tag='eng-x03')
rep("tfc: d10(CON[k].tfc_date), lstk: lstk[k] }; return o; }, {});",
    "tfc: d10(CON[k].tfc_date), lstk: lstk[k], ret_limit: CON[k].retention_limit_usd == null || CON[k].retention_limit_usd === '' ? null : n(CON[k].retention_limit_usd) }; return o; }, {});", tag='eng-con')

rep("M.lensA = A; M.lensB = LB; M.lensC = LC; M.wf = WF;", "M.lensA = A; M.lensB = LB; M.lensC = LC && LC.total && LC.total.bac > 0 ? LC : null; M.wf = WF;", tag='eng-lensc')   # no MH budget -> lens c shown as not available

# ---------------------------------------------------------------- shared UI: tables (enum text, wrap columns, IDs and dates on one line), VAR register, payment terms
rep("""  P.htable = function (cols, rows, o) {
    o = o || {};
    return '<div class="ui-tbl__wrap"' + (o.h ? ' style="--tbl-h:' + o.h + 'px"' : '') + '><table class="p7-rtbl"' + (o.id ? ' id="' + o.id + '"' : '') + '>' + (o.caption ? '<caption class="sr-only">' + esc(o.caption) + '</caption>' : '') +
      '<thead><tr>' + cols.map(function (c) { return '<th scope="col"' + (c.n ? ' class="n"' : '') + '>' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r._tot ? ' class="tot"' : '') + '>' + cols.map(function (c) {
          var v = typeof c.k === 'function' ? c.k(r) : r[c.k], txt = c.f ? c.f(v, r) : (v == null ? '–' : esc(v)), rag = c.rag ? c.rag(v, r) : null;
          return '<td' + (c.n ? ' class="n"' : '') + (rag ? ' data-rag="' + rag + '"' : '') +""",
    """  var WRAP = /^(Title|Description|Basis|Cause|Corrective action|Rule|Recover from|In EAC\\?|Driver|Related records|Related|Name|Aspect|Form|Note)$/i,
    ENUMC = /^(Type|Status|Stage|Kind|Class|Bearer|Cost bearer|Lens|Status \\/ stage|Category|Source)$/i,
    ACR = /^(VO|EOT|LD|NCR|RFI|LSTK|EPCI|EPC|FIDIC|IPC|PO|CA|WP|BCR|UB|MR|QRA|ACA|AFE|EAC|ETC|BAC|CPI|SPI|MH|USD|IDR|HSE|QA|QC|MC|NE|EC|EN|PMB|CAM|NOC|NOD|NOI|FDC|DAAB|DAB|TOC|DNP|RFSU|MCC|RFC|WTO|IFC|IFR|LOI|LOA|POB|NPT|K[0-9])$/;
  P.hum = function (v, col) {
    var s = String(v);
    if (/^[A-Z][A-Z0-9]*(_[A-Z0-9]+)+$/.test(s) || (col && ENUMC.test(col) && /^[A-Z]{3,}$/.test(s) && !ACR.test(s))) {
      s = s.split('_').map(function (w) { return ACR.test(w) ? w : w.toLowerCase(); }).join(' ');
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    return s;
  };
  P.htable = function (cols, rows, o) {
    o = o || {};
    var cl = function (c) { var k = (c.n ? 'n' : '') + (c.w || (!c.n && WRAP.test(c.l)) ? ' w' : ''); k = k.trim(); return k ? ' class="' + k + '"' : ''; };
    return '<div class="ui-tbl__wrap"' + (o.h ? ' style="--tbl-h:' + o.h + 'px"' : '') + '><table class="p7-rtbl"' + (o.id ? ' id="' + o.id + '"' : '') + '>' + (o.caption ? '<caption class="sr-only">' + esc(o.caption) + '</caption>' : '') +
      '<thead><tr>' + cols.map(function (c) { return '<th scope="col"' + cl(c) + '>' + esc(c.l) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr' + (r._tot ? ' class="tot"' : '') + '>' + cols.map(function (c) {
          var v = typeof c.k === 'function' ? c.k(r) : r[c.k], txt = c.f ? c.f(v, r) : (v == null || v === '' ? '–' : esc(P.hum(v, c.l))), rag = c.rag ? c.rag(v, r) : null;
          return '<td' + cl(c) + (rag ? ' data-rag="' + rag + '"' : '') +""", tag='ui-htable')
rep("""  /* Excel sheet from the same column spec: {name, title, cols:[{l, k, t}], rows} – coloured writer applies */""",
    """  /* compact VAR register (one row per draft) – the full drafts open below it */
  P.varTable = function (vr) {
    var f = P.f, g = function (v) { return v.lens.indexOf('MH') >= 0 ? v : (v.cum || {}); }, ix = function (x) { return x == null ? null : EVM.rag.idx(x); };
    return P.htable([{ l: 'VAR ID', k: 'var_id' }, { l: 'Control account', k: 'ca' }, { l: 'Lens', k: 'lens' }, { l: 'Triggers', k: function (v) { return v.triggers.join(' / '); } },
      { l: 'SV%', n: 1, k: function (v) { return g(v).svp; }, f: function (x) { return f.spct(x); } }, { l: 'CV%', n: 1, k: function (v) { return g(v).cvp; }, f: function (x) { return f.spct(x); } },
      { l: 'SPI', n: 1, k: function (v) { return g(v).spi; }, f: function (x) { return f.idx(x); }, rag: ix }, { l: 'CPI', n: 1, k: function (v) { return g(v).cpi; }, f: function (x) { return f.idx(x); }, rag: ix },
      { l: 'ΔEAC USD M', n: 1, k: 'd_eac', f: function (x) { return f.sM(x); } }, { l: 'Owner (CAM)', k: 'owner' }, { l: 'Status', k: 'status' }], vr, { caption: 'VAR register', h: 420 });
  };
  /* payment terms per LSTK contract – effective rates from the IPC register up to the cost cut-off */
  P.terms = function (M) {
    var by = {};
    ((M.cf || {}).ipc || []).forEach(function (o) { if (!o.in_cut) return; var a = by[o.contract] || (by[o.contract] = { g: 0, adv: 0, ret: 0 }); a.g += o.gross || 0; a.adv += o.advance || 0; a.ret += o.retention || 0; });
    return M.contracts.filter(function (k) { return M.lstk[k]; }).map(function (k) {
      var a = by[k] || { g: 0, adv: 0, ret: 0 }, c = M.con[k] || {};
      return { k: k, form: c.form || '', adv: c.aca && a.adv ? a.adv / c.aca : null, ret: a.g && a.ret ? Math.abs(a.ret) / a.g : null, lim: c.ret_limit, held: Math.abs(a.ret) };
    });
  };
  /* Excel sheet from the same column spec: {name, title, cols:[{l, k, t}], rows} – coloured writer applies */""", tag='ui-var-terms')

# ---------------------------------------------------------------- charts: helpers (4-step axes, cut-off chip sized to its text)
rep("""  var M6 = 1e6, fm = function (v) { return F.num(v / M6, 1); };

  /* ---------------- waterfall""", """  var M6 = 1e6, fm = function (v) { return F.num(v / M6, 1); };
  function q4(hi) { hi = hi > 0 && isFinite(hi) ? hi : 1; var raw = hi / 4, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p, e = 1e-9; var st = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].filter(function (c) { return m <= c + e; })[0] * p; return { min: 0, max: st * 4, step: st }; }
  function dg(v) { for (var d = 0; d < 3; d++) { var x = v * Math.pow(10, d); if (Math.abs(x - Math.round(x)) < 1e-6 * Math.max(1, Math.abs(x))) return d; } return 3; }
  function chip(xc, y, label, W) { var cw = Math.round(String(label).length * 6.2 + 16), x = Math.max(2, Math.min(W - cw - 2, xc - cw / 2)); return '<rect class="r-chip" x="' + r1(x) + '" y="' + y + '" width="' + cw + '" height="15" rx="7.5"/>' + txt(x + cw / 2, y + 11, label, 't-chip', 'middle'); }
  function every(n, bw, lw) { return Math.max(1, Math.round(n / 8), Math.ceil((lw + 10) / Math.max(1, bw))); }

  /* ---------------- waterfall""", tag='ch-helpers')

# waterfall: AFE value in the legend (no in-plot label to collide with the first bar), readable labels, phone layout with angled labels
rep("{ key: 'k-baseline', label: 'AFE', dash: 1 }", "{ key: 'k-baseline', label: 'AFE ' + fm(afe), dash: 1 }", tag='wf-legend')
rep("""      var h = o.height || 300, l = 56, r = 12, t = 22, b = 54, n = bars.length, bw = (W - l - r) / n, gap = Math.min(18, bw * 0.28);""",
    """      var l = 56, r = 12, t = 22, n = bars.length, bw = (W - l - r) / n, narrow = bw < 52, b = narrow ? 84 : 54, h = (o.height || 300) + (narrow ? 30 : 0), gap = Math.min(18, bw * 0.28);""", tag='wf-geom')
rep("""        s += txt(x + w / 2, top - 5, lab, 't-val', 'middle');
        var SHORT""", """        if (!narrow || bar.type === 'base' || bar.type === 'total') s += txt(Math.max(l + 22, Math.min(W - r - 22, x + w / 2)), top - 5, lab, 't-val', 'middle');
        var SHORT""", tag='wf-val')
rep("""        var words = short(SHORT[bar.key] || bar.label, bw < 70 ? 14 : 30).split(' '), l1 = '', l2 = '';
        words.forEach(function (wd) { if ((l1 + ' ' + wd).trim().length <= Math.max(8, Math.floor(bw / 6.4))) l1 = (l1 + ' ' + wd).trim(); else l2 = (l2 + ' ' + wd).trim(); });
        s += txt(x + w / 2, h - b + 15, l1, 't-lbl', 'middle') + (l2 ? txt(x + w / 2, h - b + 28, short(l2, Math.max(8, Math.floor(bw / 6.4))), 't-lbl', 'middle') : '');""",
    """        var lname = SHORT[bar.key] || bar.label;
        if (narrow) { var xr = r1(x + w / 2 + 4), yr = r1(h - b + 12); s += '<text x="' + xr + '" y="' + yr + '" text-anchor="end" class="t-lbl" transform="rotate(-45 ' + xr + ' ' + yr + ')">' + esc(short(lname, 16)) + '</text>'; }
        else {
          var lim = Math.max(6, Math.floor((bw - 6) / 6.4)), l1 = '', l2 = '';
          short(lname, 30).split(' ').forEach(function (wd) { if (!l2 && (!l1 || (l1 + ' ' + wd).length <= lim)) l1 = l1 ? l1 + ' ' + wd : wd; else l2 = l2 ? l2 + ' ' + wd : wd; });
          s += txt(x + w / 2, h - b + 15, short(l1, lim + 4), 't-lbl', 'middle') + (l2 ? txt(x + w / 2, h - b + 28, short(l2, lim + 2), 't-lbl', 'middle') : '');
        }""", tag='wf-xlbl')
rep("""      var ya = sy(afe); s += '<line class="s-ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + r1(ya) + '" y2="' + r1(ya) + '"/>' + txt(l + 4, ya - 5, 'AFE ' + fm(afe), 't-lbl', 'start');""",
    """      var ya = sy(afe); s += '<line class="s-ref" x1="' + l + '" x2="' + (W - r) + '" y1="' + r1(ya) + '" y2="' + r1(ya) + '"/>';""", tag='wf-afe')

# cash flow S-curve: 4-step axes with matching decimals, thinned month labels, sized cut-off chip
rep("""      var h = o.height || 300, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = nice(0, hiM, 4), sR = nice(0, hiC, 4);""",
    """      var h = o.height || 300, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = q4(hiM), sR = q4(hiC), dL = dg(sL.step / M6), dR = dg(sR.step / M6), ev = every(n, bw, 38);""", tag='cf-axes')
rep("""txt(l - 6, y + 4, F.num(sL.max * q / M6, 0), 't-lbl', 'end') + txt(W - r + 6, y + 4, F.num(sR.max * q / M6, 0), 't-lbl', 'start'); });
      M.forEach(function (m, i) {
        var x = l + i * bw, cw = Math.max(1, (bw - 3) / 2);""", """txt(l - 6, y + 4, F.num(sL.max * q / M6, dL), 't-lbl', 'end') + txt(W - r + 6, y + 4, F.num(sR.max * q / M6, dR), 't-lbl', 'start'); });
      M.forEach(function (m, i) {
        var x = l + i * bw, cw = Math.max(1, (bw - 3) / 2);""", tag='cf-lbl')
rep("""        if (i % Math.max(1, Math.round(n / 8)) === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: syR(o.actual_cum[i]""", """        if (i % ev === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: syR(o.actual_cum[i]""", tag='cf-x')
rep("""      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/><rect class="r-chip" x="' + (xc - 44) + '" y="' + (t - 20) + '" width="88" height="15" rx="7"/>' + txt(xc, t - 9, 'Cut-off ' + F.date(cut), 't-chip', 'middle');
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- dot range""", """      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 20, 'Cut-off ' + F.date(cut), W);
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };

  /* ---------------- dot range""", tag='cf-chip')

# generic line chart: label thinning from the label width; sized cut-off chip
rep("""      var lastX = -1e9, gap = o.labelGap || 64, idx = [];
      L.forEach(function (d, i) { var x = sx(P.ms(d)); if (x - lastX >= (idx.length === 1 && idx[0] === 0 ? gap * 1.4 : gap)) { idx.push(i); lastX = x; } });
      if (idx[idx.length - 1] !== n - 1) { if (sx(P.ms(L[n - 1])) - sx(P.ms(L[idx[idx.length - 1]])) < gap * 1.4) idx.pop(); idx.push(n - 1); }""",
    """      var xl = function (i) { return String(o.xFmt ? o.xFmt(L[i]) : F.month(L[i])); }, lw = L.reduce(function (m, d, i) { return Math.max(m, xl(i).length); }, 0) * 6.2;
      var lastX = -1e9, gap = Math.max(o.labelGap || 64, lw + 14), idx = [];
      L.forEach(function (d, i) { var x = sx(P.ms(d)); if (x - lastX >= (idx.length === 1 && idx[0] === 0 ? Math.max(gap, lw * 1.5 + 12) : gap)) { idx.push(i); lastX = x; } });
      if (idx[idx.length - 1] === n - 1) idx.pop();
      while (idx.length && sx(P.ms(L[n - 1])) - sx(P.ms(L[idx[idx.length - 1]])) < (idx[idx.length - 1] === 0 ? lw * 2 + 12 : lw * 1.5 + 12)) idx.pop();
      idx.push(n - 1);""", tag='ln-x')
rep("""<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 4) + '" y2="' + (h - b) + '"/><rect class="r-chip" x="' + (xc - 40) + '" y="' + (t - 18) + '" width="80" height="14" rx="7"/>' + txt(xc, t - 8, 'Cut-off ' + F.date(o.cutoff), 't-chip', 'middle'); }""",
    """<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 4) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 19, 'Cut-off ' + F.date(o.cutoff), W); }""", tag='ln-chip')

# stacked columns: 4-step axes, thinned labels
rep("""    var sL = nice(Math.min(0, Math.min.apply(null, tot)), Math.max.apply(null, tot.concat([1])), 4), sR = nice(0, Math.max.apply(null, cum.concat([1])), 4);""",
    """    var neg = Math.min.apply(null, tot) < 0, sL = neg ? nice(Math.min.apply(null, tot), Math.max.apply(null, tot.concat([1])), 4) : q4(Math.max.apply(null, tot.concat([1]))), sR = q4(Math.max.apply(null, cum.concat([1])));
    var dL = dg((sL.max - sL.min) / 4 / M6), dR = dg(sR.step / M6);""", tag='st-axes')
rep("""txt(l - 6, y + 4, F.num(v / M6, 0), 't-lbl', 'end') + (o.cum ? txt(W - r + 6, y + 4, F.num(sR.max * q / M6, 0), 't-lbl', 'start') : ''); });""",
    """txt(l - 6, y + 4, F.num(v / M6, dL), 't-lbl', 'end') + (o.cum ? txt(W - r + 6, y + 4, F.num(sR.max * q / M6, dR), 't-lbl', 'start') : ''); });""", tag='st-lbl')
rep("""        if (i % Math.max(1, Math.round(n / 8)) === 0) s += txt(x + cw / 2, h - 9, F.month(m), 't-lbl', 'middle');""",
    """        if (i % every(n, bw, 38) === 0) s += txt(x + cw / 2, h - 9, F.month(m), 't-lbl', 'middle');""", tag='st-x')

# Monte Carlo: iterations axis on round steps
rep("""sy = lin(0, mx * 1.1, h - b, t), sc = lin(0, 1, h - b, t), s = '', tg = [], ticks = nice(x0, x1, 5).ticks;""",
    """qy = q4(mx * 1.04), sy = lin(0, qy.max, h - b, t), sc = lin(0, 1, h - b, t), s = '', tg = [], ticks = nice(x0, x1, 5).ticks;""", tag='mc-axis')
rep("""txt(l - 6, y + 4, F.int(mx * 1.1 * q), 't-lbl', 'end'); });""", """txt(l - 6, y + 4, F.int(qy.max * q), 't-lbl', 'end'); });""", tag='mc-lbl')

# classic S-curve (control account): 4-step axes, thinned labels, sized chip
rep("""      var h = o.height || 280, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = nice(0, hiM, 4), sR = nice(0, hiC * 1.02, 4);""",
    """      var h = o.height || 280, l = 52, r = 52, t = 22, b = 30, bw = (W - l - r) / n, sL = q4(hiM), sR = q4(hiC * 1.02), dL = dg(sL.step / M6), dR = dg(sR.step / M6), yf = o.yFmt || function (v, d) { return F.num(v / M6, d); };""", tag='dl-axes')
rep("""txt(l - 6, y + 4, (o.yFmt || function (v) { return F.num(v / M6, 0); })(sL.max * q), 't-lbl', 'end') + txt(W - r + 6, y + 4, (o.yFmt || function (v) { return F.num(v / M6, 0); })(sR.max * q), 't-lbl', 'start'); });""",
    """txt(l - 6, y + 4, yf(sL.max * q, dL), 't-lbl', 'end') + txt(W - r + 6, y + 4, yf(sR.max * q, dR), 't-lbl', 'start'); });""", tag='dl-lbl')
rep("""        if (i % Math.max(1, Math.round(n / 8)) === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: t, html""", """        if (i % every(n, bw, 38) === 0) s += txt(x + bw / 2, h - 10, F.month(m), 't-lbl', 'middle');
        tg.push({ x: x + bw / 2, y: t, html""", tag='dl-x')
rep("""      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/><rect class="r-chip" x="' + (xc - 44) + '" y="' + (t - 20) + '" width="88" height="15" rx="7"/>' + txt(xc, t - 9, 'Cut-off ' + F.date(cut), 't-chip', 'middle');
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };
})();""", """      var xc = r1(l + ic * bw + bw); s += '<line class="s-cut" x1="' + xc + '" x2="' + xc + '" y1="' + (t - 6) + '" y2="' + (h - b) + '"/>' + chip(xc, t - 20, 'Cut-off ' + F.date(cut), W);
      return { h: h, svg: s, targets: tg, mode: 'x', cross: [t, h - b], summary: summary };
    });
  };
})();""", tag='dl-chip')

# ---------------------------------------------------------------- report packs
rep("""f: function (v) { return fmtCell(c.t, v); }, rag: c.rag, key: c.key }; }), s.rows, { caption: s.t });""",
    """f: function (v, r) { return fmtCell(c.t === 'sM' && r && (r.type === 'base' || r.type === 'total') ? 'M' : c.t, v, c.l); }, rag: c.rag, key: c.key }; }), s.rows, { caption: s.t });""", tag='rp-wf-sign')
rep("""  var fmtCell = function (t, v) {""", """  var fmtCell = function (t, v, col) {""", tag='rp-fmt-sig')
rep("""    switch (t) { case 'M': return f.M(v);""", """    if (t == null || t === 'text') return esc(P.hum(v, col));
    switch (t) { case 'M': return f.M(v);""", tag='rp-hum')
rep("""  function dq(M) {
    var d = M.dq, out = [];
    out.push('Cost cut-off ' + M.meta.cost_cutoff + ' and progress cut-off ' + M.meta.data_date + ' are never mixed in one ratio.');
    out.push('EAC method labels: ' + Object.keys(d.X03.labels).map(function (k) { return k + ' ' + d.X03.labels[k]; }).join(', ') + ' – no CPI-labelled control account, so the label test (X-03) does not apply.');
    out.push('Approved VO not in PMB (PMB-0 only, no BCR log): USD ' + f.M(d.X08.approved_vo_not_in_pmb) + ' M held as UB (X-08).');
    if (d.X10.length) out.push('AC > EV on LSTK ' + d.X10.map(function (x) { return x.contract + ' ' + f.M(x.ac_minus_ev, 2); }).join(', ') + ' USD M: over-certification on some control accounts, not inefficiency (X-10).');
    out.push('Contingency balance ' + f.M(d.X07.balance_cost_cutoff) + ' at cost cut-off and ' + f.M(d.X07.balance_data_date) + ' at data date (X-07).');
    out.push('Records after cost cut-off: VO ' + (d.X06.vo.join(', ') || 'none') + '; trend ' + (d.X06.trend.join(', ') || 'none') + '; contingency ' + (d.X06.contingency.join(', ') || 'none') + ' (X-06).');
    out.push('Trend probability stored as a fraction (max ' + d.X05.max_probability_pct + ') – D-09.');
    return out;
  }""", """  function dq(M) {
    var d = M.dq || {}, out = [], x3 = d.X03 || {}, lb = x3.labels || {}, lk = Object.keys(lb).filter(function (k) { return k && k !== 'undefined'; }), mm = x3.mismatch || [];
    out.push('Cost cut-off ' + f.D(M.meta.cost_cutoff) + ' and progress cut-off ' + f.D(M.meta.data_date) + ' are never mixed in one ratio.');
    if (lk.length) out.push('EAC method labels: ' + lk.map(function (k) { return P.hum(k) + ' ' + lb[k]; }).join(', ') + (!x3.cpi_labelled ? ' – no CPI-labelled control account.' : mm.length ? ' – ' + mm.length + ' of ' + x3.cpi_labelled + ' CPI-labelled control accounts differ from BAC ÷ CPI by more than 5 % (' + mm.slice(0, 3).map(function (o) { return o.ca + ' ' + f.M(o.eac) + ' vs ' + f.M(o.ref); }).join('; ') + ' USD M) – method label to be confirmed by the CAM.' : ' – all ' + x3.cpi_labelled + ' CPI-labelled control accounts agree with BAC ÷ CPI within 5 %.'));
    if (d.X08) { var pv = Object.keys(d.X08.pmb_versions || {}).filter(function (k) { return k && k !== 'undefined'; }); out.push('Approved VO not yet in the PMB' + (pv.length ? ' (budget version ' + pv.join(', ') + ')' : '') + ': USD ' + f.M(d.X08.approved_vo_not_in_pmb) + ' M held as undistributed budget (UB).'); }
    if (d.X10 && d.X10.length) out.push('AC > EV on LSTK ' + d.X10.map(function (x) { return x.contract + ' ' + f.M(x.ac_minus_ev, 2); }).join(', ') + ' USD M: over-certification on some control accounts, not inefficiency.');
    if (d.X07) out.push('Contingency balance ' + f.M(d.X07.balance_cost_cutoff) + ' at cost cut-off and ' + f.M(d.X07.balance_data_date) + ' at data date.');
    if (d.X06) out.push('Records after cost cut-off: VO ' + (d.X06.vo.join(', ') || 'none') + '; trend ' + (d.X06.trend.join(', ') || 'none') + '; contingency ' + (d.X06.contingency.join(', ') || 'none') + '.');
    if (d.X05 && d.X05.max_probability_pct) out.push('Trend probability is recorded as ' + (d.X05.unit === 'fraction' ? 'a fraction (0–1)' : 'a percentage') + ' and shown in % throughout.');
    return out;
  }""", tag='rp-dq')
rep("""      { t: 'Variance analysis reports (VAR)', long: true, html: M.var.map(P.varCard).join('') || '<p class="p7-note">No VAR required.</p>' },""",
    """      { t: 'Variance analysis reports (VAR)', long: true, html: M.var.length ? P.varTable(M.var) + M.var.map(P.varCard).join('') : '<p class="p7-note">No VAR required.</p>' },""", tag='rp-var')
rep("""<li>EV of record = fact_evm_monthly (PMB-0, D-01); indices from sums (roll-up), never averaged.</li>""",
    """<li>EV of record = fact_evm_monthly on the current PMB; indices from sums (roll-up), never averaged.</li>""", tag='rp-evm-notes')
rep("""      { t: 'Payment-term assumptions', html: '<ul class="p7-sum"><li>Advance 10 % of ACA, recovered by deduction once certified value passes the contract threshold (FIDIC 2017 14.2) – advance and recovery lines from fact_ipc_payment.</li><li>Retention 5 % up to the contract limit (dim_contract.retention_limit_usd); 50 % released at Taking-Over and 50 % after the DNP (14.9).</li><li>Payment due date per IPC (dataset); late payment counted when paid date &gt; due date (14.7 / 14.8).</li><li>Forecast = fact_cashflow FORECAST (net payments); no synthetic IPC (S-01) needed.</li></ul>' }] };""",
    """      { t: 'Payment terms', sub: 'effective rates from the IPC register to the cost cut-off', cols: [{ l: 'Contract', k: 'k' }, { l: 'Form', k: 'form' }, { l: 'Advance % of ACA', k: 'adv', t: 'pct' }, { l: 'Retention % of gross', k: 'ret', t: 'pct' }, { l: 'Retention held', k: 'held', t: 'M' }, { l: 'Retention limit', k: 'lim', t: 'M' }], rows: P.terms(M),
        html: '<ul class="p7-sum"><li>Advance and advance recovery from the IPC lines; recovery by deduction once certified value passes the contract threshold (FIDIC 2017 14.2).</li><li>Retention released 50 % at Taking-Over and 50 % after the Defects Notification Period (14.9).</li><li>Payment due date per IPC certificate; late payment counted when the paid date is after the due date (14.7 / 14.8).</li><li>Forecast = fact_cashflow FORECAST (net payments).</li></ul>' }] };""", tag='rp-cash-terms')
rep("""{ t: 'PI', sub: '4-week blocks backward from the data date (D-11), K1',""", """{ t: 'PI', sub: '4-week blocks backward from the data date, K1',""", tag='rp-pi')
rep("""P.prov('Derived', 'Location from fact_manpower (D-10 mapping not needed).')""", """P.prov('Derived', 'Location from fact_manpower.location_code.')""", tag='ext-mpw')
rep("""' (D-11) · 1.00 reference'""", """' · 1.00 reference'""", tag='ext-pi')

# ---------------------------------------------------------------- page modules: wording (no rule IDs or build notes), data-driven notes
rep("""'Commitment LSTK = ACA + approved VO (D-06); incurred""", """'Commitment LSTK = ACA + approved VO; incurred""", tag='cost-1')
rep("""contingency INITIAL (R-07).'""", """contingency INITIAL.'""", tag='cost-2')
rep("""'LSTK: ACA + approved VO at cut-off (D-06). Owner""", """'LSTK: ACA + approved VO at cut-off. Owner""", tag='cost-3')
rep("""a CPI below 1 there signals over-certification, not inefficiency (X-10).'""", """a CPI below 1 there signals over-certification, not inefficiency.'""", tag='evm-1')
rep("""(history fact_evm_monthly + future PMB, D-03)""", """(history fact_evm_monthly + future PMB)""", tag='evm-2')
rep("""with status date ≤ cut-off (D-04);""", """with status date ≤ cut-off;""", tag='evm-3')
rep("""(EV of record, D-01);""", """(EV of record);""", tag='evm-4')
rep("""(MILESTONE + ADJUSTMENT lines, D-05); accrual""", """(MILESTONE + ADJUSTMENT lines); accrual""", tag='evm-5')
rep("""P.prov('Derived', 'D-07: ETC = EAC − AC""", """P.prov('Derived', 'ETC = EAC − AC""", tag='evm-6')
rep("""· RAG rag.idx, diverging heat on SV% / CV%'""", """· SPI / CPI: ≥ 0.95 on track, 0.90–0.95 at risk, < 0.90 critical · diverging heat on SV% / CV%'""", tag='evm-7')
rep("""    const vc = P.card(g, 'p7eV', 'Variance analysis reports (VAR)', vr.length + ' of ' + rows.filter((r) => r.var_required).length + ' control accounts outside thresholds have a VAR (|CV%| or |SV%| > 5 %, SPI or CPI < 0.95, cumulative) · drafts from data; CAM completes cause, action and due date · VAR compliance ' + f.pct(M.kpi['K-EVM-26'], 0), 's-12', P.btn('p7xv', 'download', 'Export VAR register'));
    vc.innerHTML = vr.length ? vr.map(P.varCard).join('') : '<p class="p7-note">No control account outside the thresholds.</p>';""",
    """    const vc = P.card(g, 'p7eV', 'Variance analysis reports (VAR)', vr.length + ' of ' + rows.filter((r) => r.var_required).length + ' control accounts outside thresholds have a draft · VAR compliance ' + f.pct(M.kpi['K-EVM-26'], 0), 's-12', P.btn('p7xv', 'download', 'Export VAR register'));
    vc.innerHTML = vr.length ? P.varTable(vr) + '<p class="p7-note">Thresholds (cumulative): |CV%| or |SV%| &gt; 5 %, SPI or CPI &lt; 0.95. Drafts come from the data; the CAM completes cause, corrective action and due date.</p>' +
      '<details class="p7-more"><summary>Show ' + vr.length + ' VAR draft' + (vr.length > 1 ? 's' : '') + '</summary>' + vr.map(P.varCard).join('') + '</details>' : '<p class="p7-note">No control account outside the thresholds.</p>';""", tag='evm-var')
rep("""'<p class="p7-note">VAR history: no VAR register (fact_var) in the dataset – earlier VARs are not available; the draft above is regenerated from data each month.</p>'""",
    """'<p class="p7-note">The draft is regenerated from the data each month – export the VAR register to keep the issued version.</p>'""", tag='ca-1')
rep("""bc.innerHTML = '<p class="p7-note">PMB-0 is the only budget version; no BCR log in the dataset. ' + (""",
    """bc.innerHTML = '<p class="p7-note">Budget version: ' + esc(Object.keys(mt.cas.reduce((o, c) => { const pv = M.cam[c] && M.cam[c].pmb; if (pv) o[pv] = 1; return o; }, {})).join(', ') || '–') + '. ' + (""", tag='ca-2')
rep("""Payment terms from dim_contract – no synthetic IPC (S-01) needed.')""", """Payment terms: effective advance and retention rates from the IPC register.')""", tag='cf-1')
rep("""Equals fact_evm_monthly.certified_usd_cum (D-05).'""", """Equals fact_evm_monthly.certified_usd_cum.'""", tag='cf-2')
rep("""    const tm = P.card(g, 'p7fT', 'Payment terms', 'From dim_contract · FIDIC 2017 Red Book', 's-4');
    tm.innerHTML = P.htable([{l: 'Contract', k: 'k'}, {l: 'Advance', k: 'adv', f: (v) => f.pct(v, 0)}, {l: 'Retention', k: 'ret', f: (v) => f.pct(v, 0)}, {l: 'Retention limit', k: 'lim', n: 1, f: (v) => f.M(v)}],
      M.contracts.filter((k) => M.lstk[k]).map((k) => ({k: k, adv: 0.1, ret: 0.05, lim: M.con[k].aca * 0.05})), {caption: 'Payment terms'}) +
      '<p class="p7-note">Payment due: per IPC payment_due_date (dataset). Advance recovery""",
    """    const tm = P.card(g, 'p7fT', 'Payment terms', 'Effective rates from the IPC register to the cost cut-off · LSTK contracts', 's-4');
    const PT = P.terms(M).filter((r) => P.inScope(scope, r.k));
    tm.innerHTML = P.htable([{l: 'Contract', k: 'k'}, {l: 'Advance', k: 'adv', n: 1, f: (v) => f.pct(v, 1)}, {l: 'Retention', k: 'ret', n: 1, f: (v) => f.pct(v, 1)}, {l: 'Retention limit', k: 'lim', n: 1, f: (v) => f.M(v)}], PT, {caption: 'Payment terms'}) +
      (PT.some((r) => r.form) ? '<p class="p7-note">' + PT.filter((r) => r.form).map((r) => '<b>' + esc(r.k) + '</b> ' + esc(r.form)).join(' · ') + '</p>' : '') +
      '<p class="p7-note">Advance = Σ advance lines ÷ ACA; retention = Σ retention ÷ Σ gross certified. Payment due date per IPC certificate. Advance recovery""", tag='cf-terms')
rep("""incurred (AC) vs PMB vs forecast to EAC (D-07) · USD M'""", """incurred (AC) vs PMB vs forecast to EAC · USD M'""", tag='cf-3')
rep("""· deadlines from the dataset ·""", """· deadlines from the claim register ·""", tag='chg-1')
rep("""'Raised up to the data date · probability as a fraction (D-09) · stage at cost cut-off'""", """'Raised up to the data date · probability p · stage at cost cut-off'""", tag='chg-2')
rep("""'p (fraction), min / ML / max, EMV,""", """'Probability p, min / ML / max, EMV,""", tag='rsk-1')
rep("""series: [{label: 'EMV (open)', cls: 'eac', values: R.emv_trend.map((x) => x.emv)}]""", """series: [{label: 'EMV (open)', cls: 'c3', values: R.emv_trend.map((x) => x.emv)}]""", tag='rsk-emv')
rep(""" Bridge to the previous update derived from source-record dates (one impact snapshot in the dataset).')""", """ Bridge to the previous update derived from source-record dates.')""", tag='imp-1')
rep("""'Executive summary', 'Generated from computed fields (template) · as of '""", """'Executive summary', 'Key messages from the computed impact · as of '""", tag='imp-2')

# ---------------------------------------------------------------- final polish: tables that fit the desktop, plain labels, report formats
import re


def rsub(pat, repl, count, tag, flags=0):
    global s
    s2, n = re.subn(pat, (lambda m: repl(m)) if callable(repl) else (lambda m: repl), s, flags=flags)
    if n != count:
        raise SystemExit('PATCH FAIL [%s]: expected %d, found %d: %r' % (tag, count, n, pat[:120]))
    s = s2
    DONE.append(tag)


# small tables: headers may wrap when space is short; short wrap class; stacked layout
rep('.p7-rtbl td.n,.p7-rtbl th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}.p7-rtbl td.w,.p7-rtbl th.w{white-space:normal;min-width:200px}',
    '.p7-rtbl td.n,.p7-rtbl th.n{text-align:right;font-variant-numeric:tabular-nums}.p7-rtbl td.n{white-space:nowrap}.p7-rtbl thead th{white-space:normal}'
    '.p7-rtbl td.w,.p7-rtbl th.w{white-space:normal;min-width:200px}.p7-rtbl td.ws,.p7-rtbl th.ws{white-space:normal;min-width:96px}'
    '.p7-stk{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}', tag='pol-css')
rep(r"""var WRAP = /^(Title|Description|Basis|Cause|Corrective action|Rule|Recover from|In EAC\?|Driver|Related records|Related|Name|Aspect|Form|Note)$/i,""",
    r"""var WRAP = /^(Title|Description|Basis|Cause|Corrective action|Driver|Related records|Name|Note)$/i, WRAPS = /^(Rule|Recover from|In EAC\?|Related|Aspect|Form|Cost bearer|Bearer|Type)$/i,""", tag='pol-wrap')
rep("""var cl = function (c) { var k = (c.n ? 'n' : '') + (c.w || (!c.n && WRAP.test(c.l)) ? ' w' : ''); k = k.trim();""",
    """var cl = function (c) { var k = (c.n ? 'n' : '') + (c.w || (!c.n && WRAP.test(c.l)) ? ' w' : !c.n && WRAPS.test(c.l) ? ' ws' : ''); k = k.trim();""", tag='pol-cl')
rep("""|POB|NPT|K[0-9])$/;""", """|POB|NPT|CPM|K[0-9])$/;""", tag='pol-acr')
rep('.p7-rtbl small{display:block;color:var(--text-2);font-size:var(--fs-11);white-space:normal}',
    '.p7-rtbl small{display:block;color:var(--text-2);font-size:var(--fs-11);font-weight:400;white-space:normal}', tag='pol-small')
# keep short units and leading symbols with their word when a header wraps (USD M, % cap, Planned d)
rep("""return '<th scope="col"' + cl(c) + '>' + esc(c.l) + '</th>';""",
    """return '<th scope="col"' + cl(c) + '>' + esc(c.l).replace(/^(\\S{1,2}) /, '$1&nbsp;').replace(/ (\\S{1,3})$/, '&nbsp;$1') + '</th>';""", tag='pol-th-nbsp')

# MH lens labels in plain notation (BAC (MH) instead of BAC_MH)
rsub(r'\b(BAC|CPI|EAC|SPI|VAC|CV|SV)_MH\b', lambda m: m.group(1) + ' (MH)', 50, 'pol-mh')

# cost page: contract and driver columns wrap; content-sized USD columns; after-cut-off table fits the narrow card
rep("""type: 'usdM', dp: 1, width: 92,""", """type: 'usdM', dp: 1, width: 72,""", tag='pol-colm')
rep("""columns: [{key: 'name', label: 'Contract', width: 220, fmt:""", """columns: [{key: 'name', label: 'Contract', width: 220, wrap: true, fmt:""", tag='pol-cost-name')
rep("""const bcols = [{key: 'driver', label: 'Driver', width: 260}]""", """const bcols = [{key: 'driver', label: 'Driver', width: 220, wrap: true}]""", tag='pol-br-drv')
rep("""colM(k, k, (r) => 'bridge.' + r.key + '.' + k)""", """colM(k, k, (r) => 'bridge.' + r.key + '.' + k, {width: 64})""", tag='pol-br-k')
rep("""colM('total', 'Total', (r) => 'bridge.' + r.key + '.total')""", """colM('total', 'Total', (r) => 'bridge.' + r.key + '.total', {width: 64})""", tag='pol-br-t')
rep("""P.htable([{l: 'Record', k: 'id'}, {l: 'Type', k: 'type'}, {l: 'Contract', k: 'contract'},""",
    """P.htable([{l: 'Record', k: 'id', f: (v, r) => esc(v) + '<small>' + esc(P.hum(r.type, 'Type')) + '</small>'}, {l: 'Contract', k: 'contract'},""", tag='pol-after')

# change page: claims table fits its card; deadline flag visible; registers show plain status words
rsub(r"    const fl = \(x\) => \{.*?\{caption: 'Claims and EOT'\}\);",
     """    const nx = (x) => { if (x.status === 'LAPSED') return {t: 'Time-barred', rag: 'crit'}; if (x.determination) return null; const ag = x.agree_deadline && x.agree_deadline >= dd, dl = ag ? x.agree_deadline : x.determ_deadline; if (!dl) return null; const n = P.daysBetween(dl, dd); return {dl: dl, kind: ag ? 'Agree' : 'Determine', t: n < 0 ? 'Passed' : n <= 14 ? 'Due in ' + n + ' d' : '', rag: n < 0 ? 'crit' : n <= 14 ? 'warn' : null}; };
    clc.innerHTML = P.htable([{l: 'Claim', k: 'id', f: (v, r) => esc(v) + (r.milestone ? '<small>' + esc(r.milestone) + '</small>' : '')}, {l: 'Status', k: 'status', f: (v, r) => esc(P.hum(v == null ? '–' : v, 'Status')) + '<small>' + esc(STG[r.stage] || r.stage || '') + '</small>'},
      {l: 'EOT claimed d', k: 'eot_claimed', n: 1, f: (v) => f.int(v)}, {l: 'EOT determined d', k: 'eot_determined', n: 1, f: (v) => f.int(v)}, {l: 'Cost claimed USD M', k: 'cost_claimed', n: 1, f: (v) => f.M(v)}, {l: 'Cost determined USD M', k: 'cost_determined', n: 1, f: (v) => f.M(v)},
      {l: 'Next deadline', k: nx, f: (v) => (!v ? '–' : v.dl ? (v.t ? esc(v.t) : f.d(v.dl)) + '<small>' + v.kind + ' by' + (v.t ? ' ' + f.d(v.dl) : '') + '</small>' : esc(v.t)), rag: (v) => (v && v.rag) || null}], cl, {caption: 'Claims and EOT'});""",
     1, 'pol-claims', flags=re.S)
rep("""{key: 'trend_type', label: 'Type'}, {key: 'status', label: 'Status'},""",
    """{key: 'trend_type', label: 'Type', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Type')))}, {key: 'status', label: 'Status', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Status')))},""", tag='pol-trend')
rep("""{key: 'title', label: 'Title', wrap: true, width: 260}, {key: 'status', label: 'Status'},""",
    """{key: 'title', label: 'Title', wrap: true, width: 260}, {key: 'status', label: 'Status', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Status')))},""", tag='pol-risk')

# impact page
rep("""{key: 'type', label: 'Source'},""", """{key: 'type', label: 'Source', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Source')))},""", tag='pol-imp-src')
rep("""{key: 'contract', label: 'Contract'}, {key: 'status', label: 'Status'}, {key: 'src_date'""",
    """{key: 'contract', label: 'Contract'}, {key: 'status', label: 'Status', fmt: (v) => (v == null ? '' : esc(P.hum(v, 'Status')))}, {key: 'src_date'""", tag='pol-imp-st')
rep("""return {label: s, cls: P.SRC_CLS[s] || 'c7', step: true,""", """return {label: P.hum(s, 'Source'), cls: P.SRC_CLS[s] || 'c7', step: true,""", tag='pol-imp-leg')
rep("""{l: 'Source', k: (r) => r.type + ' ' + r.ref}""", """{l: 'Source', k: (r) => P.hum(r.type, 'Source') + ' ' + r.ref}""", tag='pol-imp-brsrc')
rep("""'<div class="p7-r2"><div>' + (br.length""", """'<div class="p7-stk"><div>' + (br.length""", tag='pol-imp-stack')
rep("""</dd><dt>Δ vs ' + f.d(m.dd_prev) + '</dt><dd>'""", """</dd><dt>Δ vs prev</dt><dd>'""", tag='pol-imp-dt')
rep("""total float (working days) · change vs previous update', 's-12');""",
    """total float (working days) · Δ vs prev = change since the update of ' + f.d((IM.milestones.find((m) => m.key && m.dd_prev) || {}).dd_prev || IM.prev), 's-12');""", tag='pol-imp-sub')
rsub(r"""'<p class="p7-note">Slip shrinks from sail-away \(' \+ f\.days\(ms\['MS-K1-13'\]\.net_slip\) \+ '\) to first gas \(' \+ f\.days\(fg\.net_slip\) \+ '\): the offshore compression assumed by the schedule needs testing against the recovery plan\.</p>';""",
     """(ms['MS-K1-13'] && fg && ms['MS-K1-13'].net_slip != null && fg.net_slip != null && fg.net_slip < ms['MS-K1-13'].net_slip ? '<p class="p7-note">Slip shrinks from sail-away (' + f.days(ms['MS-K1-13'].net_slip) + ') to first gas (' + f.days(fg.net_slip) + '): the offshore compression assumed by the schedule needs testing against the recovery plan.</p>' : '');""",
     1, 'pol-imp-note')
rep("""(calendar days); rag.delay.'""", """(calendar days). Green ≤ 0 d · amber ≤ 14 d.'""", tag='pol-imp-tip')
rsub(r"""('Delay damages – K1 \(scenarios\)', .*?' d\)', )'s-6'\);""", lambda m: m.group(1) + "'s-5 l-12');", 1, 'pol-imp-ld')
rep("""in EAC only when recorded as VO / claim / trend', 's-6')""", """in EAC only when recorded as VO / claim / trend', 's-7')""", tag='pol-imp-sb')
rep("""sb.innerHTML = sbr.length ? P.htable([{l: 'Item', k: 'id'}, {l: 'Contract', k: 'contract'}, {l: 'Ref', k: 'ref'}, {l: 'Milestone', k: 'milestone'},""",
    """sb.innerHTML = sbr.length ? P.htable([{l: 'Item', k: 'id', f: (v, r) => esc(v) + (r.ref ? '<small>' + esc(r.ref) + '</small>' : '')}, {l: 'Contract', k: 'contract'}, {l: 'Milestone', k: 'milestone'},""", tag='pol-imp-sbcols')

# report packs: one-decimal attribution days, readable dates and labels, sections split
rep("""case 'idx': return f.idx(v);""", """case 'idx': return f.idx(v); case 'd1': return F.num(v, 1);""", tag='pol-rp-d1')
rep("""c.t === 'idx' ? 'num2'""", """c.t === 'idx' || c.t === 'd1' ? 'num2'""", tag='pol-rp-d1x')
for a in ('EC', 'EN', 'NE'):
    rep("""return r.attr.%s; }, t: 'idx' }""" % a, """return r.attr.%s; }, t: 'd1' }""" % a, tag='pol-rp-attr-' + a)
rep("""{ t: 'Bridge ' + IM.prev + ' → ' + IM.asof,""", """{ t: 'Bridge ' + f.d(IM.prev) + ' → ' + f.d(IM.asof),""", tag='pol-rp-bridge')
rep("""{ l: 'Source', k: function (r) { return r.type + ' ' + r.ref; } }""", """{ l: 'Source', k: function (r) { return P.hum(r.type, 'Source') + ' ' + r.ref; } }""", tag='pol-rp-src')
rep("""return { label: s, cls: P.SRC_CLS[s] || 'c7', step: true,""", """return { label: P.hum(s, 'Source'), cls: P.SRC_CLS[s] || 'c7', step: true,""", tag='pol-rp-leg')
rep("""return { label: k, cls: 'c' + (i + 1),""", """return { label: IM.ms[k].label || k, cls: 'c' + (i + 1),""", tag='pol-rp-ms')
rep("""{ t: 'Standby & recovery', cols: [{ l: 'Item', k: 'id' }, { l: 'Contract', k: 'contract' }, { l: 'Ref', k: 'ref' }, { l: 'Days', k: 'days', t: 'int' }, { l: 'USD M', k: 'usd', t: 'M' }, { l: 'Recover from', k: 'recover' }, { l: 'In EAC?', k: 'in_eac' }], rows: IM.standby, html: P.htable(""",
    """{ t: 'Standby & knock-on', cols: [{ l: 'Item', k: 'id' }, { l: 'Contract', k: 'contract' }, { l: 'Ref', k: 'ref' }, { l: 'Milestone', k: 'milestone' }, { l: 'Days', k: 'days', t: 'int' }, { l: 'USD M', k: 'usd', t: 'M' }, { l: 'Recover from', k: 'recover' }, { l: 'In EAC?', k: 'in_eac' }], rows: IM.standby },
      { t: 'Recovery & acceleration', html: P.htable(""", tag='pol-rp-split')
rep("""r: 'INITIAL txn' }""", """r: 'Initial transaction' }""", tag='pol-rp-c1')
rep("""r: 'DRAWDOWN txns ≤ cut-off' }""", """r: 'Drawdown transactions ≤ cut-off' }""", tag='pol-rp-c2')
rep("""r: 'RETURN txns' }""", """r: 'Return transactions' }""", tag='pol-rp-c3')

# ---------------------------------------------------------------- gates on the result
api1 = [ln for ln in s.split('\n') if 'API_URL' in ln][:1]
assert api0 == api1, 'API_URL line changed'
open(dst, 'w', encoding='utf-8').write(s)
print('patched', len(DONE), 'edits ->', dst, len(s.encode('utf-8')), 'bytes')
