  /* ---------------------------------------------------------------- tidy page grids (release 1.3)
     Tiles and cards keep the kit's own sizes and gaps – nothing is stretched or squeezed. Instead:
     1. KPI rows: empty slots at the end of the last row take one illustrated tile (the project scene, a crop that suits the page).
     2. Card grids: an empty slot at the end of a row (an s-5 left alone at ≤ 1200 px) takes an illustrated card.
     3. Cards side by side: a shorter card first shows more of its own table (rows that exist), a trend chart then gets a
        'latest values' digest, and a large gap still left takes an illustrated strip. Small gaps stay as they are.
     Illustrations are aria-hidden, pause off-screen, stand still with reduced motion and are left out of print. */
  var BAL = { tol: 24, strip: 160, strips: 2, t: 0, n: 0, since: 0 };
  var SCN = {                     // focus x, focus y and visible height, in scene units (onshore construction site)
    lift: [610, 450, 340], tower: [990, 420, 380], flare: [290, 440, 360], yard: [60, 690, 240], dig: [880, 742, 200],
    spmt: [430, 680, 200], plant: [440, 500, 260], spheres: [1180, 560, 190]
  };
  var SCN_WIDE = {                               // banners (wider than 3 : 1): the working level, or the ground works below it
    _: [700, 540, 250], dig: [780, 730, 210], spmt: [520, 716, 210], yard: [260, 726, 200]
  };
  var PAGE_SCN = {
    executive: ['lift', 'tower', 'plant'], progress: ['lift', 'dig', 'tower'], schedule: ['tower', 'lift', 'spmt'],
    engineering: ['plant', 'lift', 'flare'], procurement: ['yard', 'spmt', 'tower'], yard: ['lift', 'spmt', 'plant'],
    weight: ['spmt', 'lift', 'plant'], marine: ['spmt', 'lift', 'dig'], onshore: ['tower', 'plant', 'flare'],
    completion: ['flare', 'plant', 'tower'], interface: ['dig', 'spmt', 'tower'], manpower: ['plant', 'lift', 'yard'],
    productivity: ['dig', 'lift', 'yard'], input: ['lift', 'tower', 'yard'], reports: ['tower', 'lift', 'flare']
  };
  function shown(el) { return !el.classList.contains('v2-gone') && getComputedStyle(el).display !== 'none'; }
  function real(el) { return !el.classList.contains('v2-fill') && shown(el); }
  function tracks(g) { return (getComputedStyle(g).gridTemplateColumns || '').split(/\s+/).filter(function (s) { return /px$/.test(s); }).length; }

  /* chart options are kept on the host, so a digest can read the series a trend chart was drawn from */
  function chartCapture() {
    if (!A.charts || A.charts._v2cap) return;
    Object.keys(A.charts).forEach(function (k) {
      var f = A.charts[k];
      if (typeof f !== 'function' || k === 'frame' || k === 'sparkline' || k === 'inv') return;
      var w = function (el, o) {
        var r = f.apply(this, arguments);
        if (el && el.nodeType === 1 && o && typeof o === 'object') el.__v2ch = { k: k, o: o };
        return r;
      };
      Object.keys(f).forEach(function (p) { w[p] = f[p]; });
      A.charts[k] = w;
    });
    A.charts._v2cap = true;
  }

  /* illustrated fillers: the landing scene, framed on a part of the project that suits the page */
  function sceneView(key, w, h) {
    var a = Math.max(0.3, w / Math.max(1, h)), f = (a > 3 && (SCN_WIDE[key] || SCN_WIDE._)) || SCN[key] || SCN.lift, vh = f[2], vw = vh * a;
    if (vw > 1500) { vw = 1500; vh = vw / a; }
    if (vh > 980) { vh = 980; vw = vh * a; }
    var x = clamp(f[0] - vw / 2, -200, 1400 - vw), y = clamp(f[1] - vh / 2, -200, 860 - vh);
    return [x, y, vw, vh].map(function (v) { return Math.round(v); }).join(' ');
  }
  function makeFill(cls) {
    var f = doc.createElement('div');
    f.className = cls;
    f.setAttribute('aria-hidden', 'true');
    f.innerHTML = '<div class="v2-scene"></div>';
    return f;
  }
  function dropFill(f) {
    var s = $('.v2-scene', f);
    if (s && io) io.unobserve(s);
    if (f.parentNode) f.parentNode.removeChild(f);
  }
  function fillScene(f, key) {
    var host = $('.v2-scene', f), w = f.clientWidth, h = f.clientHeight;
    if (!host || !w || !h) return;
    var v = sceneView(key, w, h), svg = host.firstElementChild;
    if (svg && host.getAttribute('data-k') === key) { svg.setAttribute('viewBox', v); return; }
    host.innerHTML = scene(v);
    host.setAttribute('data-k', key);
    if (io) io.observe(host);
  }

  /* 1 ─ KPI rows */
  function kpiFill(g, pick) {
    var kids = Array.prototype.filter.call(g.children, real), olds = $$(':scope > .v2-fill', g);
    var cols = tracks(g), r = cols > 1 ? kids.length % cols : 0, e = r ? cols - r : 0, f = olds[0] || null;
    olds.slice(1).forEach(dropFill);
    if (!e || !kids.length) { if (f) dropFill(f); return null; }
    if (!f) f = makeFill('v2-fill v2-fill--kpi');
    if (f.nextElementSibling || f.parentNode !== g) g.appendChild(f);
    f.style.setProperty('--v2-span', String(e));
    return function () { fillScene(f, pick()); };
  }

  /* 2 ─ card grid rows (the kit's spans, simulated the way the grid places them) */
  function spanOf(el) {
    var cs = getComputedStyle(el), a = cs.gridColumnStart, b = cs.gridColumnEnd, m = /span (\d+)/.exec(b) || /span (\d+)/.exec(a);
    if (m) return Math.min(12, +m[1]);
    var x = parseInt(a, 10), y = parseInt(b, 10);
    if (y === -1 && x >= 1) return 13 - x;
    if (x >= 1 && y > x) return Math.min(12, y - x);
    return 1;
  }
  function gridPlan(g) {
    var kids = Array.prototype.filter.call(g.children, real), rows = [], holes = [], cur = [], pos = 0;
    if (tracks(g) !== 12) return { rows: [], holes: [] };
    kids.forEach(function (k) {
      var s = spanOf(k);
      if (pos + s > 12 && cur.length) { if (12 - pos >= 3) holes.push([cur[cur.length - 1], 12 - pos]); rows.push(cur); cur = []; pos = 0; }
      cur.push(k); pos += s;
    });
    if (cur.length) { if (12 - pos >= 3) holes.push([cur[cur.length - 1], 12 - pos]); rows.push(cur); }
    return { rows: rows, holes: holes };
  }
  function gridFill(g, holes, pick) {
    var keep = [];
    holes.forEach(function (hl) {
      var nx = hl[0].nextElementSibling, f = nx && nx.classList.contains('v2-fill') ? nx : null;
      if (!f) { f = makeFill('v2-fill v2-fill--card'); hl[0].insertAdjacentElement('afterend', f); }
      f.style.setProperty('--v2-span', String(hl[1]));
      keep.push(f);
    });
    $$(':scope > .v2-fill', g).forEach(function (f) { if (keep.indexOf(f) < 0) dropFill(f); });
    return keep.map(function (f) { return function () { fillScene(f, pick()); }; });
  }

  /* 3 ─ cards side by side */
  function tblOf(card, any) {
    return $$('.ui-tbl__wrap', card).filter(function (w) { return any ? w.hasAttribute('data-v2-h0') : !w.closest('.ch-table') && w.offsetParent !== null; });
  }
  function tblReset(w) {
    var h0 = w.getAttribute('data-v2-h0');
    if (h0) w.style.setProperty('--tbl-h', h0); else w.style.removeProperty('--tbl-h');
    w.removeAttribute('data-v2-h0');
  }
  function moreRows(card, s) {                                // a table shows rows it already has, never fewer
    tblOf(card).forEach(function (w) {
      if (s <= 2) return;
      var mh = parseFloat(getComputedStyle(w).maxHeight), room = w.scrollHeight - w.clientHeight;
      if (!isFinite(mh) || room <= 2) return;
      var d = Math.min(s, room);
      if (!w.hasAttribute('data-v2-h0')) w.setAttribute('data-v2-h0', w.style.getPropertyValue('--tbl-h') || '');
      w.style.setProperty('--tbl-h', Math.round(w.offsetHeight + d) + 'px');
      s -= d;
    });
    return s;
  }
  function lastIdx(v, before) { for (var i = (before == null ? v.length : before) - 1; i >= 0; i--) if (v[i] != null && isFinite(v[i])) return i; return -1; }
  function digest(card, room) {                               // 'latest values' under a trend chart: last point and change vs the one before
    var el = $$('.ch', card).filter(function (x) { return x.__v2ch && x.__v2ch.k === 'lines' && x.offsetParent !== null; })[0];
    if (!el) return;
    var o = el.__v2ch.o, lab = o.labels || [], fmt = o.fmt || function (v) { return F.num(v, 0); };
    var ser = (o.series || []).filter(function (s) { return s && s.values && lastIdx(s.values) >= 0; });
    if (!ser.length || room < 52 + ser.length * 31 + BAL.tol) return;
    var up = el.id === 'shF';                                  // float: higher is better
    var li = Math.max.apply(null, ser.map(function (s) { return lastIdx(s.values); }));
    var rows = ser.map(function (s, i) {
      var a = lastIdx(s.values), b = a > 0 ? lastIdx(s.values, a) : -1, v = s.values[a], d = b >= 0 ? v - s.values[b] : null;
      var tone = d == null || !up || Math.abs(d) < 1e-9 ? '' : d > 0 ? 'ok' : 'crit';
      return '<li><span class="ch-key k-c' + ((s.cat || i) % 8 + 1) + '"></span><span class="v2-dg__lbl">' + esc(s.label) + '</span><b>' + esc(fmt(v)) + '</b>' +
        '<em' + (tone ? ' data-tone="' + tone + '"' : '') + '>' + (d == null ? '–' : esc((d > 0 ? '+' : '') + fmt(d))) + '</em></li>';
    }).join('');
    var d = doc.createElement('div');
    d.className = 'v2-dg';
    d.innerHTML = '<p class="v2-dg__hd"><span>Latest · ' + esc(F.date(lab[li])) + '</span><span>Change vs previous</span></p><ul>' + rows + '</ul>';
    var t = $('.ch-table', el);
    if (t) el.insertBefore(d, t); else el.appendChild(d);
  }
  function strip(card, gap, pick) {                           // a large gap that nothing real can fill takes an illustrated strip
    var bd = $('.ui-card__bd', card) || card, s = $(':scope > .v2-strip', bd);
    if (!s) { s = makeFill('v2-fill v2-strip'); bd.appendChild(s); }
    s.style.height = Math.floor(gap - 14) + 'px';
    return function () { fillScene(s, pick()); };
  }
  function dropStrip(card) { $$('.v2-strip', card).forEach(dropFill); }
  function heights(g, cards) {
    g.classList.add('v2-meas');                               // natural heights: no stretch, strips out
    var h = cards.map(function (c) { return c.offsetHeight; });
    g.classList.remove('v2-meas');
    return h;
  }
  function levelRows(g, rows, gaps) {
    rows = rows.map(function (r) { return r.filter(function (c) { return c.classList.contains('ui-card'); }); }).filter(function (r) { return r.length > 1; });
    if (!rows.length) return;
    var all = [].concat.apply([], rows), h = heights(g, all), at = 0;
    rows.forEach(function (row) {
      var n = h.slice(at, at += row.length), top = Math.max.apply(null, n);
      row.forEach(function (c, i) {
        var s = top - n[i];
        if (s > BAL.tol) s = moreRows(c, s);
        if (s > BAL.tol) digest(c, s);
      });
    });
    h = heights(g, all); at = 0;
    rows.forEach(function (row) {
      var n = h.slice(at, at += row.length), top = Math.max.apply(null, n);
      row.forEach(function (c, i) { if (top - n[i] >= BAL.strip && !$('.v2-dg', c)) gaps.push([c, top - n[i]]); else dropStrip(c); });
    });
  }

  function balance(main) {
    if (!main || !main.isConnected) return;
    var now = Date.now();
    if (now - BAL.since > 2500) { BAL.since = now; BAL.n = 0; }
    if (++BAL.n > 8) return;                                   // never chase our own resize events
    var route = (main.getAttribute('data-ready') || '').split(':')[0], keys = PAGE_SCN[route] || PAGE_SCN.reports, ki = 0;
    var pick = function () { return keys[ki++ % keys.length]; }, later = [], gaps = [];
    main.classList.add('v2-bal');                              // sizes apply at once – no transition, not even the 0.01 ms reduced-motion one
    try {
      $$('.ui-kpis', main).forEach(function (g) { var m = kpiFill(g, pick); if (m) later.push(m); });
      $$('.ui-grid', main).forEach(function (g) {
        $$('.v2-dg', g).forEach(function (d) { d.parentNode.removeChild(d); });
        $$('.ui-card', g).forEach(function (c) { tblOf(c, true).forEach(tblReset); });
        var plan = gridPlan(g);
        later = later.concat(gridFill(g, plan.holes, pick));
        levelRows(g, plan.rows, gaps);
      });
      gaps.sort(function (a, b) { return b[1] - a[1]; });      // at most two strips a page – the largest gaps; the rest stay calm
      gaps = gaps.slice(0, BAL.strips);
      $$('.v2-strip', main).forEach(function (s) { var c = s.closest('.ui-card'); if (!gaps.some(function (cg) { return cg[0] === c; })) dropFill(s); });
      gaps.forEach(function (cg) { later.push(strip(cg[0], cg[1], pick)); });
      later.forEach(function (fn) { fn(); });                  // scenes are framed once their boxes have their final size
    } catch (err) { if (H.errors) H.errors.push(err); }
    void main.offsetHeight;
    main.classList.remove('v2-bal');
    balRecord(main);
  }

  /* re-run when the page width changes or a card changes size (search, open data table, scope change) */
  var balRO = null, balSeen = typeof WeakMap === 'function' ? new WeakMap() : null;
  function balTargets(main) { return [main].concat($$('.ui-kpis, .ui-grid > .ui-card', main)); }
  function balRecord(main) { if (balSeen) balTargets(main).forEach(function (el) { balSeen.set(el, [el.offsetWidth, el.offsetHeight]); }); }
  function balSoon() {
    clearTimeout(BAL.t);
    BAL.t = setTimeout(function () { var m = $('#main'); if (m && m.getAttribute('data-ready')) balance(m); }, 140);
  }
  function balWatch(main) {
    if (!('ResizeObserver' in window) || !balSeen) return;
    if (!balRO) balRO = new ResizeObserver(function (es) {
      if (es.some(function (e) { var t = e.target, s = balSeen.get(t); return !s || Math.abs(s[0] - t.offsetWidth) > 1 || Math.abs(s[1] - t.offsetHeight) > 1; })) balSoon();
    });
    balRO.disconnect();
    balTargets(main).forEach(function (el) { balRO.observe(el); });
  }
  function balReady(main) {
    BAL.n = 0; BAL.since = Date.now();
    balWatch(main);
    requestAnimationFrame(function () { balance(main); });
  }

