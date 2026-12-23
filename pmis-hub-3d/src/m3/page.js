/* 3D model page: click an object -> its progress; choose a record -> the camera flies to it.
   One panel (list -> detail), one colour bar, one timeline. The scene stays alive between visits. */
import { engine } from './engine.js';
import { vessel, DIM } from './fpso.js';
import { field, BED, SHORE } from './field.js';
import { theme, lin } from './theme.js';
import { bind, GRP } from './bind.js';
import { clamp } from './math.js';

const A = ADH, F = A.fmt, esc = A.util.esc, C = HUB.calc, R = C.rag;
const ic = (n, c) => A.icon(n, c ? { cls: c } : undefined), $ = (s, e) => e.querySelector(s), $$ = (s, e) => Array.from(e.querySelectorAll(s));
const pc = (v, d) => (v == null || !isFinite(v) ? '–' : F.num(v * 100, d == null ? 1 : d) + '%'), pp = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 1) + ' pp'), dy = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 0) + ' d');
Object.assign(A.icons.paths, { 'm3-focus': 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.6-4.6M11 8.5v5M8.5 11h5', 'm3-tag': 'M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 8h.01', 'm3-play': 'M8 5l11 7-11 7z', 'm3-stop': 'M8.5 5v14M15.5 5v14', 'm3-cut': 'M12 3v18M12 3L4 7.5v9L12 21M14.6 4.5l1.7.9M18.6 6.7l1.4.8v1.6M20 12v1.8M20 16.5l-1.4.8M16.3 18.6l-1.7.9', 'm3-cam': 'M4 8h3.2L9 5h6l1.8 3H20v11H4zM15.2 13a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0z', 'm3-panel': 'M4 5h16v14H4zM15 5v14' });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => innerWidth < 760;
const PH = { E: 'Engineering', P: 'Procurement', C: 'Construction', I: 'Installation', H: 'Hook-up & commissioning' };
/** colour modes: key, label, tip, legend */
const RAG3 = (a, b, c) => [['ok', a], ['warn', b], ['crit', c]];
const LATE = (...a) => a.map((s, i) => [i ? 'dv-n' + i : 'ok', s]), step = (v, L) => { const i = L.findIndex((x) => v <= x); return i ? 'dv-n' + (i < 0 ? 4 : i) : 'ok'; };
const MODE = {
  built: ['Construction', 'Solid = built, transparent = still to come', [['m3-solid', 'Built'], ['m3-ghost', 'Remaining']]],
  prog: ['Progress', 'Physical progress per discipline', [['m3-s1', '0–20%'], ['m3-s2', '20–40%'], ['m3-s3', '40–60%'], ['m3-s4', '60–80%'], ['m3-s5', '80–100%']]],
  spi: ['SPI', 'Schedule performance index per discipline', RAG3('≥ 0.95', '0.90–0.95', '< 0.90')],
  delay: ['Delay', 'Forecast finish against baseline finish', LATE('On time', '1–14 d', '15–30 d', '31–60 d', '> 60 d')],
  float: ['Float', 'Lowest total float of open activities', LATE('> 10 d', '0–10 d', '−1 to −30 d', '−31 to −90 d', '< −90 d')],
  weight: ['Weight', 'Predicted weight against not-to-exceed weight', RAG3('≤ 95% of NTE', '95–97%', '> 97%').concat([['neutral', 'No weight report']])],
  disc: ['Discipline', 'Type of work', [['cat-1', 'Hull & structure'], ['cat-2', 'Piping'], ['cat-3', 'Equipment'], ['cat-8', 'Electrical & instruments'], ['cat-4', 'Subsea & marine']]],
};
const VIEW = { iso: ['Overall', -0.95, 0.36], side: ['Profile', -Math.PI / 2, 0.03], top: ['Deck plan', -Math.PI / 2, 1.5], bow: ['Bow and turret', -0.5, 0.38], aft: ['Living quarters', -2.2, 0.36], field: ['Subsea field', -1.05, 0.3], shore: ['Onshore', -1.15, 0.42] };
const LAY = { hull: ['Hull', /^(blk)$/], str: ['Structure', /^str$/], eq: ['Equipment', /^eq$/], pip: ['Piping', /^pip$/], ei: ['Electrical & instruments', /^ei$/], acc: ['Living quarters, cranes, deck', /^(lq|out|crn)$/], sub: ['Mooring, risers, subsea', /^(moor|rsr|flow|umb|sps|well|pipe)$/] };
const SUBK = LAY.sub[1], SHK = /^F[89]0/;
const PS = { 'Not awarded': 'Not awarded', PO_AWARD: 'Awarded', VDR_APPROVED: 'Vendor data approved', MAT_RECEIVED: 'Material received', FABRICATION: 'Fabrication', FAT: 'Factory test', SHIPPED: 'Shipped', DELIVERED: 'Delivered' };
const S = { mode: 'built', lay: new Set(Object.keys(LAY)), cut: false, lift: false, lab: true, place: 'vessel', T: null, plan: false, u: '', o: null, iso: false, tab: 'prog', q: '', f: 'all', view: 'iso', bk: '' };
let K = null;

/* ---------------- numbers behind one object ---------------- */
const groupOf = (o) => ({ str: 0, blk: 0, civ: 0, eq: 1, crn: 1, pip: 2, ei: 3 })[o.k];
const partOf = (o) => { const u = K.B.unit(o.u), g = groupOf(o); return u ? (g != null && u.g[g].b ? u.g[g] : u) : null; };
/** 1 = the block is erected on day T */
const stands = (b, T, plan) => { const B = K.B, d = plan ? b.blEr : b.erected ? (b.fcEr && B.N(b.fcEr) <= B.D0 ? b.fcEr : b.blEr) : T <= B.D0 ? '' : b.fcEr; return T === B.D0 && !plan ? (b.erected ? 1 : 0) : d && B.N(d) <= T ? 1 : 0; };
/** drawn share of an object on day T */
function fill(o, T, plan) {
  const B = K.B; if (!o.u) return 1;
  if (o.block && B.block[o.block]) return stands(B.block[o.block], T, plan); const zb = o.k === 'lq' && B.zone[o.u]; if (zb) return zb.reduce((s, b) => s + stands(b, T, plan), 0) / zb.length;
  const t = o.tag && B.inst[o.tag]; if (t && T === B.D0 && !plan) return t.pct;
  const own = o.tag && B.tag[o.tag] && B.tag[o.tag].filter((a) => /^[CIH]$/.test(a.ph)); if (own && own.length) return B.part(own, T, plan);
  const p = B.built(o.u, groupOf(o), T, plan); if (p == null) return B.U[o.u] && B.U[o.u].n ? 0 : 1;
  return o.sn ? clamp((p - o.sq) / o.sn, 0, 1) : p;
}
const RAMP = ['m3-s1', 'm3-s2', 'm3-s3', 'm3-s4', 'm3-s5'];
function tone(o) {                                       // token of the colour in the current mode, '' = natural material
  const B = K.B, m = S.mode; if (m === 'built' || !o.u) return '';
  if (m === 'disc') return SUBK.test(o.k) ? 'cat-4' : { pip: 'cat-2', eq: 'cat-3', crn: 'cat-3', ei: 'cat-8' }[o.k] || 'cat-1';
  if (m === 'weight') { const w = B.wgt[o.u]; return w && w.ratio != null ? R.wgt(w.ratio) : 'neutral'; }
  const x = B.k(partOf(o)); if (!x) return 'neutral';
  if (m === 'prog') return RAMP[clamp(Math.floor(x.act * 5), 0, 4)]; if (m === 'spi') return R.idx(x.spi); if (m === 'delay') return x.delay == null ? 'neutral' : step(x.delay, [0, 14, 30, 60]); return x.tf == null ? 'ok' : step(-x.tf, [-10.01, 0, 30, 90]);
}

/* ---------------- scene state ---------------- */
function colours() { const o = {}; for (const t of RAMP.concat(['ok', 'warn', 'crit', 'neutral', 'cat-1', 'cat-2', 'cat-3', 'cat-4', 'cat-8', 'dv-n1', 'dv-n2', 'dv-n3', 'dv-n4'])) { const d = document.createElement('i'); d.style.cssText = 'transition:none!important;color:var(--' + t + ')'; K.root.appendChild(d); const m = getComputedStyle(d).color.match(/[\d.]+/g).map(Number); d.remove(); o[t] = lin('#' + m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')); } K.col = o; }
function dark() { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; }
function paint(now) {
  const { E, V, B } = K, T = S.T == null ? B.D0 : S.T, heat = S.mode !== 'built';
  for (const o of V.O) {
    const far = SHK.test(o.u) || o.k === 'land' || (o.k === 'pipe' && o.kp === K.lastKp), lay = Object.keys(LAY).find((k) => LAY[k][1].test(o.k)); let a = 1;
    if (lay && !S.lay.has(lay)) a = 0; if (far && S.place === 'vessel') a = 0; if (S.cut && o.cut) a = 0; if (S.iso && S.u && o.u && !inUnit(o.u, S.u)) a = Math.min(a, 0.07); if (S.iso && S.u && !o.u) a = Math.min(a, o.k === 'bed' ? 1 : 0.2);
    const t = tone(o), c = t && K.col[t], up = S.lift && K.mod[o.u] && B.lifted(o.u, T, S.plan) === false ? 30 + 7 * (K.mod[o.u].bay % 2) : 0;
    E.set(o.i, { fill: heat && S.T == null ? 1 : fill(o, T, S.plan), alpha: a, tint: c ? [c[0], c[1], c[2], t === 'neutral' ? 0.55 : 0.82] : [0, 0, 0, 0], off: [0, 0, up], ghost: 0.16 });
  }
  E.commit(now);
}
const inUnit = (u, k) => u === k || (k.length === 3 && u.slice(0, 3) === k);
function mark() { const { E, V } = K; for (const o of V.O) E.set(o.i, { hl: S.u && inUnit(o.u, S.u) ? (S.o && S.o.i === o.i ? 2 : 1) : 0 }); E.commit(); }
function boxOf(k, one) { const { V, D, E } = K, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of V.O) if (one ? o === one : inUnit(o.u, k) && !(o.k === 'crn' && k.length > 3)) { const q = D.box[o.i], f = E.get(o.i)[10] || 0; if (!q || q[0] > q[3]) continue; for (let i = 0; i < 3; i++) { const z = i === 2 ? f : 0; b[i] = Math.min(b[i], q[i] + z); b[i + 3] = Math.max(b[i + 3], q[i + 3] + z); } } return b[0] > b[3] ? null : b; }
function pads() { const w = K.root.clientWidth, h = K.root.clientHeight, p = K.root.getAttribute('data-panel') !== 'off'; return small() ? [0, 54, 0, p ? h * 0.52 : 84] : [8, 58, p ? 356 : 8, S.tl === false ? 20 : 92]; }
function place(p) {
  if (S.place !== p) { S.place = p; paint(); }
  const e = K.E; e.seaT = p === 'field' ? 0.1 : 1; e.rimT = p === 'vessel' ? [20, 0, 230, 470] : p === 'field' ? [20, 60, 380, 660] : [SHORE[0] + 40, SHORE[1] - 60, 260, 620];
}
function fly(b, o, ms) { if (!b) return; const e = K.E, keep = e.pad; e.pad = pads(); const c = e.fitTo(b, o); c.pad = e.pad; e.pad = keep; e.go(c, calm() ? 0 : ms == null ? 1150 : ms); }
function view(k, ms) {
  const v = VIEW[k]; S.view = k; if (k === 'field' || k === 'shore') place(k); else place('vessel'); const b = k === 'field' ? [-235, -290, BED, 380, 290, 30] : k === 'shore' ? boxOf('F80') && merge(boxOf('F80'), boxOf('F90')) || [-380, 380, 0, -100, 560, 50] : k === 'bow' ? [88, -31, DIM.KZ, 186, 31, 90] : k === 'aft' ? [-182, -31, DIM.KZ, -96, 31, 58] : k === 'top' ? [-180, -31, 0, 186, 31, 30] : [-178, -31, DIM.KZ, 188, 31, k === 'iso' ? 84 : 116];
  fly(b, { yaw: v[1], pitch: v[2], margin: k === 'iso' ? 0.99 : 1.05 }, ms); state();
}
/** first view of a contract scope: where most of its budget is */
const home = () => { const f = Object.values(K.B.F).sort((a, b) => b.b - a.b)[0]; return !f || /^F[0123]/.test(f.k) ? 'iso' : /^F[89]/.test(f.k) ? 'shore' : 'field'; };
const merge = (a, b) => (!a ? b : !b ? a : [0, 1, 2].map((i) => Math.min(a[i], b[i])).concat([3, 4, 5].map((i) => Math.max(a[i], b[i]))));
/** camera direction that shows an area from outside the vessel */
function flyTo(k, one, ms) {
  let b = boxOf(k, one); if (!b) b = boxOf(k); if (!b) return; const y = (b[1] + b[4]) / 2, f = k.slice(0, 3), sub = b[5] < 0 || k === 'F30' || /^F[4567]0/.test(k) || (one && SUBK.test(one.k)) || (/^F30/.test(k) && K.un.moor === k && K.un.trt !== k), sh = SHK.test(k); place(sh ? 'shore' : sub ? 'field' : 'vessel');
  if (sh) return fly(b, { yaw: -1.15, pitch: 0.42, margin: 1.15 }, ms); if (sub) return fly(b, { yaw: /^F60/.test(k) ? -1.3 : -1.05, pitch: /^F60/.test(k) ? 0.04 : 0.34, margin: 1.12, min: one ? 90 : 0 }, ms);
  const side = y > 4 ? 1 : -1, all = k.length === 3 || Math.abs(y) <= 4; fly(b, { yaw: side * (one && one.k === 'eq' ? 0.95 : 1.08), pitch: one ? 0.5 : all ? 0.5 : 0.46, margin: one ? 1.5 : all ? 1.12 : 1.22, min: one ? 34 : 0 }, ms);
}

/* ---------------- selection ---------------- */
const url = () => { const q = S.o && S.o.tag ? '?tag=' + encodeURIComponent(S.o.tag) : S.bk ? '?block=' + encodeURIComponent(S.bk) : S.o && GRP[groupOf(S.o)] && S.o.k !== 'blk' && S.o.k !== 'eq' ? '?part=' + GRP[groupOf(S.o)][0] : ''; history.replaceState(null, '', '#/model' + (S.u ? '/' + encodeURIComponent(S.u) + q : '')); };
function select(k, o, how, bk) {
  S.u = k || ''; S.o = o || null; S.bk = bk || (o && o.block) || ''; if (!k) S.iso = false; if (S.bk) S.tab = 'items'; else if (o) S.tab = o.k === 'eq' || SUBK.test(o.k) ? 'items' : 'prog'; else if (how === 'data') S.tab = 'prog';
  mark(); if (S.iso) paint(); url(); info(); if (k) K.root.setAttribute('data-panel', 'on'); state();
  if (k && how === 'data') flyTo(k, o); else if (k && small()) { const e = K.E, b = boxOf(k, o && o.k === 'eq' ? o : null); e.go(Object.assign({}, e.cam, b && { t: [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2) }, { pad: pads() }), calm() ? 0 : 420); }   // phone: bring it above the sheet
}
const objOf = (k, q) => { const L = K.V.O.filter((o) => inUnit(o.u, k)); if (q.tag) return L.find((o) => o.tag === q.tag); if (q.block) return L.find((o) => o.block === q.block); const g = GRP.findIndex((x) => x[0] === q.part); return g >= 0 ? L.find((o) => groupOf(o) === g && o.k !== 'blk') : null; };
/** resolve a code of any kind (area, facility, module, block, tag) to an area of the model */
export function resolve(B, code) {
  const c = String(code || ''), d = B.d; if (B.U[c] || B.F[c]) return { u: c }; if (d.blk && d.blk[c]) return { u: d.blk[c].area_code, block: c }; if (d.tag && d.tag[c]) return { u: d.tag[c].area_code, tag: c };
  const m = B.mods.find((x) => x.no === c || x.u.slice(4) === c); return m ? { u: m.u } : null;
}

/* ---------------- panel ---------------- */
const bar = (a, p, rag) => '<i class="m3-pb" aria-hidden="true"><i data-rag="' + (rag || 'neutral') + '" style="width:' + clamp((a || 0) * 100, 0, 100).toFixed(1) + '%"></i>' + (p == null ? '' : '<b style="left:' + clamp(p * 100, 0, 100).toFixed(1) + '%"></b>') + '</i>';
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
const code = (k) => (k.length > 3 ? k.slice(4) : k);
function row(m, k, name, attr, on) { const x = K.B.k(m); return '<button type="button" class="m3-row" ' + attr + (on ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + esc(k) + '</span><span class="m3-row__n">' + esc(name) + '</span><span class="m3-row__v">' + (x ? pc(x.act, 0) : '–') + '</span>' + bar(x && x.act, x && x.plan, x ? R.prog(x.act, x.plan) : 'neutral') + '</button>'; }
function info() { const p = $('.m3-panel', K.root); if (S.u) detail(p); else list(p); }
function list(p) {
  const B = K.B, x = B.k(B.all), fa = Object.keys(B.F).concat(Object.keys(B.U).map((u) => u.slice(0, 3))).filter((v, i, L) => v !== 'F00' && L.indexOf(v) === i && (B.F[v] || !x)).sort(), q = S.q.trim().toLowerCase();
  const pass = (u) => { const k = B.k(u); if (q && !(u.k + ' ' + u.name + ' ' + B.fname(u.f)).toLowerCase().includes(q)) return false; return S.f === 'all' || (S.f === 'late' ? k && R.prog(k.act, k.plan) === 'crit' : k && k.crit > 0); };
  const body = fa.map((f) => { const L = Object.values(B.U).filter((u) => u.f === f && !/-A00$/.test(u.k) && K.has[u.k] && pass(u)).sort((a, b) => (a.k < b.k ? -1 : 1)); if (!L.length) return ''; return '<div class="m3-grp"><button type="button" class="m3-grp__h" data-u="' + f + '"><b>' + esc(B.fname(f)) + '</b><span>' + (B.F[f] ? pc(B.k(B.F[f]).act, 0) : 'No data') + '</span></button>' + L.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"')).join('') + '</div>'; }).join('');
  const tags = q.length > 1 ? K.V.O.filter((o) => (o.tag && (o.tag + ' ' + o.n).toLowerCase().includes(q)) || (o.block && o.block.toLowerCase().includes(q))).slice(0, 12) : [];
  const old = $('.m3-list', p), top = old ? old.scrollTop : 0;
  if (!$('.m3-find', p)) {
    p.innerHTML = '<div class="m3-hd"><div class="m3-sum"></div><label class="m3-find"><span class="sr-only">Search area, tag or block</span>' + ic('search', 'sm') + '<input type="search" class="ui-input" placeholder="Search area, tag or block" autocomplete="off" spellcheck="false"></label><div class="ui-seg m3-flt" role="group" aria-label="Filter the list">' + [['all', 'All'], ['late', 'Behind plan'], ['crit', 'Critical']].map((f) => '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>').join('') + '</div></div><div class="m3-list"></div>';
    $('input', p).value = S.q; $('input', p).oninput = (e) => { S.q = e.target.value; list(p); }; $$('[data-f]', p).forEach((b) => { b.onclick = () => { S.f = b.dataset.f; list(p); }; });
  }
  $$('[data-f]', p).forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === S.f)); $('.m3-sum', p).innerHTML = x ? '<div class="m3-big"><b>' + pc(x.act) + '</b><span>complete · plan ' + pc(x.plan) + '</span>' + C.chip(R.idx(x.spi), 'SPI ' + F.num(x.spi, 2)) + '</div>' + bar(x.act, x.plan, R.prog(x.act, x.plan)) : '<p>No progress data in this contract scope.</p>';
  $('.m3-list', p).innerHTML = (tags.length ? '<div class="m3-grp"><p class="m3-grp__t">Equipment and blocks</p>' + tags.map((o) => '<button type="button" class="m3-row m3-row--t" data-o="' + o.i + '"><span class="m3-row__c">' + esc(o.tag || o.block) + '</span><span class="m3-row__n">' + esc(o.n) + '</span></button>').join('') + '</div>' : '') + (body || (tags.length ? '' : '<p class="m3-none">Nothing matches. Change the search or the filter.</p>')); $('.m3-list', p).scrollTop = top;
}
const kv = (L) => '<dl class="m3-kv">' + L.filter(Boolean).map((r) => '<div><dt>' + esc(r[0]) + '</dt><dd' + (r[2] ? ' data-rag="' + r[2] + '"' : '') + '>' + esc(r[1]) + '</dd></div>').join('') + '</dl>';
/** delivery and installation state of a tag */
function tagState(o) {
  const B = K.B, t = o.tag && B.d.tag && B.d.tag[o.tag], p = t && B.po[t.po_no], i = o.tag && B.inst[o.tag], on = fill(o, B.D0, false);
  if (i) return { rag: i.done ? 'ok' : i.pct > 0 ? 'warn' : 'neutral', t: i.done ? 'Installed' : pc(i.pct, 0) + ' · ' + (i.last === 'Not started' ? 'not started' : i.last), i };
  if (p && !p.delivered) return { rag: p.slip == null ? 'neutral' : R.delay(p.slip), t: 'Due ' + F.date(p.delFc || p.delBl) + (p.slip > 0 ? ' · ' + dy(p.slip) : ''), p }; if (on >= 0.999 && (o.tag || o.sn)) return { rag: 'ok', t: 'Installed', p }; if (p) return { rag: 'ok', t: 'Delivered', p }; return { rag: on > 0 ? 'warn' : 'neutral', t: on > 0 ? pc(on, 0) + ' installed' : 'Not installed' };
}
function detail(p) {
  const B = K.B, k = S.u, m = B.unit(k) || { k, name: k, g: [], ph: {}, c: [], a: [] }, x = B.k(m), fac = k.length === 3, w = B.wgt[k], l = B.lift[k], O = K.V.O.filter((o) => inUnit(o.u, k)), ids = fac ? [] : (B.d.blkL || []).filter((b) => b.area_code === k).map((b) => b.block_no), eq = O.filter((o) => o.k === 'eq'), sub = O.filter((o) => SUBK.test(o.k)), items = ids.length ? ids : eq.length ? eq : sub, kids = fac ? Object.values(B.U).filter((u) => u.f === k && !/-A00$/.test(u.k) && K.has[u.k]).sort((a, b) => (a.k < b.k ? -1 : 1)) : [];
  const tabs = [['prog', 'Progress'], kids.length > 1 ? ['kids', 'Areas'] : items.length ? ['items', ids.length ? 'Blocks' : eq.length ? 'Equipment' : 'Items'] : null, ['sch', 'Schedule'], w || l ? ['wgt', 'Weight & lift'] : null].filter(Boolean); if (!tabs.some((t) => t[0] === S.tab)) S.tab = tabs[0][0];
  p.innerHTML = '<div class="m3-hd"><div class="m3-nav"><button type="button" class="ui-btn ui-btn--sm ui-btn--ghost" data-a="back">' + ic('chevron-left', 'sm') + 'All areas</button><button type="button" class="ui-iconbtn" data-a="zoom" aria-label="Zoom to this area" data-tip="Zoom to this area">' + ic('m3-focus') + '</button><button type="button" class="ui-iconbtn" data-a="iso" aria-pressed="' + S.iso + '" aria-label="Show only this area" data-tip="Show only this area">' + ic('eye') + '</button></div>' +
    '<p class="m3-code">' + esc(k) + (fac ? '' : ' · ' + esc(B.fname(k.slice(0, 3)))) + '</p><h2>' + esc(m.name) + '</h2>' + (x ? '<div class="m3-big"><b>' + pc(x.act) + '</b><span>plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' + C.chip(R.prog(x.act, x.plan)) + '</div>' + bar(x.act, x.plan, R.prog(x.act, x.plan)) : '<p class="m3-none">No activities in this contract scope.</p>') +
    '<div class="ui-seg m3-tabs" role="tablist">' + tabs.map((t) => '<button type="button" role="tab" data-t="' + t[0] + '" aria-selected="' + (S.tab === t[0]) + '" aria-pressed="' + (S.tab === t[0]) + '">' + t[1] + '</button>').join('') + '</div></div><div class="m3-list" role="tabpanel"></div><div class="m3-ft"><button type="button" class="ui-btn ui-btn--sm ui-btn--primary" data-a="more">' + ic('documents', 'sm') + 'Work packages</button><button type="button" class="ui-btn ui-btn--sm" data-a="var">' + ic('scurve', 'sm') + 'S-curve</button></div>';
  const b = $('.m3-list', p); let h = '';
  if (S.tab === 'prog' && x) {
    const pg = S.o ? groupOf(S.o) : null; h = kv([['SPI', x.spi == null ? '–' : F.num(x.spi, 2), R.idx(x.spi)], ['Delay', dy(x.delay), R.delay(x.delay)], ['Lowest float', x.tf == null ? '–' : F.num(x.tf, 0) + ' d', x.tf == null ? '' : R.tf(x.tf)]]) + '<p class="m3-grp__t">By discipline</p>' + GRP.map((g, i) => (m.g[i] && m.g[i].b ? row(m.g[i], '', g[1], 'data-g="' + i + '"', pg === i) : '')).join('') + '<p class="m3-grp__t">By phase</p>' + Object.keys(PH).filter((f) => m.ph[f]).map((f) => row(m.ph[f], '', PH[f], 'disabled')).join('');
  } else if (S.tab === 'kids') h = kids.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"')).join('');
  else if (S.tab === 'items') {
    if (ids.length) {
      const n = ids.filter((i) => (B.block[i] || {}).erected).length, c = B.block[S.bk]; h = kv([['Blocks erected', B.full ? n + ' of ' + ids.length : 'Loading…'], ['Steel', B.full ? F.num(ids.reduce((s, i) => s + ((B.block[i] || {}).t || 0), 0), 0) + ' t' : 'Loading…']]) + '<div class="m3-cells" role="group" aria-label="Hull blocks">' + ids.map((i) => { const q = B.block[i] || {}; return '<button type="button" data-bk="' + esc(i) + '" data-st="' + (q.erected ? 'ok' : q.stage ? 'mid' : 'no') + '"' + (S.bk === i ? ' aria-current="true"' : '') + ' aria-label="' + esc(i + ', ' + (q.stageName || 'not started')) + '" data-tip="' + esc(i + ' · ' + (q.stageName || 'Not started')) + '">' + esc(i.replace(/^.*?B0*(?=\d)/, '')) + '</button>'; }).join('') + '</div><p class="m3-key"><i data-st="ok"></i>Erected<i data-st="mid"></i>In progress<i data-st="no"></i>Not started</p>' +
        (c ? '<p class="m3-grp__t">' + esc(c.block) + '</p>' + kv([['Type', c.type || '–'], ['Stage', c.stageName || 'Not started'], ['Weight', F.num(c.t, 1) + ' t'], [c.erected ? 'Erected' : 'Erection forecast', c.fcEr ? F.date(c.fcEr) : '–'], ['Baseline erection', c.blEr ? F.date(c.blEr) : '–']]) : '');
    }
    else { h = items.slice(0, 40).map((o) => { const s = tagState(o); return '<button type="button" class="m3-row m3-row--e" data-o="' + o.i + '"' + (S.o === o ? ' aria-current="true"' : '') + '><span class="m3-row__n">' + esc(o.n) + '</span><span class="m3-row__c">' + esc(o.tag || '') + '</span><span class="ui-rag" data-rag="' + s.rag + '">' + esc(s.t) + '</span></button>' + (S.o === o && (s.p || s.i) ? kv(s.p ? [['Purchase order', s.p.po], ['Stage', PS[s.p.stage] || s.p.stage], ['Delivery', F.date(s.p.delFc || s.p.delBl) + (s.p.slip ? ' (' + dy(s.p.slip) + ')' : '')], ['Float to need date', s.p.float == null ? '–' : F.num(s.p.float, 0) + ' d']] : [['Baseline finish', s.i.blF ? F.date(s.i.blF) : '–'], ['Forecast finish', s.i.fcF ? F.date(s.i.fcF) : '–'], ['Last step', s.i.last]]) : ''); }).join(''); const md = K.mod[k], rest = md ? md.tags.filter((t) => !t.used).length : 0; if (rest) h += '<p class="m3-none">' + rest + ' more tagged items are not drawn. Open Work packages for the full list.</p>'; }
  } else if (S.tab === 'sch' && x) {
    const L = m.a && m.a.length ? m.a : B.acts.filter((a) => fac && (B.d.act[a.id] || {}).facility_code === k), late = L.filter((a) => !a.done).map((a) => ({ a, d: a.ef && a.f0 ? a.ef - a.f0 : 0 })).sort((p, q) => (q.a.crit - p.a.crit) || q.d - p.d).slice(0, 7);
    h = kv([['Baseline finish', x.bl ? F.date(x.bl) : '–'], ['Forecast finish', x.fc ? F.date(x.fc) : '–', R.delay(x.delay)], ['Open activities', F.int(x.open)], ['Critical', F.int(x.crit), x.crit ? 'crit' : 'ok']]) + (late.length ? '<p class="m3-grp__t">Drivers</p>' + late.map((r) => '<button type="button" class="m3-row m3-row--e" data-act="' + esc(r.a.id) + '"><span class="m3-row__n">' + esc(r.a.n) + '</span><span class="m3-row__c">' + esc(r.a.id) + '</span><span class="ui-rag" data-rag="' + (r.a.crit ? 'crit' : R.delay(r.d)) + '">' + dy(r.d) + (r.a.tf == null ? '' : ' · float ' + F.num(r.a.tf, 0)) + '</span></button>').join('') : '');
  } else if (S.tab === 'wgt') h = (w ? '<p class="m3-grp__t">Weight</p>' + kv([['Predicted', F.num(w.pred, 0) + ' t'], ['Not to exceed', F.num(w.nte, 0) + ' t'], ['Used', pc(w.ratio), R.wgt(w.ratio)], ['Margin', F.num(w.margin, 0) + ' t'], w.growth != null ? ['Growth since last report', pc(w.growth)] : null]) + bar(w.ratio, 0.95, R.wgt(w.ratio)) : '') + (l ? '<p class="m3-grp__t">Lift-in</p>' + kv([['Status', l.act ? 'On board' : 'In the yard', l.act ? 'ok' : ''], ['Baseline', l.bl ? F.date(l.bl) : '–'], [l.act ? 'Lifted' : 'Planned', F.date(l.act || l.plan || l.bl)], ['Slip', dy(l.act ? C.days(l.act, l.bl) : l.slip), R.delay(l.act ? C.days(l.act, l.bl) : l.slip)], ['Lift weight', l.w ? F.num(l.w, 0) + ' t' : '–'], ['Crane utilisation', l.util ? pc(l.util, 0) : '–']]) : '');
  b.innerHTML = h || '<p class="m3-none">No data for this view.</p>'; const c = $('[aria-current]', b); if (c && c.offsetTop > b.clientHeight - 40) b.scrollTop = c.offsetTop - 60;
}
function onPanel(e) {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, B = K.B;
  if (d.u) select(d.u, null, 'data'); else if (d.bk) select(S.u, K.V.O.find((o) => o.block === d.bk), 'data', d.bk); else if (d.o != null) { const o = K.V.O[+d.o]; select(o.u, o, 'data'); } else if (d.g != null) { const o = K.V.O.find((v) => inUnit(v.u, S.u) && groupOf(v) === +d.g); S.o = S.o === o ? null : o || null; mark(); url(); info(); } else if (d.t) { S.tab = d.t; info(); } else if (d.act) B.X.drill('act', d.act);
  else if (d.a === 'back') { select(''); view('iso'); } else if (d.a === 'zoom') flyTo(S.u, S.o && S.o.k === 'eq' ? S.o : null); else if (d.a === 'iso') { S.iso = !S.iso; paint(); info(); } else if (d.a === 'more') { const f = S.u.slice(0, 3); if (S.o && S.o.tag && B.d.tag[S.o.tag]) B.X.drill('tag', S.o.tag); else if (S.u.length === 3) B.X.drill('facility', f); else B.X.drill('area', f + '|' + S.u); } else if (d.a === 'var') HUB.go('progress', S.u.length === 3 ? { fac: S.u } : { area: S.u });
}

/* ---------------- bars around the scene ---------------- */
function legend() { $('.m3-leg', K.root).innerHTML = '<span class="m3-leg__t">' + MODE[S.mode][1] + '</span>' + MODE[S.mode][2].map((l) => '<span><i style="--c:var(--' + l[0] + ')"' + (l[0] === 'm3-ghost' ? ' class="g"' : '') + '></i>' + l[1] + '</span>').join(''); }
function state() { const r = K.root; $$('[data-m]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === S.mode)); $$('[data-v]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.view && !S.u)); $$('[data-l]', r).forEach((b) => { b.checked = S.lay.has(b.dataset.l); }); for (const k of ['cut', 'lift', 'lab']) $('[data-x=' + k + ']', r).setAttribute('aria-pressed', !!S[k]); $('[data-x=panel]', r).setAttribute('aria-pressed', r.getAttribute('data-panel') !== 'off'); const s = $$('[data-pl]', r); s.forEach((b) => b.setAttribute('aria-pressed', (b.dataset.pl === '1') === S.plan)); }
function time(v, quiet) {
  const B = K.B, r = $('.m3-tl input', K.root), at = v == null || (v === B.D0 && !S.plan); S.T = at ? null : v; const T = v == null ? B.D0 : v; r.value = T; const a = B.part(B.acts, T, S.plan), o = $('.m3-tl output', K.root); o.innerHTML = '<b>' + F.date(B.iso(T)) + '</b><span>' + (T === B.D0 && !S.plan ? 'Data date' : S.plan ? 'Baseline' : T > B.D0 ? 'Forecast' : 'Actual') + ' · ' + pc(a, 0) + '</span>'; r.setAttribute('aria-valuetext', F.date(B.iso(T)) + ', ' + pc(a, 0)); $('[data-x=now]', K.root).disabled = at && !S.plan; if (!quiet) { paint(); labels(); }
}
function play(on) { const b = $('[data-x=play]', K.root); clearInterval(K.pl); K.pl = 0; if (on) { const [a, z] = K.B.span; let T = S.T == null || S.T >= z - 7 ? a : S.T; K.pl = setInterval(() => { if (!K || !K.root.isConnected) return play(false); T += 7; time(Math.min(T, z)); if (T >= z) play(false); }, calm() ? 400 : 85); } b.innerHTML = ic(on ? 'm3-stop' : 'm3-play') + '<span class="sr-only">' + (on ? 'Stop' : 'Play the schedule') + '</span>'; b.setAttribute('aria-pressed', !!on); }
function curve() {
  const B = K.B, c = B.curve, [a, z] = B.span, W = 600, H = 40, x = (d) => ((B.N(d) - a) / (z - a)) * W, y = (v) => H - 3 - (v / (c.bac || 1)) * (H - 6), ln = (L) => L.map((v, i) => (v == null ? '' : x(c.weeks[i]).toFixed(1) + ',' + y(v).toFixed(1))).filter(Boolean).join(' ');
  $('.m3-tl__c', K.root).innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true"><polyline class="p" points="' + ln(c.cumPv) + '"/><polyline class="a" points="' + ln(c.cumEv) + '"/><line x1="' + x(B.dd) + '" x2="' + x(B.dd) + '" y1="0" y2="' + H + '"/></svg>';
}
/** name tags over the areas: created once, moved every frame, hidden when they would overlap */
function labels() {
  const { V, B } = K, w = $('.m3-lb', K.root), L = {}, skip = /^(F00|F10)$/;
  for (const o of V.O) if (o.u && !skip.test(o.u) && o.k !== 'crn') L[o.u] = 1; const T = S.T == null ? B.D0 : S.T;
  K.lb = Object.keys(L).map((u) => { const b = boxOf(u); if (!b) return null; const m = B.unit(u), x = B.k(m), p = S.T == null && !S.plan ? x && x.act : m && m.a && m.a.length ? B.part(m.a, T, S.plan) : null, hull = /^F10/.test(u), lq = u === K.un.lq; return { u, p: [(b[0] + b[3]) / 2, hull && !lq ? -DIM.HB : (b[1] + b[4]) / 2, hull && !lq ? 6 : u === (K.fl || {}).u ? b[5] - 14 : b[5] + 2], t: /^F[12]0/.test(u) ? code(u) : cut(m && m.name || u, 22), v: p, rag: x ? R.prog(x.act, x.plan) : 'neutral', place: SHK.test(u) ? 'shore' : /^F[4567]0/.test(u) || (u === K.un.moor && u !== K.un.trt) ? 'field' : 'vessel', z: hull && !lq ? 2 : 1 }; }).filter(Boolean);
  w.innerHTML = K.lb.map((l) => '<div data-u="' + esc(l.u) + '"><i data-rag="' + l.rag + '"></i><b>' + esc(l.t) + '</b>' + (l.v == null ? '' : '<span>' + pc(l.v, 0) + '</span>') + '</div>').join(''); K.lb.forEach((l, i) => { l.el = w.children[i]; l.w = l.el.offsetWidth || 70; }); K.E.draw();
}
const side = () => { const e = $('.m3-side', K.root); return [e.offsetLeft - 4, 0, e.offsetLeft + e.offsetWidth + 4, e.offsetTop + e.offsetHeight + 4]; };
function moveLabels(E) {
  if (!K || !K.lb) return; const W = K.root.clientWidth, Hh = K.root.clientHeight, pd = E.pad, used = [], b = K.sb || (K.sb = side());
  K.lb.map((l) => { const s = E.screen(l.p); return { l, x: s[0], y: s[1], w: s[2] }; }).sort((a, b) => (b.l.u === S.u) - (a.l.u === S.u) || a.l.z - b.l.z || a.w - b.w).forEach(({ l, x, y, w }) => {
    const on = l.u === S.u, ok = S.lab && w > 0 && (l.place === S.place || (S.place === 'field' && l.place === 'shore' && w < 1400) || on) && x - l.w / 2 > 4 && x + l.w / 2 < W - pd[2] + 6 && y > pd[1] - 10 && y < Hh - pd[3] + 6 && (l.z === 1 || on || S.view === 'side' || S.cut); let top = y - 26, v = '0';
    if (ok) for (let i = 0; i < 2 && v === '0'; i++) { const q = top - i * 25; if (!(x + l.w / 2 > b[0] && x - l.w / 2 < b[2] && q < b[3]) && !used.some((r) => Math.abs(r[0] - x) < (r[2] + l.w) / 2 + 3 && Math.abs(r[1] - q) < 24)) { v = '1'; top = q; used.push([x, q, l.w]); } }
    l.r = v === '1' ? [x - l.w / 2, top] : null; if (v === '1') l.el.style.transform = 'translate(' + (x - l.w / 2).toFixed(1) + 'px,' + top.toFixed(1) + 'px)'; if (l.o !== v) { l.o = v; l.el.dataset.on = v; } if (l.s !== on) { l.s = on; l.el.toggleAttribute('data-sel', on); }
  });
}
/** the name tag under a point: tags let the pointer through, so turning and zooming work on top of them */
const tagAt = (p, m) => S.lab && p && K.lb && K.lb.find((l) => l.r && p[0] > l.r[0] - m && p[0] < l.r[0] + l.w + m && p[1] > l.r[1] - m && p[1] < l.r[1] + 22 + m);
function hover(h, p) {
  const t = $('.m3-tip', K.root), l = tagAt(p, 1), o = !l && h && K.V.O[h.id]; K.cv.toggleAttribute('data-hit', !!(l || (o && o.u))); if (!o || !o.u || !p || K.E.busy()) { t.hidden = true; return; }
  if (K.ho !== o.i || t.hidden) { K.ho = o.i; const B = K.B, u = B.unit(o.u), x = B.k(partOf(o)), s = o.k === 'eq' || SUBK.test(o.k) ? tagState(o).t : ''; t.innerHTML = '<b>' + esc(o.tag || o.block || o.n) + '</b><span>' + esc((o.tag || o.block ? o.n + ' · ' : '') + (u ? u.name : o.u)) + '</span>' + (s ? '<span>' + esc(s) + '</span>' : x ? '<span>' + pc(x.act) + ' complete · plan ' + pc(x.plan) + '</span>' : ''); t.hidden = false; }
  const w = K.root.clientWidth; t.style.transform = 'translate(' + Math.min(p[0] + 16, w - 250) + 'px,' + (p[1] + 18) + 'px)';
}

/* ---------------- picture for print and reports ---------------- */
/** the free part of the scene with its name tags; key = with a title and the colour key below it */
function snap(key) {
  const { E, B, root, cv } = K; E.now();                                                               // the pixels of the scene are only valid in this task
  const z = cv.width / cv.clientWidth, w = cv.clientWidth - (E.pad[2] > 20 ? E.pad[2] : 0), h = cv.clientHeight - (small() && E.pad[3] > 100 ? E.pad[3] : 0), st = (e) => getComputedStyle(e), fam = st(root).fontFamily, c = document.createElement('canvas'), g = c.getContext('2d');
  c.width = Math.round(w * z); c.height = Math.round((h + (key ? 66 : 0)) * z); g.scale(z, z); g.drawImage(cv, 0, 0, w * z, h * z, 0, 0, w, h); g.textBaseline = 'middle';
  const text = (s, x, y, col, f) => { g.font = f + ' ' + fam; g.fillStyle = col; g.fillText(s, x, y); return x + g.measureText(s).width; }, box = (x, y, a, b, q, fill, line) => { g.beginPath(); (g.roundRect || g.rect).call(g, x, y, a, b, q); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.stroke(); } };
  if (S.lab) K.lb.forEach((l) => { if (!l.r || l.r[0] > w) return; const s = st(l.el), [i, n, v] = l.el.children, [x, y] = l.r; box(x, y, l.w, 22, 11, s.backgroundColor, s.borderTopColor); box(x + 9, y + 7.5, 7, 7, 3.5, st(i).backgroundColor); const e = text(n.textContent, x + 21, y + 11.5, s.color, '600 11px'); if (v) text(v.textContent, e + 5, y + 11.5, st(v).color, '500 11px'); });
  if (key) {
    const L = $('.m3-leg', root), a = st(L.firstChild).color, b = st(L).color, m = S.u && B.unit(S.u), k = B.k(m || B.all), o = $('.m3-tl output', root), now = S.T == null && !S.plan, d = o.firstChild.textContent + (now ? '' : ' · ' + o.lastChild.textContent); g.fillStyle = st($('.m3-panel', root)).getPropertyValue('--surface'); g.fillRect(0, h, w, 66);
    text((m ? m.name + ' · ' + S.u : 'FPSO and field') + (k && now ? ' – ' + pc(k.act) + ' complete, plan ' + pc(k.plan) : ''), 16, h + 22, a, '600 14px'); g.textAlign = 'right'; text(d, w - 16, h + 22, b, '500 12px'); g.textAlign = 'left';
    let x = 16; Array.from(L.children).forEach((e) => { const i = $('i', e); if (i) { const s = st(i); if (i.className) { g.strokeStyle = s.borderTopColor; g.strokeRect(x + 0.5, h + 39.5, 11, 11); } else box(x, h + 39, 12, 12, 3, s.backgroundColor); x += 18; } x = text(e.textContent, x, h + 45.5, i ? b : a, (i ? '400' : '600') + ' 12px') + 14; });
  }
  return c;
}
function save() {
  snap(true).toBlob((b) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'ADH_3D_' + (S.u || 'FPSO') + '_' + K.B.iso(S.T == null ? K.B.D0 : S.T) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); A.toast('Picture saved', { tone: 'ok' }); }, 'image/png');
}
/** the browser cannot print the live scene: a still picture takes its place on paper */
addEventListener('beforeprint', () => { if (!K || !K.root.isConnected || $('.m3-img', K.root)) return; const c = snap(); c.className = 'm3-img'; K.root.prepend(c); });
addEventListener('afterprint', () => { if (K) $$('.m3-img', K.root).forEach((c) => c.remove()); });

/* ---------------- start ---------------- */
function shell() {
  const r = document.createElement('section'); r.className = 'm3'; r.setAttribute('aria-label', '3D model'); r.setAttribute('data-panel', small() ? 'off' : 'on');
  const tp = !matchMedia('(hover:none)').matches, b = (x, icon, tip) => '<button type="button" class="ui-iconbtn" data-x="' + x + '" aria-label="' + tip + '"' + (tp ? ' data-tip="' + tip + '"' : '') + '>' + ic(icon) + '</button>';
  r.innerHTML = '<canvas tabindex="0" role="application" aria-label="3D model of the FPSO. Drag to turn, scroll to zoom, select an object to see its progress."></canvas><div class="m3-lb" aria-hidden="true"></div><div class="m3-tip" hidden></div>' +
    '<div class="m3-top"><div class="ui-seg m3-g m3-mode" role="group" aria-label="Colour by">' + Object.keys(MODE).map((k) => '<button type="button" data-m="' + k + '">' + MODE[k][0] + '</button>').join('') + '</div></div>' +
    '<div class="m3-side m3-g" role="group" aria-label="View">' + b('home', 'home', 'Whole vessel') + '<div class="ui-dd">' + b('views', 'm3-cam', 'Views') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Views">' + Object.keys(VIEW).map((k) => '<button type="button" data-v="' + k + '">' + VIEW[k][0] + '</button>').join('') + '<hr><button type="button" data-x="save">Save picture</button></div></div><div class="ui-dd">' + b('layers', 'materials', 'Layers') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Layers">' + Object.keys(LAY).map((k) => '<label class="hub-check"><input type="checkbox" data-l="' + k + '"> ' + LAY[k][0] + '</label>').join('') + '</div></div>' + b('cut', 'm3-cut', 'Open the hull') + b('lift', 'construction', 'Raise modules not lifted in yet') + b('lab', 'm3-tag', 'Name tags') + b('panel', 'm3-panel', 'Panel') + '</div>' +
    '<div class="m3-bot"><div class="m3-leg m3-g"></div><div class="m3-tl m3-g">' + b('play', 'm3-play', 'Play the schedule') + '<div class="m3-tl__c"></div><input type="range" step="1" aria-label="Date"><output></output><div class="ui-seg m3-pl" role="group" aria-label="Schedule"><button type="button" data-pl="0">Forecast</button><button type="button" data-pl="1">Baseline</button></div>' + b('now', 'calendar', 'Back to the data date') + '</div></div><aside class="m3-panel m3-g" aria-label="Areas and details"></aside>';
  return r;
}
function wire() {
  const { root: r, E, B } = K; $('.m3-panel', r).addEventListener('click', onPanel); $$('[data-m]', r).forEach((b) => { b.onclick = () => { S.mode = b.dataset.m; paint(); legend(); state(); }; }); $$('[data-v]', r).forEach((b) => { b.onclick = () => { if (S.u) select(''); view(b.dataset.v); K.pop.views.close(); }; }); $$('[data-l]', r).forEach((b) => { b.onchange = () => { if (b.checked) S.lay.add(b.dataset.l); else S.lay.delete(b.dataset.l); paint(); }; });
  const X = { home: () => { select(''); S.iso = false; view('iso'); }, cut: () => { S.cut = !S.cut; paint(); }, lift: () => { S.lift = !S.lift; if (S.lift && S.place !== 'vessel') view('iso'); paint(); labels(); }, lab: () => { S.lab = !S.lab; E.draw(); }, panel: () => { r.setAttribute('data-panel', r.getAttribute('data-panel') === 'off' ? 'on' : 'off'); E.go(Object.assign({}, E.cam, { pad: pads() }), calm() ? 0 : 380); }, save: () => { K.pop.views.close(); save(); }, play: () => play(!K.pl), now: () => { play(false); S.plan = false; time(null); } };
  $$('[data-x]', r).forEach((b) => { const f = X[b.dataset.x]; if (f) b.onclick = () => { f(); state(); }; }); for (const k of ['views', 'layers']) { const b = $('[data-x=' + k + ']', r); K.pop[k] = A.popover(b, b.nextElementSibling); }
  $$('[data-pl]', r).forEach((b) => { b.onclick = () => { S.plan = b.dataset.pl === '1'; time(S.T == null ? B.D0 : S.T); state(); }; }); const t = $('.m3-tl input', r); t.min = B.span[0]; t.max = B.span[1]; t.oninput = () => { play(false); const v = +t.value; time(Math.abs(v - B.D0) < (B.span[1] - B.span[0]) / 160 ? B.D0 : v); };
  E.cb.click = (h, p, e) => { const l = tagAt(p, e && e.pointerType === 'touch' ? 6 : 1); if (l) { select(l.u, null, 'data'); return; } const o = h && K.V.O[h.id]; if (!o || !o.u) { if (S.u) select(''); return; } select(o.u, o, '3d'); }; E.cb.dbl = (h, p) => { if (tagAt(p, 1)) return; const o = h && K.V.O[h.id]; if (o && o.u) { select(o.u, o, '3d'); flyTo(o.u, o.k === 'eq' ? o : null); } }; E.cb.hover = hover; E.cb.down = () => { $('.m3-tip', r).hidden = true; }; E.cb.frame = moveLabels; E.cb.restore = () => { K = null; HUB.render(true); };
  r.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.u) { e.stopPropagation(); select(''); } });
}
/** the scene fills the window below the top bar; measured on the page container, which is not animated */
function size(r) { const m = $('#main', document), c = getComputedStyle(m), t = m.getBoundingClientRect().top + scrollY + (parseFloat(c.paddingTop) || 0); r.style.setProperty('--m3-h', Math.max(420, Math.round(innerHeight - t - (parseFloat(c.paddingBottom) || 0))) + 'px'); }
function fit() { if (K && K.root.isConnected) { size(K.root); K.sb = null; K.E.draw(); } }
const themed = () => { if (!K) return; K.E.th = theme(dark()); colours(); K.E.setTheme && K.E.setTheme(); paint(true); };

