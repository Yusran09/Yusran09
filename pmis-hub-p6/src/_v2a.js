/* ADH PMIS Hub · design layer "Tideline" (release 1.4)
   Landing scene (oil & gas construction site), Project pulse, navigation (sliding indicator, rail labels, phone tab bar),
   Executive KPI micro-charts, contract progress board, variance trend matrix, combined progress S-curve, styled Excel
   exports, number typography and per-page motion.
   Logic-free by design: it never calls the Web App and never changes data – it reads HUB.out / HUB.exec / the progress
   engine after a page is ready and draws on top of what the modules rendered.
   Motion rules (Emil Kowalski): purpose first; no motion on keyboard/high-frequency actions; ease-out for UI, linear for
   constant motion; transform/opacity only; paused off-screen; prefers-reduced-motion = static. */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB;
  if (!A || !H) return;
  var doc = document, root = doc.documentElement;
  var $ = function (s, r) { return (r || doc).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || doc).querySelectorAll(s)); };
  var RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var MQ = function (q) { return window.matchMedia ? window.matchMedia(q) : { matches: false, addEventListener: function () {} }; };
  var F = A.fmt;
  var esc = (A.util && A.util.esc) || function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var V2 = H.v2 = { version: 'Tideline 1.4', scenes: [] };
  var SS = { get: function (k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set: function (k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* private mode */ } } };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function r1(v) { return Math.round(v * 10) / 10; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function fin(v) { return v != null && isFinite(v); }
  function dms(d) { return Date.parse(String(d).slice(0, 10) + 'T00:00:00Z'); }
  function pp(v, dp) { return F.signed(v, function (x) { return F.num(x, dp == null ? 1 : dp); }) + ' pp'; }
  function on(mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); }
  /* tooltip row in the kit's own format */
  function trow(key, label, val, dash) {
    return '<div class="tip-row"><i class="ch-key ch-key--box ' + key + (dash ? ' ch-key--dash' : '') + '"></i>' + esc(label) + '<span>' + esc(val) + '</span></div>';
  }

  /* ---------------------------------------------------------------- status-bar colour follows the theme token (no literal colours here) */
  function syncThemeColor() {
    var m = $('meta[name="theme-color"]');
    if (!m) { m = doc.createElement('meta'); m.name = 'theme-color'; doc.head.appendChild(m); }
    var c = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (c) m.setAttribute('content', c);
  }

