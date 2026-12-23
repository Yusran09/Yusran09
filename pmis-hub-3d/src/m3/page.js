/* 3D model page: click an object -> its progress; choose a record -> the camera flies to it.
   One panel (list -> detail), one colour bar, one timeline. The scene stays alive between visits. */
import { engine } from './engine.js';
import { vessel, DIM } from './fpso.js';
import { field, BED, SHORE } from './field.js';
import { theme, lin } from './theme.js';
import { bind, GRP } from './bind.js';
import { clamp, dot } from './math.js';

const A = ADH, F = A.fmt, esc = A.util.esc, C = HUB.calc, R = C.rag;
const ic = (n, c) => A.icon(n, c ? { cls: c } : undefined), $ = (s, e) => e.querySelector(s), $$ = (s, e) => Array.from(e.querySelectorAll(s));
const pc = (v, d) => (v == null || !isFinite(v) ? '–' : F.num(v * 100, d == null ? 1 : d) + '%'), pp = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 1) + ' pp'), dy = (v) => (v == null ? '–' : (v > 0 ? '+' : v < 0 ? '−' : '') + F.num(Math.abs(v), 0) + ' d');
Object.assign(A.icons.paths, { 'm3-focus': 'M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0zM20 20l-4.6-4.6M11 8.5v5M8.5 11h5', 'm3-tag': 'M4 4h7.5l8.5 8.5-7.5 7.5L4 11.5zM8 8h.01', 'm3-play': 'M8 5l11 7-11 7z', 'm3-stop': 'M8.5 5v14M15.5 5v14', 'm3-cut': 'M12 3v18M12 3L4 7.5v9L12 21M14.6 4.5l1.7.9M18.6 6.7l1.4.8v1.6M20 12v1.8M20 16.5l-1.4.8M16.3 18.6l-1.7.9', 'm3-cam': 'M4 8h3.2L9 5h6l1.8 3H20v11H4zM15.2 13a3.2 3.2 0 1 1-6.4 0 3.2 3.2 0 0 1 6.4 0z', 'm3-panel': 'M4 5h16v14H4zM15 5v14' });
const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => innerWidth < 760;
const PH = { E: 'Engineering', P: 'Procurement', C: 'Construction', I: 'Installation', H: 'Hook-up & commissioning' };
/** colour modes: key, label, title of the colour key, classes */
const RAG3 = (a, b, c) => [['ok', a], ['warn', b], ['crit', c]];
const LATE = (...a) => a.map((s, i) => [i ? 'dv-n' + i : 'ok', s]), step = (v, L) => { const i = L.findIndex((x) => v <= x); return i ? 'dv-n' + (i < 0 ? 4 : i) : 'ok'; };
const MODE = {
  built: ['Construction', 'Construction work', [['done', 'Built'], ['late', 'Behind plan'], ['todo', 'To come']]],
  prog: ['Progress', 'Progress by area and discipline', [['m3-s1', '0–20%'], ['m3-s2', '20–40%'], ['m3-s3', '40–60%'], ['m3-s4', '60–80%'], ['m3-s5', '80–100%']]],
  spi: ['SPI', 'SPI by area and discipline', RAG3('≥ 0.95', '0.90–0.95', '< 0.90')],
  delay: ['Delay', 'Forecast finish against baseline, by area and discipline', LATE('On time', '1–14 d', '15–30 d', '31–60 d', '> 60 d')],
  float: ['Float', 'Lowest float of open work, by area and discipline', LATE('> 10 d', '0–10 d', '−1 to −30 d', '−31 to −90 d', '< −90 d')],
  weight: ['Weight', 'Predicted weight against the limit, by module', RAG3('≤ 95%', '95–97%', '> 97%').concat([['neutral', 'No weight report']])],
  disc: ['Discipline', 'Type of work', [['chart-pv', 'Hull & structure'], ['cat-2', 'Piping'], ['cat-3', 'Equipment'], ['cat-8', 'Electrical & instruments'], ['cat-4', 'Subsea & marine']]],
};
const VIEW = { iso: ['Overall', -1.08, 0.33], side: ['Profile', -Math.PI / 2, 0.03], top: ['Deck plan', -Math.PI / 2, 1.5], bow: ['Bow and turret', -0.5, 0.38], aft: ['Living quarters', -2.2, 0.36], field: ['Subsea field', -1.05, 0.3], shore: ['Onshore', -1.15, 0.42] };
const LAY = { hull: ['Hull', /^(blk)$/], str: ['Structure', /^str$/], eq: ['Equipment', /^eq$/], pip: ['Piping', /^pip$/], ei: ['Electrical & instruments', /^ei$/], acc: ['Living quarters, cranes, deck', /^(lq|out|crn)$/], sub: ['Mooring, risers, subsea', /^(moor|rsr|flow|umb|sps|well|pipe)$/] };
const SUBK = LAY.sub[1], SHK = /^F[89]0/, WHERE = { vessel: 'FPSO', field: 'Subsea field', shore: 'Onshore' };
const PS = { 'Not awarded': 'Not awarded', PO_AWARD: 'Awarded', VDR_APPROVED: 'Vendor data approved', MAT_RECEIVED: 'Material received', FABRICATION: 'Fabrication', FAT: 'Factory test', SHIPPED: 'Shipped', DELIVERED: 'Delivered' };
const S = { mode: 'built', lay: new Set(Object.keys(LAY)), cut: false, lift: false, lab: true, place: 'vessel', T: null, plan: false, u: '', o: null, iso: false, tab: 'prog', q: '', f: 'all', view: 'iso', bk: '', pick: '', sort: '' };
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
/** colour class of a progress record or a weight in the current mode */
function cls(x, w) {
  const m = S.mode; if (m === 'weight') return w && w.ratio != null ? R.wgt(w.ratio) : 'neutral'; if (!x) return 'neutral';
  if (m === 'prog') return RAMP[clamp(Math.floor(x.act * 5), 0, 4)]; if (m === 'spi') return R.idx(x.spi); if (m === 'delay') return x.delay == null ? 'neutral' : step(x.delay, [0, 14, 30, 60]); return x.tf == null ? 'ok' : step(-x.tf, [-10.01, 0, 30, 90]);
}
/** figure that goes with the colours: heading, then text, order (worst first) and status of a record. Other modes: gap to the plan */
const days = (v, a, b) => [v == null ? '–' : dy(v).replace(' d', ''), 0, v == null ? '' : v * a > 30 ? 'crit' : v * a > 0 ? 'warn' : 'ok'], FIG = {
  spi: ['SPI', (x) => [x.spi == null ? '–' : F.num(x.spi, 2), x.spi ?? 9, R.idx(x.spi)]], delay: ['Delay, d', (x) => Object.assign(days(x.delay, 1), { 1: -(x.delay || 0) })], float: ['Float, d', (x) => Object.assign(days(x.tf, -1), { 1: x.tf ?? 999 })],
  weight: ['Of limit', (x, w) => (w && w.ratio != null ? [pc(w.ratio, 0), -w.ratio, R.wgt(w.ratio)] : ['–', 9, ''])], gap: ['vs plan, pp', (x) => [gap(x), x.vr, R.prog(x.act, x.plan)]],
}, head = () => FIG[S.mode] || FIG.gap, fig = (m, g) => { const x = K.B.k(m); return x ? (g || head())[1](x, K.B.wgt[m.k]) : ['', 99, '']; };
function tone(o) {                                       // token of the colour in the current mode, '' = natural material
  const B = K.B, m = S.mode; if (m === 'built' || !o.u) return '';
  if (m === 'disc') return SUBK.test(o.k) ? 'cat-4' : { pip: 'cat-2', eq: 'cat-3', crn: 'cat-3', ei: 'cat-8' }[o.k] || 'chart-pv';
  return cls(m === 'weight' ? null : B.k(partOf(o)), B.wgt[o.u]);
}

