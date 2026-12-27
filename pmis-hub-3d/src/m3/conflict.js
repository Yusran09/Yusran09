/* Clashes of the model, tied to the schedule. Every area is counted and tested in a thread (survey.js); the panel sorts the result by what it means for the work on site:
   the work that has to give way has started already, starts soon, or starts later. A report of Navisworks (XML) can be read in its place and is sorted in the same way. */
import { S, K, A, F, $, esc, ic, pc, info, paint, labels, values, callouts, state, url, code, boxOf, cut, fly as frame } from './page.js';
import { shape, inch } from './takeoff.js';
import { count } from './survey.js';
import { DIM } from './fpso.js';
import { GRP } from './bind.js';
import { norm } from './quantity.js';
import { add as decide, load as decisions } from './todo.js';
import { expose } from './expo.js';
import * as nav from './report.js';
import { clamp } from './math.js';

const n0 = (v) => F.num(v, 0), SOON = 60;
/** kinds of tests; the side that has to give way: a pipe goes round steel, a cable ladder round a pipe, the thinner pipe round the thicker one */
export const KINDS = { PS: ['Pipe and steel', 'A', 2], PP: ['Pipe and pipe', '', 2], PE: ['Pipe and equipment', 'A', 2], PT: ['Pipe and cable ladder', 'B', 3], TS: ['Cable ladder and steel', 'A', 3], ES: ['Equipment and steel', 'B', 0], PH: ['Pipe over a stair', 'A', 2], TH: ['Cable ladder over a stair', 'A', 3] };
/** what a clash means for the schedule: key, name, colour */
export const TIME = [['now', 'Installed', 'sv-3'], ['near', 'Within ' + SOON + ' d', 'sv-1'], ['later', 'Later', 'sv-0'], ['none', 'No date', 'cs-0']];
const DYE = { now: 'sv-3', near: 'sv-1', later: 'sv-0', none: 'cs-0' };

/* ---------------- the run ---------------- */
/** results by area: r[u] = { t quantities, c clashes }; n of all areas are done; on = still at work */
export function survey() {
  const k = K; if (k.sv) return k.sv; const U = [...k.can].sort((a, b) => (b === S.u) - (a === S.u) || (a < b ? -1 : 1)), V = k.sv = { r: {}, n: 0, all: U.length, on: true }; let w = null, url = '', tm = 0, tw = 0;
  const live = () => K && K.sv === V, tell = () => { if (!live() || tm) return; tm = setTimeout(() => { tm = 0; if (!live()) return; if (S.w) info(); if (S.w === 'clash') { values(); callouts(); } state(); }, 160); }, take = (d) => { V.r[d.u] = d; V.n++; if (V.n >= V.all) { V.on = false; clearTimeout(tw); if (w) w.terminate(); if (url) URL.revokeObjectURL(url); } tell(); };
  const here = () => { const L = U.filter((u) => !V.r[u]), next = () => { if (!live() || !L.length) return; take(count(k.B.spec, L.shift())); setTimeout(next, 20); }; clearTimeout(tw); if (w) w.terminate(); w = null; next(); };          // without threads
  const guard = () => { clearTimeout(tw); tw = setTimeout(() => { tw = setTimeout(() => { if (live() && V.on && w) here(); }, 1500); }, 9000); };          // no answer for that long: go on here
  HUB.loadModule('plant').then((m) => { if (!live()) return; const list = {}; for (const u of U) list[u] = k.B.items(u); url = URL.createObjectURL(new Blob([m.code], { type: 'text/javascript' })); w = new Worker(url); w.onerror = (e) => { e.preventDefault(); here(); }; w.onmessage = ({ data }) => { if (data) take(data); if (V.on) guard(); }; guard(); w.postMessage(JSON.parse(JSON.stringify({ sp: Object.assign({}, k.B.spec, { list }), test: U }))); }).catch(here); return V;
}
export const stateOf = () => { const V = K.sv; return V && V.on ? 'Counting and testing the parts, area ' + Math.min(V.n + 1, V.all) + ' of ' + V.all : ''; };

