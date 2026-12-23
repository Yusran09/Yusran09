/* Links from the data to the 3D model: a cube follows the first module, area, block, tag, work package or activity code of a table row,
   and the detail drawer gets a "View in 3D" button. Codes are looked up in the project data, never guessed. */
(function () {
  'use strict';
  var A = window.ADH, H = window.HUB, D = document, main = D.getElementById('main');
  if (!A || !H || !main || !window.MutationObserver) return;
  var esc = A.util.esc, d = null, wait = 0, PART = [[/^(STR|HUL|CIV|SCF|ARC)/, 'str'], [/^PIP/, 'pip'], [/^(ELE|INS|TEL)/, 'ei']];
  function part(c) { var p = PART.filter(function (x) { return x[0].test(c || ''); })[0]; return p ? p[1] : ''; }
  function area(c) { return c && d.area[c] && !/^F00|-A00$/.test(c) ? c : ''; }

  /** place in the model of a code: {u: area or facility, tag|block|part} or null */
  function find(c) {
    if (!d || !c) return null; var o, u;
    if (area(c)) return { u: c };
    if (d.fac[c] && c !== 'F00') return { u: c };
    if ((o = d.blk && d.blk[c]) && (u = area(o.area_code))) return { u: u, block: c };
    if ((o = d.tag && d.tag[c]) && (u = area(o.area_code))) return { u: u, tag: c };
    if ((o = d.wp && d.wp[c]) && (u = area(o.area_code))) return { u: u, part: part(o.disc_code) };
    if ((o = d.act && d.act[c]) && (u = area(o.area_code))) return o.block_no && d.blk && d.blk[o.block_no] ? { u: u, block: o.block_no } : o.tag_no && d.tag && d.tag[o.tag_no] ? { u: u, tag: o.tag_no } : { u: u, part: part(o.disc_code) };
    if ((u = d.x3m[c])) return { u: u };
    if (/^[A-Z]{3}-\d\d$/.test(c) && d.wp) return find('WP-C-F20-' + c);                                          /* short name of a work front on the recovery page */
    if ((o = d.x3p[c])) return { u: o.area_code, tag: o.tag_no };
    return null;
  }
  function index() {                                                                  /* module numbers and purchase orders → area, tag */
    d.x3m = {}; d.x3p = {};
    (d.modL || []).forEach(function (m) { if (m.module_no && area(m.area_code)) d.x3m[m.module_no] = m.area_code; });
    Object.keys(d.area).forEach(function (a) { var m = /^F20-(M\d+|PR)$/.exec(a); if (m && !d.x3m[m[1]]) d.x3m[m[1]] = a; });
    (d.tagL || []).forEach(function (t) { if (t.po_no && !d.x3p[t.po_no] && area(t.area_code)) d.x3p[t.po_no] = t; });
  }
  var TOK = /^[A-Z][A-Z0-9]*(?:[-.\/][A-Z0-9]+)*/, IN = /\b(?:F\d\d-[A-Z0-9]+|[A-Z]\d{2,}-B\d+|M\d\d)\b/;
  function txt(el) { var w = D.createTreeWalker(el, 4), s = '', n; while ((n = w.nextNode())) s += ' ' + n.data; return s.trim(); }   /* cells hold several elements without spaces between them */
  function name(p) { return p.tag || p.block || p.u; }
  function go(p) { var q = {}; ['tag', 'block', 'part'].forEach(function (k) { if (p[k]) q[k] = p[k]; }); H.go('model/' + p.u, q); }
  function cube(p) { return '<button type="button" class="m3-go" tabindex="-1" data-u="' + esc(p.u) + '" data-tag="' + esc(p.tag || '') + '" data-block="' + esc(p.block || '') + '" data-part="' + esc(p.part || '') + '" aria-label="Show ' + esc(name(p)) + ' in 3D" title="Show in 3D">' + A.icon('quantity', { cls: 'sm' }) + '</button>'; }

  function skip() { return /^(model|input|reports)\b/.test((H.route() || {}).path || '') || !!main.querySelector('.x-report,.x-report-hd'); }
  function scan() {
    wait = 0; if (skip()) return;
    var L = main.querySelectorAll('.ui-tbl__wrap tbody tr:not(.spacer):not([data-m3])'); if (!L.length) return;
    if (!d) return ask();
    Array.prototype.forEach.call(L, function (tr) {
      tr.setAttribute('data-m3', ''); if (tr.closest('.ch-table')) return;
      var c = tr.cells, p = null, i = -1, s = Array.prototype.map.call(c, txt);
      [TOK, IN].some(function (re) { for (i = 0; i < s.length && !p; i++) { var m = re.exec(s[i]); p = m && find(m[0]); } i--; return p; });       /* a code at the start of a cell first, then a code inside a text */
      if (p) { c[i].insertAdjacentHTML('beforeend', cube(p)); c[i].classList.add('m3-cell'); }
    });
  }
  var asked = null;
  function ask() { if (!asked) asked = H.loadModule('xlib').then(function (X) { return X.dims(); }).then(function (x) { d = x; index(); scan(); }).catch(function () { asked = null; }); return asked; }
  new MutationObserver(function (ms) {
    if (!wait && ms.some(function (m) { return m.target.nodeName === 'TBODY' || m.target === main || (m.target.classList && !m.target.closest('td')); })) { wait = 1; Promise.resolve().then(scan); }
  }).observe(main, { childList: true, subtree: true });

  function hit(e) {
    var b = e.target.closest && e.target.closest('.m3-go'); if (!b || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
    e.stopPropagation(); e.preventDefault(); if (e.type === 'keydown' || e.type === 'click') go({ u: b.dataset.u, tag: b.dataset.tag, block: b.dataset.block, part: b.dataset.part });
  }
  main.addEventListener('click', hit, true); main.addEventListener('keydown', hit, true);

  /* detail drawer: the button follows the record that is open (drill path or title) */
  var dr = A.drawer;
  A.drawer = function (o) {
    var r = dr.apply(this, arguments), el = r && r.el; if (!el) return r;
    var hd = el.querySelector('.ui-ovl__hd'), x = el.querySelector('[data-close]'), b = D.createElement('button'), p = null;
    b.type = 'button'; b.className = 'ui-btn ui-btn--sm m3-view'; b.hidden = true; b.innerHTML = A.icon('quantity', { cls: 'sm' }) + 'View in 3D'; hd.insertBefore(b, x);
    function upd() {
      var k = el.getAttribute('data-key'), h = hd.querySelector('h2'), t = h ? h.textContent.trim() : ''; p = null;
      if (k) p = find(k.split('|').pop()); else t.split(/\s+/).some(function (w) { var m = TOK.exec(w); return (p = m && find(m[0])); });
      b.hidden = !p; if (p) b.setAttribute('aria-label', 'Show ' + name(p) + ' in 3D');
    }
    b.onclick = function () { var q = p; if (!q) return; r.close(); go(q); };
    var mo = new MutationObserver(upd); mo.observe(el, { attributes: true, attributeFilter: ['data-key', 'data-level'] }); mo.observe(hd.querySelector('h2'), { childList: true, characterData: true, subtree: true });
    if (d) upd(); else ask().then(upd); return r;
  };
  H.links3d = { find: find, ready: ask };
})();