/* ---------------- scene state ---------------- */
function colours() { const o = {}; for (const t of RAMP.concat(['ok', 'warn', 'crit', 'neutral', 'chart-pv', 'cat-2', 'cat-3', 'cat-4', 'cat-8', 'dv-n1', 'dv-n2', 'dv-n3', 'dv-n4'])) { const d = document.createElement('i'); d.style.cssText = 'transition:none!important;color:var(--' + t + ')'; K.root.appendChild(d); const m = getComputedStyle(d).color.match(/[\d.]+/g).map(Number); d.remove(); o[t] = lin('#' + m.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')).map((v) => v + (1 - v) * (dark() ? 0 : 0.09)); } K.col = o; }
function dark() { const t = document.documentElement.getAttribute('data-theme'); return t ? t === 'dark' : matchMedia('(prefers-color-scheme:dark)').matches; }
function paint(now) {
  const { E, V, B } = K, T = S.T == null ? B.D0 : S.T, heat = S.mode !== 'built';
  for (const o of V.O) {
    const far = SHK.test(o.u) || (o.k === 'pipe' && o.kp === K.lastKp), lay = Object.keys(LAY).find((k) => LAY[k][1].test(o.k)); let a = 1;
    if (lay && !S.lay.has(lay)) a = 0; if ((far || o.k === 'bed') && S.place === 'vessel') a = 0; if (S.place === 'vessel' && SUBK.test(o.k) && !(S.u && inUnit(o.u, S.u))) a = Math.min(a, 0.3); if (S.cut && o.cut) a = 0; if (S.iso && S.u && o.u && !inUnit(o.u, S.u)) a = Math.min(a, 0.07); if (S.iso && S.u && !o.u) a = Math.min(a, o.k === 'bed' ? 1 : 0.2);
    const t = tone(o), c = t && K.col[t], f = fill(o, T, S.plan), p = heat || S.plan || !o.u ? 0 : fill(o, T, true); if (S.pick && o.u && (heat ? t !== S.pick : S.pick === 'late' ? p < f + 0.005 : S.pick === 'todo' && f > 0.996)) a = Math.min(a, 0.12); const up = S.lift && K.mod[o.u] && B.lifted(o.u, T, S.plan) === false ? 30 + 7 * (K.mod[o.u].bay % 2) : 0;
    E.set(o.i, { fill: heat && S.T == null ? 1 : f, plan: p, alpha: a, tint: c ? [c[0], c[1], c[2], t === 'neutral' ? 0.55 : 0.82] : [0, 0, 0, 0], off: [0, 0, up], ghost: S.pick === 'done' ? 0 : 0.68 });
  }
  E.commit(now);
}
const inUnit = (u, k) => u === k || (k.length === 3 && u.slice(0, 3) === k);
function mark() { const { E, V } = K; for (const o of V.O) E.set(o.i, { hl: S.u && inUnit(o.u, S.u) ? (S.o && S.o.i === o.i ? 2 : 1) : 0 }); E.commit(); }
function boxOf(k, one) { const { V, D, E } = K, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const o of V.O) if (one ? o === one : inUnit(o.u, k) && !(o.k === 'crn' && k.length > 3)) { const q = D.box[o.i], f = E.get(o.i)[10] || 0; if (!q || q[0] > q[3]) continue; for (let i = 0; i < 3; i++) { const z = i === 2 ? f : 0; b[i] = Math.min(b[i], q[i] + z); b[i + 3] = Math.max(b[i + 3], q[i + 3] + z); } } return b[0] > b[3] ? null : b; }
/** free margins of the scene for the name tags; on a phone also for the sheet with the details */
function pads() { const h = K.cv.clientHeight, p = K.root.getAttribute('data-panel') !== 'off'; return small() ? [0, 30, 0, p ? Math.max(0, K.root.clientHeight * 0.56 - $('.m3-tl', K.root).offsetHeight) : 60] : [14, Math.min(64, h * 0.1), 14, Math.min(84, h * 0.12)]; }
function place(p) {
  if (S.place !== p) { S.place = p; paint(); }
  const e = K.E; e.seaT = p === 'field' ? 0.1 : 1; e.rimT = p === 'vessel' ? [20, 0, 230, 470] : p === 'field' ? [20, 60, 3000, 4000] : [SHORE[0] + 40, SHORE[1] - 60, 260, 620];
}
/** outline of the vessel: one box per object, raised modules where they hang */
const raised = (o) => K.E.get(o.i)[10] || 0, ship = () => K.V.O.filter((o) => o.u && !SUBK.test(o.k) && spot(o.u) === 'vessel' && (K.D.box[o.i] || [1, 0, 0, 0])[0] < 1e8).map((o) => { const b = K.D.box[o.i], f = raised(o); return [b[0], b[1], b[2] + f, b[3], b[4], b[5] + f]; });
function fly(b, o, ms) { if (!b) return; const e = K.E, keep = e.pad; e.pad = pads(); e.mine = false; const c = e.fitTo(b, o); c.pad = e.pad; e.pad = keep; e.go(c, calm() ? 0 : ms == null ? 1150 : ms); }
function view(k, ms) {
  const v = VIEW[k]; S.view = k; if (k === 'field' || k === 'shore') place(k); else place('vessel'); const b = k === 'field' ? [-235, -290, BED, 380, 290, 30] : k === 'shore' ? boxOf('F80') && merge(boxOf('F80'), boxOf('F90')) || [-380, 380, 0, -100, 560, 50] : k === 'bow' ? [88, -31, DIM.KZ, 186, 31, 90] : k === 'aft' ? [-182, -31, DIM.KZ, -96, 31, 58] : k === 'top' ? [-180, -31, 0, 186, 31, 30] : ship();
  fly(b, { yaw: v[1], pitch: v[2], margin: 1.05 }, ms); state();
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
  mark(); if (S.iso) paint(); url(); info(); if (k && K.root.getAttribute('data-panel') === 'off') { K.root.setAttribute('data-panel', 'on'); curve(); } state(); legend();
  if (k && how === 'data') flyTo(k, o); else if (k && small()) { const e = K.E, b = boxOf(k, o && o.k === 'eq' ? o : null); e.go(Object.assign({}, e.cam, b && { t: [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2) }, { pad: pads() }), calm() ? 0 : 420); }   // phone: bring it above the sheet
}
const objOf = (k, q) => { const L = K.V.O.filter((o) => inUnit(o.u, k)); if (q.tag) return L.find((o) => o.tag === q.tag); if (q.block) return L.find((o) => o.block === q.block); const g = GRP.findIndex((x) => x[0] === q.part); return g >= 0 ? L.find((o) => groupOf(o) === g && o.k !== 'blk') : null; };
/** resolve a code of any kind (area, facility, module, block, tag) to an area of the model */
export function resolve(B, code) {
  const c = String(code || ''), d = B.d; if (B.U[c] || B.F[c]) return { u: c }; if (d.blk && d.blk[c]) return { u: d.blk[c].area_code, block: c }; if (d.tag && d.tag[c]) return { u: d.tag[c].area_code, tag: c };
  const m = B.mods.find((x) => x.no === c || x.u.slice(4) === c); return m ? { u: m.u } : null;
}

/* ---------------- panel ---------------- */
/** share as a bar: ink = done, colour = gap to the plan, tick = plan. rag '' = no gap colour */
const bar = (a, p, rag) => { const v = (x) => clamp(x || 0, 0, 1).toFixed(3); return '<i class="m3-pb" aria-hidden="true"' + (rag ? ' data-rag="' + rag + '"' : '') + ' style="--a:' + v(a) + ';--p:' + v(p == null ? a : p) + '"' + (p == null ? ' data-np' : '') + '></i>'; };
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
const code = (k) => (k.length > 3 ? k.slice(4) : k);
const gap = (x) => (x ? (x.vr < -0.05 ? '−' : x.vr > 0.05 ? '+' : '') + F.num(Math.abs(x.vr), 1) : '');
function row(m, k, name, attr, on, g) { const x = K.B.k(m), r = x && R.prog(x.act, x.plan), [s, , c] = fig(m, g || FIG.gap); return '<button type="button" class="m3-row" ' + attr + (on ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + esc(k) + '</span><span class="m3-row__n">' + esc(name) + '</span><span class="m3-row__v">' + (x ? pc(x.act, 0) : '–') + '</span><span class="m3-row__d" data-rag="' + c + '">' + s + '</span>' + bar(x && x.act, x && x.plan, r) + '</button>'; }
function info() { const p = $('.m3-panel', K.root); if (S.u) detail(p); else list(p); }
function list(p) {
  const B = K.B, x = B.k(B.all), fa = Object.keys(B.F).concat(Object.keys(B.U).map((u) => u.slice(0, 3))).filter((v, i, L) => v !== 'F00' && L.indexOf(v) === i && (B.F[v] || !x)).sort(), q = S.q.trim().toLowerCase();
  const pass = (u) => { const k = B.k(u); if (q && !(u.k + ' ' + u.name + ' ' + B.fname(u.f)).toLowerCase().includes(q)) return false; return S.f === 'all' || (S.f === 'late' ? k && R.prog(k.act, k.plan) === 'crit' : k && k.crit > 0); };
  const flat = S.sort && Object.values(B.U).filter((u) => !/-A00$/.test(u.k) && K.has[u.k] && B.k(u) && pass(u)).sort((a, b) => fig(a)[1] - fig(b)[1]), h = head();
  const body = flat ? flat.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"', 0, h)).join('') : fa.map((f) => { const L = Object.values(B.U).filter((u) => u.f === f && !/-A00$/.test(u.k) && K.has[u.k] && pass(u)).sort((a, b) => (a.k < b.k ? -1 : 1)); if (!L.length) return ''; return '<div class="m3-grp"><button type="button" class="m3-grp__h" data-u="' + f + '"><b>' + esc(B.fname(f)) + '</b><span>' + (B.F[f] ? pc(B.k(B.F[f]).act, 0) : 'No data') + '</span><span>' + (B.F[f] ? fig(B.F[f])[0] : '') + '</span></button>' + L.map((u) => row(u, code(u.k), u.name, 'data-u="' + esc(u.k) + '"', 0, h)).join('') + '</div>'; }).join('');
  const tags = q.length > 1 ? K.V.O.filter((o) => (o.tag && (o.tag + ' ' + o.n).toLowerCase().includes(q)) || (o.block && o.block.toLowerCase().includes(q))).slice(0, 12) : [];
  const old = $('.m3-list', p), top = old ? old.scrollTop : 0;
  if (!$('.m3-find', p)) {
    p.innerHTML = '<div class="m3-hd"><div class="m3-sum"></div><label class="m3-find"><span class="sr-only">Search area, tag or block</span>' + ic('search', 'sm') + '<input type="search" class="ui-input" placeholder="Search area, tag or block" autocomplete="off" spellcheck="false"></label><div class="ui-seg m3-flt" role="group" aria-label="Filter the list">' + [['all', 'All'], ['late', 'Behind plan'], ['crit', 'Critical']].map((f) => '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>').join('') + '</div></div><div class="m3-cols"><span>Area</span><span>Actual</span><button type="button" data-s></button></div><div class="m3-list"></div>';
    $('input', p).value = S.q; $('input', p).oninput = (e) => { S.q = e.target.value; list(p); }; $$('[data-f]', p).forEach((b) => { b.onclick = () => { S.f = b.dataset.f; list(p); }; }); $('[data-s]', p).onclick = () => { S.sort = S.sort ? '' : 'gap'; list(p); $('.m3-list', p).scrollTop = 0; };
  }
  $$('[data-f]', p).forEach((b) => b.setAttribute('aria-pressed', b.dataset.f === S.f)); const hb = $('[data-s]', p); hb.setAttribute('aria-pressed', !!S.sort); hb.textContent = h[0]; hb.setAttribute('aria-label', h[0] + ', sort by it'); $('.m3-sum', p).innerHTML = x ? '<div class="m3-big"><b>' + pc(x.act) + '</b><span>plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' + C.chip(R.idx(x.spi), 'SPI ' + F.num(x.spi, 2)) + '</div>' + bar(x.act, x.plan, R.prog(x.act, x.plan)) : '<p>No progress data in this contract scope.</p>';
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
  } else if (S.tab === 'wgt') h = (w ? '<p class="m3-grp__t">Weight</p>' + kv([['Predicted', F.num(w.pred, 0) + ' t'], ['Not to exceed', F.num(w.nte, 0) + ' t'], ['Used', pc(w.ratio), R.wgt(w.ratio)], ['Margin', F.num(w.margin, 0) + ' t'], w.growth != null ? ['Growth since last report', pc(w.growth)] : null]) + bar(w.ratio, 0.95, '') : '') + (l ? '<p class="m3-grp__t">Lift-in</p>' + kv([['Status', l.act ? 'On board' : 'In the yard', l.act ? 'ok' : ''], ['Baseline', l.bl ? F.date(l.bl) : '–'], [l.act ? 'Lifted' : 'Planned', F.date(l.act || l.plan || l.bl)], ['Slip', dy(l.act ? C.days(l.act, l.bl) : l.slip), R.delay(l.act ? C.days(l.act, l.bl) : l.slip)], ['Lift weight', l.w ? F.num(l.w, 0) + ' t' : '–'], ['Crane utilisation', l.util ? pc(l.util, 0) : '–']]) : '');
  b.innerHTML = h || '<p class="m3-none">No data for this view.</p>'; const c = $('[aria-current]', b); if (c && c.offsetTop > b.clientHeight - 40) b.scrollTop = c.offsetTop - 60;
}
function onPanel(e) {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset, B = K.B;
  if (d.u) select(d.u, null, 'data'); else if (d.bk) select(S.u, K.V.O.find((o) => o.block === d.bk), 'data', d.bk); else if (d.o != null) { const o = K.V.O[+d.o]; select(o.u, o, 'data'); } else if (d.g != null) { const o = K.V.O.find((v) => inUnit(v.u, S.u) && groupOf(v) === +d.g); S.o = S.o === o ? null : o || null; mark(); url(); info(); } else if (d.t) { S.tab = d.t; info(); } else if (d.act) B.X.drill('act', d.act);
  else if (d.a === 'back') { select(''); view('iso'); } else if (d.a === 'zoom') flyTo(S.u, S.o && S.o.k === 'eq' ? S.o : null); else if (d.a === 'iso') { S.iso = !S.iso; paint(); info(); } else if (d.a === 'more') { const f = S.u.slice(0, 3); if (S.o && S.o.tag && B.d.tag[S.o.tag]) B.X.drill('tag', S.o.tag); else if (S.u.length === 3) B.X.drill('facility', f); else B.X.drill('area', f + '|' + S.u); } else if (d.a === 'var') HUB.go('progress', S.u.length === 3 ? { fac: S.u } : { area: S.u });
}

/* ---------------- bars around the scene ---------------- */
/** colour key with figures; a click shows only that class */
function legend() {
  const { B, V } = K, M = MODE[S.mode], T = S.T == null ? B.D0 : S.T, n = {}; let where = '';
  if (S.mode === 'built') {
    const L = []; for (const u of S.u ? [B.unit(S.u)] : Object.keys(K.has).filter((k) => k.length > 3 && spot(k) === S.place).map((k) => B.U[k])) if (u) for (const c of u.c) L.push(...c);
    const a = B.part(L, T, S.plan), p = S.plan ? a : B.part(L, T, true); where = ' · ' + (S.u ? (B.unit(S.u) || {}).name || S.u : WHERE[S.place]); if (a != null) Object.assign(n, { done: pc(a, 0), late: pc(Math.max(0, p - a), 0), todo: pc(1 - Math.max(a, p), 0) });
  } else if (S.mode !== 'disc') { const G = {}; for (const o of V.O) if (o.u && o.u.length > 3 && spot(o.u) === S.place) { const t = tone(o), k = S.mode === 'weight' ? o.u : o.u + groupOf(o); if (!G[k]) { G[k] = 1; n[t] = (n[t] || 0) + 1; } } for (const l of M[2]) n[l[0]] = n[l[0]] || 0; }
  $('.m3-leg', K.root).innerHTML = '<span class="m3-leg__t">' + esc(M[1] + where) + '</span>' + M[2].map((l) => '<button type="button" data-k="' + l[0] + '" aria-pressed="' + (S.pick === l[0]) + '"' + (matchMedia('(hover:none)').matches ? '' : ' data-tip="Show only this"') + '><i data-k="' + l[0] + '" style="--c:var(--' + l[0] + ')"></i>' + l[1] + (n[l[0]] == null ? '' : ' <b>' + n[l[0]] + '</b>') + '</button>').join('');
}
function state() { const r = K.root; $$('[data-m]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.m === S.mode)); $$('[data-v]', r).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === S.view && !S.u)); $$('[data-l]', r).forEach((b) => { b.checked = S.lay.has(b.dataset.l); }); for (const k of ['cut', 'lift', 'lab']) $('[data-x=' + k + ']', r).setAttribute('aria-pressed', !!S[k]); $('[data-x=panel]', r).setAttribute('aria-pressed', r.getAttribute('data-panel') !== 'off'); const s = $$('[data-pl]', r); s.forEach((b) => b.setAttribute('aria-pressed', (b.dataset.pl === '1') === S.plan)); }
function time(v, quiet) {
  const B = K.B, r = $('.m3-tl input', K.root), at = v == null || (v === B.D0 && !S.plan); S.T = at ? null : v; const T = v == null ? B.D0 : v; r.value = T; const a = B.at(T, S.plan), p = S.plan ? null : B.at(T, true), o = $('.m3-tl output', K.root);
  o.innerHTML = '<b>' + F.date(B.iso(T)) + '</b><b>' + pc(a) + '</b><span>' + (T === B.D0 && !S.plan ? 'Data date' : S.plan ? 'Baseline' : T > B.D0 ? 'Forecast' : 'Actual') + '</span><span>' + (p == null ? '' : 'plan ' + pc(p)) + '</span>'; r.setAttribute('aria-valuetext', F.date(B.iso(T)) + ', ' + pc(a, 0)); $('[data-x=now]', K.root).disabled = at && !S.plan; if (!quiet) { paint(); values(); legend(); }
}
function play(on) { const b = $('[data-x=play]', K.root); clearInterval(K.pl); K.pl = 0; if (on) { const [a, z] = K.B.span; let T = S.T == null || S.T >= z - 7 ? a : S.T; K.pl = setInterval(() => { if (!K || !K.root.isConnected) return play(false); T += 7; time(Math.min(T, z)); if (T >= z) play(false); }, calm() ? 400 : 85); } b.innerHTML = ic(on ? 'm3-stop' : 'm3-play') + '<span class="sr-only">' + (on ? 'Stop' : 'Play the schedule') + '</span>'; b.setAttribute('aria-pressed', !!on); }
/** schedule strip: plan, actual and forecast over a calendar; the gap to the plan is red */
function curve() {
  const B = K.B, c = B.curve, h = $('.m3-tl__c', K.root), W = h.clientWidth; if (!W) return; const [a, z] = B.span, H = h.clientHeight || 68, g = 6, b = H - 19, x = (d) => g + ((d - a) / (z - a)) * (W - 2 * g), y = (v) => b - v * (b - 8), at = c.weeks.map(B.N), xy = (d, v) => x(d).toFixed(1) + ',' + y(v).toFixed(1), ln = (L, end) => L.map((v, i) => (v == null || (end && at[i] > end) ? null : [at[i], v / (B.all.b || 1)])).filter(Boolean), P = ln(c.cumPv), E = ln(c.cumEv), Q = [], pts = (L) => L.map((p) => xy(...p)).join(' ');
  for (let d = B.D0; d < z + 7; d += 7) Q.push([Math.min(d, z), B.at(Math.min(d, z))]); const Pn = ln(c.cumPv, B.D0); let s = '', d = new Date(a * 864e5), last = -99, kx = 0; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
  for (; d / 864e5 < z; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) { const m = d.getUTCMonth(), X = x(d / 864e5).toFixed(1), q = m % 3 === 0; if (!m && !kx) kx = +X < 90 ? +X + 10 : g; s += '<path d="M' + X + ' ' + (m ? b : 8) + 'V' + (b + (q ? 5 : 3)) + '"' + (m ? '' : ' class="y"') + '/>'; if (q && (m === 0 || (W / (z - a)) * 91 > 44) && X - last > 30 && X < W - 14) { s += '<text x="' + X + '" y="' + (H - 2) + '"' + (m ? '' : ' class="y"') + '>' + (m ? ['Apr', 'Jul', 'Oct'][m / 3 - 1] : d.getUTCFullYear()) + '</text>'; last = +X; } }
  h.innerHTML = '<svg width="' + W + '" height="' + H + '" aria-hidden="true"><path d="M' + g + ' ' + b + 'H' + (W - g) + '"/>' + s + (W > 520 ? [['a', 'Actual'], ['f', 'Forecast'], ['p', 'Plan']].map(([k, n], i) => '<polyline class="' + k + '" points="' + kx + ',' + (10 + i * 14) + ' ' + (kx + 18) + ',' + (10 + i * 14) + '"/><text class="k" x="' + (kx + 25) + '" y="' + (14 + i * 14) + '">' + n + '</text>').join('') : '') + '<polygon points="' + pts(Pn) + ' ' + pts(E.slice().reverse()) + '"/><polyline class="p" points="' + pts(P) + '"/><polyline class="f" points="' + pts(Q) + '"/><polyline class="a" points="' + pts(E) + '"/><path class="d" d="M' + x(B.D0).toFixed(1) + ' 0V' + b + '"/><text class="d" x="' + (x(B.D0) + 11).toFixed(1) + '" y="10">Data date</text></svg>';
}
/** where an area is drawn */
const spot = (u) => (SHK.test(u) ? 'shore' : /^F[4567]0/.test(u) || (u === K.un.moor && u !== K.un.trt) ? 'field' : 'vessel');
/** name tags with a leader line, as on a drawing: code or name, progress and a small bar. Modules stand on a line above the vessel, hull zones below it, the field has them beside the object */
function labels() {
  const { V, B } = K, w = $('.m3-lb', K.root), L = {}, skip = /^F[01]0$/;
  for (const o of V.O) if (o.u && !skip.test(o.u) && o.k !== 'crn') L[o.u] = 1;
  if (!K.hb) {                                             // half breadth of the hull in each zone; top of each area: a high point of the drawing close to its middle
    const D = K.D, c = {}, m = {}; K.hb = {}; K.an = {}; K.cx = {}; for (const u in L) { const b = boxOf(u); if (b) { c[u] = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, Math.hypot(b[3] - b[0], b[4] - b[1]) / 5]; m[u] = -1e9; } }
    for (let v = 0; v < D.nv; v++) { const o = V.O[D.o[v * 2]], u = o && o.u, x = D.p[v * 3], y = D.p[v * 3 + 1], z = D.p[v * 3 + 2]; if (!c[u]) continue; if (o.k === 'blk') { const w = K.cx[u] = K.cx[u] || [x, x]; w[0] = Math.min(w[0], x); w[1] = Math.max(w[1], x); if (z > 0 && z < 13) K.hb[u] = Math.max(K.hb[u] || 0, Math.abs(y)); } const r = Math.hypot(x - c[u][0], y - c[u][1]), s = /^(moor|rsr|flow|umb)$/.test(o.k) ? -Math.abs(r - c[u][2]) - 0.4 * y : z - 0.7 * r; if (s > m[u]) { m[u] = s; K.an[u] = [x, y, z]; } }
  }
  K.lb = Object.keys(L).map((u) => { const b = boxOf(u); if (!b) return null; const m = B.unit(u), hull = /^F10/.test(u) && u !== K.un.lq, fl = u === (K.fl || {}).u, vs = /^F[12]0/.test(u); const f = Math.max(0, ...V.O.filter((o) => o.u === u).map(raised)), q = K.an[u]; return { u, b, hull, own: fl || spot(u) !== 'vessel', p: fl ? [b[3] - 14, 0, b[5] - 32] : [q[0], q[1], q[2] + f], t: vs ? code(u) : cut((m && m.name) || u, 26), n: vs && m ? m.name : '', at: spot(u) }; }).filter(Boolean);
  w.innerHTML = '<svg aria-hidden="true"><path/><path class="d"/><path class="s"/></svg>' + K.lb.map((l) => '<div data-u="' + esc(l.u) + '"><b>' + esc(l.t) + '</b><span></span>' + bar(0, 0) + '</div>').join(''); K.lb.forEach((l, i) => { l.el = w.children[i + 1]; }); values(); callouts();
}
/** figures of the name tags on the chosen day */
function values() {
  const B = K.B, T = S.T == null ? B.D0 : S.T;
  for (const l of K.lb || []) { const m = B.unit(l.u), x = B.k(m), now = S.T == null && !S.plan, on = m && m.a && m.a.length, a = now ? x && x.act : on ? B.part(m.a, T, S.plan) : null, p = now ? x && x.plan : on ? B.part(m.a, T, true) : null, [, s, i] = l.el.children; const g = FIG[S.mode] && m; l.v = a; l.q = p; l.rag = a == null ? '' : R.prog(a, p); l.c = g ? cls(x, B.wgt[l.u]) : ''; s.textContent = g ? (/–/.test(fig(m)[0]) ? '–' : fig(m)[0] + (/delay|float/.test(S.mode) ? ' d' : '')) : a == null ? '' : pc(a, 0); i.hidden = !g && a == null; i.dataset.rag = l.rag; i.style.cssText = g ? '--a:1;--p:1;--k:var(--' + l.c + ')' : '--a:' + clamp(a || 0, 0, 1).toFixed(3) + ';--p:' + clamp(p || 0, 0, 1).toFixed(3); }
}
/** tags on one line: keep the order, keep the distance, stay as close to the object as possible */
function spread(L, lo, hi) {
  const g = 7; L.sort((a, b) => a.x - b.x); while (L.length && L.reduce((s, l) => s + l.w + g, 0) > hi - lo) { const i = L.reduce((m, l, i) => (l.sel ? m : m < 0 || (l.v || 0) - (l.q || 0) > (L[m].v || 0) - (L[m].q || 0) ? i : m), -1); if (i < 0) break; L.splice(i, 1); }      // no room: the areas closest to their plan go first
  let D = 0; const C = []; L.forEach((l, i) => { D += i ? (L[i - 1].w + l.w) / 2 + g : 0; l.D = D; let c = { s: l.x - D, n: 1 }; while (C.length && C[C.length - 1].s / C[C.length - 1].n > c.s / c.n) { const q = C.pop(); c = { s: q.s + c.s, n: q.n + c.n }; } C.push(c); });
  let k = 0; C.forEach((c) => { for (let i = 0; i < c.n; i++, k++) L[k].X = c.s / c.n + L[k].D; }); for (let i = L.length - 1, r = hi; i >= 0; i--) { L[i].X = Math.min(L[i].X, r - L[i].w / 2); r = L[i].X - L[i].w / 2 - g; } for (let i = 0, r = lo; i < L.length; i++) { L[i].X = Math.max(L[i].X, r + L[i].w / 2); r = L[i].X + L[i].w / 2 + g; } return L;
}
function callouts() {
  if (!K || !K.lb || !K.E.vp) return; const { E, root } = K, W = K.cv.clientWidth, H = K.cv.clientHeight, pd = E.pad, bot = H - (small() ? pd[3] : 8), hi = W - (small() ? 62 : 104), up = [], dn = [], own = [], used = [], sd = E.eye[1] < 0 ? -1 : 1, p0 = E.screen([-170, 0, 20]), p1 = E.screen([170, 0, 20]), dx = p1[0] - p0[0], sl = Math.abs(dx) > 80 && p0[2] > 0 && p1[2] > 0 ? clamp((p1[1] - p0[1]) / dx, -0.32, 0.32) : 0, plan = E.cam.pitch > 1.1; clearTimeout(K.lt); root.removeAttribute('data-move');
  for (const l of K.lb) {
    l.sel = l.u === S.u; l.r = null; const c = l.hull ? (K.cx[l.u][0] + K.cx[l.u][1]) / 2 : (l.b[0] + l.b[3]) / 2, s = E.screen(l.hull ? [c, sd * K.hb[l.u], 5] : l.p); if (!S.lab || !(s[2] > 0) || !(l.at === S.place || l.sel) || (S.mode === 'weight' && l.c === 'neutral' && !l.sel) || s[0] < 6 || s[0] > W - 6 || s[1] < 6 || s[1] > bot || (l.hull && plan && !S.cut)) continue;
    [l.x, l.y] = s; if (l.el.toggleAttribute('data-sel', l.sel) !== l.was) { l.was = l.sel; l.el.firstChild.textContent = l.sel && l.n ? l.t + ' ' + l.n : l.t; } l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; if (l.own) own.push(l); else if (l.hull || (plan && l.y > p0[1] + sl * (l.x - p0[0]))) { l.e = l.hull && !plan ? E.screen([c, sd * K.hb[l.u] * 0.9, DIM.KZ])[1] : Math.max(E.screen([c, 34, 14])[1], E.screen([c, -34, 14])[1]); dn.push(l); } else { l.e = plan ? Math.min(E.screen([c, 34, 14])[1], E.screen([c, -34, 14])[1]) : l.y; up.push(l); }
  }
  const h = Math.max(0, ...K.lb.map((l) => l.h || 0)), a1 = Math.min(...up.map((l) => l.e - sl * l.x)) - 22, a2 = Math.max(...dn.map((l) => l.e - sl * l.x)) + 18;
  spread(up, 6, hi).forEach((l) => { l.Y = Math.max(8, Math.min(a1 + sl * l.X - l.h, H - 60)); l.k = 1; if (l.Y + l.h + 4 > l.y && !l.sel) l.X = null; }); spread(dn, 6, W - 6).forEach((l) => { l.Y = Math.min(bot - l.h - 4, a2 + sl * l.X); l.k = -1; if (l.Y - 4 < l.y && !l.sel) l.X = null; });
  root.toggleAttribute('data-near', S.place !== 'vessel' || a1 + sl * p0[0] < -40 || a1 + sl * p1[0] < -40);                 // close up the tags stand on the picture: then they need a ground
  const show = up.concat(dn).filter((l) => l.X != null); show.forEach((l) => used.push([l.X - l.w / 2, l.Y, l.w, l.h]));
  // beside single objects: the free place that is close and hides least of the vessel
  const hide = !own.length || S.place !== 'field' ? [] : [-170, -120, -70, -20, 30, 80, 130].map((x) => { const P = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => E.screen([x + (i & 1) * 50, i & 2 ? 31 : -31, i & 4 ? 62 : DIM.KZ])), X = P.map((p) => p[0]), Y = P.map((p) => p[1]); return [Math.min(...X), Math.min(...Y), Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)]; }), over = (a, b, g) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) + g) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) + g);
  own.sort((a, b) => b.sel - a.sel || a.y - b.y).forEach((l) => {
    let best = 1e9; for (const d of [26, 48, 76, 110, 150]) for (let i = 0; i < 12; i++) { const t = (i * Math.PI) / 6, X = l.x + Math.cos(t) * (d + l.w / 2), Y = l.y - Math.sin(t) * (d + l.h / 2) - l.h / 2, r = [X - l.w / 2, Y, l.w, l.h]; if (r[0] < 6 || r[0] + l.w > hi || Y < 6 || Y + l.h > bot || used.some((u) => over(r, u, 7))) continue; const c = d + 14 * (1 - Math.sin(t)) + hide.reduce((s, h) => s + over(r, h, 0), 0) / 40 + own.reduce((s, o) => s + (o !== l && o.x > r[0] - 6 && o.x < r[0] + l.w + 6 && o.y > Y - 6 && o.y < Y + l.h + 6 ? 60 : 0), 0); if (c < best) { best = c; l.X = X; l.Y = Y; } }
    if (best < 1e9) { used.push([l.X - l.w / 2, l.Y, l.w, l.h]); show.push(l); }
  });
  const f = (v) => v.toFixed(1), d = ['', '', '']; for (const l of show) { l.r = [l.X - l.w / 2, l.Y, l.w, l.h]; const e = l.own ? clamp(l.y, l.Y, l.Y + l.h) : l.k > 0 ? l.Y + l.h : l.Y, m = l.k > 0 ? Math.min(e + 13, l.y - 2) : Math.max(e - 13, l.y + 2); l.ln = l.own ? [[l.x, l.y], [clamp(l.x, l.r[0], l.r[0] + l.w), e]] : [[l.x, l.y], [l.x, m], [l.X, e]]; const q = 'M' + l.ln.map((p) => f(p[0]) + ' ' + f(p[1])).join('L'); d[l.sel ? 2 : 0] += q; d[1] += 'M' + f(l.x) + ' ' + f(l.y) + 'h.01'; l.el.style.transform = 'translate(' + Math.round(l.r[0]) + 'px,' + Math.round(l.r[1]) + 'px)'; }
  for (const l of K.lb) l.el.toggleAttribute('data-on', !!l.r); $$('.m3-lb path', root).forEach((e, i) => e.setAttribute('d', d[i]));
}
/** the camera has moved: tags leave at once and come back where they belong when it stands still */
function follow(E) {
  if (!K || !K.cv.clientWidth) return; const s = [E.vp.map((v) => v.toFixed(5)), K.cv.clientWidth, K.cv.clientHeight].join(); if (s === K.ls) return; const first = !K.ls; K.ls = s; cube(); if (first) return callouts(); K.root.setAttribute('data-move', ''); clearTimeout(K.lt); K.lt = setTimeout(callouts, E.still ? 20 : 130);
}
/** direction cube: shows how the vessel lies, a click turns to that side */
const FACE = { Bow: [[1, 0, 0], 0], Stern: [[-1, 0, 0], Math.PI], Port: [[0, 1, 0], Math.PI / 2], Stbd: [[0, -1, 0], -Math.PI / 2], Top: [[0, 0, 1]], Keel: [[0, 0, -1]] };
function cube() {
  const { yaw: w, pitch: q } = K.E.cam, cy = Math.cos(w), sy = Math.sin(w), cp = Math.cos(q), sp = Math.sin(q), f = [cy * cp, sy * cp, sp], r = [-sy, cy, 0], u = [-cy * sp, -sy * sp, cp], P = (v) => [dot(v, r) * 21, -dot(v, u) * 21], k = (Math.round(w / (Math.PI / 2)) * Math.PI) / 2; let s = '';
  for (const [name, [n]] of Object.entries(FACE)) { const v = dot(n, f); if (v < 0.03) continue; const b = n[2] ? [-Math.cos(k) * n[2], -Math.sin(k) * n[2], 0] : [0, 0, 1], a = [b[1] * n[2] - b[2] * n[1], b[2] * n[0] - b[0] * n[2], b[0] * n[1] - b[1] * n[0]], A = P(a), B = P(b), C = P(n), c = (i, j) => (C[0] + i * A[0] + j * B[0]).toFixed(1) + ',' + (C[1] + i * A[1] + j * B[1]).toFixed(1), m = (e) => (e / 21).toFixed(3); s += '<polygon data-c="' + name + '" points="' + [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)].join(' ') + '"/>' + (v < 0.3 ? '' : '<text transform="matrix(' + [m(A[0]), m(A[1]), m(-B[0]), m(-B[1]), C[0].toFixed(1), C[1].toFixed(1)].join() + ')" y="4">' + name + '</text>'); }
  $('.m3-cube', K.root).innerHTML = s;
}
function turn(name) {
  const [, w] = FACE[name], e = K.E, o = w == null ? { yaw: (Math.round(e.cam.yaw / (Math.PI / 2)) * Math.PI) / 2, pitch: name === 'Top' ? 1.5 : -0.35 } : { yaw: w, pitch: 0.05 };
  if (S.place === 'vessel' && !S.u) { S.view = ''; state(); fly(ship(), Object.assign({ margin: 1.05 }, o), 800); } else e.go(Object.assign({}, e.cam, o), calm() ? 0 : 700);
}
/** the name tag under a point: tags let the pointer through, so turning and zooming work on top of them */
const tagAt = (p, m) => S.lab && p && K.lb && !K.root.hasAttribute('data-move') && K.lb.find((l) => l.r && p[0] > l.r[0] - m && p[0] < l.r[0] + l.r[2] + m && p[1] > l.r[1] - m && p[1] < l.r[1] + l.r[3] + m);
function hover(h, p) {
  const t = $('.m3-tip', K.root), l = tagAt(p, 1), o = !l && h && K.V.O[h.id], B = K.B; K.cv.toggleAttribute('data-hit', !!(l || (o && o.u))); if (!p || !(l || (o && o.u)) || K.E.busy()) { t.hidden = true; return; } const id = l ? l.u : o.i;
  if (K.ho !== id || t.hidden) {
    K.ho = id; const u = B.unit(l ? l.u : o.u), x = B.k(l ? u : partOf(o)), s = o && (o.k === 'eq' || SUBK.test(o.k)) ? tagState(o).t : ''; t.innerHTML = '<b>' + esc(l ? (u ? u.name : l.u) : o.tag || o.block || o.n) + '</b>' + (l ? '' : '<span>' + esc((o.tag || o.block ? o.n + ' · ' : '') + (u ? u.name : o.u)) + '</span>') + (s ? '<span>' + esc(s) + '</span>' : x ? '<span>' + pc(x.act) + ' · plan ' + pc(x.plan) + ' · ' + pp(x.vr) + '</span>' : ''); t.hidden = false;
  }
  t.style.transform = 'translate(' + Math.min(p[0] + 16, K.cv.clientWidth - 250) + 'px,' + (p[1] + 18) + 'px)';
}

