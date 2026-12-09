
  /* scenes pause when off-screen or when the tab is hidden (no work when nobody looks) */
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
  }, { rootMargin: '40px' }) : null;
  function mountScene(host, view) {
    if (!host || host.getAttribute('data-mounted')) return;
    host.innerHTML = scene(view);
    host.setAttribute('data-mounted', '1');
    if (io) io.observe(host);
    V2.scenes.push(host);
  }
  doc.addEventListener('visibilitychange', function () { root.classList.toggle('v2-hidden', doc.hidden); });

  function isoWeek(d) {
    var t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    var day = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - day);
    var y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 864e5 + 1) / 7);
  }

  /* ---------------------------------------------------------------- landing: server status line under the form, one entrance per session */
  function landing() {
    var lg = $('#hubLogin');
    mountScene($('.v2-scene[data-scene="land"]'), '110 150 900 710');
    var ver = $('#lgVer'), live = $('.v2-land__status .v2-live'), txt = $('#v2LinkTxt'), vv = $('#v2Ver');
    if (vv && H.version) vv.textContent = 'Release ' + H.version;
    function upd() {
      if (!ver || !live || !txt) return;
      var s = ver.textContent || '';
      if (/not reachable/i.test(s)) { live.setAttribute('data-state', 'off'); txt.textContent = 'Project server not reachable – retry shortly'; }
      else if (/connected/i.test(s)) { live.setAttribute('data-state', 'ok'); txt.textContent = 'Connected to the project server'; }
      else { live.setAttribute('data-state', 'wait'); txt.textContent = 'Connecting to the project server…'; }
    }
    if (ver && 'MutationObserver' in window) new MutationObserver(upd).observe(ver, { childList: true, characterData: true, subtree: true });
    upd();
    function shown() {                                               // the page composes itself once per session, only when it is really shown
      if (!lg || lg.hidden || RM.matches || SS.get('v2-land')) return;
      SS.set('v2-land', '1');
      lg.classList.add('v2-land-in');
      setTimeout(function () { lg.classList.remove('v2-land-in'); }, 1900);
    }
    if (lg && 'MutationObserver' in window) new MutationObserver(shown).observe(lg, { attributes: true, attributeFilter: ['hidden'] });
    shown();
  }

  /* ---------------------------------------------------------------- big light numerals with small units (Galeforth-style), text content unchanged */
  var UNIT_RE = /^(USD\s)?([+−\-]?[\d.,]+)(\s?(?:%|pp|d|t|M|bn|k|MH|M MH|×|x))?$/;
  function unitize(el) {
    if (el.getAttribute('data-v2')) return;
    el.setAttribute('data-v2', '1');
    var first = el.firstChild;
    if (!first || first.nodeType !== 3) return;                     // value text node comes first; a separate .ui-kpi__unit span may follow
    var s = first.nodeValue, m = UNIT_RE.exec(s.trim());
    if (!m || (!m[1] && !m[3])) return;
    var frag = doc.createDocumentFragment();
    if (m[1]) { var p = doc.createElement('span'); p.className = 'v2-pre'; p.textContent = m[1]; frag.appendChild(p); }
    var v = doc.createElement('span'); v.className = 'v2-val'; v.textContent = m[2]; frag.appendChild(v);
    if (m[3]) { var u = doc.createElement('span'); u.className = 'v2-u'; u.textContent = m[3]; frag.appendChild(u); }
    if (frag.textContent !== s.trim()) return;                       // never alter what the value reads
    el.replaceChild(frag, first);
  }
  function polish(scope) {
    $$('.ui-kpi__val:not([data-v2])', scope).forEach(unitize);
  }

  /* ---------------------------------------------------------------- Project pulse hero on the Executive Summary */
  function rag(v, g, a) { return v == null ? 'neutral' : v >= g ? 'ok' : v >= a ? 'warn' : 'crit'; }
  function countUp(el, to, dp) {
    if (RM.matches || !el || !isFinite(to)) return;
    var t0 = null, D = 900;
    var end = el.textContent;
    function ease(x) { return 1 - Math.pow(1 - x, 4); }
    function step(ts) {
      if (t0 === null) t0 = ts;
      var k = Math.min(1, (ts - t0) / D);
      el.textContent = k < 1 ? F.num(to * ease(k), dp) : end;
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function hero(main, scope) {
    var o = H.out && H.out.executive && H.out.executive[scope];
    var hd = $('.ui-page-hd', main), kp = $('#kpis', main);
    if (!o || !hd || !kp || $('.v2-hero', main)) return;
    var meta = (H.data && H.data.meta) || {}, dd = meta.data_date;
    var con = ((H._dimsSync || {}).con || {})[scope] || {};
    var scopeTxt = scope === 'ALL' ? 'All contracts' : scope + (con.contract_name ? ' · ' + con.contract_name : '');
    var act = o.actual, plan = o.plan;
    var strip = (o.strip || []).filter(function (s) { return s && s.fc; });
    var next = strip.filter(function (s) { return !dd || String(s.fc).slice(0, 10) > dd; })[0];
    var lbl = (H.ms && H.ms.STRIP_LABEL) || {};
    var w = dd ? isoWeek(new Date(dd + 'T00:00:00Z')) : null;
    function stat(name, val, unit, tone, tip) {
      return '<div' + (tip ? ' title="' + esc(tip) + '"' : '') + '><dt>' + esc(name) + '</dt><dd>' + (tone ? '<i class="v2-dot" data-rag="' + tone + '" aria-hidden="true"></i>' : '') +
        '<span class="v2-val">' + esc(val) + '</span>' + (unit ? '<small>' + esc(unit) + '</small>' : '') + '</dd></div>';
    }
    var spiTone = rag(o.spi, 0.95, 0.9), cpiTone = rag(o.cpi, 0.95, 0.9);
    var varPP = o.var_pp != null ? o.var_pp : (act != null && plan != null ? (act - plan) * 100 : null);
    var stats = stat('Plan', plan == null ? '–' : F.num(plan * 100, 1), plan == null ? '' : '%') +
      stat('Variance', varPP == null ? '–' : F.signed(varPP, function (x) { return F.num(x, 1); }), varPP == null ? '' : 'pp', varPP == null ? null : varPP >= 0 ? 'ok' : varPP >= -2 ? 'warn' : 'crit') +
      stat('SPI', o.spi == null ? '–' : F.num(o.spi, 3), '', spiTone) +
      (o.cpi != null ? stat('CPI', F.num(o.cpi, 3), '', cpiTone) : stat('Critical', o.crit == null ? '–' : F.int(o.crit), 'acts'));
    var nextHtml = next ? '<span class="v2-eyebrow">Next milestone</span><b>' + esc(lbl[next.id] || next.id) + '</b><span>Forecast ' + esc(F.date(next.fc)) +
      (next.slip != null && isFinite(next.slip) ? ' · <em data-tone="' + (next.slip > 0 ? 'crit' : 'ok') + '">' + esc(F.signed(next.slip, function (x) { return F.num(x, 0); })) + ' d vs BL</em>' : '') + '</span>' : '';
    var fg = o.first_gas_fc ? '<span class="v2-eyebrow">First gas forecast</span><b>' + esc(F.date(o.first_gas_fc)) + '</b><span>' +
      (o.first_gas_vs_tfc != null ? esc(F.signed(o.first_gas_vs_tfc, function (x) { return F.num(x, 0); })) + ' d vs TfC' : 'Schedule update at data date') + '</span>' : '';
    var sec = doc.createElement('section');
    sec.className = 'ui-card v2-hero';
    sec.setAttribute('aria-labelledby', 'v2HeroH');
    sec.innerHTML =
      '<div class="v2-hero__body">' +
      '<p class="v2-eyebrow" id="v2HeroH"><span class="v2-live" data-state="ok" aria-hidden="true"></span>Project pulse · ' + esc(scopeTxt) + '</p>' +
      '<div class="v2-hero__fig"><span class="v2-hero__num">' + (act == null ? '–' : F.num(act * 100, 1)) + '</span><span class="v2-hero__unit">%</span></div>' +
      '<p class="v2-hero__cap">Physical progress at data date <b>' + esc(F.date(dd)) + '</b>' + (w ? ' · week ' + w : '') + '</p>' +
      (act != null && plan != null ? '<div class="v2-track" role="img" aria-label="Actual ' + esc(F.pct(act)) + ' against plan ' + esc(F.pct(plan)) + '">' +
        '<span class="v2-track__fill" style="--v:' + Math.max(0, Math.min(1, act)).toFixed(4) + '"></span>' +
        '<span class="v2-track__plan" style="--v:' + Math.max(0, Math.min(1, plan)).toFixed(4) + '"><i>Plan</i></span></div>' : '') +
      '<dl class="v2-hero__stats">' + stats + '</dl>' +
      '</div>' +
      '<div class="v2-hero__stage" aria-hidden="true"><div class="v2-scene" data-scene="hero"></div>' +
      (nextHtml ? '<div class="v2-glass v2-glass--next">' + nextHtml + '</div>' : '') +
      (fg ? '<div class="v2-glass v2-glass--fg">' + fg + '</div>' : '') +
      '</div>';
    hd.parentNode.insertBefore(sec, kp);
    mountScene($('.v2-scene', sec), '360 196 880 440');
    var first = !SS.get('v2-pulse');
    SS.set('v2-pulse', '1');
    if (first && !RM.matches) {
      sec.classList.add('v2-hero--enter');
      countUp($('.v2-hero__num', sec), act * 100, 1);
      setTimeout(function () { sec.classList.remove('v2-hero--enter'); }, 1600);
    }
  }

  /* ---------------------------------------------------------------- navigation: one sliding active card, labels beside the rail, toggle wording, phone tab bar */
  var MQ900 = MQ('(max-width: 900px)'), MQ1200 = MQ('(max-width: 1200px)');
  var nav = null, ind = null, app = null, indOff = true, lastSb = null, sbT = 0;
  function sbState() {
    if (MQ900.matches) return 'drawer';
    var a = app && app.getAttribute('data-sidebar');
    if (a === 'rail' || a === 'expanded') return a;
    return MQ1200.matches ? 'rail' : 'expanded';
  }
  function placeInd(instant) {
    if (!nav || !ind) return;
    var a = $('.ui-nav__a[aria-current="page"]', nav);
    if (!a || !a.getClientRects().length) { ind.setAttribute('data-off', ''); indOff = true; return; }
    var nr = nav.getBoundingClientRect(), r = a.getBoundingClientRect();
    var jump = instant || indOff;
    if (jump) ind.setAttribute('data-instant', '');
    ind.style.setProperty('--y', Math.round(r.top - nr.top) + 'px');
    ind.style.height = Math.round(r.height) + 'px';
    ind.style.left = Math.round(r.left - nr.left) + 'px';
    ind.style.width = Math.round(r.width) + 'px';
    ind.style.right = 'auto';
    if (indOff) { ind.removeAttribute('data-off'); indOff = false; }
    if (jump) { void ind.offsetWidth; ind.removeAttribute('data-instant'); }
  }
  function navRendered() {
    if (!nav) return;
    $$('.ui-nav__a[data-tip]', nav).forEach(function (a) {        // the kit would put a tooltip under every link; labels show beside the rail instead
      a.setAttribute('data-v2-tip', a.getAttribute('data-tip'));
      a.removeAttribute('data-tip');
    });
    if (!ind || !nav.contains(ind)) {
      ind = doc.createElement('span');
      ind.className = 'v2-navind';
      ind.setAttribute('aria-hidden', 'true');
      ind.setAttribute('data-off', '');
      indOff = true;
      nav.appendChild(ind);
    }
    nav.classList.add('v2-ind');
    placeInd(true);
  }
  function syncToggle(st) {
    $$('.v2-sbtoggle').forEach(function (b) {
      b.removeAttribute('aria-pressed');
      var l = st === 'drawer' ? 'Close the menu' : st === 'rail' ? 'Expand the menu' : 'Collapse the menu to icons';
      b.setAttribute('aria-label', l);
      if (st === 'drawer') b.removeAttribute('data-tip'); else b.setAttribute('data-tip', l);
    });
  }
  function sbChanged() {
    var st = sbState();
    syncToggle(st);
    if (st !== lastSb) {
      if (lastSb === 'rail' && st === 'expanded' && !RM.matches && app) {   // labels fade in after the menu opens (rare action)
        app.classList.add('v2-sb-open');
        clearTimeout(sbT);
        sbT = setTimeout(function () { app.classList.remove('v2-sb-open'); }, 420);
      }
      if (lastSb !== null && A.tip) A.tip.hide();
      lastSb = st;
    }
    placeInd(true);
  }
  function railTip(e) {
    var a = e.target && e.target.closest ? e.target.closest('.ui-nav__a') : null;
    if (!a || !nav || !nav.contains(a) || sbState() !== 'rail' || !A.tip) return;
    if (e.type === 'focusin' && !a.matches(':focus-visible')) return;
    var label = a.getAttribute('data-v2-tip') || (($('.ui-nav__lbl', a) || {}).textContent || '');
    if (!label) return;
    A.tip.show(esc(label), -999, -999);
    var t = $('#ui-tip');
    if (!t) return;
    t.classList.add('v2-tip-rail');
    var r = a.getBoundingClientRect();
    t.style.left = Math.round(r.right + 10) + 'px';
    t.style.top = Math.round(r.top + (r.height - t.offsetHeight) / 2) + 'px';
  }
  function railTipOut(e) {
    var a = e.target && e.target.closest ? e.target.closest('.ui-nav__a') : null;
    if (!a || !nav || !nav.contains(a)) return;
    if (e.relatedTarget && a.contains(e.relatedTarget)) return;
    var t = $('#ui-tip');
    if (t && t.classList.contains('v2-tip-rail') && A.tip) A.tip.hide();
  }
  function syncTabbar() {
    var tb = $('#v2Tabbar');
    if (!tb) return;
    var first = ((H.route ? H.route().path : '') || '').split('/')[0], hit = false;
    $$('a[data-route]', tb).forEach(function (a) {
      if (a.getAttribute('data-route') === first) { a.setAttribute('aria-current', 'page'); hit = true; } else a.removeAttribute('aria-current');
    });
    var m = $('.ui-topbar__menu', tb);
    if (m) m.toggleAttribute('data-cur', !hit);                   // a module page: the Modules button carries the marker
  }
  function navInit() {
    nav = $('#nav'); app = $('.ui-app');
    if (!nav || !app) return;
    if ('MutationObserver' in window) {
      new MutationObserver(function (ms) {
        var re = false, cur = false;
        ms.forEach(function (m) {
          if (m.type === 'attributes') cur = true;
          else if (m.target === nav) for (var i = 0; i < m.addedNodes.length; i++) if (m.addedNodes[i] !== ind) re = true;
        });
        if (re) navRendered(); else if (cur) placeInd(false);
      }).observe(nav, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-current'] });
      new MutationObserver(sbChanged).observe(app, { attributes: true, attributeFilter: ['data-sidebar', 'class'] });
    }
    on(MQ900, sbChanged); on(MQ1200, sbChanged);
    if ('ResizeObserver' in window) {
      var q = 0;
      new ResizeObserver(function () { cancelAnimationFrame(q); q = requestAnimationFrame(function () { placeInd(true); }); }).observe(nav);
    }
    doc.addEventListener('mouseover', railTip);
    doc.addEventListener('focusin', railTip);
    doc.addEventListener('mouseout', railTipOut);
    doc.addEventListener('focusout', railTipOut);
    window.addEventListener('hashchange', syncTabbar);
    if ($('.ui-nav__a', nav)) navRendered();
    sbChanged();
    syncTabbar();
  }

  /* ---------------------------------------------------------------- top bar: the page title settles in when it changes */
  function watchTitle() {
    var h = $('#pageTitle');
    if (!h || !('MutationObserver' in window)) return;
    var last = h.textContent;
    new MutationObserver(function () {
      var t = h.textContent;
      if (t === last) return;
      last = t;
      if (RM.matches) return;
      h.classList.remove('v2-tin'); void h.offsetWidth; h.classList.add('v2-tin');
    }).observe(h, { childList: true, characterData: true, subtree: true });
  }

