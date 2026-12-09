  /* ---------------------------------------------------------------- page entrance – on a route change only (never on a contract or filter change)
     Sections rise in reading order, charts wipe in along their time axis, KPI micro-charts grow from their baselines. */
  var lastPath = null, enterT = 0;
  function enter(main) {
    if (RM.matches) return;
    var items = [];
    Array.prototype.forEach.call(main.children, function (el) {
      if (el.matches('.ui-kpis, .ui-grid')) Array.prototype.forEach.call(el.children, function (c) { if (!c.classList.contains('v2-gone')) items.push(c); });
      else items.push(el);
    });
    items.forEach(function (el, i) { el.style.setProperty('--i', String(Math.min(i, 14))); });
    var first = !SS.get('v2-intro');
    SS.set('v2-intro', '1');
    main.classList.remove('v2-enter', 'v2-first');
    void main.offsetWidth;
    main.classList.add('v2-enter');
    if (first) main.classList.add('v2-first');
    clearTimeout(enterT);
    enterT = setTimeout(function () {
      main.classList.remove('v2-enter', 'v2-first');
      items.forEach(function (el) { el.style.removeProperty('--i'); });
    }, first ? 2100 : 1600);
  }

  function onReady(main) {
    var st = main.getAttribute('data-ready') || '';
    var p = st.split(':'), route = p[0], scope = p[1];
    var page = route !== 'error' && route !== 'soon';
    var fresh = page && route !== lastPath;
    polish(main);
    if (route === 'executive') { hero(main, scope); microCharts(main, scope, fresh); execBoards(main, scope, fresh); }
    else main.classList.remove('v2-exec');
    if (route === 'progress') progressReady(main);
    syncTabbar();
    if (fresh) enter(main);
    if (page) balReady(main);
    lastPath = page ? route : null;
  }

  function watchMain() {
    var main = $('#main');
    if (!main || !('MutationObserver' in window)) return;
    var queued = false;
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        if (ms[i].type === 'attributes' && ms[i].attributeName === 'data-ready' && main.getAttribute('data-ready')) { onReady(main); return; }
      }
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; polish(main); });
    }).observe(main, { attributes: true, attributeFilter: ['data-ready'], childList: true, subtree: true });
  }

  /* ---------------------------------------------------------------- tooltips: the first one fades in, the next ones within 400 ms appear instantly */
  /* ---------------------------------------------------------------- hover intent: content that renders under a resting pointer
     (after sign-in or a page change) does not pop its tooltip until the pointer really moves; keyboard focus and taps are unaffected */
  var ptr = { x: -1, y: -1, moved: true, via: '' };
  function hoverIntent() {
    function at(e) { if (e.clientX !== ptr.x || e.clientY !== ptr.y) { ptr.x = e.clientX; ptr.y = e.clientY; ptr.moved = true; } }
    doc.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') { at(e); ptr.via = 'move'; } }, { capture: true, passive: true });
    doc.addEventListener('pointerdown', function () { ptr.moved = true; }, true);
    doc.addEventListener('mouseover', function (e) { at(e); ptr.via = 'hover'; }, true);   // boundary events come before pointermove: a new position is a real move
    doc.addEventListener('focusin', function () { ptr.via = 'focus'; }, true);
    doc.addEventListener('keydown', function () { ptr.via = 'key'; }, true);
    var main = $('#main');
    if (main && window.MutationObserver) new MutationObserver(function () { ptr.moved = false; }).observe(main, { childList: true });
  }

  function tipTiming() {
    if (!A.tip) return;
    var show = A.tip.show, hide = A.tip.hide, last = 0;
    A.tip.show = function () {
      if (ptr.via === 'hover' && !ptr.moved) return;               // not a hover the user made
      var el = $('#ui-tip');
      if (el) el.classList.remove('v2-tip-rail');
      var r = show.apply(A.tip, arguments);
      el = $('#ui-tip');
      if (el) el.toggleAttribute('data-instant', Date.now() - last < 400);
      return r;
    };
    A.tip.hide = function () {
      var el = $('#ui-tip');
      if (el && !el.hidden) last = Date.now();
      return hide.apply(A.tip, arguments);
    };
  }

  /* ---------------------------------------------------------------- theme switch: circular reveal from the toggle (View Transitions), rare action */
  var lastToggle = null;
  doc.addEventListener('pointerdown', function (e) { var b = e.target.closest && e.target.closest('[data-action="theme"]'); if (b) lastToggle = b; }, true);
  doc.addEventListener('keydown', function (e) { var b = e.target.closest && e.target.closest('[data-action="theme"]'); if (b) lastToggle = b; }, true);
  function themeReveal() {
    if (!A.theme || !A.theme.set) return;
    var set = A.theme.set;
    A.theme.set = function (t) {
      var self = this, args = arguments;
      if (!doc.startViewTransition || RM.matches || doc.hidden) { set.apply(self, args); syncThemeColor(); return; }
      var b = lastToggle && lastToggle.isConnected ? lastToggle.getBoundingClientRect() : null;
      var x = b ? b.left + b.width / 2 : innerWidth - 40, y = b ? b.top + b.height / 2 : 40;
      var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.classList.add('v2-vt');
      var vt = doc.startViewTransition(function () { set.apply(self, args); syncThemeColor(); });
      vt.ready.then(function () {
        root.animate({ clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + r + 'px at ' + x + 'px ' + y + 'px)'] },
          { duration: 520, easing: 'cubic-bezier(.77, 0, .175, 1)', pseudoElement: '::view-transition-new(root)' });
      }).catch(function () { /* transition skipped */ });
      vt.finished.then(function () { root.classList.remove('v2-vt'); }, function () { root.classList.remove('v2-vt'); });
    };
  }

  /* ---------------------------------------------------------------- boot */
  function boot() {
    syncThemeColor();
    doc.addEventListener('adh:theme', syncThemeColor);
    scInstall();
    chartCapture();
    xlsxInstall();
    landing();
    navInit();
    watchTitle();
    watchMain();
    hoverIntent();
    tipTiming();
    themeReveal();
    root.classList.add('v2');
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();
})();