/* ---------------- picture for print and reports ---------------- */
/** the scene with its name tags; key = with a title and the colour key below it */
function snap(key) {
  const { E, B, root, cv } = K; E.now(); callouts();                                                               // the scene in its final quality
  const z = cv.width / cv.clientWidth, w = cv.clientWidth, h = cv.clientHeight - (small() ? E.pad[3] : 0), st = (e) => getComputedStyle(e), v = (n) => st(root).getPropertyValue('--' + n).trim(), fam = st(root).fontFamily, c = document.createElement('canvas'), g = c.getContext('2d'), F0 = key ? 74 : 0;
  c.width = Math.round(w * z); c.height = Math.round((h + F0) * z); g.scale(z, z); g.drawImage(cv, 0, 0, w * z, h * z, 0, 0, w, h); g.textBaseline = 'middle';
  const text = (s, x, y, col, f) => { g.font = f + ' ' + fam; g.fillStyle = col; g.fillText(s, x, y); return x + g.measureText(s).width; }, box = (x, y, a, b, col) => { g.fillStyle = col; g.fillRect(x, y, a, b); }, ink = v('text'), soft = v('text-2');
  if (S.lab) for (const l of K.lb) if (l.r) {
    const [x, y, a, b] = l.r; g.globalAlpha = l.sel ? 1 : 0.55; g.strokeStyle = ink; g.lineWidth = 1; g.beginPath(); l.ln.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.arc(l.x, l.y, 2.5, 0, 7); g.fill();
    box(x, y, a, b, l.sel ? ink : v('m3-sheet')); const [n, q] = l.el.children; text(n.textContent, x + 4, y + 10, l.sel ? v('surface') : ink, '600 12px'); if (l.v == null && !l.c) continue; text(q.textContent, x + 4, y + 25, l.sel ? v('surface') : ink, '400 12px'); const m = 42, e = y + b - 7; if (l.c) { box(x + 4, e, m, 3, v(l.c)); continue; } box(x + 4, e, m, 3, v('m3-rest')); box(x + 4, e, m * clamp(Math.max(l.v, l.q || 0), 0, 1), 3, v({ ok: 'neutral', warn: 'warn', crit: 'crit' }[l.rag] || 'neutral')); box(x + 4, e, m * clamp(l.v, 0, 1), 3, l.sel ? v('surface') : v('chart-actual'));
  }
  if (key) {
    const m = S.u && B.unit(S.u), k = B.k(m || B.all), o = $('.m3-tl output', root).children, now = S.T == null && !S.plan, d = o[0].textContent + (now ? '' : ' · ' + o[2].textContent + ' ' + o[1].textContent); box(0, h, w, F0, v('surface')); box(0, h, w, 1, v('border'));
    text((m ? m.name + ' · ' + S.u : 'FPSO and field') + (k && now ? ' – ' + pc(k.act) + ' complete, plan ' + pc(k.plan) : ''), 16, h + 24, ink, '600 15px'); g.textAlign = 'right'; text(d, w - 16, h + 24, soft, '400 13px'); g.textAlign = 'left';
    let x = 16; Array.from($('.m3-leg', root).children).forEach((e) => { const i = $('i', e); if (i) { const s = st(i), y = h + 44; g.strokeStyle = s.borderTopColor; g.lineWidth = 1; if (i.dataset.k === 'late') { box(x, y, 12, 12, v('crit-soft')); g.save(); g.beginPath(); g.rect(x, y, 12, 12); g.clip(); g.strokeStyle = v('crit'); g.lineWidth = 2; g.beginPath(); for (let j = -12; j < 24; j += 5) { g.moveTo(x + j, y + 12); g.lineTo(x + j + 12, y); } g.stroke(); g.restore(); } else box(x, y, 12, 12, s.backgroundColor); g.strokeRect(x + 0.5, y + 0.5, 11, 11); x += 18; } x = text(e.textContent, x, h + 50.5, i ? soft : ink, (i ? '400' : '600') + ' 12px') + 16; });
  }
  return c;
}
function save() {
  snap(true).toBlob((b) => { const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = 'ADH_3D_' + (S.u || 'FPSO') + '_' + K.B.iso(S.T == null ? K.B.D0 : S.T) + '.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); A.toast('Picture saved', { tone: 'ok' }); }, 'image/png');
}
/** on paper a still picture with its name tags takes the place of the live scene */
addEventListener('beforeprint', () => { if (!K || !K.root.isConnected || $('.m3-img', K.root)) return; const c = snap(); c.className = 'm3-img'; K.root.prepend(c); });
addEventListener('afterprint', () => { if (K) $$('.m3-img', K.root).forEach((c) => c.remove()); });

/* ---------------- start ---------------- */
function shell() {
  const r = document.createElement('section'); r.className = 'm3'; r.setAttribute('aria-label', '3D model'); r.setAttribute('data-panel', small() ? 'off' : 'on');
  const tp = !matchMedia('(hover:none)').matches, b = (x, icon, tip, name) => '<button type="button" class="ui-iconbtn' + (name ? ' m3-t' : '') + '" data-x="' + x + '" aria-label="' + tip + '"' + (tp ? ' data-tip="' + tip + '"' : '') + '>' + ic(icon) + (name ? '<span>' + name + '</span>' : '') + '</button>';
  r.innerHTML = '<div class="m3-bar"><div class="m3-mode" role="group" aria-label="Colour by"><span aria-hidden="true">Colour by</span>' + Object.keys(MODE).map((k) => '<button type="button" data-m="' + k + '">' + MODE[k][0] + '</button>').join('') + '</div>' +
    '<div class="m3-side" role="group" aria-label="View"><div class="ui-dd">' + b('views', 'm3-cam', 'Views', 'View') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Views">' + Object.keys(VIEW).map((k) => '<button type="button" data-v="' + k + '">' + VIEW[k][0] + '</button>').join('') + '<hr><button type="button" data-x="save">Save picture</button></div></div><div class="ui-dd">' + b('layers', 'materials', 'Layers', 'Layers') + '<div class="ui-pop m3-pop" hidden role="dialog" aria-label="Layers">' + Object.keys(LAY).map((k) => '<label class="hub-check"><input type="checkbox" data-l="' + k + '"> ' + LAY[k][0] + '</label>').join('') + '</div></div>' + b('cut', 'm3-cut', 'Open the hull', 'Open hull') + b('lift', 'construction', 'Raise modules not lifted in yet', 'Raise modules') + b('lab', 'm3-tag', 'Name tags', 'Names') + '<i class="m3-sep"></i>' + b('home', 'home', 'Whole vessel') + b('panel', 'm3-panel', 'Panel') + '</div></div>' +
    '<div class="m3-scene"><canvas tabindex="0" role="application" aria-label="3D model of the FPSO. Drag to turn, scroll to zoom, select an object to see its progress."></canvas><div class="m3-lb" aria-hidden="true"></div><svg class="m3-cube" viewBox="-44 -44 88 88" aria-hidden="true"></svg><div class="m3-tip" hidden></div></div><div class="m3-leg"></div>' +
    '<aside class="m3-panel" aria-label="Areas and details"></aside>' +
    '<div class="m3-tl">' + b('play', 'm3-play', 'Play the schedule') + '<output></output><div class="m3-tl__c"></div><input type="range" step="1" aria-label="Date"><div class="ui-seg m3-pl" role="group" aria-label="Schedule"><button type="button" data-pl="0">Forecast</button><button type="button" data-pl="1">Baseline</button></div>' + b('now', 'calendar', 'Back to the data date') + '</div>';
  return r;
}
function wire() {
  const { root: r, E, B } = K; $('.m3-panel', r).addEventListener('click', onPanel); $$('[data-m]', r).forEach((b) => { b.onclick = () => { S.mode = b.dataset.m; S.pick = ''; paint(); legend(); values(); callouts(); if (!S.u) list($('.m3-panel', r)); state(); }; }); $$('[data-v]', r).forEach((b) => { b.onclick = () => { if (S.u) select(''); view(b.dataset.v); K.pop.views.close(); }; }); $$('[data-l]', r).forEach((b) => { b.onchange = () => { if (b.checked) S.lay.add(b.dataset.l); else S.lay.delete(b.dataset.l); paint(); }; });
  const X = { home: () => { select(''); S.iso = false; view('iso'); }, cut: () => { S.cut = !S.cut; paint(); }, lift: () => { S.lift = !S.lift; paint(); if (S.place !== 'vessel') view('iso'); else if (!S.u) fly(ship(), { margin: 1.05 }, 900); labels(); }, lab: () => { S.lab = !S.lab; callouts(); }, panel: () => { r.setAttribute('data-panel', r.getAttribute('data-panel') === 'off' ? 'on' : 'off'); curve(); E.go(Object.assign({}, E.cam, { pad: pads() }), calm() || !small() ? 0 : 380); }, save: () => { K.pop.views.close(); save(); }, play: () => play(!K.pl), now: () => { play(false); S.plan = false; time(null); } };
  $$('[data-x]', r).forEach((b) => { const f = X[b.dataset.x]; if (f) b.onclick = () => { f(); state(); }; }); for (const k of ['views', 'layers']) { const b = $('[data-x=' + k + ']', r); K.pop[k] = A.popover(b, b.nextElementSibling); }
  $$('[data-pl]', r).forEach((b) => { b.onclick = () => { S.plan = b.dataset.pl === '1'; time(S.T == null ? B.D0 : S.T); state(); }; }); const t = $('.m3-tl input', r); t.min = B.span[0]; t.max = B.span[1]; t.oninput = () => { play(false); const v = +t.value; time(Math.abs(v - B.D0) < (B.span[1] - B.span[0]) / 160 ? B.D0 : v); };
  E.cb.click = (h, p, e) => { const l = tagAt(p, e && e.pointerType === 'touch' ? 6 : 1); if (l) { select(l.u, null, 'data'); return; } const o = h && K.V.O[h.id]; if (!o || !o.u) { if (S.u) select(''); return; } select(o.u, o, '3d'); }; E.cb.dbl = (h, p) => { if (tagAt(p, 1)) return; const o = h && K.V.O[h.id]; if (o && o.u) { select(o.u, o, '3d'); flyTo(o.u, o.k === 'eq' ? o : null); } }; E.cb.hover = hover; E.cb.down = () => { $('.m3-tip', r).hidden = true; }; E.cb.frame = follow;
  $('.m3-leg', r).onclick = (e) => { const b = e.target.closest('[data-k]'); if (!b) return; S.pick = S.pick === b.dataset.k ? '' : b.dataset.k; paint(); legend(); }; $('.m3-cube', r).onclick = (e) => { if (e.target.dataset.c) turn(e.target.dataset.c); };
  r.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.u) { e.stopPropagation(); select(''); } });
}
/** the page fills the window below the top bar */
function size(r) { r.style.setProperty('--m3-h', Math.max(420, Math.round(innerHeight - $('#main', document).getBoundingClientRect().top - scrollY)) + 'px'); }
function fit() { if (K && K.root.isConnected) { size(K.root); curve(); K.E.pad = pads(); K.E.draw(); } }
const themed = () => { if (!K) return; K.E.th = theme(dark()); colours(); paint(true); };

