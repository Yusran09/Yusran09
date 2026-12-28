/* Small motions of the hub: an icon moves the way the thing works, a pressed button answers, a digit rolls when its value changes.
   They say nothing of their own: with "reduce motion" switched on in the system everything stays still and reads the same. */
(function () {
  'use strict';
  var A = window.ADH, D = document, still = window.matchMedia('(prefers-reduced-motion: reduce)'), OUT = 'cubic-bezier(.23,1,.32,1)', now = function () { return performance.now(); };
  if (!A || !A.icon || !Element.prototype.animate || !window.MutationObserver) return;
  function one(s, r) { return (r || D).querySelector(s); }
  function tag(n) { return D.createElement(n); }          // own element names (mv-…): no rule of a page for its span or i reaches them

  /* ---------------- icons ---------------- */
  /* Each stroke of an icon is a path of its own (tools/d3_build.py). A movement = [strokes, kind, values, ms, origin x, origin y, wait from stroke to stroke] in the 24 × 24 grid of the drawing.
     Kinds: r turn · x y t shift · s u v size (both, wide, high) · d the stroke is drawn. Origin 'c' = middle of the stroke. Two values = one way, more = there and back. */
  var ALL = '*', M = {}, K = { r: function (v) { return 'rotate(' + v + 'deg)'; }, x: function (v) { return 'translateX(' + v + 'px)'; }, y: function (v) { return 'translateY(' + v + 'px)'; }, t: function (v) { return 'translate(' + v[0] + 'px,' + v[1] + 'px)'; }, s: function (v) { return 'scale(' + v + ')'; }, u: function (v) { return 'scaleX(' + v + ')'; }, v: function (v) { return 'scaleY(' + v + ')'; } };
  function is(names) { var L = Array.prototype.slice.call(arguments, 1); names.split(' ').forEach(function (n) { M[n] = L; }); }
  function off(x, y) { return [[0, 0], [x, y], [0, 0]]; }

  /* header and sidebar */
  is('bell', [0, 'r', [0, 13, -11, 8, -5, 2, 0], 640, 12, 4], [1, 'r', [0, 21, -18, 12, -7, 3, 0], 640, 12, 4]);
  is('mic', [0, 'y', [0, -1.6, .6, 0], 380], [1, 's', [1, 1.12, 1], 380, 12, 11]);
  is('print', [0, 'y', [0, 1.6, 0], 460], [2, 'y', [0, 2.8, 0], 460]);
  is('moon', [ALL, 'r', [0, -22, 6, 0], 460]);
  is('sun', [[1, 2, 3, 4, 5, 6, 7, 8], 'r', [0, 45], 420]);
  is('rail', [1, 'x', [0, 3, 0], 320]); is('m3-panel', [1, 'x', [0, -3, 0], 320]);
  is('menu', [[0, 1, 2], 'u', [1, .65, 1], 300, 4, 12, 50]);
  is('logout', [[1, 2], 'x', [0, -2.6, 0], 340]);
  is('settings', [4, 'x', [0, -5, 0], 440], [5, 'x', [0, 5, 0], 440]);
  is('user', [0, 'y', [0, -1.4, 0], 300]);
  is('palette', [[1, 2, 3], 'y', [0, -1.5, 0], 300, 12, 12, 60]);
  /* pages */
  is('executive productivity', [1, 'r', [0, -62, 10, 0], 560, 12, 14]); is('gauge', [1, 'r', [0, -62, 10, 0], 560, 12, 16]); is('m3-spi', [1, 'r', [0, -62, 10, 0], 560, 12, 17]);
  is('dashboard sx-grid', [[0, 1, 2, 3], 's', [1, .72, 1], 300, 'c', 0, 45]);
  is('m3-model quantity', [1, 'd', 0, 380], [2, 'd', 0, 380]);
  is('scurve evm', [2, 'd', 0, 480]); is('sx-curve impact', [1, 'd', 0, 480]); is('progress trend trend-up trend-down', [0, 'd', 0, 440]); is('critical', [3, 'd', 0, 440]);
  is('schedule', [[1, 2, 3], 'x', [0, 2.6, 0], 380, 12, 12, 55]);
  is('engineering', [1, 'r', [0, 7, 0], 460, 12, 6], [2, 'r', [0, -7, 0], 460, 12, 6], [3, 'u', [1, 1.4, 1], 460, 12, 15]);
  is('procurement sx-truck', [ALL, 'x', [0, 2.6, -.6, 0], 460]);
  is('construction', [[3, 4], 'y', [0, 3, 0], 560]); is('m3-built', [[2, 3], 'y', [0, 2.6, 0], 560]);
  is('weight', [ALL, 'y', [0, -2.6, 0], 420]); is('m3-weight', [[2, 3, 4], 'r', [0, 8, -6, 3, 0], 600, 12, 7]);
  is('marine', [ALL, 'r', [0, -6, 5, -3, 0], 660, 12, 20]); is('mooring', [ALL, 'r', [0, 9, -7, 3, 0], 600, 12, 4]);
  is('wells', [0, 'y', [0, -1.6, 0], 360]); is('pipeline', [2, 'd', 0, 380], [3, 'y', [0, 1.6, 0], 380]);
  is('completion', [2, 'd', 0, 320]); is('check-circle sx-check qaqc', [1, 'd', 0, 320]); is('check', [0, 'd', 0, 280]);
  is('interface', [0, 't', off(1.5, -1.5), 420], [1, 't', off(-1.5, 1.5), 420]);
  is('manpower sx-people', [[2, 3], 'x', [0, 2, 0], 400]);
  is('recovery', [ALL, 'r', [0, 180], 560]); is('refresh', [ALL, 'r', [0, 360], 600]); is('delay', [ALL, 'r', [0, 180], 480]);
  is('clock sx-clock m3-delay', [1, 'r', [0, 360], 640]);
  is('milestone claim flag', [1, 'u', [1, .72, 1.06, 1], 480, 5, 8]); is('sx-flag', [0, 'u', [1, .86, 1.04, 1], 480, 6, 12]);
  is('forecast', [0, 's', [1, .9, 1], 400], [1, 's', [1, .55, 1], 400]);
  is('risk warning sx-alert', [ALL, 'r', [0, -7, 6, -4, 2, 0], 440, 12, 20]); is('hse', [ALL, 'y', [0, -2, 0], 340]);
  is('cost', [ALL, 'u', [1, .12, 1], 440]); is('sx-coin', [1, 'u', [1, .12, 1], 440]); is('cash', [3, 'u', [1, .12, 1], 440]);
  is('chart', [[1, 2, 3], 'v', [1, .3, 1], 400, 12, 16, 50]); is('m3-prog', [[1, 2, 3], 'v', [1, .3, 1], 400, 12, 20, 50]); is('reports', [[2, 3, 4], 'v', [1, .25, 1], 400, 12, 17, 50]); is('lever', [[1, 2, 3], 'v', [1, .3, 1], 400, 12, 18, 50]);
  is('cashflow', [[0, 1, 2, 3], 'v', [1, .3, 1], 400, 12, 20, 45], [4, 'd', 0, 440]); is('waterfall', [[1, 2, 3], 'v', [1, .4, 1], 400, 12, 18, 50]);
  is('contract', [2, 'd', 0, 480]); is('letter', [1, 'y', [0, 1.6, 0], 340]); is('documents', [0, 'r', [0, -6, 0], 340, 12, 19]); is('guide', [1, 'y', [0, -1.4, 0], 320]);
  is('sx-doc', [[2, 3], 'd', 0, 260, 12, 12, 90]); is('norm', [[1, 2, 3], 'd', 0, 240, 12, 12, 80]);
  is('table', [[1, 2, 3], 'd', 0, 240, 12, 12, 50]); is('sx-table', [[1, 2], 'd', 0, 260, 12, 12, 60]);
  is('change', [[0, 1, 2], 'y', [0, 2, 0], 380], [[3, 4, 5], 'y', [0, -2, 0], 380]);
  is('calendar', [1, 'y', [0, 1.6, 0], 340], [[2, 3], 'y', [0, -1.6, 0], 340]);
  is('admin', [1, 'y', [0, -2, 0], 340]); is('m3-cause', [0, 'y', [0, -2, 0], 340]);
  is('home', [ALL, 'y', [0, -2.2, 0], 340]); is('materials m3-disc', [0, 'y', [0, -1.8, 0], 380], [1, 'y', [0, 1.4, 0], 380]);
  /* actions */
  is('download', [[0, 1], 'y', [0, 3, 0], 400]); is('upload', [[0, 1], 'y', [0, -3, 0], 400]); is('save', [1, 'y', [0, 1.4, 0], 320]);
  is('external', [[0, 1], 't', off(1.8, -1.8), 340]); is('copy', [0, 't', off(1.6, 1.6), 340]); is('send', [0, 't', off(2.4, -1.6), 380]);
  is('expand', [0, 't', off(-1.5, -1.5), 340], [1, 't', off(1.5, -1.5), 340], [2, 't', off(-1.5, 1.5), 340], [3, 't', off(1.5, 1.5), 340]);
  is('edit', [ALL, 't', [[0, 0], [-1.6, 1.6], [.8, .4], [0, 0]], 440]); is('trash', [[0, 4], 'r', [0, -16, 0], 380, 20, 7]);
  is('search', [ALL, 't', [[0, 0], [-1.8, 1], [.8, 1.8], [0, 0]], 500]); is('filter', [0, 'y', [0, 1.8, 0], 320]); is('more', [[0, 1, 2], 'y', [0, -2.4, 0], 320, 12, 12, 60]);
  is('eye', [ALL, 'v', [1, .12, 1], 280]); is('m3-hide', [0, 'd', 0, 280]); is('info', [[1, 2], 'y', [0, -1.6, 0], 320]);
  is('plus x', [ALL, 'r', [0, 90], 280]); is('x-circle', [[1, 2], 'r', [0, 90], 280]); is('mute', [[1, 2], 'r', [0, 90], 280, 18.5, 12]); is('minus', [0, 'u', [1, .5, 1], 280]);
  is('chevron-right arrow-right', [ALL, 'x', [0, 2.6, 0], 320]); is('chevron-left', [ALL, 'x', [0, -2.6, 0], 320]); is('chevron-down arrow-down', [ALL, 'y', [0, 2.2, 0], 320]); is('chevron-up arrow-up', [ALL, 'y', [0, -2.2, 0], 320]);
  is('sort', [0, 'y', [0, -1.6, 0], 300], [1, 'y', [0, 1.6, 0], 300]); is('sort-asc', [ALL, 'y', [0, -2, 0], 300]); is('sort-desc', [ALL, 'y', [0, 2, 0], 300]);
  is('speaker', [[1, 2], 's', [1, .7, 1.08, 1], 460, 9, 12, 80]);
  /* tabs */
  is('sx-hat', [[1, 2, 3], 'y', [0, -2.2, 0], 400]); is('sx-lights', [[1, 2, 3], 'd', 0, 220, 12, 12, 110]); is('sx-mark', [0, 'y', [0, 2.2, -.6, 0], 380]); is('sx-lead', [ALL, 'r', [0, 180], 460]); is('sx-blocks', [2, 'y', [0, -3, 0], 460]); is('sx-cog', [[1, 2], 'r', [0, 90], 460]);
  is('sx-steps', [0, 'd', 0, 480]); is('sx-cloud', [[1, 2, 3], 'y', [0, 1.8, 0], 340, 12, 12, 80]); is('sx-tag', [ALL, 'r', [0, -12, 8, 0], 460, 8, 8]); is('sx-power', [0, 'y', [0, 2, 0], 340]); is('sx-heli', [0, 'u', [1, .3, 1, .3, 1], 560, 12.5, 4]);
  is('sx-mile', [[1, 2, 3, 4], 'd', 0, 220, 12, 12, 70]); is('sx-sim', [4, 'x', [0, -3, 0], 460], [5, 'x', [0, 3, 0], 460]); is('sx-fork', [[1, 2], 'd', 0, 420]); is('sx-track', [2, 'd', 0, 520]); is('sx-shield', [0, 's', [1, .9, 1.05, 1], 380]);
  is('sx-after', [[1, 2], 'x', [0, 2.4, 0], 380]); is('sx-lens', [0, 'y', [0, -1.2, 0], 420], [1, 't', off(-1.1, .9), 420], [2, 't', off(1.1, .9), 420]); is('sx-tornado', [[1, 2, 3, 4], 'u', [1, .55, 1], 320, 12, 12, 50]);
  /* 3D page */
  is('m3-spot', [0, 'y', [0, 1.9, 0], 440], [1, 'y', [0, -1.9, 0], 440], [2, 'x', [0, 1.9, 0], 440], [3, 'x', [0, -1.9, 0], 440], [4, 's', [1, .82, 1], 440]);
  is('m3-rule', [[1, 2, 3], 'd', 0, 240, 12, 12, 80]); is('m3-take', [0, 'd', 0, 480]);
  is('m3-walk', [1, 'r', [0, -8, 6, 0], 500, 12.3, 8.2], [2, 'r', [0, -18, 9, 0], 500, 12.3, 8.2], [3, 'r', [0, 16, -9, 0], 500, 12.3, 8.2], [4, 'r', [0, 17, -9, 0], 500, 10.3, 13.5]);
  is('m3-sec', [0, 'x', [0, -4, 4, 0], 580]); is('m3-cut', [1, 'x', [0, -1.8, 0], 420], [[2, 3, 4, 5, 6], 'x', [0, 1.8, 0], 420]);
  is('m3-clash', [0, 't', off(-2, -2), 400], [1, 't', off(2, 2), 400]); is('m3-film', [1, 'x', [0, 2, 0], 340]);
  is('m3-play', [0, 'x', [0, 2, 0], 320]); is('m3-pause m3-stop', [[0, 1], 'v', [1, .55, 1], 320, 12, 12, 60]); is('m3-next', [ALL, 'x', [0, 2.4, 0], 320]); is('m3-prev', [ALL, 'x', [0, -2.4, 0], 320]);
  is('m3-tools', [0, 'r', [0, -22, 10, 0], 480, 8, 16]); is('m3-tag', [ALL, 'r', [0, -12, 7, 0], 440, 8, 8]); is('m3-cam', [0, 'y', [0, .8, 0], 320], [1, 's', [1, .5, 1], 320, 12, 13]);
  is('m3-focus', [[2, 3], 's', [1, 1.35, 1], 380, 11, 11]); is('m3-in', [[1, 2], 'x', [0, 3, 0], 380]); is('m3-early', [[0, 1], 'x', [0, -3, 0], 380]);
  is('m3-flip', [[0, 1], 'x', [0, -2, 0], 380], [[2, 3], 'x', [0, 2, 0], 380]); is('m3-float', [1, 'x', [0, -2, 0], 380], [2, 'x', [0, 2, 0], 380]);

  /** plays the movement of an icon once; one that is under way is not started again. Gives its length in ms */
  function play(svg, wait) {
    var m = svg && M[svg.getAttribute('data-ic')], end = 0; if (!m || still.matches || svg.mv > now()) return 0;
    m.forEach(function (q) {
      (q[0] === ALL ? Array.prototype.slice.call(svg.children) : [].concat(q[0]).map(function (i) { return svg.children[i]; })).forEach(function (p, n) {
        if (!p || !p.getTotalLength) return; var F, at = (wait || 0) + n * (q[6] || 0), x = q[4] == null ? 12 : q[4], y = q[5] == null ? 12 : q[5], L, b;
        if (q[1] === 'd') { L = Math.ceil(p.getTotalLength()) + 1; F = [{ strokeDasharray: L, strokeDashoffset: L }, { strokeDasharray: L, strokeDashoffset: 0 }]; }
        else { if (x === 'c') { b = p.getBBox(); x = b.x + b.width / 2; y = b.y + b.height / 2; } F = q[2].map(function (v) { return { transform: K[q[1]](v), transformOrigin: x + 'px ' + y + 'px', easing: q[2].length > 2 ? 'ease-in-out' : OUT }; }); }
        p.animate(F, { duration: q[3], delay: at, easing: q[1] === 'd' ? OUT : 'linear', fill: 'backwards' }); end = Math.max(end, at + q[3]);
      });
    });
    svg.mv = now() + end; return end;
  }
  var HIT = 'a,button,summary,label,[role=button],[role=tab],[role=option]', over = null, touch = false, last = null, lastT = 0;
  function hit(e) { return e.target && e.target.closest ? e.target.closest(HIT) : null; }
  function ico(b) { return b && one('svg.ui-ico', b); }
  D.addEventListener('pointerover', function (e) { if (e.pointerType === 'touch') return; var b = hit(e); if (b === over) return; over = b; if (b && !b.disabled) setTimeout(function () { if (over === b) play(ico(b)); }, 45); }, { passive: true });          // a pointer that only passes starts nothing
  D.addEventListener('pointerdown', function (e) { touch = e.pointerType === 'touch'; }, { passive: true, capture: true });

  function pop(el, wait) { if (!still.matches) el.animate([{ transform: 'scale(.7)', opacity: .3 }, { transform: 'scale(1.12)', opacity: 1, offset: .6 }, { transform: 'none', opacity: 1 }], { duration: 300, delay: wait || 0, easing: OUT, fill: 'backwards' }); }
  /** one ring that leaves a button: something was switched on */
  function ping(b) {
    if (still.matches) return; var i = tag('mv-p'); i.setAttribute('aria-hidden', 'true'); b.appendChild(i);
    i.animate([{ transform: 'none', opacity: .8 }, { transform: 'scale(1.14,1.4)', opacity: 0 }], { duration: 520, easing: OUT }).onfinish = function () { i.remove(); };
  }
  /** the icon of a button turns into a tick for a moment: the file is there, the text is copied */
  function done(b) {
    var s = ico(b); if (!s || s.mvOld) return; s.mvOld = [s.innerHTML, s.getAttribute('data-ic')]; s.innerHTML = '<path d="' + A.icons.paths.check + '"/>'; s.setAttribute('data-ic', 'check'); s.mv = 0; play(s);
    setTimeout(function () { var o = s.mvOld; s.mvOld = null; s.innerHTML = o[0]; s.setAttribute('data-ic', o[1]); if (!still.matches) s.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: OUT }); }, 1400);
  }
  function swap(z, turn) { z.animate([{ transform: turn ? 'rotate(-70deg) scale(.6)' : 'scale(.7)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: turn ? 420 : 240, easing: OUT }); }
  D.addEventListener('adh:theme', function () { var z = last && last.isConnected && last.getAttribute('data-action') === 'theme' && now() - lastT < 3e3 && ico(last); if (z && !still.matches) swap(z, true); });          // the sun rises, the moon sets
  A.move = { play: play, done: done, icons: M };

  /* ---------------- buttons ---------------- */
  var LIST = '.sx-tabs,.m3-mode,.m3-tabs,.ui-seg', ON = '[aria-selected=true],[aria-pressed=true]';
  /** changes something on an element without its transitions: the final look is there at once */
  function calm(o, f) { o.style.transition = 'none'; f(getComputedStyle(o)); void o.offsetWidth; o.style.transition = ''; }
  /** the mark of the chosen tab glides from the old one (r = its place on the screen) to the new one */
  function glide(l, r) {
    var o = l && l.isConnected && one(ON, l); if (!o) return; var q = o.getBoundingClientRect(); if (!q.width || !r.width || Math.abs(q.left - r.left) < 2 || Math.abs(q.top - r.top) > 4) return;
    var g = tag('mv-g'); if (getComputedStyle(l).position === 'static') l.style.position = 'relative'; l.style.isolation = 'isolate'; g.setAttribute('aria-hidden', 'true');
    calm(o, function (s) { g.style.cssText = 'left:' + o.offsetLeft + 'px;top:' + o.offsetTop + 'px;width:' + o.offsetWidth + 'px;height:' + o.offsetHeight + 'px;background:' + s.backgroundColor + ';box-shadow:' + s.boxShadow + ';border-radius:' + s.borderRadius; o.classList.add('mv-h'); }); l.appendChild(g);
    g.end = function () { g.end = function () {}; calm(o, function () { g.remove(); o.classList.remove('mv-h'); }); }; var a = g.animate([{ transform: 'translateX(' + (r.left - q.left) + 'px) scaleX(' + r.width / q.width + ')' }, { transform: 'none' }], { duration: 240, easing: OUT }); a.onfinish = a.oncancel = function () { g.end(); };
  }
  D.addEventListener('click', function (e) {
    var b = hit(e); if (!b || b.hasAttribute('download')) return; last = b; lastT = now(); if (!e.detail) return;          // keys: nothing moves
    var s = ico(b), n = s && s.getAttribute('data-ic'), l = b.closest(LIST), r = null, cls, at; if (touch) play(s);
    if (l && !still.matches) { var o = one(ON, l), g = one('mv-g', l); if (o && o !== b) { r = (g || o).getBoundingClientRect(); if (g) g.end(); cls = '.' + l.classList[0]; if (l.classList.contains('m3-tabs')) cls = '.m3-tabs'; at = Array.prototype.indexOf.call(D.querySelectorAll(cls), l); } }
    requestAnimationFrame(function () {
      if (r) glide(l.isConnected ? l : D.querySelectorAll(cls)[at], r); if (!b.isConnected || still.matches) return; var z = ico(b);
      if (z && n && z.getAttribute('data-ic') !== n && !z.mvOld) swap(z);          // play and pause
      if (b.getAttribute('data-x') === 'expo' && b.getAttribute('aria-pressed') === 'true') ping(b);
      if (l && l.classList.contains('sx-tabs')) look(true);
    });
  }, true);
  /* a file was made: the button that asked for it shows a tick (never another one that was pressed meanwhile), or the printer in the header when its dialog has closed */
  var FILE = /^(download|print|reports|table|save|m3-cam)$/;
  window.addEventListener('click', function (e) { var a = e.target && e.target.closest && e.target.closest('a[download]'); if (!a || e.isTrusted) return; var b = last && last.nodeName === 'BUTTON' && last.isConnected && last.offsetWidth && ico(last) && FILE.test(ico(last).getAttribute('data-ic')) && now() - lastT < 9e4 ? last : /\.pdf$/i.test(a.download) ? D.getElementById('hubPrint') : null; if (b) done(b); }, true);
  if (A.toast) A.toast = (function (f) { return function (text) { var v = f.apply(this, arguments), L = D.querySelectorAll('.ui-toasts .ui-toast'); if (L.length) play(ico(L[L.length - 1]), 90); if (/copied|disalin/.test(text) && last && last.isConnected && now() - lastT < 5e3) done(last); return v; }; })(A.toast);
  /* the bell rings when there is more to attend to than before */
  (function () { var b = D.getElementById('hubBell'), n = b && one('.ui-badge', b), was = 0; if (!n) return; function count() { var v = n.hidden ? 0 : parseInt(n.textContent, 10) || 0; if (v > was) { play(ico(b), 350); pop(n, 350); } was = v; } new MutationObserver(count).observe(n, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); count(); })();
  /* the sign-in shakes its head when it is refused */
  (function () { var m = D.getElementById('lgMsg'); if (!m) return; new MutationObserver(function () { if (m.hidden || m.hasAttribute('data-tone') || still.matches || !m.offsetWidth) return; (m.closest('form') || m.parentNode).animate([0, -7, 6, -4, 2, 0].map(function (v) { return { transform: 'translateX(' + v + 'px)' }; }), { duration: 380, easing: 'ease-in-out' }); }).observe(m, { attributes: true, attributeFilter: ['hidden'] }); })();

  /* ---------------- numbers ---------------- */
  /* Figures roll from the value they had to the new one: up when it rises, down when it falls, from zero when they are seen for the first time. The text in the page is the new value from the first moment on. */
  var SEL = '.v2-hero__num,.v2-val,.ui-kpi__val[data-v2],.v2-cb__val,.m3-big>b,.m3-kv dd,.m3-in__b>b', CHIP = '.ui-kpi .ui-rag,.m3-big .ui-rag', seen = {}, N = /\d/, main = D.getElementById('main');
  function num(t) { return parseFloat(t.replace(/[\u2212\u2013]/g, '-').replace(/[^0-9.-]/g, '')) || 0; }
  function shape(t) { return t.replace(/[+\u2212\u2013-]/g, '').replace(/[\d.,]+/g, '0'); }
  /** width of every character in the final text: the digits roll in boxes of just that size, so nothing jumps when the plain text is back. null = more than one line */
  function widths(n) {
    var r = D.createRange(), L = [], i, q, y, e = n.parentNode, b = e.getBoundingClientRect(), k = b.width && e.offsetWidth ? e.offsetWidth / b.width : 1; if (Math.abs(k - 1) < .012) k = 1;          // k: the card itself is still growing into place
    for (i = 0; i < n.length; i++) { r.setStart(n, i); r.setEnd(n, i + 1); q = r.getBoundingClientRect(); if (!q.height || (i && Math.abs(q.top - y) > 2)) return null; y = q.top; L.push(q.width * k); }
    return L;
  }
  function roll(q) {
    var n = q.n, a = q.a, b = n.nodeValue, W = q.w, down, w, L = [], run = '', len = 0, z; if (!W || !n.parentNode) return; down = num(b) < num(a); w = tag('mv-n'); w.setAttribute('aria-hidden', 'true');
    function box(c, x) { var s = tag(c); s.style.width = x + 'px'; w.appendChild(s); return s; }
    function rest() { if (run) box('mv-s', len).textContent = run; run = ''; len = 0; }
    b.split('').forEach(function (c, i) {
      var o = a.charAt(a.length - b.length + i), s; if (!N.test(c) || c === o) { run += c; len += W[i]; return; }
      rest(); s = tag('mv-c'); s.textContent = c; s.setAttribute('data-o', N.test(o) ? o : ''); if (down) s.className = 'mv-down'; box('mv-d', W[i]).appendChild(s); L.push(s);
    });
    rest(); if (!L.length) return; q.o.a = a; n.parentNode.replaceChild(w, n);
    L.forEach(function (s, i) { var m = s.animate([{ transform: 'translateY(' + (down ? -100 : 100) + '%)' }, { transform: 'none' }], { duration: 380, delay: (L.length - 1 - i) * 28, easing: OUT, fill: 'backwards' }); if (q.at) m.currentTime = q.at; if (!i) z = m; });
    z.onfinish = z.oncancel = function () { q.o.a = null; if (w.parentNode) w.parentNode.replaceChild(D.createTextNode(b), w); };
  }
  function figure(el) { for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3 ? N.test(n.nodeValue) : n.nodeName === 'MV-N') return n; return null; }
  /** compares every figure of the page with the one before. open = a section was opened: what was hidden until now counts as new */
  function look(open) {
    var page = (/^#\/(\w+)/.exec(location.hash) || [])[1] || '', C = {}, t = now(), go = [], quiet = still.matches || D.hidden;
    function key(el, k) { var c = el.closest('.ui-kpi'), d = el.closest('dd'), l = c ? one('.ui-kpi__lbl', c) : d && d.previousElementSibling; k = page + '|' + k + (el.classList[0] || el.tagName) + '|' + (l ? l.textContent : ''); C[k] = (C[k] || 0) + 1; return k + '|' + C[k]; }
    main.querySelectorAll(SEL).forEach(function (el) {
      var n = figure(el); if (!n) return; var v = n.textContent, k = key(el, ''), o = seen[k], q, text = n.nodeType === 3 && !quiet;
      if (o && o.v === v && !(open === true && o.hid)) { if (text && o.a != null && t - o.t < 520) go.push({ n: n, a: o.a, o: o, at: t - o.t }); return; }          // drawn again while it rolls: it goes on
      q = seen[k] = { v: v, t: t, a: null, hid: !el.getClientRects().length }; if (!text || q.hid) return;
      if (!o || o.hid) go.push({ n: n, a: v.replace(/\d/g, '0'), o: q }); else if (t - o.t > 450 && shape(o.v) === shape(v)) go.push({ n: n, a: o.v, o: q });          // while a value runs by itself its text just follows
    });
    go.forEach(function (q) { q.w = widths(q.n); }); go.forEach(roll);
    main.querySelectorAll(CHIP).forEach(function (el) { var k = key(el, 'c'), v = el.textContent; if (seen[k] === v) return; seen[k] = v; pop(el, 140); });
  }
  if (main) { new MutationObserver(function () { look(); }).observe(main, { childList: true, subtree: true, characterData: true }); look(); }
})();
