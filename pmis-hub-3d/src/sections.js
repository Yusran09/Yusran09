/* Section buttons: every page shows one section at a time instead of one long scroll.
   Works on the rendered page only (classes, no DOM moves): cards are matched by id, unknown cards get a button with their own title. */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB, D = document, main = D.getElementById('main');
  if (!A || !H || !main || !window.MutationObserver) return;
  var esc = A.util.esc, still = window.matchMedia('(prefers-reduced-motion: reduce)'), small = window.matchMedia('(max-width: 900px)');
  function all(s, r) { return Array.prototype.slice.call((r || D).querySelectorAll(s)); }
  function one(s, r) { return (r || D).querySelector(s); }

  /* page → "Label:piece,piece|…". Pieces: card ids, hero = landing card, k1/k2 = first/second row of key indicators, k = all of them.
     A piece may be listed in more than one section (context lines); "id/7" gives a card another width (columns of 12) in its section. */
  var MAP = {
    executive: 'Overview:hero,k1|Key indicators:k2|EPC progress:e-pc,e-pct|Milestones:e-ms|Traffic lights:e-fac,e-sec|Highlights:e-iss,e-dec',
    progress: 'Overview:k,pgS,pgW|Variance table:pgT',
    schedule: 'Overview:k,shF,shM|DCMA check:shD/12|Critical path:shC|Interfaces:shI/12',
    engineering: 'Overview:k,enS,enA|Disciplines:enD|Late IFC:enB|Vendor data & reviews:enV,enR|Document register:enM',
    procurement: 'Overview:k,pcP,pcC|Long-lead tracker:pcL|Material gating:pcG|Expediting:pcE',
    yard: 'Hull blocks:k,ydZ|Block tracker:ydB|Modules:ydM|Lift-in:ydL|Quantities:ydQ|Look-ahead:ydW',
    weight: 'Overview:k,wgT,wgG|Modules:wgM|NTE & CoG:wgN,wgC|Maturity:wgK|Alerts:wgA',
    marine: 'Overview:k,mrS,mrG|Weather:mrW,mrA|Installation tags:mrT|Vessels & day log:mrV,mrL',
    onshore: 'Overview:k,onA|Work orders:onD,onW|Shutdown & tie-ins:onS,onT',
    completion: 'Overview:k,cpB,cpC|Systems:cpS|Punch items:cpP',
    interface: 'Overview:k,ifT,ifM|Register:ifR',
    manpower: 'Overview:k,mpH|Location & trade:mpL,mpT|Contractors:mpE,mpR|Offshore & mobilisation:mpP,mpM|52-week history:p7mH/7,p7mP/5|Alerts:mpA',
    productivity: 'Overview:k,prL,prK|Disciplines & subcons:prG,prS,prV|Unit rates & alerts:prU,prA|Measured mile:prM|Lost productivity:p7pM,p7pB|Earned manhours:p7pC',
    recovery: 'Overview:k,p8F|Gap analysis:p8case,p8G,p8N|Simulation:p8case,p8S|Plan:p8case,p8P,p8M|Curves:p8case,p8C1,p8C2|Weekly targets:p8case,p8C3|Options:p8O,p8CO|Tracking:p8T',
    cost: 'Overview:k,p7cW/12|By contract:p7cT|Contingency:p7cC/12|EAC trend:p7cE,p7cS|After cut-off:p7cA,p7cB',
    evm: 'Overview:k,p7eU,p7eI|Three lenses:lens|Manhour S-curve:p7eM|Control accounts:p7eT|Variance reports:p7eV',
    ca: 'Overview:k,p7aH,p7aS|EAC & earned schedule:p7aD,p7aE|Variance report:p7aV|Baseline & related items:p7aB,p7aR|Monthly table:p7aM',
    cashflow: 'Overview:k,p7fS,p7fT|Forecast:p7fF|Cost S-curve:p7fC|IPC register:p7fI',
    change: 'Overview:k,p7gF,p7gA,p7gC|VO log:p7gV|Trends:p7gT',
    impact: 'Overview:k,p7iS,p7iC,p7iN|Milestones & bridge:p7iM,p7iD|Impact register:p7iT|Delay damages & recovery:p7iL,p7iB,p7iR',
    risk: 'Overview:k,p7rT,p7rM|Trend & matrix:p7rE,p7rX|Register:p7rR'
  };
  var PHONE = { executive: 'Overview:hero|Progress & cost:k1|Schedule & site:k2|EPC progress:e-pc,e-pct|Milestones:e-ms|Traffic lights:e-fac,e-sec|Highlights:e-iss,e-dec' };
  /* low windows (laptops): a page that needs more buttons there */
  var LOW = {
    productivity: MAP.productivity.replace('Disciplines & subcons:prG,prS,prV', 'Disciplines:prG|Subcons & vessels:prS,prV'),
    cashflow: MAP.cashflow.replace('p7fS,p7fT', 'p7fS/12').replace('|IPC', '|Payment terms:p7fT/12|IPC'),
    impact: MAP.impact.replace(',p7iC,p7iN', '|Trends:p7iC,p7iN'),
    risk: MAP.risk.replace('p7rT,p7rM|Trend & matrix:p7rE,p7rX', 'p7rM,p7rE|Tornado & matrix:p7rT,p7rX')
  };
  function low() { return !small.matches && window.innerHeight < 800; }
  /* short names of cards with a long title, used on phones */
  var SHORT = { 'e-pc': 'Physical progress', 'e-pct': 'Variance trend', 'e-fac': 'Facilities', 'e-sec': 'Contract Sections', 'e-iss': 'Top issues', 'e-dec': 'Decisions', shD: 'DCMA check', shM: 'Milestones', shI: 'Interfaces', mpE: 'Contractors', mpM: 'Mob & demob', p7mH: '52 weeks', p7mP: 'POB peak', p7cA: 'After cut-off', p7cB: 'EAC bridge',
    p8P: 'Levers', p8M: 'Milestones', p8C1: 'Required rate', p8CO: 'Carry-over', ydZ: 'Block map', ydB: 'Block tracker', wgT: 'Weight trend', wgG: 'Growth', wgN: 'NTE by module', wgC: 'CoG', enA: 'Document aging', enV: 'Vendor data', enR: 'Review aging', mrS: 'Installation', mrG: 'Vessel schedule', mrW: 'Weather downtime', mrA: 'Weather window', onA: 'Areas', onD: 'Work orders', onW: 'Work order list', p7eU: 'USD S-curve', p7gF: 'Change funnel', p7iD: 'Bridge', p7rM: 'Monte Carlo', p7iC: 'Impact by source', p7iN: 'Net slip', p7gA: 'VO aging', p7gC: 'Claims & EOT', p7iL: 'Delay damages', p7iB: 'Standby' };
  /* page → view of the 3D model that belongs to it */
  var D3 = { executive: '', progress: 'mode=prog', schedule: 'mode=delay', yard: 'mode=built', weight: 'mode=weight', marine: 'view=field', onshore: 'view=shore', recovery: 'mode=delay', completion: 'mode=prog' };
  /* always on the page: header, filters, cut-off chips, contract tabs */
  var KEEP = '.ui-page-hd,.ui-filterbar,#pgChips,.p7-top,.p8-tabs,.sx-bar,.v2-fill,style,script';

  var S = { mod: null, key: null, list: [], bar: null, busy: 0, print: 0 };
  function slug(s) { return s.toLowerCase().replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
  function route() { var r = (H.route && H.route()) || {}, p = r.path || 'executive'; return { path: Array.isArray(p) ? p : String(p).split('/'), q: r.q || {} }; }
  function idOf(el) {
    if (el.classList.contains('v2-hero')) return 'hero';
    if (el.classList.contains('p7-lenswrap')) return 'lens';
    return el.id || (el.getAttribute('aria-labelledby') || '').replace(/-h$/, '') || '';
  }
  function skipPage(mod) {
    var rd = main.getAttribute('data-ready') || '';
    return mod === 'model' || mod === 'input' || mod === 'reports' || /^(error|soon)/.test(rd) || !!one('.x-report,.x-report-hd,.m3', main) || (mod === 'recovery' && route().path[1] === 'report');
  }

  /* the movable pieces of the page, in reading order */
  function pieces(mod) {
    var out = [], strip = 0;
    Array.prototype.forEach.call(main.children, function (c) {
      if (c.matches(KEEP) || c.hidden) return;
      if (c.matches('.ui-kpis')) {
        strip++;
        if (mod === 'executive') { var n = 0; Array.prototype.forEach.call(c.children, function (k) { if (k.classList.contains('ui-kpi')) out.push({ el: k, id: ++n <= (small.matches ? 6 : 5) ? 'k1' : 'k2', k: 1 }); }); }
        else out.push({ el: c, id: 'k' + strip, k: 1 });
      } else if (c.matches('.ui-grid')) {
        Array.prototype.forEach.call(c.children, function (k) { if (!k.classList.contains('v2-fill') && !k.classList.contains('v2-gone') && !k.matches('style,script')) out.push({ el: k, id: idOf(k), g: c }); });
      } else out.push({ el: c, id: idOf(c) });
    });
    return out;
  }
  function title(el) {
    var h = one('h2,h3', el), s = h ? h.textContent.trim() : '';
    s = s.split(/\s[–—·-]\s|\s\(/)[0].trim(); return s.length > 30 ? s.slice(0, 29).replace(/\s+\S*$/, '') + '…' : s;
  }
  function span(el) { var m = /\bs-(\d+)\b/.exec(el.className); return m ? +m[1] : 12; }

  /* sections of the page: the map first, unknown cards row by row under their own title */
  function sections(mod, ps) {
    var out = [], used = [], def = small.matches && PHONE[mod] || low() && LOW[mod] || MAP[mod];
    if (def) def.split('|').forEach(function (d) {
      var i = d.indexOf(':'), wide = {}, ids = d.slice(i + 1).split(',').map(function (x) { var w = x.split('/'); if (w[1]) wide[w[0]] = w[1]; return w[0]; }), it = ps.filter(function (p) { return ids.indexOf(p.id) >= 0 || (p.k && ids.indexOf('k') >= 0); });
      if (!it.length || it.every(function (p) { return p.id === 'p8case'; })) return;
      it.forEach(function (p) { used.push(p); if (wide[p.id]) p.el.setAttribute('data-sx-w', wide[p.id]); }); out.push({ label: d.slice(0, i), key: slug(d.slice(0, i)), it: it });
    });
    var rest = ps.filter(function (p) { return used.indexOf(p) < 0; }), first = [], w = 0, cur = null;
    rest.forEach(function (p) {
      if (p.k || p.id === 'hero' || !title(p.el)) { (out[0] ? out[0].it : first).push(p); return; }
      var s = p.g ? span(p.el) : 12;
      if (!cur || w + s > 12) { cur = { label: title(p.el), it: [] }; cur.key = slug(cur.label); w = 0; out.push(cur); }
      cur.it.push(p); w += s;
    });
    if (first.length) out.unshift({ label: 'Overview', key: 'overview', it: first });
    if (small.matches) out = single(out);
    var seen = {}; out.forEach(function (s) { while (seen[s.key]) s.key += '-2'; seen[s.key] = 1; });
    return out;
  }

  /* phone: one card per button, the indicators on their own */
  function single(list) {
    var out = [];
    list.forEach(function (s, i) {
      var c = s.it.filter(function (p) { return p.g && p.id !== 'p8case'; }), o = s.it.filter(function (p) { return c.indexOf(p) < 0; }), k = o.filter(function (p) { return p.id !== 'p8case'; });
      if (c.length + (k.length ? 1 : 0) < 2) { out.push(s); return; }
      if (k.length) out.push({ label: i ? s.label : 'Overview', key: i ? s.key : 'overview', it: k });
      c.forEach(function (p) { var l = SHORT[p.id] || title(p.el) || s.label; out.push({ label: l, key: slug(l), it: k.length ? [p] : o.concat(p), of: s.key }); });
    });
    return out;
  }

  /* ---------- chart handles: needed to redraw a chart at another height ---------- */
  Object.keys(A.charts || {}).forEach(function (k) {
    var f = A.charts[k]; if (typeof f !== 'function' || k === 'inv') return; var own = k === 'frame' || k === 'sparkline';
    function g(el, o) {
      var r = f.apply(this, arguments);
      if (el && el.nodeType === 1 && r && typeof r.redraw === 'function') el.__sx = { o: own ? null : o, r: r, h: !own && o ? +o.height || 0 : 0 };
      return r;
    }
    Object.keys(f).forEach(function (p) { g[p] = f[p]; }); A.charts[k] = g;
  });
  function charts(el) { return all('.ch', el).filter(function (c) { return c.__sx && c.offsetParent !== null; }); }
  function plotH(c) { var s = one('.ch-plot svg', c); return s ? +s.getAttribute('height') || s.clientHeight : 0; }
  function setH(c, h) {
    var x = c.__sx; if (isS(c)) { A.scH = h ? Math.max(180, h - x.off) : 0; x.r.redraw(); return; }
    if (!x.o) return; if (h) x.o.height = h - (x.off || 0); else if (x.h) x.o.height = x.h; else delete x.o.height;
    x.r.redraw();
  }
  function isS(c) { return c.classList.contains('v2-scc'); }                         /* the progress S-curve: height of its plot area = ADH.scH */
  function canH(c) {                                                                 /* does this chart kind follow a given height? tried once per chart */
    var x = c.__sx; if (isS(c)) return true; if (!x.o) return false;
    if (x.ok == null) { var n = plotH(c), t = Math.round(n) + 40; x.o.height = t; x.r.redraw(); var m = plotH(c); x.ok = m > n + 8; x.off = x.ok ? m - t : 0; setH(c, 0); }
    return x.ok;
  }
  function topOf(el) { var y = 0, e = el; while (e && e !== main && main.contains(e)) { y += e.offsetTop; e = e.offsetParent; } return e === main ? y : y - main.offsetTop; }

  /* ---------- fit the open section to the window: tables and charts give or take height ---------- */
  /** labels of the tiles that stand side by side take the same height, so that their figures stand on one line */
  function level() {
    all('.ui-kpis', main).forEach(function (k) {
      var L = all('.ui-kpi__lbl', k), rows = {}; L.forEach(function (e) { e.style.removeProperty('--sx-l'); });
      L.forEach(function (e) { var y = Math.round((e.closest('.ui-kpi') || e).getBoundingClientRect().top); if (e.offsetHeight) (rows[y] = rows[y] || []).push([e, e.offsetHeight]); });
      Object.keys(rows).forEach(function (y) {
        var h = rows[y].map(function (x) { return x[1]; }), a = Math.max.apply(null, h);
        if (a > Math.min.apply(null, h)) rows[y].forEach(function (x) { x[0].style.setProperty('--sx-l', a + 'px'); });
      });
    });
    all('.ui-card__hd p,.ui-kpis .ui-delta', main).forEach(function (p) { if (!p.title && p.scrollWidth > p.clientWidth + 1) p.title = p.textContent.trim(); });          /* cut texts can be read in full */
  }
  function fit() {
    if (S.print) return; if (!cur()) { level(); return; }
    var de = D.documentElement, bar0 = de.style.overflowY; if (!small.matches) de.style.overflowY = 'hidden';            /* sizes are read without the scroll bar of the page, or it would stay although the section fits */
    level(); main.classList.add('v2-bal'); main.removeAttribute('data-sx-tight'); main.style.paddingBottom = '';            /* v2-bal = design layer class: no transitions while sizes are read */
    try {
      measure(cur());
      if (!small.matches && D.scrollingElement.scrollHeight > window.innerHeight + 1) { main.setAttribute('data-sx-tight', ''); measure(cur()); }        /* still too tall: less air */
      var over = D.scrollingElement.scrollHeight - window.innerHeight;             /* the last pixels come out of the bottom margin: no scroll bar for a rounding difference */
      if (!small.matches && over > 0 && over < 7) main.style.paddingBottom = Math.max(0, parseFloat(getComputedStyle(main).paddingBottom) - over - 1) + 'px';
    } catch (e) { if (H.errors) H.errors.push(e); }
    de.style.overflowY = bar0; void main.offsetHeight; main.classList.remove('v2-bal');
  }
  function measure(sec) {
    var vis = sec.it.filter(function (p) { return p.el.offsetParent !== null; }); if (!vis.length) return;
    var grids = [], flex = [], ph = small.matches, lo = low();
    vis.forEach(function (p) { if (p.g && grids.indexOf(p.g) < 0) grids.push(p.g); });
    /* natural state */
    A.scH = 0;
    vis.forEach(function (p) {
      if (!p.g) return;
      all('.ui-tbl__wrap', p.el).forEach(function (t) { t.style.removeProperty('--sx-h'); });
      charts(p.el).forEach(function (c) {
        if (c.__sx.set) { c.__sx.set = 0; setH(c, 0); }
        else { var s = one('.ch-plot svg', c), pl = one('.ch-plot', c); if (s && pl && Math.abs(+s.getAttribute('width') - pl.clientWidth) > 1) c.__sx.r.redraw(); }
        if (isS(c)) c.__sx.off = plotH(c) - Math.round(Math.max(240, Math.min(420, Math.max(320, one('.ch-plot', c).clientWidth) * .36)));
      });
    });
    grids.forEach(function (g) { g.classList.add('v2-meas'); });
    var rows = [], top = 1e9, bot = 0;
    vis.forEach(function (p) {
      var e = p.el, y = topOf(e), h = e.offsetHeight; top = Math.min(top, y); bot = Math.max(bot, y + h);
      if (!p.g) return;
      var r = rows.filter(function (x) { return Math.abs(x.y - y) < 3 && x.g === p.g; })[0]; if (!r) rows.push(r = { y: y, g: p.g, c: [] });
      var card = { el: e, h: h, f: [] };
      if (!e.classList.contains('p7-lenswrap')) {
        all('.ui-tbl__wrap', e).forEach(function (t) {
          if (t.closest('.ch-table') || t.offsetParent === null) return;
          var full = t.scrollHeight + 2, now = t.offsetHeight; card.f.push({ t: t, now: now, min: Math.min(now, ph ? 280 : lo ? 130 : 200), max: Math.max(now, full) });
        });
        charts(e).forEach(function (c) { if (!canH(c)) return; var n = plotH(c); card.f.push({ c: c, now: n, min: ph ? Math.min(n, 200) : Math.min(n, isS(c) ? (lo ? 195 : 300) : lo ? 140 : 190), max: Math.max(n, Math.min(ph ? 380 : 560, Math.max(320, n * 1.7, c.clientWidth * 1.15))) }); });
      }
      r.c.push(card); flex = flex.concat(card.f);
    });
    grids.forEach(function (g) { g.classList.remove('v2-meas'); });
    if (!rows.length || !flex.length) return;
    var room = ph ? window.innerHeight - 160 - (bot - top) : window.innerHeight - (main.getBoundingClientRect().top + window.scrollY) - bot - parseFloat(getComputedStyle(main).paddingBottom), sum;     /* phone: the bar sits at the top edge, see show() */
    function cap(c, k) { return c.f.reduce(function (a, f) { return a + (k === 'dn' ? f.now - f.min : f.max - f.now); }, 0); }
    rows.forEach(function (r) {
      r.h = Math.max.apply(null, r.c.map(function (c) { return c.h; }));
      r.lo = Math.max.apply(null, r.c.map(function (c) { return c.h - cap(c, 'dn'); }));
      r.hi = Math.max.apply(null, r.c.map(function (c) { return c.h + cap(c, 'up'); }));
      r.to = r.h;
    });
    if (room < -2) { sum = rows.reduce(function (a, r) { return a + r.h - r.lo; }, 0); var k = sum ? Math.min(1, -room / sum) : 0; rows.forEach(function (r) { r.to = r.h - k * (r.h - r.lo); }); }
    else if (room > 16) { sum = rows.reduce(function (a, r) { return a + r.hi - r.h; }, 0); var g = sum ? Math.min(1, room / sum) : 0; rows.forEach(function (r) { r.to = r.h + g * (r.hi - r.h); }); }
    rows.forEach(function (r) {
      r.c.forEach(function (c) {
        var d = r.to - c.h, dn = d < 0, tot = cap(c, dn ? 'dn' : 'up'); if (Math.abs(d) < 2 || !tot) return;
        var q = Math.min(1, Math.abs(d) / tot);
        all('.v2-strip', c.el).forEach(function (s) { s.parentNode.removeChild(s); });            /* the design layer adds it again where it still fits */
        c.f.forEach(function (f) {
          var h = Math.floor(dn ? f.now - q * (f.now - f.min) : f.now + q * (f.max - f.now)); if (Math.abs(h - f.now) < 2) return;
          if (f.t) f.t.style.setProperty('--sx-h', h + 'px');
          else { f.c.__sx.set = 1; setH(f.c, h); }
        });
      });
    });
  }
  var tFit = 0; function fitLater(ms) { clearTimeout(tFit); tFit = setTimeout(fit, ms); }

  /* ---------- bar ---------- */
  function cur() { return S.list.filter(function (s) { return s.key === S.key; })[0] || null; }
  /* one icon for each section button, found by the words of its name */
  var PIC = [[/contractors|subcon/i, 'sx-hat'], [/work order/i, 'sx-doc'], [/^lift/i, 'm3-built'], [/traffic/i, 'sx-lights'], [/highlight/i, 'sx-mark'], [/dcma/i, 'sx-check'], [/interface/i, 'interface'], [/long-lead/i, 'sx-lead'], [/gating/i, 'materials'], [/hull block/i, 'sx-blocks'], [/^modules/i, 'm3-model'], [/cog$/i, 'sx-cog'], [/maturity/i, 'sx-steps'], [/weather/i, 'sx-cloud'], [/tags$/i, 'sx-tag'], [/shutdown/i, 'sx-power'], [/mobilis/i, 'sx-heli'], [/measured mile/i, 'sx-mile'], [/gap analysis/i, 'm3-float'], [/simulation/i, 'sx-sim'], [/^plan$/i, 'calendar'], [/^options$/i, 'sx-fork'], [/^tracking$/i, 'sx-track'], [/contingency/i, 'sx-shield'], [/after cut/i, 'sx-after'], [/lenses/i, 'sx-lens'], [/^forecast$/i, 'forecast'], [/tornado/i, 'sx-tornado'], [/\blog$|tracker|accounts/i, 'sx-table'],
    [/curve|trend|forecast|cumulative|burn/i, 'sx-curve'], [/risk|delay|variance|critical|alert|ncr|exception|late|issue/i, 'sx-alert'], [/cost|cash|value|budget|commit|payment|contract|change|claim|eac|cpi/i, 'sx-coin'], [/schedule|float|date|gantt|calendar|look|window|path|week/i, 'sx-clock'], [/mileston|gate/i, 'sx-flag'], [/people|manpower|manhour|trade|crew|resource|headcount/i, 'sx-people'], [/deliver|vendor|order|expedit|procure|logistic|lift|marine|vessel|material/i, 'sx-truck'], [/document|drawing|engineer|report|note|input/i, 'sx-doc'], [/quality|itr|punch|weld|test|complet|certif|approv/i, 'sx-check'], [/weight/i, 'm3-weight'], [/table|register|list|detail|record/i, 'sx-table'], [/product|perform|index|kpi|indicator/i, 'm3-spi'], [/progress|quantit|compare/i, 'm3-prog'], [/disciplin|system|package|scope/i, 'm3-disc']];
  function pic(l) { for (var i = 0; i < PIC.length; i++) if (PIC[i][0].test(l)) return PIC[i][1]; return 'sx-grid'; }
  Object.assign(A.icons.paths, {
    'sx-curve': 'M4 4v16h16M7 16c5 0 5-9 12-10', 'sx-alert': 'M12 4l9 16H3zM12 10v4M12 17h.01', 'sx-coin': 'M4 7h16v10H4zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7 12h.01M17 12h.01', 'sx-clock': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', 'sx-flag': 'M6 21V4h11l-2 4 2 4H6',
    'sx-people': 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM3 20c0-3.500 2.700-6 6-6s6 2.500 6 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c1.900.9 3 2.900 3 5.500', 'sx-truck': 'M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'sx-doc': 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6', 'sx-check': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.500l2.800 2.800L16 9.500',
    'sx-hat': 'M3 18h18M5 18v-3a7 7 0 0 1 14 0v3M10 8.300V12M14 8.300V12', 'sx-lights': 'M8 3h8v18H8zM12 8.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM12 13.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3zM12 18.500a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3z', 'sx-mark': 'M7 4h10v16l-5-4-5 4z', 'sx-lead': 'M6 3h12M6 21h12M8 3v3l4 6-4 6v3M16 3v3l-4 6 4 6v3', 'sx-blocks': 'M3 13h8v7H3zM13 13h8v7h-8zM8 4h8v7H8z', 'sx-cog': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18M3 12h18', 'sx-steps': 'M3 20h6v-5h5v-5h5V5h2', 'sx-cloud': 'M7 15a4 4 0 0 1 0-8 5 5 0 0 1 9.500 1A3.500 3.500 0 0 1 17 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3', 'sx-tag': 'M4 4h8l8 8-8 8-8-8zM8 8h.01', 'sx-power': 'M12 3v8M17.500 6.500a8 8 0 1 1-11 0', 'sx-heli': 'M5 4h15M12.500 4v3M9 7h6a5 5 0 0 1 5 5v2h-9a4 4 0 0 1-4-4H3V8h4.500zM8 18h11M11 14v4M16 14v4', 'sx-mile': 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', 'sx-sim': 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', 'sx-fork': 'M3 12h6M9 12c5 0 4-6 10-6M9 12c5 0 4 6 10 6M16 3l3 3-3 3M16 15l3 3-3 3', 'sx-track': 'M5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM19 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 17h7.500a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H17', 'sx-shield': 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', 'sx-after': 'M6 4v16M10 12h10M16 8l4 4-4 4', 'sx-lens': 'M12 13.500a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8 20a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM16 20a5 5 0 1 0 0-10 5 5 0 0 0 0 10z', 'sx-tornado': 'M12 3v18M4 6h16M6 10h12M8 14h8M10 18h4',
    'sx-table': 'M4 5h16v14H4zM4 10h16M10 10v9', 'sx-grid': 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'm3-model': 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', 'm3-built': 'M6 21V4h13M6 9l5-5M15 4v6M13 10h4v4h-4zM3 21h7', 'm3-prog': 'M4 20h16M7 20v-6M12 20V5M17 20V10',
    'm3-spi': 'M4 17a8 8 0 1 1 16 0M12 17l4-5M4 17h1.500M18.500 17H20', 'm3-delay': 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', 'm3-cause': 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5zM12 14.500v2', 'm3-float': 'M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4', 'm3-weight': 'M12 4v16M8 20h8M5 7h14M5 7l-2.500 6h5zM19 7l-2.500 6h5z', 'm3-disc': 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5'
  });

  function bar() {
    var b = one(':scope>.sx-bar', main);
    if (S.list.length < 2) { if (b) b.remove(); main.removeAttribute('data-sx'); main.removeAttribute('data-sx-tight'); main.style.paddingBottom = ''; return; }
    var sig = S.mod + '|' + S.list.map(function (s) { return s.key; }).join(',');
    if (!b) {
      b = D.createElement('div'); b.className = 'sx-bar no-print';
      var hd = one(':scope>.ui-page-hd', main), cut = one(':scope>.ui-page-hd+.p7-top', main); (cut || hd).insertAdjacentElement('afterend', b);
    }
    if (b.getAttribute('data-sig') !== sig) {
      b.setAttribute('data-sig', sig);
      b.innerHTML = '<div class="sx-tabs" role="tablist" aria-label="Sections of this page">' + S.list.map(function (s) { return '<button type="button" role="tab" class="sx-tab" data-sx-key="' + esc(s.key) + '">' + A.icon(pic(s.label), { cls: 'sm' }) + '<span>' + esc(s.label) + '</span></button>'; }).join('') + '</div>' +
        (D3[S.mod] != null && one('script[data-mod="model"]') ? '<a class="ui-btn sx-3d" href="#/model' + (D3[S.mod] ? '?' + D3[S.mod] : '') + '" aria-label="3D model">' + A.icon('quantity', { cls: 'sm' }) + '<span>3D model</span></a>' : '') +
        (many() ? '<button type="button" class="ui-btn sx-flt" aria-label="Filters" aria-expanded="false">' + A.icon('filter', { cls: 'sm' }) + '<span>Filters</span></button>' : '');
      var fb = many(); if (fb) fb.classList.add('sx-many');
    }
    main.setAttribute('data-sx', S.mod); S.bar = b;
    all('.sx-tab', b).forEach(function (t) { var on = t.getAttribute('data-sx-key') === S.key; t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1; if (on) reveal(t); });
  }
  function many() { var f = one(':scope>.ui-filterbar', main); return f && f.children.length > 2 ? f : null; }     /* several filters: folded away on phones and in low windows */
  function reveal(t) {
    var w = t.parentNode, l = t.offsetLeft - w.offsetLeft, r = l + t.offsetWidth;
    if (w.scrollWidth <= w.clientWidth + 1) return;
    var x = w.scrollLeft; if (l < x + 32) x = l - 32; else if (r > x + w.clientWidth - 48) x = r - w.clientWidth + 48; else return;
    if (w.scrollTo) w.scrollTo({ left: Math.max(0, x), behavior: still.matches ? 'auto' : 'smooth' }); else w.scrollLeft = x;
  }
  function paint(enter) {
    var s = cur(), on = s ? s.it.map(function (p) { return p.el; }) : [];
    S.ps.forEach(function (p) {
      var show = !s || on.indexOf(p.el) >= 0, was = p.el.classList.contains('sx-off');
      p.el.classList.toggle('sx-off', !show); p.el.classList.remove('sx-in');
      if (enter && show && was && !still.matches) { void p.el.offsetWidth; p.el.classList.add('sx-in'); }
    });
    /* a key indicator strip without visible tiles must not leave a gap */
    all(':scope>.ui-kpis', main).forEach(function (k) {
      var n = all(':scope>.ui-kpi:not(.sx-off)', k).length; if (S.mod === 'executive') k.classList.toggle('sx-off', !!s && !n);
      if (s) k.setAttribute('data-sx-n', n); else k.removeAttribute('data-sx-n');                 /* 4, 6 or 8 tiles: full rows without a filler */
    });
    var hd = one(':scope>.ui-page-hd h2', main), pt = D.getElementById('pageTitle'); var tx = hd ? hd.textContent.trim() : ''; main.toggleAttribute('data-sx-hd', !!(tx && pt && pt.textContent.trim().endsWith(tx)));       /* the title is in the top bar already */
    var sub = one(':scope>.ui-page-hd p', main); if (sub && !sub.title) sub.title = sub.textContent.trim();
  }
  /** the open section is part of the address, so a link, Back and a reload lead to it */
  function link(key) {
    var r = route(), q = Object.assign({}, r.q); if (key === S.list[0].key) delete q.s; else q.s = key; S.q = q.s || null; if ((r.q.s || '') === (q.s || '')) return;
    var u = '#/' + r.path.join('/') + (Object.keys(q).length ? '?' + Object.keys(q).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(q[k]); }).join('&') : '');
    try { history.replaceState(history.state, '', u); } catch (e) { /* file:// in some browsers */ }
  }
  function show(key, o) {
    if (!S.list.some(function (s) { return s.key === key; })) return; o = o || {};
    var chg = key !== S.key; S.key = S.keep = key; if (chg) all(':scope>.ui-grid>.v2-fill,:scope>.ui-kpis>.v2-fill', main).forEach(function (f) { f.remove(); });
    bar(); paint(chg && o.anim !== false); fit(); fitLater(240);
    if (chg && !o.quiet) {
      link(key);
      if (!small.matches) { if (window.scrollY > 0) window.scrollTo(0, 0); }
      else if (S.bar) {                                                             /* bring the bar to the top edge when the section needs the room */
        var hd = S.bar.previousElementSibling, y = hd.offsetTop + hd.offsetHeight + 6, long = D.scrollingElement.scrollHeight > window.innerHeight + 40;
        window.scrollTo({ top: long ? y : 0, behavior: still.matches ? 'auto' : 'smooth' });
      }
    }
  }

  /* ---------- keep up with the page ---------- */
  function apply() {
    if (S.busy) return; S.busy = 1;
    try {
      var r = route(), mod = r.path[0] || 'executive', same = mod === S.mod;
      if (skipPage(mod) || !one(':scope>.ui-page-hd', main)) { S.mod = mod; S.list = []; S.ps = pieces(mod); S.ps.forEach(function (p) { p.el.classList.remove('sx-off'); }); bar(); paint(false); return; }
      S.ps = pieces(mod); S.list = sections(mod, S.ps); S.mod = mod;
      /* S.keep = the section somebody asked for (button or address); without one the first section is open, also while cards still arrive */
      var want = r.q && r.q.s, has = function (k) { return S.list.some(function (s) { return s.key === k; }); };
      if (!same) S.keep = S.q = null; if (want && want !== S.q) S.keep = S.q = want;
      var k = S.keep, w0 = k && !has(k) && S.list.filter(function (s) { return s.of === k; })[0]; if (w0) k = w0.key;                    /* a link made on a wide screen */
      S.key = k && has(k) ? k : S.list[0] ? S.list[0].key : null;
      bar(); paint(false); if (!want && k && S.key === k && main.getAttribute('data-ready')) link(k);                                     /* a filter change drops the section from the address: put it back */
    } catch (e) { if (H.errors) H.errors.push(e); } finally { S.busy = 0; mo.takeRecords(); }
  }
  var mo = new MutationObserver(function (ms) {
    var hit = false, ready = false;
    for (var i = 0; i < ms.length && !(hit && ready); i++) {
      var m = ms[i]; if (m.type === 'attributes') { if (main.getAttribute('data-ready')) hit = ready = true; continue; }
      if (m.target === main || (m.target.matches && m.target.matches('.ui-grid,#kpis'))) hit = true;
    }
    if (hit) apply();
    if (ready) { fit(); requestAnimationFrame(function () { requestAnimationFrame(fit); }); fitLater(320); }
    else if (hit && main.getAttribute('data-ready')) fitLater(120);
  });
  mo.observe(main, { attributes: true, attributeFilter: ['data-ready'], childList: true, subtree: true });

  /* ---------- interaction ---------- */
  main.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('.sx-tab,.sx-flt'); if (!t) return;
    if (t.classList.contains('sx-flt')) { var on = main.classList.toggle('sx-flt-on'); t.setAttribute('aria-expanded', String(on)); fitLater(20); } else show(t.getAttribute('data-sx-key'));
  });
  if (small.addEventListener) small.addEventListener('change', function () { apply(); fit(); fitLater(300); });
  D.addEventListener('click', function (e) {                                          /* the menu entry of the open page leads back to its first section */
    var a = e.target.closest && e.target.closest('.ui-nav__a,#v2Tabbar a'), m = a && /^#\/([\w-]+)$/.exec(a.getAttribute('href') || ''); if (m && m[1] === S.mod && S.list[0]) show(S.list[0].key);
  }, true);
  main.addEventListener('keydown', function (e) {
    var t = e.target.closest && e.target.closest('.sx-tab'); if (!t) return;
    var ks = S.list.map(function (s) { return s.key; }), i = ks.indexOf(S.key), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? ks.length - 1 : -9;
    if (n === -9) return; e.preventDefault(); show(ks[(n + ks.length) % ks.length]); var f = one('.sx-tab[aria-selected=true]', main); if (f) f.focus();
  });
  var tSize = 0, vw = window.innerWidth, vh = window.innerHeight, was = low();
  window.addEventListener('resize', function () {
    if (window.innerWidth === vw && Math.abs(window.innerHeight - vh) < (small.matches ? 160 : 8)) return;   /* address bar of a phone */
    vw = window.innerWidth; vh = window.innerHeight; clearTimeout(tSize); tSize = setTimeout(function () { if (was !== low()) { was = low(); apply(); } fit(); fitLater(300); }, 160);
  });
  /* jump targets inside a closed section open that section first */
  var siv = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function () {
    var p = this.closest && this.closest('.sx-off'), s = p && S.list.filter(function (x) { return x.it.some(function (i) { return i.el === p; }); })[0];
    if (s) { show(s.key); return; }
    return siv.apply(this, arguments);
  };

  /* ---------- print: the whole page at the width of the paper, charts at their own height, long lists cut with a note ---------- */
  var ROWS = 60;
  /* long tables draw the rows in sight on the next frame: do it now, the print does not wait */
  function drawn(w) { var r = window.requestAnimationFrame; window.requestAnimationFrame = function (f) { f(); return 0; }; w.dispatchEvent(new Event('scroll')); window.requestAnimationFrame = r; }
  function open() {
    if (S.print || !S.list.length) return; S.print = 1; var wr = all('.ui-tbl__wrap', main).filter(function (w) { var t = one('table', w); return t && t.tBodies[0] && !w.closest('details:not([open])'); }); wr.forEach(function (w) { w.__sy = w.scrollTop; });
    main.classList.add('sx-all'); ['data-sx', 'data-sx-hd', 'data-sx-tight'].forEach(function (a) { main.removeAttribute(a); }); main.style.paddingBottom = ''; A.scH = 0;
    all('.ui-kpis', main).forEach(function (k) { var n = all('.ui-kpi', k).length; k.style.setProperty('--sx-k', n > 8 ? Math.ceil(n / 2) : Math.max(n, 4)); }); level();
    wr.forEach(function (w) {
      var t = one('table', w), v = one('.spacer', t), c = w.closest('.ui-card'), n; w.style.removeProperty('--sx-h');
      if (v) { w.style.height = '3000px'; drawn(w); w.style.height = ''; }
      n = v ? t.getAttribute('aria-rowcount') - 1 : t.tBodies[0].rows.length; if (c && t.scrollWidth > w.clientWidth) c.classList.add('sx-full');
      if (n > ROWS) { t.classList.add('sx-cut'); w.insertAdjacentHTML('afterend', '<p class="sx-more">First ' + ROWS + ' of ' + A.fmt.num(n, 0) + ' rows' + (one('.ui-tbl__bar .ui-btn', w.parentNode) ? '. The Excel export holds all of them.' : '.') + '</p>'); }
    });
    wr.forEach(function (w) { var t = one('table', w); if (t.scrollWidth > w.clientWidth) t.style.zoom = (0.95 * w.clientWidth / t.scrollWidth).toFixed(3); });
    all('.ch', main).forEach(function (c) { if (c.__sx && c.offsetParent !== null) { c.__sx.set = 0; setH(c, 0); if (!c.__sx.o) c.__sx.r.redraw(); } });
    /* charts of the design layer that were never drawn because their tile or card was closed */
    all('.v2-mc', main).forEach(function (m) {
      var w = Math.round(m.clientWidth), n = w >= 60 && m._v2w !== w && m._v2fn && m._v2fn(w); if (!n) return;
      m._v2w = w; m._v2tips = n.tips || []; m.setAttribute('aria-label', n.aria || ''); m.innerHTML = '<svg viewBox="0 0 ' + w + ' 46" width="' + w + '" height="46" aria-hidden="true" focusable="false">' + n.svg + '</svg>';
    });
    all('.v2-vm', main).forEach(function (m) { if (m._v2draw) m._v2draw(false); });
  }
  function close() {
    if (!S.print) return; S.print = 0; main.classList.remove('sx-all'); all('.sx-more', main).forEach(function (p) { p.remove(); }); all('.sx-full,.sx-cut', main).forEach(function (e) { e.classList.remove('sx-full', 'sx-cut'); }); all('.ui-tbl__wrap>table', main).forEach(function (t) { t.style.zoom = ''; });
    apply(); fit(); fitLater(260); all('.ui-tbl__wrap', main).forEach(function (w) { if (w.__sy != null) { w.scrollTop = w.__sy; w.__sy = null; if (one('.spacer', w)) drawn(w); } });
  }
  window.addEventListener('beforeprint', open); window.addEventListener('afterprint', close);
  var pr = window.print;
  window.print = function () { if (!S.list.length) return pr.call(window); open(); setTimeout(function () { pr.call(window); setTimeout(close, 400); }, 380); };

  H.sections = { show: show, get list() { return S.list.map(function (s) { return { key: s.key, label: s.label, n: s.it.length }; }); }, get current() { return S.key; }, fit: fit };
  if (main.getAttribute('data-ready')) { apply(); fit(); }

  /* the code of the pages is unpacked while nobody waits, and the tables of the 3D model, which most pages share, are read in the background, so that the next page is there at once.
     The server allows a number of requests a minute: the background only starts when enough of them are left for the person who works */
  function ahead() {
    var L = []; document.querySelectorAll('.ui-nav__a').forEach(function (a) { var n = (a.getAttribute('href') || '').replace('#/', '').split(/[/?]/)[0]; if (n && L.indexOf(n) < 0) L.push(n); }); try { performance.setResourceTimingBufferSize(3000); } catch (e) { /* older browser */ }
    var idle = function () { var b = document.getElementById('hubLoad'); return !document.hidden && (!b || b.hidden); }, used = function () { var t = performance.now() - 61000; return performance.getEntriesByType('resource').filter(function (e) { return e.initiatorType === 'fetch' && e.startTime > t; }).length; };
    (function next() { if (!L.length) return tables(); if (!idle()) return setTimeout(next, 700); var n = L.shift(); Promise.resolve(HUB.loadModule(n)).catch(function () {}).then(function () { setTimeout(next, 90); }); })();
    function tables() { if (!HUB.session || !HUB.scope) return; if (!idle() || used() > 22) return setTimeout(tables, 3000); HUB.loadModule('model').then(function (m) { return m && m.prepare && m.prepare(HUB.scope); }).catch(function () {}); }
  }
  (function wait() { var m = document.getElementById('main'); if (m && m.getAttribute('data-ready') && HUB.session) setTimeout(ahead, 1200); else setTimeout(wait, 600); })();
})();