async function build(main, ctx) {
  const root = shell(), wait = document.createElement('div'); wait.className = 'm3-wait'; wait.innerHTML = '<div class="ui-spin" aria-hidden="true"></div><p>Building the model…</p>'; root.appendChild(wait); main.replaceChildren(root); size(root);
  const B = await bind(ctx.scope); if (ctx.isCurrent()) await new Promise((f) => setTimeout(f, 30)); if (!ctx.isCurrent()) return null;           // let the page show the note first
  const lo = small() || (navigator.hardwareConcurrency || 8) < 4, V = vessel(Object.assign({ q: lo ? 0 : 1 }, B.spec)); field(V, B.fieldSpec);
  // sequence for objects of one kind inside an area: first item first
  const cnt = {}; V.O.forEach((o) => { if (o.sn || o.block || !o.u || /^(str|pip|ei|lq|out|crn)$/.test(o.k)) return; (cnt[o.u + o.k] = cnt[o.u + o.k] || []).push(o); }); Object.values(cnt).forEach((L) => L.forEach((o, i) => { o.sq = i / L.length; o.sn = 1 / L.length; }));
  const D = V.M.done(), cv = $('canvas', root), E = engine(cv, lo ? { px: 1.1e6, smooth: 6, shade: 28, sun: 1024, help: 3 } : {}); D.shut = Uint8Array.from(V.O, (o) => (/^(blk|bed|out)$/.test(o.k) ? 0 : 1));   // sheets are seen from both sides
  K = { root, cv, E, V, D, B, scope: ctx.scope, tok: (HUB.session || {}).token, un: B.spec.unit, pop: {}, mod: {}, has: {}, lb: null }; B.mods.forEach((x) => { K.mod[x.u] = x; }); V.O.forEach((o) => { if (o.u) K.has[o.u] = 1; }); K.fl = B.mods.find((x) => x.k === 'flare'); K.lastKp = Math.max(...V.O.filter((o) => o.k === 'pipe' && o.kp != null).map((o) => o.kp), 0);
  (HUB.out || (HUB.out = {})).model = K;
  E.still = calm(); E.th = theme(dark()); colours(); E.load(D, V.O.length); wire();
  return wait;
}
document.addEventListener('adh:theme', () => setTimeout(themed, 0)); addEventListener('resize', () => { if (K && K.root.isConnected) { fit(); clearTimeout(K.rs); K.rs = setTimeout(() => { if (!S.u && S.view && !K.E.mine) view(S.view, 0); }, 180); } });          // a view turned by hand or with the cube stays