async function build(main, ctx) {
  const root = shell(), wait = document.createElement('div'); wait.className = 'm3-wait'; wait.innerHTML = '<div class="ui-spin" aria-hidden="true"></div><p>Building the model…</p>'; root.appendChild(wait); main.replaceChildren(root); size(root);
  const B = await bind(ctx.scope); if (!ctx.isCurrent()) return null; await new Promise((f) => setTimeout(f, 30));
  const lo = small() || (navigator.hardwareConcurrency || 8) < 4, V = vessel(Object.assign({ q: lo ? 0 : 1 }, B.spec)); field(V, B.fieldSpec);
  // sequence for objects of one kind inside an area: first item first
  const cnt = {}; V.O.forEach((o) => { if (o.sn || o.block || !o.u || /^(str|pip|ei|lq|out|crn)$/.test(o.k)) return; (cnt[o.u + o.k] = cnt[o.u + o.k] || []).push(o); }); Object.values(cnt).forEach((L) => L.forEach((o, i) => { o.sq = i / L.length; o.sn = 1 / L.length; }));
  const D = V.M.done(), cv = $('canvas', root), E = engine(cv, { dpr: lo ? 1.75 : 2, shadow: lo ? 1024 : 2048, bake: lo ? 40 : 64, px: lo ? 1.6e6 : 3.2e6, keep: false });
  if (!E) { wait.remove(); root.classList.add('m3--no'); root.innerHTML = '<div class="ui-state"><div class="ui-state__ico">' + ic('info') + '</div><h3>3D view is not available on this device</h3><p>The browser does not support WebGL 2 or hardware acceleration is off. All figures are on the Progress page.</p><a class="ui-btn ui-btn--primary" href="#/progress">Open progress</a></div>'; return null; }
  K = { root, cv, E, V, D, B, scope: ctx.scope, tok: (HUB.session || {}).token, un: B.spec.unit, pop: {}, mod: {}, has: {}, lb: null }; B.mods.forEach((x) => { K.mod[x.u] = x; }); V.O.forEach((o) => { if (o.u) K.has[o.u] = 1; }); K.fl = B.mods.find((x) => x.k === 'flare'); K.lastKp = Math.max(...V.O.filter((o) => o.k === 'pipe' && o.kp != null).map((o) => o.kp), 0);
  (HUB.out || (HUB.out = {})).model = K;
  E.still = calm(); E.th = theme(dark()); colours(); E.load(D, V.O.length); wire(); curve(); E.pad = pads();
  return wait;
}
document.addEventListener('adh:theme', () => setTimeout(themed, 0)); addEventListener('resize', () => { if (K && K.root.isConnected) { fit(); clearTimeout(K.rs); K.rs = setTimeout(() => { if (!S.u) view(S.view, 0); }, 180); } });