/* ---------------- a clash and the schedule ---------------- */
/** the side that gives way */
const side = (r) => (r.nav ? null : KINDS[r.k][1] || (r.A.di <= r.B.di ? 'A' : 'B'));
/** the work it belongs to in the project tables: done share, start, float */
function work(u, g) {
  const m = K.wk || (K.wk = new Map()), id = u + g; if (m.has(id)) return m.get(id); const B = K.B, x = B.unit(u), L = x ? (g == null ? B.site([x]) : (x.c[g] || [])) : []; let r = null;
  if (L.length) { const open = L.filter((a) => !a.done), wait = open.filter((a) => !(a.as && a.as <= B.D0)).map((a) => a.es).filter(Boolean), tf = open.map((a) => a.tf).filter((v) => v != null); r = { act: B.part(L, B.D0), plan: B.part(L, B.D0, true), on: L.some((a) => a.as && a.as <= B.D0), s: wait.length ? Math.max(B.D0, Math.min(...wait)) : null, done: !open.length, tf: tf.length ? Math.min(...tf) : null, id: (open.sort((a, b) => (a.es || 1e9) - (b.es || 1e9))[0] || {}).id }; } m.set(id, r); return r;
}
export const trade = (r) => (r.nav ? r.g : KINDS[r.k][2]);
/** day on which the part that gives way is installed: the order of assembly in the model and the progress of its trade. 0 = it stands already, null = no work of that trade */
function due(r) {
  if (r.due !== undefined) return r.due; const B = K.B, g = trade(r), id = r.u + g, m = K.wd || (K.wd = new Map()), x = r[side(r)]; let L = m.get(id); if (!L) { L = []; for (let T = B.D0; T <= B.span[1] + 7; T += 7) L.push(B.built(r.u, g, T)); m.set(id, L); }
  const i = L.findIndex((v) => v != null && v >= clamp(x.w, 0.005, 0.999)); return (r.due = L[0] == null || i < 0 ? null : i ? B.D0 + i * 7 : 0);
}
/** a result of a report has no place in the order of assembly: there the start of the work in the area counts */
export function when(r) { if (!r.nav) { const d = due(r); return d == null ? 'none' : !d ? 'now' : d - K.B.D0 <= SOON ? 'near' : 'later'; } const w = r.u && work(r.u, trade(r)); return !w ? 'none' : w.on || w.done ? 'now' : w.s != null && w.s - K.B.D0 <= SOON ? 'near' : 'later'; }
const word = (k) => (k === 'now' && K.nv ? 'Work started' : TIME.find((t) => t[0] === k)[1]);
const idOf = (r) => (r.nav ? r.id : code(r.u) + '-' + String(r.no).padStart(3, '0')), gapOf = (r) => (r.d <= 0 ? n0(-r.d * 1000) + ' mm' : n0(r.d * 1000) + ' mm free'), sizeOf = (x) => [x.tag || x.n, x.s].filter(Boolean).join(' ');
const T = () => S.c || (S.c = { t: '', k: '', at: null, all: false, n: 60 });
/** all clashes of the source that is shown, the filter of the area applied */
function every() { const V = survey(), L = K.nv ? K.nv.L : [].concat(...Object.keys(V.r).sort().map((u) => V.r[u].c)); return S.u && !K.nv ? L.filter((r) => r.u === S.u || (S.u.length === 3 && r.u.slice(0, 3) === S.u)) : S.u ? L.filter((r) => r.u && (r.u === S.u || r.u.slice(0, 3) === S.u)) : L; }
const RANK = { now: 0, soon: 1, later: 2, none: 3 };
const picked = () => { const c = T(); return every().filter((r) => (!c.k || r.k === c.k) && (!c.t || when(r) === c.t)).sort((a, b) => RANK[when(a)] - RANK[when(b)] || a.d - b.d || (a.u < b.u ? -1 : 1)); };
export const total = () => (K.sv && !K.sv.on ? Object.values(K.sv.r).reduce((s, r) => s + r.c.length, 0) : null);