HUB.register('model', {
  resolve: (c) => K && resolve(K.B, c),
  async render(main, ctx) {
    const q = ctx.q || {}, vw = VIEW[q.view] ? q.view : ''; if (MODE[q.mode]) S.mode = q.mode;            // ?mode= colour, ?view= camera
    const k = decodeURIComponent(HUB.route().path.split('/')[1] || ''), old = K && K.scope === ctx.scope && K.tok === (HUB.session || {}).token && K.root.querySelector('canvas'); let wait = null;
    if (old) { main.replaceChildren(K.root); fit(); themed(); } else { if (K) { K.E.end(); K = null; } S.u = ''; S.o = null; S.T = null; S.plan = false; S.iso = false; wait = await build(main, ctx); if (!wait) return; fit(); }
    if (!old) S.view = vw || home(); state(); time(S.T, true); K.ls = ''; const r = k && resolve(K.B, k), first = !old;
    if (first) { for (const o of K.V.O) K.E.set(o.i, { fill: o.u ? 0 : 1 }); K.E.commit(true); paint(calm()); view(r ? 'iso' : S.view, 0); if (!calm()) { const c = Object.assign({}, K.E.cam); K.E.cam = Object.assign({}, c, { yaw: c.yaw - 0.5, pitch: c.pitch + 0.16, dist: c.dist * 1.5 }); K.E.go(c, 1700); } }
    labels(); if (r) { select(r.u, objOf(r.u, Object.assign({}, r, q)), 'data', r.block || q.block); } else { if (S.u && !k) select(''); if (old && vw) view(vw); info(); legend(); }
    if (wait) { wait.classList.add('is-out'); setTimeout(() => wait.remove(), 400); const B = K.B; B.more().then(() => { if (!K || K.B !== B) return; paint(); labels(); info(); legend(); }); }
  },
});
