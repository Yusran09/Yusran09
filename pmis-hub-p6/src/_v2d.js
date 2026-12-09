  /* ---------------------------------------------------------------- Progress: one long S-curve
     Top panel: cumulative planned (PMB, dashed stone), actual (ink over a soft area) and forecast (dotted copper).
     Bottom panel: the weekly planned increment (soft stone, behind) with the earned increment stacked by phase in front,
     forecast increments after the data date. One shared time axis and two panels – never two y-scales on one plot. */
  var PH_ORDER = ['E', 'P', 'C', 'I', 'K', 'D'];
  var SC = { range: SS.get('v2-sc-range') || 'all', ok: false, model: null, el: null };
  if (['all', '12m', '6m'].indexOf(SC.range) < 0) SC.range = 'all';
  V2.sc = SC;                                                      // read-only view for diagnostics

  function scFilter() {
    var q = (H.route ? H.route().q : {}) || {}, sc = H.scope;
    var b = function (e) { return e ? String(e).split(',').filter(Boolean) : null; };
    return { contract: !sc || sc === 'ALL' ? null : [sc], phase: b(q.phase), facility: b(q.fac), area: b(q.area), disc: b(q.disc), subcon: b(q.sub) };
  }
  function scPhases(eng, g) {
    var P = eng.P;
    if (!P || !P.d || !P.d.wpL) return null;
    var present = {};
    P.d.wpL.forEach(function (wp) { if (eng.okwp(wp, g)) present[wp.phase_code] = 1; });
    var codes = Object.keys(present).sort(function (a, b) {
      var ia = PH_ORDER.indexOf(a), ib = PH_ORDER.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (a < b ? -1 : 1);
    });
    if (!codes.length || codes.length > 8) return null;
    var names = {}, extra = 0;
    (P.d.phase || []).forEach(function (p) { names[p.phase_code] = p.phase_name; });
    var list = codes.map(function (c) {
      var r = eng.compute(Object.assign({}, g, { phase: [c] })), k = PH_ORDER.indexOf(c);
      return { code: c, name: names[c] || c, cat: k >= 0 ? k + 1 : Math.min(8, 7 + extra++), bac: r.bac, cum: r.cumEv };   // colour follows the phase, never its rank
    });
    var bac = 0;
    list.forEach(function (p) { bac += p.bac || 0; });
    return { list: list, bac: bac };
  }
  function scModel(o) {
    var wks = o.weeks, n = wks.length, ddT = dms(o.dataDate), iDD = -1, i;
    for (i = 0; i < n; i++) if (dms(wks[i]) <= ddT) iDD = i;
    var plan = o.plan, act = o.actual, fc = o.forecast;
    var m = { weeks: wks, n: n, iDD: iDD, dd: o.dataDate, plan: plan, act: act, fc: fc, wPlan: [], wAct: [], wFc: [], ph: null };
    for (i = 0; i < n; i++) {
      m.wPlan.push(((plan[i] || 0) - (i ? plan[i - 1] || 0 : 0)) * 100);
      m.wAct.push(act[i] == null || i > iDD ? null : ((act[i] || 0) - (i ? act[i - 1] || 0 : 0)) * 100);
      m.wFc.push(i > iDD && fc[i] != null && fc[i - 1] != null ? (fc[i] - fc[i - 1]) * 100 : null);
    }
    try {                                                          // earned increment by phase; one 'Earned' series if the parts do not add up
      var mod = H.modules && H.modules.progress, eng = mod && mod.engine;
      if (eng && eng.P && iDD >= 0 && act[iDD] != null) {
        var t0 = window.performance ? performance.now() : 0, ph = scPhases(eng, scFilter());
        if (ph && ph.bac > 0) {
          var sum = 0;
          ph.list.forEach(function (p) { sum += p.cum[iDD] || 0; });
          if (Math.abs(sum / ph.bac - act[iDD]) < 1e-6) {
            ph.list.forEach(function (p) {
              p.w = [];
              for (var k = 0; k < n; k++) p.w.push(k > iDD || p.cum[k] == null ? null : ((p.cum[k] || 0) - (k ? p.cum[k - 1] || 0 : 0)) / ph.bac * 100);
            });
            m.ph = ph.list;
            m.phL = ph.list.filter(function (p) { return (p.cum[iDD] || 0) > 0; });   // legend and table: phases with progress to date
          }
        }
        if (window.performance) V2.scMs = Math.round(performance.now() - t0);
      }
    } catch (err) { m.ph = null; if (H.errors) H.errors.push(err); }
    return m;
  }
  function scBlocks(m, i0, i1, mb) {
    var out = [], cur = null;
    for (var i = i0; i <= i1; i++) {
      var k = Math.floor((i - (m.iDD + 1)) / mb);                  // blocks close on the data-date week
      if (!cur || cur.k !== k) { cur = { k: k, a: i, b: i, plan: 0, act: null, fc: null, ph: {} }; out.push(cur); }
      cur.b = i;
      cur.plan += m.wPlan[i] || 0;
      if (m.wAct[i] != null) cur.act = (cur.act || 0) + m.wAct[i];
      if (m.wFc[i] != null) cur.fc = (cur.fc || 0) + m.wFc[i];
      if (m.ph) for (var j = 0; j < m.ph.length; j++) { var v = m.ph[j].w[i]; if (v != null) cur.ph[m.ph[j].code] = (cur.ph[m.ph[j].code] || 0) + v; }
    }
    return out;
  }
  function niceStep(v) {
    if (!(v > 0)) return 1;
    var e = Math.pow(10, Math.floor(Math.log10(v))), q = v / e;
    return (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * e;
  }
  function scTip(m, b) {
    var k = b.b, wks = m.weeks, one = b.a === b.b;
    var h = head(one ? 'Week ending ' + F.date(wks[k]) : 'Weeks ending ' + F.date(wks[b.a]) + ' – ' + F.date(wks[k])) +
      '<div class="v2-tip-sec">Cumulative</div>' + trow('k-pv', 'Planned', F.pct(m.plan[k]), 'dash');
    if (k <= m.iDD && m.act[k] != null) h += trow('k-actual', 'Actual', F.pct(m.act[k])) + trow('k-baseline', 'Variance', pp((m.act[k] - m.plan[k]) * 100, 1));
    else if (m.fc[k] != null) h += trow('k-fcdot', 'Forecast', F.pct(m.fc[k]));
    h += '<div class="v2-tip-sec">' + (one ? 'In the week' : 'In these ' + (b.b - b.a + 1) + ' weeks') + ' · pp</div>' + trow('k-pvsoft', 'Planned', F.num(b.plan, 2));
    if (b.act != null) {
      if (m.ph) m.ph.forEach(function (p) { var v = b.ph[p.code]; if (v && Math.abs(v) >= 0.005) h += trow('k-ph-' + p.cat, p.name, F.num(v, 2)); });
      h += trow('k-earn', 'Earned', F.num(b.act, 2));
    } else if (b.fc != null) h += trow('k-fcsoft', 'Forecast', F.num(b.fc, 2));
    return h;
  }
  /* left-axis step for the columns: four intervals that share the right axis' 0 / 25 / 50 / 75 / 100 % gridlines,
     chosen so the tallest column reaches about 80 % of the plot (as an auto-scaled primary axis would) – the
     cumulative lines on the secondary axis then run through the columns instead of above them */
  function colStep(vmax) {
    var best = null, e0 = Math.floor(Math.log10(vmax / 3.2)) - 1;
    for (var e = e0; e <= e0 + 2; e++) [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8].forEach(function (q) {
      var s = q * Math.pow(10, e), r = vmax / (4 * s);
      if (r > 0.94) return;
      var d = Math.abs(r - 0.8);
      if (!best || d < best[1]) best = [s, d];
    });
    return best ? best[0] : niceStep(vmax / 2);
  }
  function stepDp(step) {
    for (var d = 0; d < 4; d++) {
      var ok = true;
      for (var k = 1; k <= 4; k++) { var v = k * step * Math.pow(10, d); if (Math.abs(v - Math.round(v)) > 1e-6) ok = false; }
      if (ok) return d;
    }
    return 3;
  }
  function scSvg(m, W) {
    var n = m.n, iDD = m.iDD, i0 = 0, i1 = n - 1, i;
    if (SC.range !== 'all' && iDD >= 0) {
      var back = SC.range === '6m' ? 19 : 39, fwd = SC.range === '6m' ? 6 : 12, span = back + fwd + 1;
      i0 = Math.max(0, iDD - back); i1 = Math.min(n - 1, i0 + span - 1); i0 = Math.max(0, i1 - span + 1);
    }
    var narrow = W < 520, cnt = i1 - i0 + 1, L = narrow ? 50 : 60, Rm = narrow ? 56 : 60, pw = Math.max(80, W - L - Rm);
    var plotH = Math.round(clamp(W * 0.36, 240, 420)), yP0 = 46, yP1 = yP0 + plotH, h = yP1 + 30;
    var pitch = pw / cnt, mb = pitch >= 6.5 ? 1 : Math.ceil(6.5 / pitch);
    var xi = function (k) { return L + (k - i0 + 0.5) * pitch; };
    var blocks = scBlocks(m, i0, i1, mb), vmax = 0, vmin = 0;
    blocks.forEach(function (b) {
      vmax = Math.max(vmax, b.plan, b.fc || 0);
      if (b.act == null) return;
      if (m.ph) {
        var pos = 0, neg = 0;
        m.ph.forEach(function (p) { var v = b.ph[p.code] || 0; if (v > 0) pos += v; else neg += v; });
        vmax = Math.max(vmax, pos); vmin = Math.min(vmin, neg);
      } else { vmax = Math.max(vmax, b.act); vmin = Math.min(vmin, b.act); }
    });
    if (vmax <= 0) vmax = 1;
    // two axes, one set of gridlines: left = columns (pp), right = cumulative (%); negative columns get one or two intervals below zero
    var step = colStep(vmax), sdp = stepDp(step), nNeg = vmin < 0 ? Math.min(2, Math.ceil(-vmin / step - 1e-9)) : 0;
    if (vmin < -2 * step) vmin = -2 * step;
    var iv = plotH / (4 + nNeg), y0 = yP1 - nNeg * iv;
    var yb = function (v) { return y0 - clamp(v, vmin, 4 * step) / step * iv; };
    var yr = function (v) { return y0 - clamp(v, 0, 1.02) * 4 * iv; };
    var s = '', k;
    for (k = -nNeg; k <= 4; k++) {
      var gy = px(y0 - k * iv);
      if (k !== 0) s += '<line class="grid" x1="' + L + '" x2="' + px(L + pw) + '" y1="' + gy + '" y2="' + gy + '"/>';
      s += txt(L - 8, y0 - k * iv + 4, k ? F.num(k * step, sdp) : '0', 'v2-axl', 'end');
      if (k >= 0) s += txt(L + pw + 8, y0 - k * iv + 4, (k * 25) + '%', 'v2-axr', 'start');
    }
    // axis titles along the outer edges, each with a mini key of its marks
    var cy = (yP0 + yP1) / 2;
    var axTitle = function (x, rot, label, key) {
      var w = label.length * 5.9, x0 = -w / 2 + 8;
      return '<g class="v2-axt" transform="translate(' + px(x) + ' ' + px(cy) + ') rotate(' + rot + ')">' + key(x0 - 16) + txt(x0, 4, label, '', 'start') + '</g>';
    };
    s += axTitle(narrow ? 10 : 12, -90, (mb === 1 ? 'Weekly progress' : 'Progress per ' + mb + ' weeks') + ' · pp', function (x) {
      return '<rect class="v2-axk-c1" x="' + px(x) + '" y="-3" width="4.5" height="8" rx="1"/><rect class="v2-axk-c2" x="' + px(x + 6) + '" y="-6" width="4.5" height="11" rx="1"/>';
    });
    s += axTitle(W - (narrow ? 9 : 12), 90, 'Cumulative progress · %', function (x) { return '<path class="v2-axk-ln" d="M' + px(x) + ' 0H' + px(x + 11) + '"/>'; });
    // hover bands (behind everything)
    blocks.forEach(function (b, j) {
      s += '<rect class="v2-hot" data-i="' + j + '" x="' + px(L + (b.a - i0) * pitch) + '" y="' + (yP0 - 6) + '" width="' + px((b.b - b.a + 1) * pitch) + '" height="' + (yP1 - yP0 + 6) + '"/>';
    });
    // columns (left axis): planned behind, earned by phase (or forecast) in front
    s += '<g class="v2-cols">';
    blocks.forEach(function (b, j) {
      var x0 = L + (b.a - i0) * pitch, bwF = (b.b - b.a + 1) * pitch, cx = x0 + bwF / 2;
      var wp = Math.max(1.5, bwF * 0.8), we = Math.max(1.2, bwF * 0.46), r = Math.min(2, we / 2), g = '';
      if (Math.abs(b.plan) > 1e-9) g += '<path class="v2-col-plan" d="' + vbar(cx - wp / 2, y0, wp, yb(b.plan), Math.min(2, wp / 2)) + '"/>';
      if (b.act != null) {
        if (m.ph) {
          var up = 0, dn = 0, segs = [], gap = we >= 4 ? 1 : 0;
          m.ph.forEach(function (p) {
            var val = b.ph[p.code];
            if (!val) return;
            var base = val > 0 ? up : dn, end = base + val;
            if (val > 0) up = end; else dn = end;
            segs.push([p.cat, base, end, val > 0]);
          });
          var topPos = -1, topNeg = -1;
          segs.forEach(function (sg, q) { if (sg[3]) topPos = q; else topNeg = q; });
          segs.forEach(function (sg, q) {
            var ya = yb(sg[1]), yz = yb(sg[2]);
            if (Math.abs(yz - ya) < 0.3) return;
            if (q === topPos || q === topNeg) { g += '<path class="v2-ph-' + sg[0] + '" d="' + vbar(cx - we / 2, ya, we, yz, r) + '"/>'; return; }
            if (Math.abs(yz - ya) > gap + 0.6) yz += sg[3] ? gap : -gap;   // a hairline surface gap between stacked phases
            g += '<rect class="v2-ph-' + sg[0] + '" x="' + px(cx - we / 2) + '" y="' + px(Math.min(ya, yz)) + '" width="' + px(we) + '" height="' + px(Math.abs(yz - ya)) + '"/>';
          });
        } else g += '<path class="v2-col-earn" d="' + vbar(cx - we / 2, y0, we, yb(b.act), r) + '"/>';
      } else if (b.fc != null && Math.abs(b.fc) > 1e-9) g += '<path class="v2-col-fc" d="' + vbar(cx - we / 2, y0, we, yb(b.fc), r) + '"/>';
      if (g) s += '<g data-i="' + j + '">' + g + '</g>';
    });
    s += '</g><line class="v2-zero" x1="' + L + '" x2="' + px(L + pw) + '" y1="' + px(y0) + '" y2="' + px(y0) + '"/>';
    // cumulative lines (right axis) over the columns, each on a surface halo so it reads where it crosses them
    var line = function (fn, a, z) {
      var d = '', pen = false;
      for (var q = a; q <= z; q++) {
        var val = fn(q);
        if (val == null || !isFinite(val)) { pen = false; continue; }
        d += (pen ? 'L' : 'M') + px(xi(q)) + ' ' + px(yr(val)); pen = true;
      }
      return d;
    };
    var aEnd = Math.min(i1, iDD), aStart = -1;
    for (i = i0; i <= aEnd; i++) if (m.act[i] != null) { aStart = i; break; }
    var dPlan = line(function (q) { return m.plan[q]; }, i0, i1);
    var dFc = iDD >= i0 && iDD < i1 ? line(function (q) { return q >= iDD ? m.fc[q] : null; }, iDD, i1) : '';
    var dAct = aStart >= 0 ? line(function (q) { return m.act[q]; }, aStart, aEnd) : '';
    s += '<g class="v2-lines">';
    [dPlan, dFc, dAct].forEach(function (d) { if (d) s += '<path class="v2-halo" d="' + d + '"/>'; });
    if (dPlan) s += '<path class="v2-ln-plan" d="' + dPlan + '"/>';
    if (dFc) s += '<path class="v2-ln-fc" d="' + dFc + '"/>';
    if (dAct) s += '<path class="v2-ln-act" d="' + dAct + '"/>';
    s += '</g>';
    // completion markers: plan reaches 100 % (hollow stone), forecast reaches 100 % (copper)
    var kP = -1, kF = -1;
    for (i = 0; i < n; i++) if (m.plan[i] != null && m.plan[i] >= 0.9999) { kP = i; break; }
    for (i = Math.max(0, iDD); i < n; i++) if (m.fc[i] != null && m.fc[i] >= 0.9999) { kF = i; break; }
    if (kP >= i0 && kP <= i1) s += '<circle class="v2-sdot-plan" cx="' + px(xi(kP)) + '" cy="' + px(yr(1)) + '" r="3.5"/>';
    // data date: one line through the plot, the read-out in a chip above it
    var aV = iDD >= 0 ? m.act[iDD] : null, pV = iDD >= 0 ? m.plan[iDD] : null, chip = null;
    if (iDD >= i0 && iDD <= i1) {
      var xD = xi(iDD);
      s += '<line class="v2-dd" x1="' + px(xD) + '" x2="' + px(xD) + '" y1="' + (yP0 - 14) + '" y2="' + yP1 + '"/>';
      if (fin(pV)) s += '<circle class="v2-sdot-plan" cx="' + px(xD) + '" cy="' + px(yr(pV)) + '" r="3.5"/>';
      if (fin(aV)) s += '<circle class="v2-sdot" cx="' + px(xD) + '" cy="' + px(yr(aV)) + '" r="5"/>';
      var ct = W < 560 ? F.date(m.dd) + (fin(aV) ? ' · ' + F.pct(aV) : '') + (fin(aV) && fin(pV) ? ' · ' + pp((aV - pV) * 100, 1) : '')
        : 'Data date ' + F.date(m.dd) + (fin(aV) ? '  ·  Actual ' + F.pct(aV) : '') + (fin(aV) && fin(pV) ? '  ·  ' + pp((aV - pV) * 100, 1) + ' vs plan' : '');
      var cw = Math.round(ct.length * 6.3 + 22), cxs = clamp(xD - cw / 2, L - 4, L + pw - cw + 4);
      chip = [cxs, cxs + cw];
      s += '<g class="v2-dd-chip"><rect x="' + px(cxs) + '" y="6" width="' + cw + '" height="22" rx="11"/>' + txt(cxs + cw / 2, 21, ct, '', 'middle') + '</g>';
    }
    if (kF >= i0 && kF <= i1) {                                    // forecast completion: a second chip on the same row, with a leader to its marker
      var xF = xi(kF), lag = kP >= 0 ? kF - kP : null;
      var texts = [(W < 560 ? '100% · ' : 'Forecast 100% · ') + F.date(m.weeks[kF]) + (lag != null && W >= 560 ? '  ·  ' + sgn(lag, 0) + ' wk vs plan' : ''), '100% · ' + F.date(m.weeks[kF])];
      s += '<circle class="v2-sdot-fc" cx="' + px(xF) + '" cy="' + px(yr(1)) + '" r="4"/>';
      for (var ti = 0; ti < texts.length; ti++) {
        var fw = Math.round(texts[ti].length * 6.3 + 22), fx = clamp(xF - fw / 2, L - 4, L + pw - fw + 4);
        if (chip && fx < chip[1] + 8 && fx + fw > chip[0] - 8) fx = chip[1] + 8;              // move clear of the data-date chip
        if (fx + fw > L + pw + 4 || (chip && fx < chip[1] + 8 && fx + fw > chip[0] - 8)) continue;
        var lead = xF >= fx + 10 && xF <= fx + fw - 10 ? 'M' + px(xF) + ' ' + (yP0 - 5) + 'V28'
          : 'M' + px(xF) + ' ' + (yP0 - 5) + 'V35H' + px(xF < fx ? fx + 12 : fx + fw - 12) + 'V28';
        s += '<path class="v2-fc-lead" d="' + lead + '"/>' +
          '<g class="v2-fc-chip"><rect x="' + px(fx) + '" y="6" width="' + fw + '" height="22" rx="11"/>' + txt(fx + fw / 2, 21, texts[ti], '', 'middle') + '</g>';
        break;
      }
    }
    // time axis (months) under the plot
    var T0 = dms(m.weeks[i0]), T1 = dms(m.weeks[i1]), WK = 7 * 864e5;
    var xt = function (tt) { return L + ((tt - T0) / WK + 0.5) * pitch; };
    var months = (T1 - T0) / (30.44 * 864e5) + 0.5, stepM = [1, 2, 3, 6, 12, 24].filter(function (q) { return pw / (months / q) >= 72; })[0] || 24;
    var d0 = new Date(T0 - 3.5 * 864e5), yy = d0.getUTCFullYear(), mm = Math.ceil(d0.getUTCMonth() / stepM) * stepM;
    if (mm >= 12) { yy += Math.floor(mm / 12); mm %= 12; }
    for (var guard = 0; guard < 240; guard++) {
      var t = Date.UTC(yy, mm, 1);
      if (t > T1 + 3.5 * 864e5) break;
      if (t >= T0 - 3.5 * 864e5) {
        var tx = px(xt(t));
        s += '<line class="grid" x1="' + tx + '" x2="' + tx + '" y1="' + yP1 + '" y2="' + (yP1 + 5) + '"/>' +
          txt(tx, yP1 + 19, stepM >= 12 ? String(yy) : MON[mm] + ' ' + String(yy).slice(2), '', 'middle');
      }
      mm += stepM;
      if (mm >= 12) { yy += Math.floor(mm / 12); mm %= 12; }
    }
    s += '<line class="axis" x1="' + L + '" x2="' + px(L + pw) + '" y1="' + yP1 + '" y2="' + yP1 + '"/>';
    var targets = blocks.map(function (b) {
      var q = b.b, val = q <= iDD && m.act[q] != null ? m.act[q] : m.fc[q] != null ? m.fc[q] : m.plan[q];
      return { x: L + ((b.a + b.b + 1) / 2 - i0) * pitch, y: yr(val || 0), html: scTip(m, b) };
    });
    var sum = (iDD >= 0 && fin(aV) && fin(pV) ? 'At data date ' + F.date(m.dd) + ': actual ' + F.pct(aV) + ' against planned ' + F.pct(pV) + ' (' + pp((aV - pV) * 100, 1) + '). ' : '') +
      (iDD >= 0 && fin(m.wAct[iDD]) ? 'In the data-date week ' + F.num(m.wAct[iDD], 2) + ' pp earned against ' + F.num(m.wPlan[iDD], 2) + ' pp planned. ' : '') +
      (kF >= 0 ? 'Forecast reaches 100% in the week ending ' + F.date(m.weeks[kF]) + (kP >= 0 ? ', ' + sgn(kF - kP, 0) + ' weeks against the plan' : '') + '. ' : '') +
      'Columns on the left axis (pp), cumulative lines on the right axis (%).';
    V2.scAxis = { step: step, top: 4 * step, peak: Math.round(vmax / (4 * step) * 100) / 100, neg: nNeg, plotH: plotH };
    return { h: h, svg: s, targets: targets, mode: 'x', cross: [yP0 - 6, yP1], summary: sum };
  }
  function scRender(el, m) {
    var legend = [{ key: 'k-pv', label: 'Planned (PMB)', dash: 1 }, { key: 'k-actual', label: 'Actual' }, { key: 'k-fcdot', label: 'Forecast' },
      { key: 'k-pvsoft', label: 'Planned increment', box: 1 }]
      .concat(m.ph ? m.phL.map(function (p) { return { key: 'k-ph-' + p.cat, label: p.name, box: 1 }; }) : [{ key: 'k-earn', label: 'Earned increment', box: 1 }])
      .concat([{ key: 'k-fcsoft', label: 'Forecast increment', box: 1 }]);
    var cols = ['Week ending', 'Planned %', 'Actual %', 'Forecast %', 'Planned pp', 'Earned pp'].concat(m.ph ? m.phL.map(function (p) { return p.name + ' pp'; }) : []);
    var rows = m.weeks.map(function (w, i) {
      var r = [F.date(w), F.pct(m.plan[i]), i <= m.iDD && m.act[i] != null ? F.pct(m.act[i]) : '–', i >= m.iDD && m.fc[i] != null ? F.pct(m.fc[i]) : '–',
        F.num(m.wPlan[i], 2), m.wAct[i] != null ? F.num(m.wAct[i], 2) : m.wFc[i] != null ? F.num(m.wFc[i], 2) + ' (forecast)' : '–'];
      if (m.ph) m.phL.forEach(function (p) { r.push(p.w[i] != null ? F.num(p.w[i], 2) : '–'); });
      return r;
    });
    var fr = A.charts.frame(el, {
      title: 'Progress S-curve – cumulative and weekly',
      legend: legend, minWidth: 320,
      table: { cols: cols, rows: rows },
      note: 'Columns, left axis (pp): planned increment behind, earned increment in front' + (m.ph ? ' stacked by phase' : '') + ', forecast increment after the data date. ' +
        'Lines, right axis (%): cumulative planned, actual and forecast. Forecast = plan shifted by the schedule lag from the data date and re-scaled to 100 %.'
    }, function (W) { return scSvg(m, W); });
    var lis = $$('.ch-legend li', el);
    if (lis[2]) lis[2].insertAdjacentHTML('afterend', '<li class="v2-lg-sep" aria-hidden="true"></li>');
    el.classList.add('v2-scc');
    return fr;
  }
  function scCard(el) {
    var card = el.closest('.ui-card');
    if (!card) return;
    card.classList.remove('s-7'); card.classList.add('s-12', 'v2-sc');
    var h2 = $('#pgS-h', card), hd = $('.ui-card__hd', card), p = hd && $('p', hd);
    if (h2) h2.textContent = 'Progress S-curve';
    if (p) p.textContent = 'Cumulative planned, actual and forecast (lines, right axis) over weekly progress by phase (columns, left axis)';
    if (hd && !$('.v2-sc-range', hd)) {
      hd.classList.add('v2-sc-hd');
      var seg = doc.createElement('div');
      seg.className = 'ui-seg v2-sc-range';
      seg.setAttribute('role', 'group');
      seg.setAttribute('aria-label', 'Time range of the S-curve');
      seg.innerHTML = [['all', 'Full project'], ['12m', '12 months'], ['6m', '6 months']].map(function (r) {
        return '<button type="button" data-r="' + r[0] + '" aria-pressed="' + (SC.range === r[0]) + '">' + r[1] + '</button>';
      }).join('');
      seg.addEventListener('click', function (e) {
        var b = e.target.closest ? e.target.closest('button[data-r]') : null;
        if (!b) return;
        var r = b.getAttribute('data-r');
        if (r === SC.range) return;
        SC.range = r; SS.set('v2-sc-range', r);
        $$('button', seg).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        if (SC.model && SC.el && SC.el.isConnected) scRender(SC.el, SC.model);
      });
      hd.appendChild(seg);
    }
    var w = $('#pgW'), wc = w && w.closest('.ui-card');
    if (wc) wc.classList.add('v2-gone');
  }
  function scInstall() {
    if (!A.charts || !A.charts.sCurve || A.charts.sCurve._v2) return;
    var s0 = A.charts.sCurve, b0 = A.charts.bar;
    A.charts.sCurve = function (el, o) {
      SC.ok = false;
      if (el && el.id === 'pgS' && o && o.weeks && o.weeks.length > 1 && A.charts.frame) {
        try {
          var m = scModel(o), fr = scRender(el, m);
          SC.model = m; SC.el = el; SC.ok = true;
          scCard(el);
          return fr;
        } catch (err) { if (H.errors) H.errors.push(err); }
      }
      return s0.apply(this, arguments);
    };
    A.charts.sCurve._v2 = true;
    if (b0) A.charts.bar = function (el) {
      if (el && el.id === 'pgW' && SC.ok) {                         // weekly progress now lives in the combined S-curve
        var c = el.closest('.ui-card');
        if (c) c.classList.add('v2-gone');
        return { redraw: function () {}, el: el };
      }
      return b0.apply(this, arguments);
    };
  }
  function progressReady(main) {
    var s = $('#pgS', main);
    if (!s) return;
    if (SC.ok || $('.ui-state', s)) {
      var w = $('#pgW', main), wc = w && w.closest('.ui-card'), sc = s.closest('.ui-card');
      if (wc) wc.classList.add('v2-gone');
      if (sc) { sc.classList.remove('s-7'); sc.classList.add('s-12'); }
    }
  }

