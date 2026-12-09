
  /* ---------------------------------------------------------------- Executive · contract board and variance trend matrix (release 1.4)
     The same snapshot the kit draws as a grouped bar chart (#e-pc) and a four-column table (#e-pct) – fact_kpi_snapshot
     K-SCH-01…04 per contract – is drawn as
     · a contract progress board: one bullet bar per contract – actual (ink) against the plan marker (stone), the shortfall
       hatched or the lead filled in its status colour, the status chip, variance, SPI and this week's progress against the
       week's plan;
     · a variance trend matrix: actual − plan (pp) for the last weeks per contract on a diverging scale (brick = behind,
       spruce = ahead, grey = within ±0.5 pp; every cell also prints its signed value), the 4-week change and SPI.
     A contract opens its S-curve, as the kit's table did. The kit's chart and table stay in the page, hidden; with no snapshot
     rows to draw they stay as they are. */
  var CB = { ro: null };
  var PROG_LBL = { ok: 'On plan', warn: 'Behind plan', crit: 'Critical', neutral: 'No data' };
  function pctTxt(v) { return fin(v) ? F.num(v * 100, 1) + '%' : '–'; }
  function idxTxt(v) { return fin(v) ? F.num(v, 2) : '–'; }
  function ppTxt(v) { return fin(v) ? pp(v) : '–'; }
  function tline(label, val) { return '<div class="tip-row tip-row--plain">' + esc(label) + '<span>' + esc(val) + '</span></div>'; }
  function calc() { return H.calc || {}; }
  function progRag(a, p) { var c = calc(); return c.rag && c.rag.prog ? c.rag.prog(a, p) : (a >= p * 0.95 ? 'ok' : a >= p * 0.9 ? 'warn' : 'crit'); }
  function idxRag(v) { var c = calc(); return c.rag && c.rag.idx ? c.rag.idx(v) : (!fin(v) ? 'neutral' : v >= 0.95 ? 'ok' : v >= 0.9 ? 'warn' : 'crit'); }
  function addD(d, n) { var c = calc(); if (c.addDays) return c.addDays(d, n); var t = new Date(dms(d) + n * 864e5); return t.toISOString().slice(0, 10); }
  function dvBin(v) {
    if (!fin(v)) return '';
    var a = Math.abs(v), s = a < 0.5 ? 0 : a < 2 ? 1 : a < 5 ? 2 : a < 10 ? 3 : 4;
    return s ? (v < 0 ? 'n' : 'p') + s : '0';
  }
  function wkLabel(w) { return 'W' + isoWeek(new Date(dms(w))); }

  /* weekly K-SCH-01…04 per contract up to the data date */
  function kpiWeeks(t, keys, dd) {
    var want = { 'K-SCH-01': 'plan', 'K-SCH-02': 'actual', 'K-SCH-03': 'vpp', 'K-SCH-04': 'spi' }, by = {}, wk = {};
    keys.forEach(function (k) { by[k] = {}; });
    ((t && t.kpi) || []).forEach(function (r) {
      var f = want[r.kpi_id], m = by[r.scope_id];
      if (!f || !m || r.kpi_value === '' || r.kpi_value == null) return;
      var w = String(r.week_ending || '').slice(0, 10), v = Number(r.kpi_value);
      if (!w || w > dd || !isFinite(v)) return;
      (m[w] = m[w] || {})[f] = v;
      wk[w] = 1;
    });
    Object.keys(by).forEach(function (k) {
      Object.keys(by[k]).forEach(function (w) {
        var o = by[k][w];
        if (!fin(o.vpp) && fin(o.plan) && fin(o.actual)) o.vpp = (o.actual - o.plan) * 100;
      });
    });
    return { by: by, weeks: Object.keys(wk).sort() };
  }

  function contractRows(f, ks, names, dd) {
    var prev = addD(dd, -7);
    return Object.keys(f.per_contract).map(function (k) {
      var c = f.per_contract[k] || {}, m = ks.by[k] || {}, now = m[dd] || {}, pw = m[prev] || {};
      var plan = fin(c.plan) ? c.plan : now.plan, act = fin(c.actual) ? c.actual : now.actual;
      var vpp = fin(c.var_pp) ? c.var_pp : fin(plan) && fin(act) ? (act - plan) * 100 : null;
      return {
        k: k, name: names[k] || '', plan: plan, actual: act, vpp: vpp, spi: fin(c.spi) ? c.spi : now.spi,
        wkA: fin(act) && fin(pw.actual) ? (act - pw.actual) * 100 : null, wkP: fin(plan) && fin(pw.plan) ? (plan - pw.plan) * 100 : null,
        m: m
      };
    }).filter(function (r) { return fin(r.plan) && fin(r.actual); });
  }

  function drill(k) { if (!k) return; if (A.tip) A.tip.hide(); H.setScope(k); H.go('progress'); }
  function retitle(card, title, sub) {
    var h = $('.ui-card__hd h2', card), p = $('.ui-card__hd p', card);
    if (h) h.textContent = title;
    if (p && sub) p.textContent = sub;
  }
  function tipBind(el, sel, fn) {
    var cur = null;
    function tipOpen() { var x = doc.getElementById('ui-tip'); return !!(x && !x.hidden); }
    function at(e) {
      if (ptr.via === 'hover' && !ptr.moved) return;                // rendered under a resting pointer – wait for a real move
      var t = e.target.closest ? e.target.closest(sel) : null;
      if (t && !el.contains(t)) t = null;
      if (t && t === cur && tipOpen()) return;                       // still on the same mark
      cur = t;
      var html = t ? fn(t) : null;
      if (!html) { if (A.tip) A.tip.hide(); return; }
      var a = $('.v2-cb__act', t), r = t.getBoundingClientRect(), x = a ? a.getBoundingClientRect().right : r.left + r.width / 2;   // bars: at the data end
      if (A.tip) A.tip.show(html, x, r.bottom);
    }
    el.addEventListener('mouseover', at);
    el.addEventListener('mousemove', at);                            // a pointer resting on a mark after a scroll shows the tip on its first move
    el.addEventListener('mouseout', function (e) {
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      cur = null;
      if (A.tip) A.tip.hide();
    });
  }

  /* 1 ─ contract progress board */
  function boardRow(r, i) {
    var a = clamp(r.actual, 0, 1), p = clamp(r.plan, 0, 1), rag = r.actual >= r.plan + 0.005 ? 'ok' : progRag(r.actual, r.plan);
    var lbl = r.actual >= r.plan + 0.005 ? 'Ahead of plan' : PROG_LBL[rag] || 'Info';
    var tone = a >= p ? 'ok' : rag === 'ok' ? 'mute' : rag, srag = idxRag(r.spi);
    var wk = fin(r.wkA) ? '<span>This week <b>' + esc(pp(r.wkA)) + '</b>' + (fin(r.wkP) ? ' · plan ' + esc(pp(r.wkP)) : '') + '</span>' : '';
    var aria = r.k + ' ' + r.name + ': actual ' + pctTxt(r.actual) + ', plan ' + pctTxt(r.plan) + ', variance ' + ppTxt(r.vpp) + ', SPI ' + idxTxt(r.spi) + ', ' + lbl.toLowerCase() + '. Opens the S-curve.';
    return '<li><button type="button" class="v2-cb__row" data-k="' + esc(r.k) + '" aria-label="' + esc(aria) + '" style="--a:' + a.toFixed(4) + ';--p:' + p.toFixed(4) +
      ';--lo:' + Math.min(a, p).toFixed(4) + ';--hi:' + Math.max(a, p).toFixed(4) + ';--i:' + i + '">' +
      '<span class="v2-cb__hd"><span class="v2-cb__id">' + esc(r.k) + '</span><span class="v2-cb__nm">' + esc(r.name) + '</span>' +
      '<span class="ui-rag" data-rag="' + rag + '">' + esc(lbl) + '</span></span>' +
      '<span class="v2-cb__trk" data-i="' + i + '"><i class="v2-cb__gap" data-tone="' + tone + '"></i><i class="v2-cb__act"></i><i class="v2-cb__pl"></i></span>' +
      '<span class="v2-cb__val">' + esc(F.num(r.actual * 100, 1)) + '<small>%</small></span>' +
      '<span class="v2-cb__ft"><span>Plan <b>' + esc(pctTxt(r.plan)) + '</b></span><span>Variance <b>' + esc(ppTxt(r.vpp)) + '</b></span>' +
      '<span>SPI <b class="v2-rdot" data-rag="' + srag + '">' + esc(idxTxt(r.spi)) + '</b></span>' + wk + '</span></button></li>';
  }
  function boardTip(r) {
    return head(r.k + ' · ' + r.name) + trow('k-actual', 'Actual', pctTxt(r.actual)) + trow('k-pv', 'Plan', pctTxt(r.plan)) +
      tline('Variance', ppTxt(r.vpp)) + tline('SPI', idxTxt(r.spi)) +
      (fin(r.wkA) ? tline('Progress this week', pp(r.wkA) + (fin(r.wkP) ? ' (plan ' + pp(r.wkP) + ')' : '')) : '');
  }
  function board(host, rows, dd, fresh) {
    var card = host.closest('.ui-card'), old = card && $('.v2-cbw', card);
    if (!card) return;
    if (old) old.parentNode.removeChild(old);
    var w = doc.createElement('div');
    w.className = 'v2-cbw';
    w.innerHTML = '<ol class="v2-cb' + (fresh && !RM.matches ? ' is-new' : '') + '">' + rows.map(boardRow).join('') + '</ol>' +
      '<p class="v2-cb__lg" aria-hidden="true"><span><i class="v2-lk v2-lk--act"></i>Actual</span><span><i class="v2-lk v2-lk--pl"></i>Plan at data date</span>' +
      '<span><i class="v2-lk v2-lk--short"></i>Shortfall</span><span><i class="v2-lk v2-lk--lead"></i>Lead</span><span class="v2-cb__lg-x">Bar = 0–100 % physical progress</span></p>';
    host.classList.add('v2-kit-off');
    host.insertAdjacentElement('afterend', w);
    retitle(card, 'Physical progress by contract', 'Actual against plan at data date ' + F.date(dd) + ' · this week’s progress · select a contract to open its S-curve');
    w.addEventListener('click', function (e) { var b = e.target.closest ? e.target.closest('[data-k]') : null; if (b) drill(b.getAttribute('data-k')); });
    tipBind(w, '.v2-cb__trk', function (t) { var r = rows[+t.getAttribute('data-i')]; return r ? boardTip(r) : null; });
    if (fresh && !RM.matches) setTimeout(function () { var o = $('.v2-cb', w); if (o) o.classList.remove('is-new'); }, 1800);
  }

  /* 2 ─ variance trend matrix */
  function d4Of(r, all, dd) {                                      // change of the variance against the snapshot four weeks earlier
    var li = all.indexOf(dd), now = li >= 0 ? (r.m[dd] || {}).vpp : null, j = li - 4;
    if (!fin(now)) now = r.vpp;
    while (j >= 0 && !fin((r.m[all[j]] || {}).vpp)) j--;
    return fin(now) && j >= 0 ? now - r.m[all[j]].vpp : null;
  }
  function cols(W) { return { names: W >= 560, spi: W >= 620 }; }
  function weeksFor(W, n, c) {
    var fixed = (c.names ? 150 : 50) + 70 + (c.spi ? 76 : 0) + 6;
    return clamp(Math.floor((W - fixed) / 45), 3, Math.min(12, n));
  }
  function trendTone(d) { return !fin(d) ? '' : d > 0.05 ? 'ok' : d < -0.05 ? 'crit' : 'flat'; }
  function matrixHTML(rows, weeks, dd, fresh, c) {
    var hd = '<tr><th scope="col" class="v2-vm__k">Contract</th>' + weeks.map(function (w) {
      return '<th scope="col" class="v2-vm__w' + (w === dd ? ' is-now' : '') + '"><abbr title="Week ending ' + esc(F.date(w)) + '">' + esc(wkLabel(w)) + '</abbr></th>';
    }).join('') + '<th scope="col" class="v2-vm__d"><abbr title="Change of the variance over the last 4 weekly snapshots">Δ 4 wk</abbr></th>' + (c.spi ? '<th scope="col" class="v2-vm__s">SPI</th>' : '') + '</tr>';
    var body = rows.map(function (r, ri) {
      var cells = weeks.map(function (w, ci) {
        var v = (r.m[w] || {}).vpp;
        return '<td class="v2-vm__c' + (w === dd ? ' is-now' : '') + '" data-b="' + dvBin(v) + '" data-r="' + ri + '" data-w="' + esc(w) + '" style="--c:' + ci + '">' + (fin(v) ? esc(sgnTxt(v)) : '–') + '</td>';
      }).join('');
      var tone = trendTone(r.d4), arr = tone === 'ok' ? '↗' : tone === 'crit' ? '↘' : tone === 'flat' ? '→' : '';
      var aria = r.k + ' ' + r.name + ': variance ' + ppTxt(r.vpp) + ' at data date' + (fin(r.d4) ? ', change over 4 weeks ' + pp(r.d4) : '') + ', SPI ' + idxTxt(r.spi) + '. Opens the S-curve.';
      return '<tr tabindex="0" data-k="' + esc(r.k) + '" aria-label="' + esc(aria) + '"><th scope="row" class="v2-vm__k" title="' + esc(r.k + ' · ' + r.name) + '"><b>' + esc(r.k) + '</b>' + (c.names ? '<span>' + esc(r.name) + '</span>' : '') + '</th>' + cells +
        '<td class="v2-vm__d"' + (tone ? ' data-tone="' + tone + '"' : '') + '>' + (arr ? '<i aria-hidden="true">' + arr + '</i>' : '') + (fin(r.d4) ? esc(sgnTxt(r.d4)) : '–') + '</td>' +
        (c.spi ? '<td class="v2-vm__s" data-rag="' + idxRag(r.spi) + '">' + esc(idxTxt(r.spi)) + '</td>' : '') + '</tr>';
    }).join('');
    var edges = [[1, '−10'], [2, '−5'], [3, '−2'], [4.5, '0'], [6, '+2'], [7, '+5'], [8, '+10']];
    var lg = '<div class="v2-vm__lg" aria-hidden="true"><span>Behind</span><span class="v2-vm__ramp">' +
      ['n4', 'n3', 'n2', 'n1', '0', 'p1', 'p2', 'p3', 'p4'].map(function (b) { return '<i data-b="' + b + '"></i>'; }).join('') +
      edges.map(function (e) { return '<em style="--x:' + (e[0] / 9).toFixed(4) + '">' + e[1] + '</em>'; }).join('') +
      '</span><span>Ahead</span><span class="v2-vm__lg-u">pp · grey = within ±0.5</span></div>';
    return '<div class="v2-vm__wrap" role="region" tabindex="0" aria-label="Variance trend by contract, weeks ' + esc(wkLabel(weeks[0])) + ' to ' + esc(wkLabel(weeks[weeks.length - 1])) + '">' +
      '<table class="v2-vm__t' + (fresh && !RM.matches ? ' is-new' : '') + '"><caption class="sr-only">Actual minus plan physical progress in percentage points, per contract and week ending; change over four weeks' + (c.spi ? '; SPI at the data date' : '') + '</caption>' +
      '<thead>' + hd + '</thead><tbody>' + body + '</tbody></table></div>' + lg;
  }
  function readout(rows) {                                         // what the matrix says, in three numbers
    function blk(tip, t, list, tone) {
      return '<div class="v2-vm__ro-b" title="' + esc(tip) + '"' + (tone ? ' data-tone="' + tone + '"' : '') + '><span class="v2-vm__ro-t">' + esc(t) + '</span><b>' + list.length + '<small> of ' + rows.length + '</small></b>' +
        '<span class="v2-vm__ro-k">' + (list.length ? esc(list.map(function (r) { return r.k; }).join(' · ')) : 'none') + '</span></div>';
    }
    var behind = rows.filter(function (r) { return fin(r.vpp) && r.vpp <= -0.5; }), worse = rows.filter(function (r) { return trendTone(r.d4) === 'crit'; }),
      better = rows.filter(function (r) { return trendTone(r.d4) === 'ok'; });
    return '<div class="v2-vm__ro">' + blk('Variance at data date −0.5 pp or worse', 'Behind plan', behind, behind.length ? 'crit' : 'ok') + blk('Variance fell over the last 4 weekly snapshots', 'Worsening', worse, worse.length ? 'crit' : '') + blk('Variance rose over the last 4 weekly snapshots', 'Improving', better, better.length ? 'ok' : '') + '</div>';
  }
  function sgnTxt(v) { return F.signed(v, function (x) { return F.num(x, 1); }); }
  function matrixTip(r, w) {
    var o = r.m[w] || {};
    return head(r.k + ' · ' + r.name) + '<div class="tip-sub">Week ending ' + esc(F.date(w)) + '</div>' +
      trow('k-actual', 'Actual', pctTxt(o.actual)) + trow('k-pv', 'Plan', pctTxt(o.plan)) + tline('Variance', ppTxt(o.vpp)) + tline('SPI', idxTxt(o.spi));
  }
  function matrixExport(rows, weeks, dd) {
    var cl = [{ label: 'Contract', type: 'text', width: 10 }, { label: 'Contract name', type: 'text', width: 34 }]
      .concat(weeks.map(function (w) { return { label: wkLabel(w) + '\n' + F.date(w), type: 'num', width: 12, v2: { div: 1 } }; }))
      .concat([{ label: 'Plan at data date', type: 'pct', width: 12 }, { label: 'Actual at data date', type: 'pct', width: 12 },
        { label: 'Variance (pp)', type: 'num', width: 12, v2: { div: 1 } }, { label: 'Δ 4 weeks (pp)', type: 'num', width: 12, v2: { trend: 1 } },
        { label: 'SPI', type: 'num', width: 9, v2: { rag: 'idx' } }]);
    var r2 = function (v, k) { return fin(v) ? Math.round(v * k) / k : null; };
    var data = rows.map(function (r) {
      return [r.k, r.name].concat(weeks.map(function (w) { return r2((r.m[w] || {}).vpp, 100); })).concat([r.plan, r.actual, r2(r.vpp, 100), r2(r.d4, 100), r2(r.spi, 1000)]);
    });
    var t = new Date(), ymd = t.getFullYear() + ('0' + (t.getMonth() + 1)).slice(-2) + ('0' + t.getDate()).slice(-2);
    A.xlsx.download('ADH_variance_trend_by_contract_' + ymd, 'Variance trend', cl, data,
      { title: 'Variance trend by contract · actual − plan (pp) per week ending · data date ' + F.date(dd),
        v2: { note: 'Week columns and Variance: actual − plan in percentage points – brick = behind plan, spruce = ahead, grey = within ±0.5 pp. Δ 4 weeks = change of the variance against the snapshot four weeks earlier.' } });
    if (A.toast) A.toast('Exported ' + data.length + (data.length === 1 ? ' contract' : ' contracts') + ' × ' + weeks.length + ' weeks to .xlsx', { tone: 'ok', title: 'Export ready' });
  }
  function matrix(host, rows, ks, dd, fresh) {
    var card = host.closest('.ui-card'), old = card && $('.v2-vm', card);
    if (!card) return;
    if (old) { if (CB.ro) CB.ro.unobserve(old); old.parentNode.removeChild(old); }
    var all = ks.weeks.filter(function (w) { return w <= dd; });
    if (!all.length) return;
    rows.forEach(function (r) { r.d4 = d4Of(r, all, dd); });
    var w = doc.createElement('div');
    w.className = 'v2-vm';
    w.innerHTML = '<div class="ui-tbl__bar"><button type="button" class="ui-btn ui-btn--sm" data-v2x>' + (A.icon ? A.icon('download', { cls: 'sm' }) : '') + 'Export .xlsx</button>' +
      '<span class="ui-tbl__info" aria-live="polite"></span></div><div class="v2-vm__body"></div>' + readout(rows);
    host.classList.add('v2-kit-off');
    host.insertAdjacentElement('afterend', w);
    retitle(card, 'Variance trend by contract', 'Actual − plan (pp) per week ending · change over the last 4 weeks · select a row to open its S-curve');
    var st = { key: '' };
    function render(n, c, first) {
      $('.v2-vm__body', w).innerHTML = matrixHTML(rows, all.slice(-n), dd, first && fresh, c);
      $('.ui-tbl__info', w).textContent = rows.length + (rows.length === 1 ? ' contract' : ' contracts') + ' · ' + n + ' weeks';
    }
    function draw(first) {
      var W = Math.round(w.clientWidth);
      if (W < 120) return;
      var c = cols(W), n = weeksFor(W, all.length, c), key = W + '|' + n + '|' + c.names + c.spi;
      if (!first && key === st.key) return;
      if (!first && st.W === W) return;
      render(n, c, first);
      var wrap = $('.v2-vm__wrap', w);
      while (n > 3 && wrap && wrap.scrollWidth > wrap.clientWidth + 1) { n--; render(n, c, first); wrap = $('.v2-vm__wrap', w); }   // fit, never scroll when avoidable
      st.key = key; st.W = W;
    }
    draw(true);
    if (fresh && !RM.matches) setTimeout(function () { var t = $('.v2-vm__t', w); if (t) t.classList.remove('is-new'); }, 1600);
    w._v2draw = draw;
    if ('ResizeObserver' in window) {
      if (!CB.ro) CB.ro = new ResizeObserver(function (es) { es.forEach(function (e) { if (e.target.isConnected && e.target._v2draw) e.target._v2draw(false); }); });
      CB.ro.observe(w);
    }
    $('[data-v2x]', w).addEventListener('click', function () { matrixExport(rows, all.slice(-12), dd); });     // the file always carries 12 weeks
    w.addEventListener('click', function (e) {
      var tr = e.target.closest ? e.target.closest('tr[data-k]') : null;
      if (tr && w.contains(tr)) drill(tr.getAttribute('data-k'));
    });
    w.addEventListener('keydown', function (e) {
      var tr = e.target.closest ? e.target.closest('tr[data-k]') : null;
      if (!tr || e.target !== tr) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drill(tr.getAttribute('data-k')); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var nx = e.key === 'ArrowDown' ? tr.nextElementSibling : tr.previousElementSibling;
        if (nx) { e.preventDefault(); nx.focus(); }
      }
    });
    tipBind(w, 'td.v2-vm__c', function (td) { var r = rows[+td.getAttribute('data-r')]; return r ? matrixTip(r, td.getAttribute('data-w')) : null; });
  }

  function execBoards(main, scope, fresh) {
    var pcH = $('#e-pc', main), ptH = $('#e-pct', main), f = H.exec && H.exec._p && H.exec._p[scope];
    if (!pcH || !ptH || !f || !f.per_contract || !Object.keys(f.per_contract).length || !H.exec.load) return;
    var tok = main.getAttribute('data-ready');
    Promise.all([H.exec.load(), H.data && H.data.dims ? H.data.dims() : null]).then(function (res) {
      if (!pcH.isConnected || main.getAttribute('data-ready') !== tok) return;          // the page has moved on
      var dd = String(((H.data || {}).meta || {}).data_date || '').slice(0, 10), con = (res[1] && res[1].con) || {}, names = {};
      Object.keys(f.per_contract).forEach(function (k) { names[k] = (con[k] || {}).contract_name || ''; });
      var ks = kpiWeeks(res[0], Object.keys(f.per_contract), dd), rows = contractRows(f, ks, names, dd);
      if (!rows.length || !dd) return;
      board(pcH, rows, dd, fresh);
      matrix(ptH, rows, ks, dd, fresh);
    }).catch(function (err) { if (H.errors) H.errors.push(err); });
  }

