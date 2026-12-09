  /* ---------------------------------------------------------------- Executive KPI micro-charts
     Each tile gets the small diagram that fits what the KPI is – weekly columns, a trend line against its reference, diverging
     bars, a bullet, paired bars, a donut with a drawdown check, milestone timelines, a zone meter, a stacked bar, lollipops,
     a gauge. Ink / stone / copper only, status tints for zones. Every mark has its own tooltip; the tile keeps its definition tip. */
  var MH = 46;                                                     // one height for every tile so a row lines up
  var MC = {};
  function px(v) { return Math.round(v * 10) / 10; }
  function vbar(x, y0, w, y1, r) {                                 // column from the baseline y0 to the data end y1, rounded at the data end
    var h = Math.abs(y1 - y0);
    if (h < 0.4 || w <= 0) return '';
    r = Math.min(r == null ? 2 : r, w / 2, h);
    var s = y1 < y0 ? 1 : -1;
    return 'M' + px(x) + ' ' + px(y0) + 'V' + px(y1 + s * r) + 'Q' + px(x) + ' ' + px(y1) + ' ' + px(x + r) + ' ' + px(y1) +
      'H' + px(x + w - r) + 'Q' + px(x + w) + ' ' + px(y1) + ' ' + px(x + w) + ' ' + px(y1 + s * r) + 'V' + px(y0) + 'Z';
  }
  function hbar(x0, y, h, x1, r) {                                 // bar from the baseline x0 to the data end x1, rounded at the data end
    var w = Math.abs(x1 - x0);
    if (w < 0.4 || h <= 0) return '';
    r = Math.min(r == null ? 2 : r, h / 2, w);
    var s = x1 > x0 ? 1 : -1;
    return 'M' + px(x0) + ' ' + px(y) + 'H' + px(x1 - s * r) + 'Q' + px(x1) + ' ' + px(y) + ' ' + px(x1) + ' ' + px(y + r) +
      'V' + px(y + h - r) + 'Q' + px(x1) + ' ' + px(y + h) + ' ' + px(x1 - s * r) + ' ' + px(y + h) + 'H' + px(x0) + 'Z';
  }
  function txt(x, y, s, cls, anchor) {
    return '<text x="' + px(x) + '" y="' + px(y) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') + (cls ? ' class="' + cls + '"' : '') + '>' + esc(s) + '</text>';
  }
  function hit(x, y, w, h) { return '<rect class="hit" x="' + px(x) + '" y="' + px(y) + '" width="' + px(Math.max(1, w)) + '" height="' + px(Math.max(1, h)) + '"/>'; }
  function lastN(arr, n) { return (arr || []).filter(function (r) { return r && fin(r[1]); }).slice(-n); }
  function wk(d) { return 'Week ending ' + F.date(d); }
  function dl(i) { return ' style="--d:' + Math.round(i) + '"'; }
  function head(s) { return '<b>' + esc(s) + '</b>'; }
  function sgn(v, dp) { return F.signed(v, function (x) { return F.num(x, dp); }); }

  /* Physical progress – weekly earned columns with the planned increment as a stone tick */
  MC.prog = function (f, W) {
    var a = lastN(f.series['K-SCH-02'], 13), pm = {};
    (f.series['K-SCH-01'] || []).forEach(function (r) { pm[r[0]] = r[1]; });
    if (a.length < 3) return null;
    var rows = [];
    for (var i = 1; i < a.length; i++) {
      var p0 = pm[a[i - 1][0]], p1 = pm[a[i][0]];
      rows.push({ d: a[i][0], v: (a[i][1] - a[i - 1][1]) * 100, p: fin(p0) && fin(p1) ? (p1 - p0) * 100 : null });
    }
    var hi = 0, lo = 0;
    rows.forEach(function (r) { hi = Math.max(hi, r.v, r.p || 0); lo = Math.min(lo, r.v, r.p || 0); });
    if (hi - lo < 1e-9) hi = 1;
    var top = 5, bot = MH - 3, y = function (v) { return top + (hi - v) / (hi - lo) * (bot - top); };
    var n = rows.length, slot = W / n, bw = clamp(slot * 0.56, 3, 14), y0 = y(0), s = '', tips = [];
    rows.forEach(function (r, i) {
      var x = i * slot + (slot - bw) / 2;
      s += '<g data-i="' + i + '">' + hit(i * slot, 0, slot, MH) +
        '<path class="mk-ink ' + (r.v >= 0 ? 'gr-y' : 'gr-yd') + '"' + dl(i * 26) + ' d="' + vbar(x, y0, bw, y(r.v), 2) + '"/>' +
        (r.p != null ? '<g class="gr-f"' + dl(i * 26 + 240) + '><path class="ln-surf" d="M' + px(x + 0.5) + ' ' + px(y(r.p)) + 'H' + px(x + bw - 0.5) + '"/><path class="ln-stone" d="M' + px(x + 0.5) + ' ' + px(y(r.p)) + 'H' + px(x + bw - 0.5) + '"/></g>' : '') + '</g>';
      tips.push(head(wk(r.d)) + trow('k-actual', 'Earned', pp(r.v, 2)) + (r.p != null ? trow('k-pv', 'Planned', pp(r.p, 2)) : ''));
    });
    s += '<path class="ln-base" d="M0 ' + px(y0) + 'H' + W + '"/>';
    var L = rows[n - 1];
    return { svg: s, tips: tips, aria: 'Weekly earned progress, last ' + n + ' weeks; latest week ' + pp(L.v, 2) + (L.p != null ? ' against ' + pp(L.p, 2) + ' planned' : '') + '.' };
  };

  /* SPI – trend line against the 1.00 reference */
  MC.spi = function (f, W) {
    var s0 = lastN(f.series['K-SCH-04'], 12);
    if (s0.length < 2) return null;
    var vals = s0.map(function (r) { return r[1]; });
    var lo = Math.min.apply(null, vals.concat([0.95])) - 0.012, hi = Math.max.apply(null, vals.concat([1])) + 0.012;
    var RW = 28, pw = W - RW, top = 6, bot = MH - 6, n = s0.length;
    var y = function (v) { return top + (hi - v) / (hi - lo) * (bot - top); };
    var x = function (i) { return 4 + i * (pw - 8) / (n - 1); };
    var d = s0.map(function (r, i) { return (i ? 'L' : 'M') + px(x(i)) + ' ' + px(y(r[1])); }).join('');
    var s = '<path class="ln-ref" d="M0 ' + px(y(1)) + 'H' + px(pw) + '"/>' + txt(W, y(1) + 3.5, '1.00', '', 'end') +
      '<path class="ln-ink gr-l" pathLength="1" d="' + d + '"/>', tips = [], slot = (pw - 8) / Math.max(1, n - 1);
    s0.forEach(function (r, i) {
      s += '<g data-i="' + i + '">' + hit(x(i) - slot / 2, 0, slot, MH) + '<circle class="pt dot-ring" cx="' + px(x(i)) + '" cy="' + px(y(r[1])) + '" r="3.5"/></g>';
      tips.push(head(wk(r[0])) + trow('k-actual', 'SPI', F.num(r[1], 3)));
    });
    s += '<circle class="dot-ring gr-f"' + dl(760) + ' cx="' + px(x(n - 1)) + '" cy="' + px(y(s0[n - 1][1])) + '" r="3.5"/>';
    return { svg: s, tips: tips, aria: 'SPI over the last ' + n + ' weeks, from ' + F.num(s0[0][1], 3) + ' to ' + F.num(s0[n - 1][1], 3) + '; reference line at 1.00.' };
  };

  /* CPI – bars diverging from 1.00: ink above (under budget), copper below (over budget) */
  MC.cpi = function (f, W) {
    var s0 = lastN(f.series['K-EVM-08'], 12);
    if (s0.length < 2) return null;
    var m = 0.02;
    s0.forEach(function (r) { m = Math.max(m, Math.abs(r[1] - 1)); });
    var RW = 28, pw = W - RW, mid = MH / 2, half = MH / 2 - 5, n = s0.length;
    var y = function (v) { return mid - (v - 1) / m * half; };
    var slot = pw / n, bw = clamp(slot * 0.56, 3, 14), s = '', tips = [];
    s0.forEach(function (r, i) {
      var x = i * slot + (slot - bw) / 2, up = r[1] >= 1;
      s += '<g data-i="' + i + '">' + hit(i * slot, 0, slot, MH) +
        '<path class="' + (up ? 'mk-ink gr-y' : 'mk-acc gr-yd') + '"' + dl(i * 26) + ' d="' + vbar(x, mid, bw, y(r[1]), 2) + '"/></g>';
      tips.push(head(wk(r[0])) + trow(up ? 'k-actual' : 'k-eac', 'CPI', F.num(r[1], 3)));
    });
    s += '<path class="ln-base" d="M0 ' + px(mid) + 'H' + px(pw) + '"/>' + txt(W, mid + 3.5, '1.00', '', 'end');
    var below = s0.filter(function (r) { return r[1] < 1; }).length;
    return { svg: s, tips: tips, aria: 'CPI over the last ' + n + ' weeks, latest ' + F.num(s0[n - 1][1], 3) + '; ' + below + ' of ' + n + ' weeks below 1.00.' };
  };

  /* EAC vs AFE – bullet: EAC bar from zero, AFE marker, dashed amber limit at AFE + 5 % */
  MC.eac = function (f, W) {
    var v = f.evm || {}, eac = v.eac, afe = v.afe;
    if (!fin(eac) || !fin(afe) || afe <= 0) return null;
    var max = Math.max(eac, afe * 1.05) * 1.03, x = function (t) { return 2 + t / max * (W - 4); };
    var ty = 22, th = 10, over = eac > afe, xa = x(afe), x5 = x(afe * 1.05), s = '';
    s += '<rect class="mk-track" x="2" y="' + ty + '" width="' + px(W - 4) + '" height="' + th + '" rx="' + (th / 2) + '"/>';
    s += '<g data-i="0">' + hit(2, ty - 3, x(eac) - 2, th + 6) + '<path class="mk-ink gr-x" d="' + hbar(2, ty, th, x(Math.min(eac, afe)), over ? 0 : 3) + '"/>' +
      (over ? '<path class="mk-acc gr-x"' + dl(460) + ' d="' + hbar(xa, ty, th, x(eac), 3) + '"/>' : '') + '</g>';
    s += '<g data-i="1">' + hit(xa - 6, ty - 10, 12, th + 18) + '<path class="ln-surf" d="M' + px(xa) + ' ' + (ty - 5) + 'V' + (ty + th + 5) + '"/><path class="ln-tick" d="M' + px(xa) + ' ' + (ty - 5) + 'V' + (ty + th + 5) + '"/></g>';
    s += '<g data-i="2">' + hit(x5 - 5, ty - 8, 10, th + 16) + '<path class="ln-ref" d="M' + px(x5) + ' ' + (ty - 4) + 'V' + (ty + th + 4) + '"/></g>';
    s += txt(xa > W - 16 ? W : xa, ty - 9, 'AFE', '', xa > W - 16 ? 'end' : 'middle');
    var pct = (eac - afe) / afe * 100;
    return {
      svg: s, aria: 'EAC ' + F.usd(eac) + ' against AFE ' + F.usd(afe) + ' (' + sgn(pct, 1) + '%); the amber limit is AFE + 5 %.',
      tips: [head('Estimate at completion') + trow(over ? 'k-eac' : 'k-actual', 'EAC', F.usd(eac)) + trow('k-baseline', 'vs AFE', sgn(pct, 1) + '%'),
        head('Authorised for expenditure') + trow('k-actual', 'AFE', F.usd(afe)),
        head('Amber limit') + trow('k-pv', 'AFE + 5 %', F.usd(afe * 1.05), 'dash')]
    };
  };

  /* VAC – paired bars from zero: BAC (stone) against EAC (ink, copper beyond BAC) */
  MC.vac = function (f, W) {
    var v = f.evm || {}, bac = v.bac, eac = v.eac;
    if (!fin(bac) || !fin(eac) || bac <= 0) return null;
    var LW = 30, max = Math.max(bac, eac) * 1.02, x = function (t) { return LW + t / max * (W - LW - 2); };
    var h = 8, y1 = 11, y2 = 28, over = eac > bac, s = '';
    s += txt(0, y1 + 7.5, 'BAC') + txt(0, y2 + 7.5, 'EAC');
    s += '<g data-i="0">' + hit(0, y1 - 4, W, h + 8) + '<path class="mk-stone gr-x" d="' + hbar(LW, y1, h, x(bac), 3) + '"/></g>';
    s += '<g data-i="1">' + hit(0, y2 - 4, W, h + 8) + '<path class="mk-ink gr-x"' + dl(140) + ' d="' + hbar(LW, y2, h, x(Math.min(eac, bac)), over ? 0 : 3) + '"/>' +
      (over ? '<path class="mk-acc gr-x"' + dl(520) + ' d="' + hbar(x(bac), y2, h, x(eac), 3) + '"/>' : '') + '</g>';
    s += '<path class="ln-ref" d="M' + px(x(bac)) + ' ' + (y1 - 3) + 'V' + (y2 + h + 3) + '"/>';
    var vac = bac - eac;
    return {
      svg: s, aria: 'Budget at completion ' + F.usd(bac) + ' against estimate at completion ' + F.usd(eac) + '; variance at completion ' + F.usd(vac) + '.',
      tips: [head('Budget at completion') + trow('k-pv', 'BAC', F.usd(bac)),
        head('Estimate at completion') + trow(over ? 'k-eac' : 'k-actual', 'EAC', F.usd(eac)) + trow('k-baseline', 'VAC', F.usd(vac))]
    };
  };

  /* Contingency – donut of what is left, plus the K-CST-03 check: drawdown against project progress */
  MC.cont = function (f, W) {
    var c = f.contingency || {}, rem = c.remaining_pct, drawn = c.drawdown_pct;
    if (!fin(rem) && fin(drawn)) rem = 1 - drawn;
    if (!fin(rem)) return null;
    var all = H.exec && H.exec._p && H.exec._p.ALL;
    var prog = f.scope === 'ALL' ? f.progress.actual : all ? all.progress.actual : f.progress.actual;
    var R = 15.5, sw = 7, cx = R + sw / 2 + 1, cy = MH / 2, val = clamp(rem, 0, 1) * 100, s = '', tips = [];
    s += '<g data-i="0">' + hit(0, 0, cx * 2, MH) + '<circle class="ring-bg" cx="' + px(cx) + '" cy="' + px(cy) + '" r="' + R + '" stroke-width="' + sw + '"/>' +
      (val > 0.2 ? '<circle class="ring-val gr-f" cx="' + px(cx) + '" cy="' + px(cy) + '" r="' + R + '" stroke-width="' + sw + '" pathLength="100" stroke-dasharray="' + px(val) + ' 100" transform="rotate(-90 ' + px(cx) + ' ' + px(cy) + ')"/>' : '') + '</g>';
    tips[0] = head('Contingency remaining') + trow('k-actual', 'Left', F.pct(rem) + (fin(c.remaining) ? ' · ' + F.usd(c.remaining) : '')) + (fin(c.initial) ? trow('k-pvsoft', 'Initial', F.usd(c.initial)) : '');
    var bx = cx * 2 + 12, LW = 52, x0 = bx + LW, bw = W - x0 - 2;
    if (bw > 24 && fin(drawn)) {
      [['Drawn', drawn, 'mk-acc', 'k-eac', 'Contingency drawn'], ['Progress', prog, 'mk-ink', 'k-actual', 'Project physical progress']].forEach(function (r, k) {
        if (!fin(r[1])) return;
        var yy = 11 + k * 17;
        s += '<g data-i="' + (k + 1) + '">' + hit(bx, yy - 6, W - bx, 17) + txt(bx, yy + 5.5, r[0]) +
          '<rect class="mk-track" x="' + px(x0) + '" y="' + yy + '" width="' + px(bw) + '" height="6" rx="3"/>' +
          '<path class="' + r[2] + ' gr-x"' + dl(220 + k * 140) + ' d="' + hbar(x0, yy, 6, x0 + clamp(r[1], 0, 1) * bw, 3) + '"/></g>';
        tips[k + 1] = head(r[4]) + trow(r[3], r[0], F.pct(r[1])) + (k ? '' : trow('k-baseline', 'vs progress', fin(prog) ? pp((drawn - prog) * 100, 1) : '–'));
      });
    }
    return { svg: s, tips: tips, aria: F.pct(rem) + ' of the contingency left' + (fin(drawn) ? '; drawn ' + F.pct(drawn) + (fin(prog) ? ' against project progress ' + F.pct(prog) : '') : '') + '.' };
  };

  /* Forecast RFSU / first gas – milestone timeline: baseline (hollow diamond), Time for Completion, forecast; copper when late */
  function timeline(o, W, what) {
    if (!o || !o.fc) return null;
    var pts = [['BL', 'Baseline', o.bl], ['TfC', 'Time for Completion', o.tfc], ['FC', 'Forecast', o.fc]].filter(function (p) { return p[2]; });
    var ts = pts.map(function (p) { return dms(p[2]); });
    var lo = Math.min.apply(null, ts), hi = Math.max.apply(null, ts), pad = Math.max(21 * 864e5, (hi - lo) * 0.16);
    var x = function (t) { return 10 + (t - lo + pad) / (hi - lo + 2 * pad) * (W - 20); };
    var y = 27, late = !!(o.tfc && o.fc > o.tfc), xf = x(dms(o.fc)), s = '<path class="ln-base" d="M0 ' + y + 'H' + W + '"/>', tips = [];
    if (o.tfc) {
      var xt = x(dms(o.tfc));
      if (Math.abs(xf - xt) > 1) s += '<path class="' + (late ? 'ln-acc' : 'ln-tick') + ' ln-thick gr-x"' + dl(320) + ' d="M' + px(Math.min(xt, xf)) + ' ' + y + 'H' + px(Math.max(xt, xf)) + '"/>';
    }
    var lab = [];
    pts.forEach(function (p, i) {
      var xx = x(dms(p[2])), mark;
      if (p[0] === 'BL') mark = '<path class="dia" d="M' + px(xx) + ' ' + (y - 5) + 'L' + px(xx + 5) + ' ' + y + 'L' + px(xx) + ' ' + (y + 5) + 'L' + px(xx - 5) + ' ' + y + 'Z"/>';
      else if (p[0] === 'TfC') mark = '<path class="ln-tick" d="M' + px(xx) + ' ' + (y - 7) + 'V' + (y + 7) + '"/>';
      else mark = '<circle class="dot-fc ' + (late ? 'is-late' : '') + ' gr-f"' + dl(560) + ' cx="' + px(xx) + '" cy="' + y + '" r="4.5"/>';
      s += '<g data-i="' + i + '">' + hit(xx - 8, y - 12, 16, 24) + mark + '</g>';
      lab.push([xx, p[0]]);
      var extra = '';
      if (p[0] === 'FC') {
        if (o.tfc) extra += trow(late ? 'k-eac' : 'k-actual', 'vs TfC', sgn(Math.round((dms(o.fc) - dms(o.tfc)) / 864e5), 0) + ' d');
        if (o.bl) extra += trow('k-pv', 'vs baseline', sgn(Math.round((dms(o.fc) - dms(o.bl)) / 864e5), 0) + ' d');
      }
      tips.push(head(what + ' · ' + p[1]) + trow(p[0] === 'FC' ? (late ? 'k-eac' : 'k-actual') : 'k-pv', 'Date', F.date(p[2])) + extra);
    });
    lab.sort(function (a, b) { return a[0] - b[0]; });
    var prevUp = -1e9;
    lab.forEach(function (l) {
      var up = l[0] - prevUp >= 26, xx = clamp(l[0], 8, W - 8);
      s += txt(xx, up ? y - 11 : y + 18, l[1], l[1] === 'FC' ? 't-strong' : '', 'middle');
      if (up) prevUp = l[0];
    });
    return { svg: s, tips: tips, aria: what + ' forecast ' + F.date(o.fc) + (o.tfc ? ', Time for Completion ' + F.date(o.tfc) : '') + (o.bl ? ', baseline ' + F.date(o.bl) : '') + '.' };
  }
  MC.rfsu = function (f, W) { return timeline(f.rfsu, W, 'RFSU'); };
  MC.fg = function (f, W) { return timeline(f.first_gas, W, 'First gas'); };

  /* Delay days – zone meter (green ≤ 0 · amber 1–14 · red > 14) with a pointer */
  MC.delay = function (f, W) {
    var d = f.delay_days;
    if (!fin(d)) return null;
    var lo = Math.min(-7, d - 4), hi = Math.max(28, d + 6), x = function (v) { return 3 + (v - lo) / (hi - lo) * (W - 6); };
    var ty = 18, th = 8, s = '';
    [[lo, 0, 'zn-ok'], [0, 14, 'zn-warn'], [14, hi, 'zn-crit']].forEach(function (z, k) {
      var x0 = x(z[0]) + (k ? 1 : 0), x1 = x(z[1]) - (k < 2 ? 1 : 0);
      s += '<rect class="' + z[2] + '" x="' + px(x0) + '" y="' + ty + '" width="' + px(Math.max(0, x1 - x0)) + '" height="' + th + '" rx="' + (k === 1 ? 0 : 3) + '"/>';
    });
    var xd = x(d);
    s += txt(x(0), ty + th + 12, '0', '', 'middle') + txt(x(14) + 2, ty + th + 12, '14 d');   // the red band starts at 14 d
    s += '<g data-i="0">' + hit(0, 0, W, MH) + '<g class="gr-f"' + dl(360) + '><path class="ln-surf" d="M' + px(xd) + ' ' + (ty - 1) + 'V' + (ty + th + 2) + '"/><path class="ln-tick" d="M' + px(xd) + ' ' + (ty - 1) + 'V' + (ty + th + 2) + '"/>' +
      '<path class="mk-ink" d="M' + px(xd - 5) + ' ' + (ty - 9) + 'H' + px(xd + 5) + 'L' + px(xd) + ' ' + (ty - 2) + 'Z"/></g></g>';
    var tone = d <= 0 ? 'On or ahead of baseline' : d <= 14 ? 'Amber band (1–14 d)' : 'Red band (more than 14 d)';
    return { svg: s, aria: 'Delay ' + F.num(d, 0) + ' days against the baseline; ' + tone + '.', tips: [head('Delay against baseline') + trow('k-actual', 'Delay', F.num(d, 0) + ' d') + trow('k-baseline', 'Band', tone)] };
  };

  /* Critical activities – one stacked bar of the open activities: critical / near-critical / other */
  MC.crit = function (f, W) {
    var c = f.critical || {}, n = c.incomplete;
    if (!fin(n) || n <= 0) return null;
    var cr = Math.max(0, c.crit || 0), nr = Math.max(0, c.near || 0), ot = Math.max(0, n - cr - nr), tot = cr + nr + ot;
    if (tot <= 0) return null;
    var segs = [['Critical', cr, 'mk-ink', 'k-actual', 'critical'], ['Near-critical', nr, 'mk-acc', 'k-eac', 'near'], ['Other open', ot, 'mk-soft', 'k-pvsoft', 'other']];
    var live = segs.filter(function (g) { return g[1] > 0; }), gap = 2, avail = W - gap * (live.length - 1), x = 0, ty = 10, th = 11, s = '', tips = [];
    segs.forEach(function (g, k) {
      if (g[1] <= 0) return;
      var w = Math.max(1.5, g[1] / tot * avail);
      s += '<g data-i="' + k + '">' + hit(x, ty - 4, w, th + 8) + '<rect class="' + g[2] + ' gr-x"' + dl(k * 150) + ' x="' + px(x) + '" y="' + ty + '" width="' + px(w) + '" height="' + th + '" rx="2"/></g>';
      tips[k] = head(g[0]) + trow(g[3], 'Activities', F.int(g[1]) + ' · ' + F.pct(g[1] / n));
      x += w + gap;
    });
    var lx = 0;
    live.forEach(function (g) {
      var t = F.int(g[1]) + ' ' + g[4], tw = t.length * 5.6 + 10;
      if (lx + tw > W + 4) return;
      s += '<rect class="' + g[2] + '" x="' + px(lx) + '" y="31" width="7" height="7" rx="1.5"/>' + txt(lx + 10, 38, t);
      lx += tw + 8;
    });
    return { svg: s, tips: tips, aria: F.int(cr) + ' critical, ' + F.int(nr) + ' near-critical and ' + F.int(ot) + ' other open activities.' };
  };

  /* Manpower vs plan – weekly lollipops against the 100 % line */
  MC.mpw = function (f, W) {
    var s0 = lastN(f.series['K-MPW-01'], 12);
    if (s0.length < 2) return null;
    var m = 0.05;
    s0.forEach(function (r) { m = Math.max(m, Math.abs(r[1] - 1)); });
    var RW = 32, pw = W - RW, mid = MH / 2, half = MH / 2 - 6, n = s0.length;
    var y = function (v) { return mid - (v - 1) / m * half; };
    var slot = pw / n, s = '<path class="ln-ref" d="M0 ' + px(mid) + 'H' + px(pw) + '"/>' + txt(W, mid + 3.5, '100%', '', 'end'), tips = [];
    s0.forEach(function (r, i) {
      var cx = i * slot + slot / 2, cy = y(r[1]);
      s += '<g data-i="' + i + '">' + hit(i * slot, 0, slot, MH) +
        (Math.abs(cy - mid) > 0.5 ? '<path class="ln-stem ' + (cy < mid ? 'gr-y' : 'gr-yd') + '"' + dl(i * 26) + ' d="M' + px(cx) + ' ' + px(mid) + 'V' + px(cy) + '"/>' : '') +
        '<circle class="mk-ink gr-f"' + dl(i * 26 + 220) + ' cx="' + px(cx) + '" cy="' + px(cy) + '" r="3.2"/></g>';
      tips.push(head(wk(r[0])) + trow('k-actual', 'Headcount vs plan', F.pct(r[1])));
    });
    return { svg: s, tips: tips, aria: 'Headcount against plan over the last ' + n + ' weeks, latest ' + F.pct(s0[n - 1][1]) + '.' };
  };

  /* Topsides weight vs NTE – gauge 80–105 % (green ≤ 95 · amber ≤ 97 · red above) and the margin left to NTE */
  MC.wgt = function (f, W) {
    var w = f.weight;
    if (!w || !fin(w.ratio)) return null;
    var lo = 0.8, hi = 1.05, R = 28, cx = R + 5, cy = 38, s = '';
    var tt = function (v) { return clamp((v - lo) / (hi - lo), 0, 1); };
    var pt = function (v, rr) { var a = Math.PI * (1 - tt(v)); return [cx + rr * Math.cos(a), cy - rr * Math.sin(a)]; };
    var arc = function (v0, v1, cls) {
      var p0 = pt(v0, R), p1 = pt(v1, R);
      return '<path class="' + cls + '" d="M' + px(p0[0]) + ' ' + px(p0[1]) + 'A' + R + ' ' + R + ' 0 0 1 ' + px(p1[0]) + ' ' + px(p1[1]) + '"/>';
    };
    var g = 0.0045;
    s += arc(lo, 0.95 - g, 'arc arc-ok') + arc(0.95 + g, 0.97 - g, 'arc arc-warn') + arc(0.97 + g, hi, 'arc arc-crit');
    var n0 = pt(1, R + 3), n1 = pt(1, R + 8);
    s += '<path class="ln-base" d="M' + px(n0[0]) + ' ' + px(n0[1]) + 'L' + px(n1[0]) + ' ' + px(n1[1]) + '"/>' + txt(n1[0] + 3, n1[1] - 1, 'NTE');
    var ang = 180 * tt(w.ratio), tip = pt(w.ratio, R - 7);
    s += '<g data-i="0">' + hit(0, 0, cx * 2 + 6, MH) + '<g class="gr-r" style="--r0:' + px(-ang) + 'deg;transform-origin:' + px(cx) + 'px ' + cy + 'px"><path class="ln-tick" d="M' + px(cx) + ' ' + cy + 'L' + px(tip[0]) + ' ' + px(tip[1]) + '"/></g><circle class="mk-ink" cx="' + px(cx) + '" cy="' + cy + '" r="3.2"/></g>';
    var mg = fin(w.nte_t) && fin(w.predicted_t) ? w.nte_t - w.predicted_t : null, tx = Math.max(cx * 2 + 22, n1[0] + 3 + 22 + 14);   // clear of the NTE label
    if (mg != null && W - tx > 70) s += txt(tx, 20, mg >= 0 ? 'Margin to NTE' : 'Over NTE by') + txt(tx, 36, F.t(Math.abs(mg)), 't-strong t-big');
    return {
      svg: s, aria: 'Predicted topsides weight ' + F.pct(w.ratio) + ' of NTE' + (mg != null ? '; ' + (mg >= 0 ? 'margin ' : 'over by ') + F.t(Math.abs(mg)) : '') + '.',
      tips: [head('Topsides weight') + trow('k-actual', 'Predicted', fin(w.predicted_t) ? F.t(w.predicted_t) : '–') + trow('k-pv', 'NTE', fin(w.nte_t) ? F.t(w.nte_t) : '–') + trow('k-baseline', 'Ratio', F.pct(w.ratio))]
    };
  };

  /* TRIR – rolling 12-month rate per week against the 0.50 / 1.00 limits, the current week in ink */
  MC.trir = function (f, W) {
    var s0 = lastN(f.series['K-HSE-02'], 12);
    if (s0.length < 2) return null;
    var RW = 28, pw = W - RW, top = 4, bot = MH - 3, n = s0.length;
    var hi = Math.max(1.1, Math.max.apply(null, s0.map(function (r) { return r[1]; }))) * 1.08;
    var y = function (v) { return bot - v / hi * (bot - top); };
    var slot = pw / n, bw = clamp(slot * 0.56, 3, 14), s = '', tips = [];
    [0.5, 1].forEach(function (v) { s += '<path class="ln-ref" d="M0 ' + px(y(v)) + 'H' + px(pw) + '"/>' + txt(W, y(v) + 3.5, F.num(v, 2), '', 'end'); });
    s0.forEach(function (r, i) {
      var x = i * slot + (slot - bw) / 2, cur = i === n - 1;
      s += '<g data-i="' + i + '">' + hit(i * slot, 0, slot, MH) + '<path class="' + (cur ? 'mk-ink' : 'mk-soft') + ' gr-y"' + dl(i * 26) + ' d="' + vbar(x, bot, bw, y(r[1]), 2) + '"/></g>';
      tips.push(head(wk(r[0])) + trow(cur ? 'k-actual' : 'k-pvsoft', 'TRIR (12 months)', F.num(r[1], 2)));
    });
    s += '<path class="ln-base" d="M0 ' + bot + 'H' + px(pw) + '"/>';
    return { svg: s, tips: tips, aria: 'TRIR over the last ' + n + ' weeks, latest ' + F.num(s0[n - 1][1], 2) + '; limits 0.50 and 1.00.' };
  };

  var KIND = [[/^Physical progress$/, 'prog'], [/^SPI\b/, 'spi'], [/^CPI\b/, 'cpi'], [/^EAC vs/, 'eac'], [/^VAC\b/, 'vac'], [/^Contingency/, 'cont'],
    [/^Forecast RFSU/, 'rfsu'], [/^Forecast first gas/, 'fg'], [/^Delay days/, 'delay'], [/^Critical activities/, 'crit'], [/^Manpower/, 'mpw'],
    [/^Topsides weight/, 'wgt'], [/^TRIR/, 'trir']];
  var mcRO = 'ResizeObserver' in window ? new ResizeObserver(function (es) {
    es.forEach(function (e) {
      var host = e.target, w = Math.round(e.contentRect.width);
      if (host.isConnected && host._v2w && Math.abs(host._v2w - w) >= 1) drawMC(host, false);
    });
  }) : null;
  function drawMC(host, fresh) {
    var W = Math.round(host.clientWidth);
    if (W < 60) return;
    var r = null;
    try { r = host._v2fn(W); } catch (err) { r = null; if (H.errors) H.errors.push(err); }
    if (!r) { if (mcRO) mcRO.unobserve(host); host.remove(); return; }
    host._v2w = W;
    host._v2tips = r.tips || [];
    host.setAttribute('aria-label', r.aria || '');
    host.classList.toggle('is-new', !!fresh);
    host.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + MH + '" width="' + W + '" height="' + MH + '" aria-hidden="true" focusable="false">' + r.svg + '</svg>';
  }
  function mcHide(host) {
    host.classList.remove('is-hover');
    $$('.is-hot', host).forEach(function (el) { el.classList.remove('is-hot'); });
    if (A.tip) A.tip.hide();
  }
  function bindMC(host) {
    host.addEventListener('mouseover', function (e) {
      e.stopPropagation();                                          // the tile's definition tooltip stays away while a mark is read
      if (ptr.via === 'hover' && !ptr.moved) return;                // rendered under a resting pointer – wait for a real move
      var g = e.target.closest ? e.target.closest('[data-i]') : null;
      var html = g && host.contains(g) ? (host._v2tips || [])[+g.getAttribute('data-i')] : null;
      if (!html) { mcHide(host); return; }
      $$('[data-i]', host).forEach(function (el) { el.classList.toggle('is-hot', el === g); });
      host.classList.add('is-hover');
      var mk = g.querySelector(':scope > :not(.hit)') || g, r = mk.getBoundingClientRect();
      if (A.tip) A.tip.show(html, r.left + r.width / 2, r.bottom);
    });
    host.addEventListener('mouseout', function (e) {
      e.stopPropagation();
      if (e.relatedTarget && host.contains(e.relatedTarget)) return;
      mcHide(host);
    });
  }
  function microCharts(main, scope, fresh) {
    var f = H.exec && H.exec._p && H.exec._p[scope], kp = $('#kpis', main);
    if (!f || !kp) return;
    main.classList.add('v2-exec');
    $$('.ui-kpi', kp).forEach(function (tile, idx) {
      if ($('.v2-mc', tile)) return;
      var lbl = (($('.ui-kpi__lbl', tile) || {}).textContent || '').trim(), val = (($('.ui-kpi__val', tile) || {}).textContent || '').trim();
      if (!val || /^(No access|n\/a|–)$/.test(val)) return;
      var kind = null;
      KIND.forEach(function (k) { if (!kind && k[0].test(lbl)) kind = k[1]; });
      if (!kind) return;
      var host = doc.createElement('div');
      host.className = 'v2-mc v2-mc--' + kind;
      host.setAttribute('role', 'img');
      host.style.setProperty('--b', String(260 + Math.min(idx, 12) * 40));
      host._v2fn = function (W) { return MC[kind](f, W); };
      var ft = $('.ui-kpi__ft', tile);
      if (ft && ft.parentNode === tile) tile.insertBefore(host, ft.nextSibling); else tile.appendChild(host);
      bindMC(host);
      drawMC(host, fresh && !RM.matches);
      if (host.isConnected && mcRO) mcRO.observe(host);
    });
    if (fresh) setTimeout(function () { $$('.v2-mc.is-new', main).forEach(function (h) { h.classList.remove('is-new'); }); }, 2400);
  }