/* ---------------- panel ---------------- */
const dot = (t) => '<i class="m3-dot" style="--c:var(--' + DYE[t] + ')"></i>';
export function panel() {
  const V = survey(), c = T(), L = every(), n = {}, by = {}, Z = picked(), wait = !K.nv && V.on ? '<p class="m3-st__n" role="status">' + stateOf() + '</p>' : ''; TIME.forEach((t) => { n[t[0]] = 0; }); L.forEach((r) => { if (!c.k || r.k === c.k) n[when(r)]++; by[r.k] = (by[r.k] || 0) + 1; });
  let h = '<div class="m3-ph m3-ph--4" role="group" aria-label="When the part is installed">' + TIME.map(([k]) => '<button type="button" data-ct="' + k + '" aria-pressed="' + (c.t === k) + '">' + dot(k) + '<b>' + n0(n[k]) + '</b>' + word(k) + '</button>').join('') + '</div>' + wait;
  if (Object.keys(by).length > 1) h += '<div class="m3-lv" role="group" aria-label="Kind of clash"><button type="button" data-ck="" aria-pressed="' + !c.k + '">All</button>' + Object.keys(by).sort((a, b) => by[b] - by[a]).slice(0, 8).map((k) => '<button type="button" data-ck="' + esc(k) + '" aria-pressed="' + (c.k === k) + '">' + esc(K.nv ? cut(k, 26) : KINDS[k][0]) + ' ' + by[k] + '</button>').join('') + '</div>';
  h += Z.slice(0, c.n).map((r) => { const on = c.at === idOf(r), t = when(r); return '<button type="button" class="m3-row m3-row--k" data-cl="' + esc(idOf(r)) + '"' + (on ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + dot(t) + esc(idOf(r)) + '</span><span class="m3-row__v">' + gapOf(r) + '</span><small>' + esc(r.nav ? r.A.n + (r.B.n ? ' and ' + r.B.n : '') : sizeOf(r.A) + ' and ' + sizeOf(r.B)) + '</small></button>' + (on ? card(r) : ''); }).join('') + (Z.length > c.n ? '<button type="button" class="ui-btn ui-btn--sm m3-more" data-cm>Show ' + n0(Math.min(60, Z.length - c.n)) + ' more of ' + n0(Z.length) + '</button>' : '');
  if (!Z.length && !wait) h += '<p class="m3-none">' + (L.length ? 'No clash with this filter.' : 'No clash found' + (S.u ? ' in this area.' : '.')) + '</p>';
  return h + '<p class="m3-st__n">' + (K.nv ? esc(K.nv.name) + ', ' + n0(K.nv.L.length) + ' results, ' + n0(K.nv.L.filter((r) => r.u).length) + ' of them with an area of this project. <button type="button" class="m3-link" data-cx="own">Back to the test of this model</button>' : 'Tested on the model of this page: pipework, steel, cable ladders, equipment and the headroom over stairs, from ' + n0(25) + ' mm of overlap. Pipe to cable ladder also counts below 100 mm of free space. For the clash list of the design model, read its report from Navisworks (XML). <button type="button" class="m3-link" data-cx="xml">Read a report</button>') + '</p>';
}
const block = (t, L) => { L = L.filter((r) => r && r[1] != null && r[1] !== ''); return L.length ? (t ? '<h3>' + t + '</h3>' : '') + '<dl>' + L.map((r) => '<dt>' + r[0] + '</dt><dd' + (r[2] ? ' data-rag="' + r[2] + '"' : '') + '>' + r[1] + '</dd>').join('') + '</dl>' : ''; };
/** place in words: above which deck, and on the axes of the vessel */
function place(r) { const p = r.p; if (!p) return ''; const D = !r.nav && K.F && K.F.u === r.u ? K.F.V.decks.filter((d) => p[2] >= d[0] - 0.3) : [], l = D.length ? D[D.length - 1][1] : ''; return (l ? esc(l) + ', ' : '') + F.num(Math.abs(p[0]), 1) + ' m ' + (p[0] < 0 ? 'aft' : 'forward') + ' of midships, ' + F.num(Math.abs(p[1]), 1) + ' m to ' + (p[1] < 0 ? 'starboard' : 'port') + ', ' + F.num(p[2] - DIM.KZ, 1) + ' m above keel'; }
function card(r) {
  const B = K.B, g = trade(r), w = r.u && work(r.u, g), t = when(r), s = side(r), q = s && r[s], di = q && q.di ? q.di * 4 : 0, h = norm(), one = (x, k) => '<span class="m3-cs2" data-k="' + k + '"></span>' + esc(x.n + (x.tag && x.tag !== x.n ? ', ' + x.tag : '')) + (x.i ? ', ' + (x.di ? 'line ' : 'part ') + x.i + ' of ' + x.of : '') + (x.s ? ', ' + esc(x.s) + (x.di || / mm$/.test(x.s) ? '' : ' mm') : ''), b = (a, i, n) => '<button type="button" class="ui-btn ui-btn--sm" data-cg="' + a + '">' + ic(i, 'sm') + n + '</button>';
  const st = !w ? [] : [['State', w.done ? 'Complete' : w.on ? 'In progress, ' + pc(w.act, 0) + ' of ' + pc(w.plan, 0) + ' planned' : 'Not started'], [w.on ? 'Next start' : 'Starts', w.s ? F.date(B.iso(w.s)) + (w.s > B.D0 ? ', in ' + n0(w.s - B.D0) + ' d' : '') : '', t === 'near' ? 'warn' : ''], ['Lowest float', w.tf == null ? '' : n0(w.tf) + ' d', w.tf < 0 ? 'crit' : '']];
  return '<div class="m3-card"><div class="m3-card__b">' + b('prev', 'chevron-left', 'Previous') + b('next', 'chevron-right', 'Next') + (r.p && !r.nav ? b('all', 'eye', T().all ? 'Only these two' : 'Show the rest') : '') + '</div>' + block('', [['Item 1', one(r.A, 'a')], ['Item 2', r.B.n ? one(r.B, 'b') : ''], [r.d <= 0 ? 'Overlap' : 'Free space', gapOf(r)], ['Status', r.st || ''], ['Area', r.u ? esc(r.u + ', ' + ((B.unit(r.u) || {}).name || '')) : 'Not found in this project'], ['Place', place(r)]]) +
    (r.u ? block(g == null ? 'Work on site in this area' : esc(GRP[g][1]) + ' in this area', st.concat(s ? [['Gives way', esc(sizeOf(q))], ['Installed', r.due == null ? '' : !r.due ? 'Yes, by the order of assembly' : 'About ' + F.date(B.iso(r.due)) + ', in ' + n0(r.due - B.D0) + ' d', !r.due ? 'crit' : t === 'near' ? 'warn' : ''], di ? ['New routing', '4 welds, ' + n0(di) + ' dia-in' + (h ? ', ' + n0(di * h) + ' mh at the norm' : '')] : null] : [])) + '<p class="m3-card__n">' + ({ now: r.nav ? 'The work has started: check on site whether this part stands already, then stop or correct it.' : 'By progress and order of assembly this part stands already. Check it on site before the correction is agreed.', near: 'Correct the drawing before the part is installed.', later: 'Correct the drawing in the next revision.', none: 'The schedule has no work of this trade in the area.' })[t] + '</p>' : '') + '<button type="button" class="m3-link" data-cg="add">Put it on the decision list</button></div>';
}
/** heading of the panel: how many, and how many of them touch work that has started */
export function sum() { const L = every(), a = L.filter((r) => when(r) === 'now').length, V = K.sv; return '<div class="m3-big"><b>' + n0(L.length) + '</b><span>' + (V && V.on && !K.nv ? 'so far' : 'clashes') + (a ? ', ' + n0(a) + (K.nv ? ' where work has started' : ' with the part already installed') : '') + '</span></div>'; }

/* ---------------- scene ---------------- */
/** the chosen clash: both parts in their colours, everything else pale */
export const at = () => (S.w === 'clash' && S.c && S.c.at ? picked().concat(every()).find((r) => idOf(r) === S.c.at) || null : null);
export const pale = (o) => { const r = S.w === 'clash' && S.c && S.c.at && !S.c.all && K.pr; return r ? (r.O.includes(o) ? 1 : 0.13) : 1; };
export function show() {
  const r = !K.std && at(), F = K.F, id = r && !r.nav && F && F.u === r.u ? idOf(r) + S.c.all + K.E.th.id : ''; if (K.pr ? K.pr.id === id : !id) return; if (!id) { K.pr = null; K.E.beside('clash', null); paint(); return; }
  const Q = F.V.M.Q, O = [], L = []; [[r.a, 'cl-a'], [r.b, 'cl-b']].forEach(([[i, j], c]) => { const t = K.col[c], o = F.O[i], s = K.E.get(o.id); if (Q[j]) L.push([shape(Q[j], 0.02), { tint: [t[0], t[1], t[2], 1], off: [s[8], s[9], s[10]] }]); else { O.push(o); o.dy = c; } }); if (K.pr) K.pr.O.forEach((o) => { if (!O.includes(o)) o.dy = ''; }); K.pr = { id, O }; K.E.beside('clash', L); paint();
}
/** places on the picture: the chosen clash with its mark, else all clashes of the list */
export function spots() {
  if (S.w !== 'clash' || K.std) return []; const r = at(); if (!r && !S.u) return []; if (r) return r.p && !r.nav ? [{ k: 'ring', p: lift(r), t: idOf(r) + ', ' + gapOf(r) }] : []; if (K.nv) return []; return picked().slice(0, 400).map((q) => ({ k: 'dot', p: lift(q), c: DYE[when(q)], id: idOf(q) }));
}
const lift = (r) => { const o = K.V.O.find((x) => x.u === r.u && !x.yd && x.k !== 'crn'), s = o ? K.E.get(o.id) : null; return s ? r.p.map((v, i) => v + s[8 + i]) : r.p; };
function fly(r) { if (!r.p || r.nav) { const b = r.u && boxOf(r.u); if (b) go(b, 0.46); return; } const p = lift(r), s = r.k === 'ES' ? 3.4 : 2.1; go([p[0] - s, p[1] - s, p[2] - s * 0.7, p[0] + s, p[1] + s, p[2] + s * 0.7], 0.42); }
const go = (b, pitch) => frame(b, { yaw: (b[1] + b[4] < 0 ? -1 : 1) * 1.05, pitch, margin: 1.1 }, 900);
/** name tag of an area: how many clashes, red when they touch work that has started */
export function clashTag(u) { const V = K.sv, L = K.nv ? K.nv.L.filter((r) => r.u === u) : V && V.r[u] && V.r[u].c; if (!L || (K.nv && !L.length)) return null; return { c: DYE[L.map(when).sort((a, b) => RANK[a] - RANK[b])[0]] || 'sv-0', d: L.length, t: L.length ? n0(L.length) + (L.length > 1 ? ' clashes' : ' clash') : 'No clash' }; }
/** choose a clash; its area is drawn in full detail */
export function choose(id, stay) { const c = T(); c.at = id === c.at && !stay ? null : id; const r = at(); if (r && r.u) { S.u = r.u; S.o = null; S.tag = S.bk = ''; } paint(); labels(); info(); state(); url(); show(); if (r) { fly(r); const e = $('[data-cl="' + CSS.escape(id) + '"]', K.root); if (e) e.scrollIntoView({ block: 'nearest' }); } }
/** the clash whose dot is under the pointer */
export function under(p) { let b = null, m = 11; for (const s of K.ov || []) if (s.id && s.xy) { const d = Math.hypot(s.xy[0] - p[0], s.xy[1] - p[1]); if (d < m) { m = d; b = s.id; } } return b; }

/** what the pointer says at a dot: number, the two sides, when the part is installed */
export function tip(id) { const r = every().find((q) => idOf(q) === id); if (!r) return ''; return '<b>' + esc(idOf(r) + ', ' + gapOf(r)) + '</b><span>' + esc([r.A, r.B].filter(Boolean).map(sizeOf).join(' and ')) + '</span><span>' + esc(word(when(r))) + '</span>'; }

/* ---------------- clicks ---------------- */
export function onClash(d) {
  const c = T(); if (d.ct != null) { c.t = c.t === d.ct ? '' : d.ct; c.n = 60; info(); show(); return true; } if (d.ck != null) { c.k = d.ck; c.n = 60; info(); return true; } if (d.cm != null) { c.n += 60; info(); return true; } if (d.cl != null) { choose(d.cl); return true; }
  if (d.cg === 'prev' || d.cg === 'next') { const L = picked(), i = L.findIndex((r) => idOf(r) === c.at); if (L.length) { const r = L[(i + (d.cg === 'next' ? 1 : -1) + L.length) % L.length]; if (L.indexOf(r) >= c.n) c.n = L.indexOf(r) + 20; choose(idOf(r), true); } return true; }
  if (d.cg === 'all') { c.all = !c.all; paint(); info(); show(); return true; }
  if (d.cg === 'add') { const r = at(), w = r && r.u && work(r.u, trade(r)), t = r && 'Clash ' + idOf(r) + ': ' + (r.nav ? cut(r.A.n + (r.B.n ? ' and ' + r.B.n : ''), 160) : sizeOf(r.A) + ' and ' + sizeOf(r.B)) + ', ' + (r.d <= 0 ? 'overlap ' : '') + gapOf(r) + '.'; if (!r) return true; const m = r.u && K.B.unit(r.u), due = r && !r.nav ? (r.due ? K.B.iso(r.due) : '') : w && w.s > K.B.D0 && !w.on ? K.B.iso(w.s) : ''; expose(false, 'act'); Promise.resolve(decisions()).then(() => { decide({ t: t + ' ' + (r.nav ? 'Agree who gives way.' : sizeOf(r[side(r)]) + ' gives way.'), k: r.u || '', n: m ? m.name : '', id: 'clash:' + idOf(r), who: '', due }); info(); }); return true; }
  if (d.cx === 'xls') { sheet(); return true; } if (d.cx === 'own') { K.nv = null; c.at = null; c.k = c.t = ''; info(); show(); return true; }
  if (d.cx === 'xml') { nav.read((q, err) => { if (!K) return; if (err) return A.toast(err, { tone: 'warn' }); K.nv = q; c.at = null; c.k = c.t = ''; c.n = 60; info(); show(); A.toast(n0(q.L.length) + ' results read', { tone: 'ok' }); }); return true; } return false;
}
function sheet() {
  const B = K.B, c = (l, k, t, w) => ({ l, k, t, w }), L = picked(), h = norm() || 0, W = (r) => (r.u && work(r.u, trade(r))) || {};
  B.X.book('ADH_Clashes_' + (S.u || B.scope) + '_' + B.dd, [{ name: 'Clashes', title: 'Clashes and the work they touch', rows: L, cols: [c('No.', idOf, '', 14), c('Area', 'u', '', 12), c('Area name', (r) => (B.unit(r.u) || {}).name || '', '', 28), c('Kind', (r) => (r.nav ? r.k : KINDS[r.k][0]), '', 26), c('Item 1', (r) => (r.nav ? r.A.n : sizeOf(r.A)), '', 36), c('Item 2', (r) => (r.nav ? r.B.n : sizeOf(r.B)), '', 36), c('Overlap, mm', (r) => (r.d <= 0 ? -r.d * 1000 : ''), 'int', 13), c('Free space, mm', (r) => (r.d > 0 ? r.d * 1000 : ''), 'int', 14), c('X from midships, m', (r) => (r.p ? r.p[0] : ''), 'num', 16), c('Y to port, m', (r) => (r.p ? r.p[1] : ''), 'num', 13), c('Height above keel, m', (r) => (r.p ? r.p[2] - (r.nav ? 0 : DIM.KZ) : ''), 'num', 18), c('Schedule', (r) => word(when(r)), '', 16), c('Part installed about', (r) => (r.due ? B.iso(r.due) : ''), '', 18), c('Trade', (r) => (trade(r) == null ? '' : GRP[trade(r)][1]), '', 22), c('Built', (r) => W(r).act, 'pct', 9), c('Next start', (r) => (W(r).s ? B.iso(W(r).s) : ''), '', 13), c('Lowest float, d', (r) => W(r).tf ?? '', 'int', 14), c('New routing, dia-in', (r) => (r.nav ? '' : (r[side(r)].di || 0) * 4 || ''), 'int', 17), c('Hours at the norm', (r) => (r.nav ? '' : (r[side(r)].di || 0) * 4 * h || ''), 'int', 16), c('Status', (r) => r.st || '', '', 14)] }], K.nv ? K.nv.name : 'Tested on the 3D model of the hub');
}