HUB.register('model', {
  resolve: (c) => K && resolve(K.B, c),
  async render(main, ctx) {
    const q = ctx.q || {}, vw = VIEW[q.view] ? q.view : ''; if (MODE[q.mode]) S.mode = q.mode;            // ?mode= colour, ?view= camera
    const k = decodeURIComponent(HUB.route().path.split('/')[1] || ''), old = K && K.scope === ctx.scope && K.tok === (HUB.session || {}).token && K.root.querySelector('canvas'); let wait = null;
    if (old) { main.replaceChildren(K.root); fit(); themed(); } else { if (K) { K.E.end(); K = null; } S.u = ''; S.o = null; S.T = null; S.plan = false; S.iso = false; wait = await build(main, ctx); if (!K) return; fit(); }
    if (!old) S.view = vw || home(); legend(); state(); time(S.T, true); const r = k && resolve(K.B, k), first = !old;
    if (first) { for (const o of K.V.O) K.E.set(o.i, { fill: o.u ? 0 : 1 }); K.E.commit(true); paint(calm()); view(r ? 'iso' : S.view, 0); if (!calm()) { const c = Object.assign({}, K.E.cam); K.E.cam = Object.assign({}, c, { yaw: c.yaw - 0.5, pitch: c.pitch + 0.16, dist: c.dist * 1.5 }); K.E.go(c, 1700); } }
    labels(); if (r) { select(r.u, objOf(r.u, Object.assign({}, r, q)), 'data', r.block || q.block); } else { if (S.u && !k) select(''); if (old && vw) view(vw); info(); }
    if (wait) { wait.classList.add('is-out'); setTimeout(() => wait.remove(), 400); const B = K.B; B.more().then(() => { if (!K || K.B !== B) return; paint(); labels(); info(); }); }
  },
});
