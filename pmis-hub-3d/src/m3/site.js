/* The site condition: the second model. It shows only what stands there on the chosen day, and where it stands:
   - structure, piping, cables and hull as far as they are built; what is still to come is left out,
   - a module stays on its slot of the quay until its lift-in, the flare boom lies on its supports, hull blocks wait in the storage until their erection,
   - an item of equipment is drawn whole or not at all: in its module when its installation has started, in the laydown strip when it is delivered and waits; without a delivery it is not there.
   Beside the model: the status in figures, and the findings, each with a level, the function that follows it up, and the places on the model.
   Everything is read from the project tables. Findings belong to the data date. */
import { printing } from './book.js';
import { S, K, F, C, R, $, esc, ic, pc, dy, bar, fill, stands, inUnit, SUBK, paint, labels, legend, info, url, state, select, view, flyTo, front, clock, where, blockOf } from './page.js';
import { record } from './contents.js';
import { rowsOf } from './stats.js';
import { areas, sections, T, tx, num, pct, days, date, plus, two, list, nm } from './brief.js';
import { QUAY, BARGE, CROWD, SEATS } from './gear.js';
import { clamp } from './math.js';
import { rule } from './measure.js';
import { playable } from './motion.js';

const CIH = /^[CIH]$/, NIL = [0, 0, 0], GONE = { a: 0, f: 0, off: NIL }, SHADE = { a: 0.12, f: 0, off: NIL, g: 0.68 };
/** colours and words of the levels */
export const LEVEL = { 3: ['High', 'sv-3'], 2: ['Medium', 'sv-2'], 1: ['Low', 'sv-1'] };
export const today = () => (S.T == null ? K.B.D0 : S.T);

/* ---------------- where things stand on a day ---------------- */
let M = null;                                                       // what was worked out for a day; kept while day, schedule and data set stay the same
const memo = (D, plan) => { const B = K.B, id = [D, plan, !!B.full].join(); if (!M || M.B !== B || M.id !== id) M = { B, id, tag: new Map(), lay: new Map(), top: new Map() }; return M; };
/** the vessel lies at the quay until its sail-away; without lift data (another contract) there is no quay */
export const harbour = (D = today(), plan = S.plan) => { const B = K.B, s = B.sail; return Object.keys(B.lift).length > 0 && !(s && D >= (plan ? s.bl : s.fc)); };
/** installed share of a marine item on another day than the data date, from the dates of its installation record: the record of today is the fixed point */
export function sea(i, D, plan) {
  const B = K.B, n = (v) => (v ? B.N(v) : null), S0 = n(plan ? i.blS : i.fcS), E = n(plan ? i.blF : i.fcF), run = (a, b) => (b == null || a == null ? 0 : D >= b ? 1 : D <= a ? 0 : (D - a) / (b - a)); if (plan) return run(S0 ?? E, E); if (i.done) return D >= B.D0 ? 1 : run(S0 ?? n(i.last), E ?? n(i.last));
  return D >= B.D0 ? i.pct + (1 - i.pct) * run(i.pct > 0 ? B.D0 : Math.max(B.D0, S0 ?? B.D0), Math.max(E ?? B.D0, B.D0 + 1)) : i.pct * run(S0 ?? B.D0 - 30, B.D0);
}
/** an item of the register. s: on = installed, in = being installed, lay = delivered and waiting, no = not on site, '' = nothing is known; q installed share, p its order, odd = work is booked on it, but its order is not delivered */
export function item(tag, D = today(), plan = S.plan) {
  const m = memo(D, plan); let r = m.tag.get(tag); if (r) return r; const B = K.B, t = B.d.tag[tag] || {}, p = B.po[t.po_no], i = B.inst[tag], L = (B.tag[tag] || []).filter((a) => CIH.test(a.ph)), at = D === B.D0 && !plan;
  const q = i && at ? i.pct : i && (i.fcF || i.blF) ? sea(i, D, plan) : L.length ? B.part(L, D, plan) : null, d = p && (plan ? p.delBl : p.delFc), here = !p ? null : at ? !!p.delivered : (p.delivered || plan || D > B.D0) && !!d && B.N(d) <= D;
  r = { s: here === false ? 'no' : q >= 0.999 ? 'on' : q > 0 ? 'in' : here ? 'lay' : q == null ? '' : 'no', q, p, here, odd: here === false && q > 0 }; m.tag.set(tag, r); return r;
}
/** the module has not been lifted in yet: it stands on the quay */
export const ashore = (u, D = today()) => !!K.mod[u] && harbour(D) && K.B.lifted(u, D, S.plan) === false;
/** way of a module from its place on board to its slot on the quay, null while it is on board (or somebody walks in it) */
export const way = (u) => { const mo = K.mod[u], a = K.act; return a && a.u === u ? a.off : mo && !K.in && ashore(u) ? [0, QUAY.dy[mo.side || 0], QUAY.dz] : null; };
/** place of an item in the laydown strip of its module: side by side, the deepest first */
function laid(o) {
  const D = today(), m = memo(D, S.plan), u = o.u, mo = K.mod[u], fl = mo.k === 'flare'; let L = m.lay.get(u); if (!L) {
    m.lay.set(u, L = new Map()); const [x0, x1, y0] = fl ? QUAY.f : mo.side ? [mo.x - 14.6, mo.x + 14.6, QUAY.lay[mo.side][0]] : [-126, -114, QUAY.lay[1][0]], dp = (b) => b[4] - b[1];
    let x = x0, y = y0, h = 0; for (const q of K.V.O.filter((v) => v.u === u && v.k === 'eq' && v.tag && !v.yd && (fl && way(u) ? /on|in|lay/ : /lay/).test(item(v.tag).s)).sort((a, b) => dp(b.box) - dp(a.box) || (a.tag < b.tag ? -1 : 1))) { const b = q.box, w = b[3] - b[0]; if (x > x0 && x + w > x1) { x = x0; y += h + 1.2; h = 0; } L.set(q.tag, [x - b[0], y - b[1]]); x += w + 1.4; h = Math.max(h, dp(b)); }
  }
  const p = L.get(o.tag); return p ? [p[0], p[1], QUAY.z + 0.12 - o.box[2]] : NIL;
}
/** hull blocks that are in work and not erected: one cell of the storage each, in the order of their erection. The cells get the names of their blocks */
function cells() {
  const B = K.B; if (B.cell) return B.cell; const L = Object.values(B.block).filter((b) => !b.erected && b.pct > 0).sort((a, b) => ((a.fcEr || '') < (b.fcEr || '') ? -1 : 1)).slice(0, QUAY.n); if (!B.full) return L; B.cell = L;
  for (const o of K.V.O) if (o.yd === 'c') { const b = L[o.no]; o.u = b ? b.zone : ''; o.yb = b ? b.block : ''; o.n = b ? 'Hull block ' + b.block : 'Hull block'; } return L;
}
/** the lift that comes next (or is made on this very day), and the days until then */
export function nextLift(D = today(), plan = S.plan) { const B = K.B; let r = null; for (const u in B.lift) { const l = B.lift[u], v = B.N(plan ? l.bl : l.act || l.plan || l.bl); if (v == null || v < D || (r && v >= r.D)) continue; r = { u, l, D: v, d: v - D }; } return r; }
/** people at work in an area: direct hours of the last four weeks, 60 h a week each */
export const crew = (u) => { const L = K.B.st !== undefined || S.site ? rowsOf('mh', u) : null; return L ? L.reduce((s, r) => s + (r.a4 || 0), 0) / 240 : null; };
/** built share of the structure of a module, for its scaffolding: up while the module is assembled, gone when it is painted and complete */
const steel = (u) => { const o = K.V.O.find((q) => q.u === u && q.k === 'str' && !q.yd); return o ? fill(o, today(), S.plan) : 0; };
/** what belongs to the site and is not in the tables item by item: cranes, scaffolding, trailers, people */
function gearOn(o) {
  const D = today(), q = o.yd, mv = K.act, n = q === 's' || q === 'p' ? null : mv || nextLift(D);
  if (q === 's') { const w = way(o.mu), f = w ? steel(o.mu) : 0, all = w ? K.B.part(K.B.U[o.mu].a.filter((a) => CIH.test(a.ph)), D, S.plan) : 1; return w && f > 0.04 && all < 0.88 && !(mv && mv.u === o.mu) ? { a: 1, f: Math.min(1, f * 0.95 + 0.12), off: w } : GONE; }
  if (q === 'p') { const c = D === K.B.D0 && !S.plan ? crew(o.mu) : null; return c >= 1 && !(mv && mv.u === o.mu) ? { a: 1, f: Math.min(1, Math.ceil(c / CROWD) / SEATS), off: way(o.mu) || NIL } : GONE; }
  if (!n || (!mv && (n.d > 45 || q !== 't'))) return GONE; const mo = K.mod[n.u]; if (q === 't') return { a: 1, f: 1, off: mv ? mv.trail : [mo.x, mo.y + QUAY.dy[mo.side || 0], QUAY.z] };
  const at = mv.hook; return { a: 1, f: q === 'r' ? (BARGE.top - at[2]) / BARGE.len : 1, off: [at[0], at[1], q === 'h' ? at[2] : 0] };
}
function onQuay(o) {
  if (!harbour() || K.in || S.place !== 'vessel') return GONE; if (/[sptwrh]/.test(o.yd)) return gearOn(o); if (o.yd === 'b') return way(o.u) ? { a: 1, f: fill(o, today(), S.plan), off: NIL } : GONE;
  if (o.yd === 'c') { const b = today() === K.B.D0 && !S.plan && cells()[o.no]; return b ? { a: 1, f: Math.max(0.12, b.pct), off: NIL } : GONE; } return { a: 1, f: 1, off: NIL };
}
/** an item on the flare boom is up there as soon as the boom reaches it */
const aloft = (o, D) => { const b = K.V.O.find((q) => q.u === o.u && q.k === 'str' && !q.yd); return !!b && o.box[2] > b.box[2] + (b.box[5] - b.box[2]) * fill(b, D, S.plan) + 1; };
/** state of a drawn object: a = it is there, f = share that is built, off = way from its place on the drawing, g = drawn as a shadow: not in this contract, or the vessel before it is in the field */
export function stand(o) {
  if (o.yd) return onQuay(o); const B = K.B, u = B.unit(o.u), D = today(), sub = SUBK.test(o.k), mo = K.mod[o.u], hb = harbour(D); if (!o.u) return { a: 1, f: 1, off: NIL }; if (!u || !u.n) return SHADE;
  if (sub ? S.place === 'vessel' && hb : S.place === 'field' && hb && /^F[123]0/.test(o.u)) return sub ? GONE : SHADE;
  const off = mo && way(o.u), fl = off && mo.k === 'flare'; if (o.k === 'eq' || o.it) {
    const r = o.tag && B.d.tag[o.tag] ? item(o.tag) : null; if (r && r.s === 'no') return S.fd && !fl && spotted(o) ? { a: 1, f: 0, off: off || NIL, g: 0.9 } : GONE; if (mo && mo.k === 'flare' && !fl && aloft(o, D)) return GONE; if (o.k === 'eq' && r && r.s) return r.s === 'lay' ? (mo && hb && !K.in ? { a: 1, f: 1, off: laid(o), lay: 1 } : GONE) : { a: 1, f: 1, off: fl ? laid(o) : off || NIL };
    return fill(o, D, S.plan) >= 0.5 && !fl ? { a: 1, f: 1, off: off || NIL } : GONE;                                             // without a record of its own: whole, in the order of the installed share of its area
  }
  return fl ? GONE : { a: 1, f: fill(o, D, S.plan), off: off || NIL };
}
/** point for the name tag of an area: the middle of what stands there, at its highest part */
export function crown(u) {
  const w = way(u), b = [1e9, 1e9, -1e9, -1e9, -1e9]; let lo = 1e9; for (const o of K.V.O) if (o.u === u && !o.gone && o.k !== 'crn' && o.box[0] < 1e8) { const s = K.E.get(o.id), f = s[4]; if (w && o.yd !== 'b' && Math.abs(s[9] - w[1]) > 0.5) continue; const x1 = o.yd ? o.box[0] + (o.box[3] - o.box[0]) * f : o.box[3]; b[0] = Math.min(b[0], o.box[0] + s[8]); b[1] = Math.min(b[1], o.box[1] + s[9]); b[2] = Math.max(b[2], x1 + s[8]); b[3] = Math.max(b[3], o.box[4] + s[9]); lo = Math.min(lo, o.box[2] + s[10]); if (f > 0) b[4] = Math.max(b[4], o.box[2] + (o.box[5] - o.box[2]) * Math.min(1, f) + s[10]); }
  return b[0] > b[2] ? null : [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, b[4] > -1e8 ? b[4] : lo];
}

/* ---------------- status in figures ---------------- */
const MAR = { ML: 'Mooring legs', RSR: 'Risers', UMB: 'Umbilicals', FL: 'Flowlines', MF: 'Manifolds', XT: 'Subsea trees', TREE: 'Subsea trees', WEL: 'Wells', TRT: 'Turret' };
export const STATE = { on: ['Installed', 'bt'], in: ['Being installed', 'sv-1'], lay: ['On site, not started', 'cs-0'], no: ['Not delivered', 'sv-3'] };
const many = (n, a, b) => F.int(n) + ' ' + (n === 1 ? a : b || a + 's'), inWork = (n, m) => (!n ? (m > 1 ? 'none of them in work' : 'not started') : n < m ? F.int(n) + ' of them in work' : m > 1 ? 'all in work' : 'in work'), sumOf = (L, f) => L.reduce((s, r) => s + (f(r) || 0), 0), byU = (L, f) => { const m = new Map(); L.forEach((r) => { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return [...m]; };
/** the area is drawn and has work in this contract */
const own = (u) => !!(K.has[u] && K.B.U[u] && K.B.U[u].n);
/** something of the area is built on that day */
export const begun = (u, D = today(), plan = S.plan) => K.B.built(u, null, D, plan) > 0;
const units = (k) => Object.values(K.B.U).filter((u) => own(u.k) && !/-A00$/.test(u.k) && (!k || inUnit(u.k, k)));
/** built share of the work on site of some areas; wells = there is no construction in them, only drilling and completion */
export const share = (U, D, plan) => K.B.part(K.B.site(U), D, plan), wells = (U) => U.length > 0 && !U.some((u) => u.c.some((c) => c.length)) && U.some((u) => u.dr.length);
/** rows of the site: what can be counted (blocks, modules, items), then the built share of the sections that have none of these (id sec).
    id, n name, a done of b, p planned by that day, sh built share instead of numbers, seg = states of the items, U = the same by area, I = single things, s = second line */
export function status(k, D = today(), plan = S.plan) {
  const B = K.B, N = B.N, L = [], U = units(k), inK = (u) => (!k || inUnit(u, k)) && own(u), nameOf = (u) => (B.U[u] || {}).name || u, all = share(U, D, plan); if (all != null) L.push({ id: 'all', n: 'Built on site', sh: all, p: plan ? null : share(U, D, true), s: (wells(U) ? 'Drilling and completion' : 'Construction, installation and hook-up') + ', weighted by budget', U: k && k.length > 3 ? null : U.map((u) => ({ u: u.k, n: u.name, sh: share([u], D, plan), p: plan ? null : share([u], D, true) })).filter((r) => r.sh != null).sort((a, b) => a.sh - (a.p || 0) - b.sh + (b.p || 0)) });
  const bl = Object.values(B.block).filter((b) => inK(b.zone)), up = (b) => stands(b, D, plan), due = (b) => !!b.blEr && N(b.blEr) <= D; if (bl.length) { const w = bl.filter((b) => !up(b)); L.push({ id: 'blk', n: 'Hull blocks erected', a: bl.length - w.length, b: bl.length, p: bl.filter(due).length, s: w.length ? many(w.length, 'block') + ' not erected' + (D === B.D0 && !plan ? ', ' + inWork(w.filter((b) => b.stage).length, w.length) : '') : 'The hull is closed', U: byU(bl, (b) => b.zone).map(([u, q]) => ({ u, n: nameOf(u), a: q.filter(up).length, b: q.length, p: q.filter(due).length })), I: D === B.D0 && !plan ? w.map((b) => ({ bk: b.block, u: b.zone, n: b.block, v: pc(b.pct, 0), s: (b.stageName ? 'Last step ' + b.stageName : 'Not started') + (b.fcEr ? ', erection ' + F.date(b.fcEr) : '') })) : [] }); }
  const li = Object.keys(B.lift).filter(inK), ab = (u) => B.lifted(u, D, plan); if (li.length) { const w = li.filter((u) => !ab(u)).sort((a, b) => ((B.lift[a].plan || '') < (B.lift[b].plan || '') ? -1 : 1)), on = w.filter((u) => begun(u, D, plan)).length; L.push({ id: 'mod', quay: on, n: 'Modules lifted in', a: li.length - w.length, b: li.length, p: li.filter((u) => B.lift[u].bl && N(B.lift[u].bl) <= D).length, s: w.length ? (w.length === 1 && k && k.length > 3 ? (on ? 'On the quay' : 'Not started') : [on && many(on, 'module') + ' on the quay', on < w.length && F.int(w.length - on) + ' not started'].filter(Boolean).join(', ')) + ', next lift ' + F.date(B.lift[w[0]].plan || B.lift[w[0]].bl) : 'All on board', I: li.sort((a, b) => ((B.lift[a].act || B.lift[a].plan || '') < (B.lift[b].act || B.lift[b].plan || '') ? -1 : 1)).map((u) => { const l = B.lift[u]; return { u, n: nameOf(u), v: ab(u) ? 'On board' : F.date(l.plan || l.bl), r: ab(u) ? 'ok' : R.delay(l.slip), s: ab(u) ? 'Lifted ' + F.date(l.act || l.plan) : (begun(u, D, plan) ? 'On the quay, ' : 'Not started, ') + (l.slip ? dy(l.slip) + ' against the baseline' : 'as planned') }; }) }); }
  const seen = new Set([bl.length && 'F10', li.length && 'F20'].filter(Boolean)), tags = (B.d.tagL || []).filter((t) => { const r = record(t.tag_no); return inK(r.u) && (r.c === 'eq' || MAR[t.tag_type]); }), eq = tags.filter((t) => !MAR[t.tag_type]); if (eq.length && B.full) {
    const I = eq.map((t) => ({ t, r: record(t.tag_no), q: item(t.tag_no, D, plan) })), n = (s) => I.filter((x) => x.q.s === s).length, seg = Object.keys(STATE).map((s) => [s, n(s)]), rest = I.length - sumOf(seg, (s) => s[1]); if (rest) seg[3][1] += rest;
    L.push({ id: 'eq', n: 'Equipment installed', a: n('on'), b: I.length, p: I.filter((x) => { const A = (B.tag[x.t.tag_no] || []).filter((a) => CIH.test(a.ph)); return A.length && B.part(A, D, true) >= 0.999; }).length, seg, U: byU(I, (x) => x.r.u).map(([u, q]) => ({ u, n: nameOf(u), a: q.filter((x) => x.q.s === 'on').length, b: q.length, seg: Object.keys(STATE).map((s) => [s, q.filter((x) => (x.q.s || 'no') === s).length]) })).sort((a, b) => (a.u < b.u ? -1 : 1)), I: I.map((x) => ({ tag: x.t.tag_no, u: x.r.u, n: x.r.n, st: x.q.s || 'no', v: STATE[x.q.s || 'no'][0], s: x.t.tag_no + (x.q.s === 'in' ? ', ' + pc(x.q.q, 0) + ' done' : x.q.s === 'no' && x.q.p ? ', delivery ' + F.date(x.q.p.delFc || x.q.p.delBl) : ''), odd: x.q.odd })) });
  }
  for (const [n, q] of byU(tags.filter((t) => MAR[t.tag_type]), (t) => MAR[t.tag_type])) if (B.full && q.some((t) => t.po_no || B.inst[t.tag_no] || B.tag[t.tag_no])) {
    const I = q.map((t) => { const r = item(t.tag_no, D, plan), i = B.inst[t.tag_no], A = (B.tag[t.tag_no] || []).filter((a) => CIH.test(a.ph)), v = r.q ?? 0, d = i ? !!i.blF && N(i.blF) <= D : A.length ? B.part(A, D, true) >= 0.999 : false; return { tag: t.tag_no, u: record(t.tag_no).u, n: record(t.tag_no).n, q: v, d, v: v >= 0.999 ? 'Installed' : v > 0 ? pc(v, 0) : 'Not started', r: v >= 0.999 ? 'ok' : d ? 'crit' : v > 0 ? 'warn' : '', s: t.tag_no + (i && i.fcF && v < 0.999 ? ', forecast ' + F.date(i.fcF) : '') }; }), a = (I.forEach((x) => seen.add(x.u.slice(0, 3))), I.filter((x) => x.q >= 0.999)).length, m = I.filter((x) => x.q > 0 && x.q < 0.999).length;
    L.push({ id: 'm-' + n, n: n + (n === 'Turret' ? '' : ' installed'), a, b: I.length, p: I.filter((x) => x.d).length, s: m ? F.int(m) + ' in work' : a === I.length ? 'Complete' : 'None in work', I });
  }
  if (!k) {
    const X = [...new Set(U.map((u) => u.k.slice(0, 3)))].sort(), Y = X.filter((f) => !seen.has(f)).map((f) => [f, units(f)]).filter((q) => share(q[1], D, plan) != null), all = Y.flatMap((q) => q[1]), one = Y.length === 1, mix = (p) => B.part([].concat(...Y.map((q) => B.site(q[1]))), D, p), line = (u, n, L) => ({ u, n, sh: share(L, D, plan) || 0, p: plan ? null : share(L, D, true) }), title = (f) => B.fname(f).replace(/\s+(\d+\s?in|±|≈|incl\.)(\s|\d).*$/, '');
    if (X.length > 1 && all.length) L.push(Object.assign(line('', one ? title(Y[0][0]) : seen.size ? 'Other sections' : 'By section', all), { id: 'sec', f: one ? Y[0][0] : '', s: (one ? many(all.length, 'area') : many(Y.length, 'section')) + (wells(all) ? ', drilling and completion' : ', built share'), sh: mix(plan), p: plan ? null : mix(true), U: one ? all.map((u) => line(u.k, u.name, [u])) : Y.map(([f, q]) => Object.assign(line(f, title(f), q), { dr: wells(q) })) }));
  }
  return L;
}

/* ---------------- findings ---------------- */
/** kinds: title, function that follows it up, word for the places */
export const FIND = {
  lift: ['Lift-in behind the baseline', 'Lifting and marine', 'module'], blk: ['Hull blocks not erected', 'Construction', 'area'], ord: ['Order arrives after its need date', 'Expediting', 'order'], wait: ['Delivered, installation not started', 'Construction', 'area'],
  gap: ['Construction behind plan', 'Construction', 'area'], drl: ['Drilling behind plan', 'Drilling', 'area'], mar: ['Marine installation behind the baseline', 'Marine installation', 'area'], ndt: ['Weld rejects above the target', 'QA/QC', 'area'], pun: ['Punch items past their target date', 'Completion', 'area'], wgt: ['Weight close to the limit', 'Weight control', 'module'], odd: ['Work booked before the delivery', 'Planning', 'area'],
};
const late = (d) => (d > 30 ? 3 : d > 14 ? 2 : 1);
/** all findings at the data date, the highest level first. ty = kind, sev = level, u = area, v = figure, s = what was found, d = order inside the level, I = single things {n, v, s, tag, bk} */
export function findings(k) {
  const B = K.B, nd = B.full && rowsOf('ndt', ''), pu = B.full && rowsOf('pun', ''), key = [!!B.full, !!nd, !!pu].join(); if (!B.fnd || B.fnd.key !== key) {
    const D0 = B.D0, N = B.N, L = [], put = (ty, u, sev, d, v, s, I, w) => { if (own(u)) L.push({ ty, u, sev, d, v, s, I: I || [], w: w == null ? !/^(wait|odd)$/.test(ty) : w }); }, day = (v) => F.date(v), eq = (B.full ? B.d.tagL || [] : []).filter((t) => record(t.tag_no).c === 'eq' && !MAR[t.tag_type]).map((t) => [t.tag_no, record(t.tag_no), item(t.tag_no, D0, false)]), pp1 = (v) => F.num(v, 1);
    for (const u in B.lift) { const l = B.lift[u], o = !l.act && l.bl && N(l.bl) <= D0, d = Math.max(l.slip || 0, o ? D0 - N(l.bl) : 0); if (!l.act && d > 0) put('lift', u, late(d), d, dy(d), (o ? 'The baseline date ' + day(l.bl) + ' has passed. ' : 'Baseline ' + day(l.bl) + '. ') + 'Lift-in is now planned for ' + day(l.plan || l.bl) + '.'); }
    for (const [u, q] of byU(Object.values(B.block).filter((b) => !b.erected && b.blEr && ((b.fcEr || '') > b.blEr || N(b.blEr) <= D0)), (b) => b.zone)) { const of = (b) => Math.max(b.fcEr ? N(b.fcEr) - N(b.blEr) : 0, D0 - N(b.blEr)), d = Math.max(...q.map(of)), e = q.map((b) => b.fcEr || '').sort().pop(); const w = q.filter((b) => b.pct > 0).length; put('blk', u, late(d), d, dy(d), (w === q.length ? many(w, 'block') + ' in the storage' : many(q.length, 'block') + ' not erected' + (w ? ', ' + w + ' of them in the storage' : '')) + (e ? ', the last erection is forecast for ' + day(e) : '') + '.', q.map((b) => ({ n: b.block, bk: b.block, v: pc(b.pct, 0), s: (b.stageName ? 'Last step ' + b.stageName : 'Not started') + ', baseline ' + day(b.blEr) }))); }
    const at = {}; for (const [tag, r] of eq) { const p = (B.d.tag[tag] || {}).po_no; if (p) (at[p] = at[p] || []).push([tag, r]); } for (const t of B.full ? B.d.tagL || [] : []) if (t.po_no && !at[t.po_no] && B.po[t.po_no] && B.po[t.po_no].float < 0) at[t.po_no] = [[t.tag_no, record(t.tag_no)]];
    for (const p of Object.values(B.po)) if (!p.delivered && p.float < 0) { const q = at[p.po] || [], a = (B.d.actL || []).find((x) => x.po_no === p.po && K.has[x.area_code]); put('ord', q.length ? q[0][1].u : a ? a.area_code : '', late(-p.float), -p.float, dy(-p.float), (p.title || p.po) + ': delivery ' + day(p.delFc || p.delBl) + ', needed ' + day(p.ros) + '.', q.map(([tag, r]) => ({ n: r.n, tag, v: '', s: tag + ', order ' + p.po })), !q.length || q[0][1].c !== 'eq'); }
    const start = (tag) => Math.min(...(B.tag[tag] || []).filter((a) => CIH.test(a.ph) && a.s0).map((a) => a.s0)); for (const [u, q] of byU(eq.filter(([tag, , i]) => i.s === 'lay' && start(tag) <= D0), (x) => x[1].u)) { const d = Math.max(...q.map(([tag]) => D0 - start(tag))); put('wait', u, late(d), d, dy(d), many(q.length, 'item') + ' in the laydown area. The first start was planned for ' + day(B.iso(D0 - d)) + '.', q.map(([tag, r]) => ({ n: r.n, tag, v: dy(D0 - start(tag)), s: tag + ', start planned ' + day(B.iso(start(tag))) })).sort((a, b) => parseInt(b.v.slice(1), 10) - parseInt(a.v.slice(1), 10))); }
    for (const u of units('')) { const a = share([u], D0, false), p = share([u], D0, true), g = a == null ? 0 : (p - a) * 100; if (g >= 5) put(wells([u]) ? 'drl' : 'gap', u.k, g >= 10 ? 3 : 2, g, '−' + pp1(g) + ' pp', 'Built ' + pc(a) + ', plan ' + pc(p) + '.'); }
    for (const [u, q] of byU(Object.values(B.inst).filter((i) => !i.done && i.fcF && i.blF && i.fcF > i.blF), (i) => record(i.tag).u)) { const of = (i) => N(i.fcF) - N(i.blF), d = Math.max(...q.map(of)), e = q.map((i) => i.fcF).sort().pop(); put('mar', u, late(d), d, dy(d), many(q.length, 'item') + ' behind, the last one is forecast for ' + day(e) + '.', q.map((i) => ({ n: record(i.tag).n, tag: i.tag, v: dy(of(i)), s: i.tag + ', ' + pc(i.pct, 0) + ' done, forecast ' + day(i.fcF) }))); }
    for (const [u, q] of byU(nd || [], (r) => r.u)) { const t = sumOf(q, (r) => r.t4), r = sumOf(q, (x) => x.r4), v = t ? r / t : 0; if (v > 0.02) put('ndt', u, v > 0.05 ? 3 : 2, v * 100, pc(v), F.int(r) + ' of ' + F.int(t) + ' tested welds rejected in the last 4 weeks. The target is 2%.'); }
    for (const [u, q] of byU((pu || []).filter((r) => r.late), (r) => r.u)) { const a = q.filter((r) => r.cat === 'A').length, b = q.length - a; put('pun', u, a ? 3 : 2, q.length, F.int(q.length), [a && F.int(a) + ' A', b && F.int(b) + ' B or C'].filter(Boolean).join(' and ') + ' past the target date, of ' + F.int((pu || []).filter((r) => r.u === u).length) + ' open.'); }
    for (const u in B.wgt) { const w = B.wgt[u]; if (w.ratio > 0.97) put('wgt', u, w.ratio > 1 ? 3 : 2, w.ratio * 100, pc(w.ratio), 'Predicted ' + F.num(w.pred, 0) + ' t, not to exceed ' + F.num(w.nte, 0) + ' t.'); }
    for (const [u, q] of byU(eq.filter((x) => x[2].odd), (x) => x[1].u)) put('odd', u, 2, q.length, many(q.length, 'item'), 'Installation is booked, the order is not delivered. Check both records.', q.map(([tag, r, i]) => ({ n: r.n, tag, v: pc(i.q, 0), s: tag + ', order ' + i.p.po + ', delivery ' + day(i.p.delFc || i.p.delBl) })));
    const O = Object.keys(FIND); L.sort((a, b) => b.sev - a.sev || O.indexOf(a.ty) - O.indexOf(b.ty) || b.d - a.d); L.forEach((f, i) => { f.i = i; }); B.fnd = { key, L, wait: !B.full || !nd || !pu }; if (S.fd) soon();
  }
  return k ? B.fnd.L.filter((f) => inUnit(f.u, k)) : B.fnd.L;
}
const soon = () => setTimeout(() => { if (K && S.site) paint(); }, 0);
/** waits until the findings hold everything: the punch list and the weld records are read on the first call */
export async function complete(ms = 20000) { const B = K.B, t = Date.now(); while (K && K.B === B && (findings(''), B.fnd.wait) && Date.now() - t < ms) await new Promise((f) => setTimeout(f, 40)); }
/** findings by kind: the kind with the most at the highest level first */
export const kinds = (L) => byU(L, (f) => f.ty).map(([ty, q]) => ({ ty, q, sev: q[0].sev, n: q.filter((f) => f.sev === q[0].sev).length })).sort((a, b) => b.sev - a.sev || b.n - a.n);
export const count = (L) => [3, 2, 1].map((s) => L.filter((f) => f.sev === s).length);
/** figure of the name tag of a place: how many findings, in the colour of the highest one; while one kind is open its figure */
export function tagOf(u) {
  if (today() !== K.B.D0 || S.plan || !(u.length < 4 || own(u))) return null; const L = findings(u), q = S.fd ? L.filter((f) => f.ty === S.fd) : L; if (S.fd) return q.length ? { t: q.length > 1 ? many(q.length, FIND[S.fd][2]) : q[0].v, c: LEVEL[q[0].sev][1], d: q[0].sev * 1e4 + q[0].d } : null;
  return { t: L.length ? F.int(L.length) + ' open' : 'None open', c: L.length ? LEVEL[L[0].sev][1] : 'sv-0', d: L.length ? L[0].sev * 1e4 + L.length : 0 };
}
/** colour key while a kind of finding is open: title, levels, how many places */
export const keyOf = () => { const L = findings().filter((f) => f.ty === S.fd), n = {}; for (const s in LEVEL) n[LEVEL[s][1]] = L.filter((f) => f.sev === +s).length; return ['', FIND[S.fd][0], [3, 2, 1].filter((s) => n[LEVEL[s][1]]).map((s) => [LEVEL[s][1], LEVEL[s][0]]).concat([['cs-0', 'Not concerned']]), n]; };
/** line under the pointer: where the thing is and how far */
export function hintOf(l, o) {
  const B = K.B, u = l ? l.u : o.u, it = l ? l.item : o, D = today(), b = it && B.block[it.yb || it.block]; if (b) return (it.yb ? 'In the storage, ' + pc(b.pct, 0) + ' done' + (b.stageName ? ', last step ' + b.stageName : '') : stands(b, D, S.plan) ? 'Erected' : 'Not erected');
  if (it && it.tag && B.d.tag[it.tag]) { const r = item(it.tag); if (r.s) return STATE[r.s][0] + (r.s === 'in' ? ', ' + pc(r.q, 0) + ' done' : ''); }
  const w = ashore(u), f = B.lift[u], m = B.unit(u), s = m && m.c ? share([m], D, S.plan) : null; return [w && f ? (begun(u) ? 'On the quay, lift-in ' : 'Lift-in ') + F.date(f.plan || f.bl) : f ? 'On board' : '', s == null ? '' : pc(s) + ' built'].filter(Boolean).join(' · ');
}
/** the open kind of finding on the model: colour of an object that belongs to it, '' = none of it, null = no kind is open */
export function spotted(o) {
  if (!S.fd || !S.site || !o.u) return null; const B = K.B, m = S.fdm && S.fdm.ty === S.fd && S.fdm.L === (B.fnd || {}).L ? S.fdm : (S.fdm = { ty: S.fd, L: (B.fnd || {}).L, u: new Map(), t: new Map() }); if (!m.done) { m.done = 1; for (const f of findings()) if (f.ty === S.fd) { if (f.w && !m.u.has(f.u)) m.u.set(f.u, f); for (const i of f.I) m.t.set(i.tag || i.bk, f); } }
  const own = m.t.get(o.tag) || m.t.get(o.yb); if (own) return LEVEL[own.sev][1]; const f = m.u.get(o.u); return f && o.yd !== 'c' ? LEVEL[f.sev][1] : '';
}

/* ---------------- on, off ---------------- */
/** the date of the model, for the switch above it */
export const stamp = () => F.date(K.B.iso(today()));
export function turn(on, quiet) {
  rule(false); S.hit = S.pn = null;
  if (S.site === on) return; S.site = on; S.real = false; S.fd = ''; S.pick = ''; if (on) { S.side = 'site'; if (S.u) S.tab = 'site'; } else { if (S.side === 'site') S.side = 'areas'; if (S.tab === 'site') S.tab = 'prog'; if (S.mode === 'model' && (S.T != null || S.plan)) clock(null, false, true); }
  if (S.o && S.o.yd) S.o = null; paint(); if (!quiet) { const at = S.x ? S.x.at && S.x.at.k : S.u; if (at) flyTo(at, S.o && (S.o.k === 'eq' || S.o.it) ? S.o : null); else if (S.place === 'vessel') view(/^(iso|side|top|bow|aft)$/.test(S.view) ? S.view : front()); } labels(); legend(); info(); url(); state();
}

/* ---------------- panel ---------------- */
const lvl = (s) => '<i class="m3-lvl" style="--c:var(--' + LEVEL[s][1] + ',var(--neutral))">' + LEVEL[s][0] + '</i>', frac = (r) => (r.sh != null ? pc(r.sh) : F.int(r.a) + ' of ' + F.int(r.b)), rag = (r) => (r.p == null ? '' : r.sh != null ? R.prog(r.sh, r.p) : r.a >= r.p ? 'ok' : r.a >= r.p * 0.9 ? 'warn' : 'crit');
const segs = (q) => { const n = sumOf(q, (s) => s[1]) || 1; return '<i class="m3-sg" aria-hidden="true">' + q.filter((s) => s[1]).map((s) => '<i style="--w:' + (s[1] / n).toFixed(4) + ';--c:var(--' + STATE[s[0]][1] + ',var(--neutral))"></i>').join('') + '</i>'; }, key = (q) => '<span class="m3-sk">' + q.map((s) => '<span><i style="--c:var(--' + STATE[s[0]][1] + ',var(--neutral))"></i>' + STATE[s[0]][0] + ' <b>' + F.int(s[1]) + '</b></span>').join('') + '</span>';
const meter = (r) => (r.seg ? segs(r.seg) : bar(r.sh != null ? r.sh : r.a / r.b, r.p == null ? null : r.sh != null ? r.p : r.p / r.b, rag(r)));
const place = (r, k) => '<button type="button" class="m3-row m3-row--s" data-' + (r.tag ? 'i="' + esc(r.tag) : r.bk ? 'yb="' + esc(r.bk) : 'u="' + esc(r.u)) + '">' + '<span class="m3-row__c">' + (r.tag ? '' : esc(r.bk || r.u)) + '</span>' + '<span class="m3-row__n">' + esc(r.n) + '</span><span class="m3-row__v"' + (r.r ? ' data-rag="' + r.r + '"' : '') + '>' + (r.v != null ? r.v : frac(r)) + '</span>' + (k ? k(r) : '') + '</button>';
function rowOf(r, k) {
  const on = S.sr === r.id, more = (r.U && r.U.length > 1) || (r.I && r.I.length), t = '<span>' + esc(r.n) + '</span><b' + (rag(r) ? ' data-rag="' + rag(r) + '"' : '') + '>' + frac(r) + '</b>' + meter(r) + (r.seg ? key(r.seg) : '') + '<small>' + esc((r.p != null ? 'Plan ' + (r.sh != null ? pc(r.p) : F.int(r.p)) : '') + (r.s ? (r.p != null ? '. ' : '') + r.s : '')) + '</small>'; let h = '';
  if (on && r.seg && k && k.length > 3) h = Object.keys(STATE).map((s) => { const q = r.I.filter((i) => i.st === s); return q.length ? '<p class="m3-st__t">' + STATE[s][0] + '</p>' + q.map((i) => place(Object.assign({}, i, { v: i.st === 'in' ? i.s.replace(/^.*, (\S+) done$/, '$1') : '' }), (r) => '<small>' + esc(r.tag) + '</small>')).join('') : ''; }).join('');
  else if (on) h = (r.U && r.U.length > 1 ? r.U.map((q) => place(q, meter)).join('') : '') + (r.I && r.I.length && !r.seg && (!r.U || r.I.length <= 30) ? (r.U && r.U.length > 1 ? '<p class="m3-st__t">Not erected</p>' : '') + r.I.map((i) => place(i, () => '<small>' + esc(i.s) + '</small>')).join('') : '');
  return '<div class="m3-st"' + (on ? ' data-on' : '') + '>' + (more ? '<button type="button" class="m3-st__h" data-sr="' + esc(r.id) + '" aria-expanded="' + on + '">' + t + '</button>' : '<div class="m3-st__h">' + t + '</div>') + (h ? '<div class="m3-st__b">' + h + '</div>' : '') + '</div>';
}
/** one finding with its details: the sentence, the single things, who follows it up */
const card = (f) => '<div class="m3-fc"><p>' + esc(f.s) + '</p>' + (f.I.length ? f.I.slice(0, 12).map((i) => place(Object.assign({ u: f.u }, i), () => '<small>' + esc(i.s) + '</small>')).join('') + (f.I.length > 12 ? '<p>' + F.int(f.I.length - 12) + ' more in the Excel list.</p>' : '') : '') + '<p class="m3-fc__w">Follow-up: ' + FIND[f.ty][1] + '</p></div>';
/** findings by kind (the whole site), or one by one (an area) */
function found(k) {
  const all = findings(k), n = count(all), L = all.filter((f) => !S.fs || f.sev === S.fs), B = K.B, area = k && k.length > 3; if (B.fnd.wait && !all.length) return '<p class="m3-none">Reading the project tables…</p>';
  const cells = '<div class="m3-ph m3-ph--4" role="group" aria-label="Level">' + [[0, all.length, 'All'], ...[3, 2, 1].map((s, i) => [s, n[i], LEVEL[s][0]])].map(([s, v, t]) => '<button type="button" data-fs="' + s + '" aria-pressed="' + ((S.fs || 0) === s) + '"' + (v || !s ? '' : ' disabled') + '><b>' + (s ? '<i class="m3-dot" style="--c:var(--' + LEVEL[s][1] + ',var(--neutral))"></i>' : '') + F.int(v) + '</b><span>' + t + '</span></button>').join('') + '</div>';
  if (!all.length) return '<p class="m3-none">Nothing to follow up here at the data date.</p>';
  const body = area ? L.map((f) => { const on = S.fd === f.ty; return '<div class="m3-fd"' + (on ? ' data-on' : '') + '><button type="button" data-fd="' + f.ty + '" aria-expanded="' + on + '">' + lvl(f.sev) + '<b>' + FIND[f.ty][0] + '</b><span>' + esc(f.v) + '</span></button>' + (on ? card(f) : '') + '</div>'; }).join('')
    : kinds(L).map(({ ty, q, sev }) => { const on = S.fd === ty; return '<div class="m3-fd"' + (on ? ' data-on' : '') + '><button type="button" data-fd="' + ty + '" aria-expanded="' + on + '">' + lvl(sev) + '<b>' + FIND[ty][0] + '</b><span>' + F.int(q.length) + '</span><small>' + many(q.length, FIND[ty][2]) + ', most: ' + esc((B.U[q[0].u] || {}).name || q[0].u) + ' ' + esc(q[0].v) + '</small></button>' + (on ? '<div class="m3-fc"><p class="m3-fc__w">Follow-up: ' + FIND[ty][1] + '. Marked on the model.</p>' + q.map((f) => '<button type="button" class="m3-row m3-row--s" data-fu="' + f.i + '"><span class="m3-row__c">' + esc(f.u) + '</span><span class="m3-row__n">' + esc((B.U[f.u] || {}).name || f.u) + '</span><span class="m3-row__v">' + esc(f.v) + '</span><small><i class="m3-dot" style="--c:var(--' + LEVEL[f.sev][1] + ',var(--neutral))"></i>' + esc(f.s) + '</small></button>').join('') + '</div>' : '') + '</div>'; }).join('');
  return cells + body + '<p class="m3-st__n">High: more than 30 days late, 10 points behind plan, or a limit exceeded. Medium: 15 to 30 days, 5 to 10 points, or close to a limit. Low: up to 14 days.</p>';
}
/** what the panel shows for the whole site or an area */
export function siteTab(k) {
  const B = K.B, at = today() === B.D0 && !S.plan, L = status(k), w = k && k.length > 3 && ashore(k), l = k && B.lift[k], pos = !k || k.length < 4 || !l ? '' : '<p class="m3-sp"><b>' + (w ? (begun(k) ? 'On the quay' : 'Not started') : 'On board') + '</b>' + (w ? 'Lift-in planned for ' + F.date(l.plan || l.bl) : 'Lifted in ' + F.date(l.act || l.plan)) + (playable(k) ? '<button type="button" class="m3-link" data-an="lift" data-v="' + esc(k) + '">Play the lift</button>' : '') + '</p>';
  const nf = at ? findings(k).length : 0;
  return pos + '<p class="m3-grp__t m3-grp__t--go">Status, ' + stamp() + (S.plan ? ', baseline' : '') + (nf ? '<button type="button" class="m3-link" data-sj>' + many(nf, 'finding') + '</button>' : '') + '</p>' + (L.length ? L.map((r) => rowOf(r, k)).join('') : '<p class="m3-none">No work on site in this contract scope.</p>') + (B.full ? '' : '<p class="m3-none">Reading the project tables…</p>')
    + '<p class="m3-grp__t">Findings</p>' + (at ? found(k) : '<p class="m3-none">Findings belong to the data date. <button type="button" class="m3-link" data-sn>Back to ' + F.date(B.dd) + '</button></p>');
}
export const siteFoot = () => '<div class="m3-ft"><button type="button" class="ui-btn ui-btn--sm ui-btn--primary" data-sb="pdf">' + ic('reports', 'sm') + 'Detailed report</button><button type="button" class="ui-btn ui-btn--sm" data-sb="xls">' + ic('table', 'sm') + 'Excel</button></div>';
/** the workbook: status, findings, state of the equipment */
export function sheets(k) {
  const B = K.B, c = (l, q, t, w) => ({ l, k: q, t, w }), name = (u) => (B.U[u] || {}).name || u, D = F.date(K.B.iso(today())), st = status(k), eq = (st.find((r) => r.id === 'eq') || {}).I || [], fd = [].concat(...findings(k).map((f) => (f.I.length ? f.I : [{}]).map((i) => ({ f, i }))));
  B.X.book('ADH_Site_condition_' + (k || B.scope) + '_' + B.iso(today()), [
    { name: 'Status', title: 'Site condition at ' + D, rows: [].concat(...st.map((r) => [r].concat((r.U || []).map((u) => Object.assign({ par: r.n }, u))))), cols: [c('Figure', (r) => r.par || r.n, '', 34), c('Area', (r) => (r.par ? r.u : ''), '', 14), c('Name', (r) => (r.par ? r.n : 'Total'), '', 34), c('Done', (r) => (r.sh != null ? '' : r.a), 'int', 10), c('Of', (r) => (r.sh != null ? '' : r.b), 'int', 10), c('Planned by this date', (r) => (r.sh != null || r.p == null ? '' : r.p), 'int', 18), c('Built', (r) => (r.sh != null ? r.sh : r.a / r.b), 'pct', 10), c('Plan', (r) => (r.p == null ? '' : r.sh != null ? r.p : r.p / r.b), 'pct', 10), c('Remark', (r) => (r.par ? '' : r.s || ''), '', 50)] },
    { name: 'Findings', title: 'Findings at ' + F.date(B.dd), rows: fd, cols: [c('Level', (r) => LEVEL[r.f.sev][0], '', 10), c('Finding', (r) => FIND[r.f.ty][0], '', 34), c('Area', (r) => r.f.u, '', 14), c('Name', (r) => name(r.f.u), '', 30), c('Figure', (r) => r.f.v, '', 12), c('What was found', (r) => r.f.s, '', 60), c('Item', (r) => r.i.tag || r.i.bk || '', '', 20), c('Item name', (r) => r.i.n || '', '', 34), c('Item figure', (r) => r.i.v || '', '', 12), c('Item detail', (r) => r.i.s || '', '', 46), c('Follow-up', (r) => FIND[r.f.ty][1], '', 20)] },
    eq.length && { name: 'Equipment', title: 'State of the equipment at ' + D, rows: eq, cols: [c('Tag', 'tag', '', 20), c('Name', 'n', '', 36), c('Area', 'u', '', 14), c('Area name', (r) => name(r.u), '', 30), c('State', (r) => STATE[r.st][0], '', 22), c('Detail', (r) => r.s.replace(/^[^,]*,? ?/, ''), '', 30)] },
  ].filter(Boolean), 'Site condition, ' + (B.scope === 'ALL' ? 'all contracts' : B.scope));
}

/* ---------------- spoken ---------------- */
const SAY = {
  lift: (f) => T(tx`Its lift-in moves to ${date(K.B.lift[f.u].plan)}, ${days(f.d)} after the baseline.`, tx`Pengangkatannya mundur ke ${date(K.B.lift[f.u].plan)}, ${days(f.d)} setelah baseline.`), blk: (f) => T(tx`${num(f.I.length)} hull ${f.I.length === 1 ? "block isn't" : "blocks aren't"} erected yet.`, tx`${num(f.I.length)} blok lambung belum terpasang.`),
  ord: (f) => T(tx`${f.s.split(':')[0]} arrives ${days(f.d)} after the date it is needed.`, tx`${f.s.split(':')[0]} datang ${days(f.d)} setelah tanggal kebutuhan.`), wait: (f) => T(tx`${num(f.I.length)} delivered ${f.I.length === 1 ? 'item waits' : 'items wait'} for installation, the first since ${days(f.d)}.`, tx`${num(f.I.length)} item sudah datang tetapi belum dipasang, yang paling lama ${days(f.d)}.`),
  gap: (f) => T(tx`Construction is ${num(f.d, 1)} points behind plan.`, tx`Konstruksi tertinggal ${num(f.d, 1)} poin dari rencana.`), mar: (f) => T(tx`${num(f.I.length)} marine ${f.I.length === 1 ? 'item is' : 'items are'} behind the baseline, up to ${days(f.d)}.`, tx`${num(f.I.length)} pekerjaan marine tertinggal dari baseline, sampai ${days(f.d)}.`),
  drl: (f) => T(tx`Drilling is ${num(f.d, 1)} points behind plan.`, tx`Pengeboran tertinggal ${num(f.d, 1)} poin dari rencana.`),
  ndt: (f) => T(tx`${pct(f.d / 100)} of the welds were rejected in the last 4 weeks, the target is 2%.`, tx`${pct(f.d / 100)} hasil las ditolak dalam 4 minggu terakhir, targetnya 2%.`), pun: (f) => T(tx`${num(f.d)} punch ${f.d === 1 ? 'item is' : 'items are'} past the target date.`, tx`${num(f.d)} punch item sudah lewat tanggal target.`),
  wgt: (f) => T(tx`The predicted weight is at ${pct(f.d / 100)} of its limit.`, tx`Perkiraan beratnya ${pct(f.d / 100)} dari batas.`), odd: (f) => T(tx`Installation is booked for ${num(f.I.length)} ${f.I.length === 1 ? 'item' : 'items'} that ${f.I.length === 1 ? 'is' : 'are'} not delivered. One of the two records needs a check.`, tx`Instalasi sudah tercatat untuk ${num(f.I.length)} item yang belum terkirim. Salah satu catatannya perlu dicek.`),
};
/** the site condition in words: whole site, or one area. true = a table is still loading */
export function tell(add, q) {
  const B = K.B, D = B.D0, st = status(q.k, D, false), one = (id) => st.find((r) => r.id === id), L = findings(q.k), n = count(L), at = date(B.dd), bl = one('blk'), mo = one('mod'), eq = one('eq'), all = one('all'), area = q.k && q.k.length > 3, u = q.k && B.unit(q.k);
  if (area) {
    const l = B.lift[q.k], up = l && B.lifted(q.k, D, false), on = l && begun(q.k, D, false); if (l) add('s0', two(up ? T(tx`${nm(u)} is on board since ${date(l.act || l.plan)}.`, tx`${nm(u)} sudah di atas kapal sejak ${date(l.act || l.plan)}.`) : on ? T(tx`${nm(u)} stands on the quay. Its lift-in is planned for ${date(l.plan || l.bl)}.`, tx`${nm(u)} masih di dermaga. Pengangkatannya direncanakan ${date(l.plan || l.bl)}.`) : T(tx`The construction of ${nm(u)} has not started yet. Its lift-in is planned for ${date(l.plan || l.bl)}.`, tx`Konstruksi ${nm(u)} belum dimulai. Pengangkatannya direncanakan ${date(l.plan || l.bl)}.`), up || !on ? 0 : T(tx`${nm(u)} is still on the quay. It goes up on ${date(l.plan || l.bl)}.`, tx`${nm(u)} masih di dermaga, rencananya diangkat ${date(l.plan || l.bl)}.`)), { n: T('Position', 'Posisi'), v: up ? T('On board', 'Di atas kapal') : on ? T('On the quay', 'Di dermaga') : T('Not started', 'Belum dimulai'), r: up ? 'ok' : R.delay(l.slip) });
    if (all) add('s1', two(T(tx`${l ? 'It' : nm(u)} is ${pct(all.sh)} built, against a plan of ${pct(all.p)}.`, tx`${l ? 'Modul ini' : nm(u)} sudah terbangun ${pct(all.sh)}, rencana ${pct(all.p)}.`), 0), { n: T('Built on site', 'Terbangun di lapangan'), v: pct(all.sh).c, t: T('plan ', 'rencana ') + pct(all.p).c, r: R.prog(all.sh, all.p), a: all.sh, p: all.p });
  } else {
    if (bl && mo) add('s1', two(T(tx`On site at ${at}, ${num(bl.a)} of ${num(bl.b)} hull blocks are erected and ${num(mo.a)} of ${num(mo.b)} modules are lifted in.`, tx`Di lapangan per ${at}, ${num(bl.a)} dari ${num(bl.b)} blok lambung sudah terpasang dan ${num(mo.a)} dari ${num(mo.b)} modul sudah diangkat ke kapal.`), T(tx`This is the site as it stands on ${at}. ${num(bl.a)} of ${num(bl.b)} hull blocks are up, and ${num(mo.a)} of ${num(mo.b)} modules are on board.${mo.a === mo.b ? '' : mo.quay === mo.b - mo.a ? tx` The others are still on the quay.` : tx` The others are not lifted in yet.`}`, tx`Ini kondisi lapangan per ${at}. ${num(bl.a)} dari ${num(bl.b)} blok lambung sudah terpasang, dan ${num(mo.a)} dari ${num(mo.b)} modul sudah di atas kapal.${mo.a === mo.b ? '' : mo.quay === mo.b - mo.a ? tx` Sisanya masih di dermaga.` : tx` Sisanya belum diangkat.`}`)), { n: T('Modules lifted in', 'Modul terangkat'), v: num(mo.a).c + T(' of ', ' dari ') + num(mo.b).c, t: T('blocks ', 'blok ') + num(bl.a).c + '/' + num(bl.b).c, r: mo.a < mo.p ? 'crit' : 'ok' });
    if (all) add('s2', two(T(tx`${pct(all.sh)} of the work on site is done. The plan was ${pct(all.p)}.`, tx`${pct(all.sh)} pekerjaan lapangan sudah selesai. Rencananya ${pct(all.p)}.`), 0), { n: T('Built on site', 'Terbangun di lapangan'), v: pct(all.sh).c, t: T('plan ', 'rencana ') + pct(all.p).c, r: R.prog(all.sh, all.p), a: all.sh, p: all.p });
  }
  if (eq) { const s = Object.fromEntries(eq.seg), is = (n) => (n === 1 ? 'is' : 'are'); add('s3', two(T(tx`Of ${num(eq.b)} equipment ${eq.b === 1 ? 'item' : 'items'}, ${num(s.on)} ${is(s.on)} installed, ${num(s.in)} ${is(s.in)} being installed, ${num(s.lay)} ${is(s.lay)} on site and not started, and ${num(s.no)} ${is(s.no)} not delivered.`, tx`Dari ${num(eq.b)} equipment, ${num(s.on)} sudah terpasang, ${num(s.in)} sedang dipasang, ${num(s.lay)} sudah di lokasi tetapi belum dimulai, dan ${num(s.no)} belum terkirim.`), T(tx`For equipment, ${num(s.on)} of ${num(eq.b)} ${is(s.on)} installed and ${num(s.in)} ${is(s.in)} in progress.${s.lay ? tx` ${num(s.lay)} ${s.lay === 1 ? 'has arrived and waits' : 'have arrived and wait'} in the laydown area.` : ''}`, tx`Untuk equipment, ${num(s.on)} dari ${num(eq.b)} sudah terpasang dan ${num(s.in)} sedang dikerjakan.${s.lay ? tx` Ada ${num(s.lay)} yang sudah datang tapi masih menunggu di area laydown.` : ''}`)), { n: 'Equipment', v: num(s.on).c + T(' of ', ' dari ') + num(eq.b).c, t: num(s.in).c + T(' in work', ' dikerjakan'), r: '' }); }
  if (!L.length) { if (!B.fnd.wait) add('s4', T(tx`There is nothing to follow up here at the moment.`, tx`Saat ini tidak ada temuan di sini.`), { n: T('Findings', 'Temuan'), v: '0', r: 'ok' }); return B.fnd.wait; }
  add('s4', two(T(tx`There ${L.length === 1 ? 'is' : 'are'} ${num(L.length)} ${L.length === 1 ? 'finding' : 'findings'}: ${num(n[0])} high, ${num(n[1])} medium and ${num(n[2])} low.`, tx`Ada ${num(L.length)} temuan: ${num(n[0])} tinggi, ${num(n[1])} sedang, dan ${num(n[2])} rendah.`), T(L.length === 1 ? tx`We have one finding here.` : tx`We have ${num(L.length)} findings here, ${n[0] ? tx`and ${num(n[0])} of them ${n[0] === 1 ? 'is' : 'are'} high` : 'none of them high'}.`, L.length === 1 ? tx`Ada satu temuan di sini.` : tx`Ada ${num(L.length)} temuan di sini, ${n[0] ? tx`${num(n[0])} di antaranya tinggi` : 'tidak ada yang tinggi'}.`)), { n: T('Findings', 'Temuan'), v: num(L.length).c, t: num(n[0]).c + T(' high', ' tinggi'), r: n[0] ? 'crit' : n[1] ? 'warn' : 'ok' });
  if (area) kinds(L).slice(0, 3).forEach(({ q: [f] }, i) => add('s5' + i, SAY[f.ty](f), { n: FIND[f.ty][0], v: f.v, r: f.sev > 2 ? 'crit' : 'warn' }));
  else { const f = L.find((x) => x.ty === 'lift'), o = L.filter((x) => x.ty === 'ord'); if (f) add('s5', two(T(tx`The lift that slips most is ${nm(B.unit(f.u))}, now planned for ${date(B.lift[f.u].plan)}, ${days(f.d)} after the baseline.`, tx`Pengangkatan yang paling mundur adalah ${nm(B.unit(f.u))}, sekarang ${date(B.lift[f.u].plan)}, ${days(f.d)} setelah baseline.`), 0), { n: T('Longest lift delay', 'Pengangkatan paling mundur'), v: plus(f.d), t: f.u, r: 'crit' }); if (o.length) add('s6', two(T(tx`${num(o.length)} ${o.length === 1 ? 'order arrives' : 'orders arrive'} after the need date, by up to ${days(o[0].d)}.`, tx`${num(o.length)} order datang setelah tanggal kebutuhan, paling lama ${days(o[0].d)}.`), 0), { n: T('Late orders', 'Order terlambat'), v: num(o.length).c, t: plus(o[0].d), r: 'crit' }); }
  return B.fnd.wait;
}

/* ---------------- clicks ---------------- */
/** true = it was one of the buttons of this panel */
export function onSite(d) {
  if (d.sj != null) { const f = $('.m3-panel [data-fs]', K.root); reveal(f, 44); if (f) f.focus({ preventScroll: true }); return true; }
  if (d.sr != null) { S.sr = S.sr === d.sr ? '' : d.sr; info(); refocus('[data-sr="' + d.sr + '"]'); reveal($('.m3-st[data-on]', K.root)); return true; }
  if (d.fs != null) { S.fs = +d.fs || 0; info(); return refocus('[data-fs="' + d.fs + '"]'); }
  if (d.fd != null) { S.fd = S.fd === d.fd ? '' : d.fd; S.pick = ''; show(); refocus('[data-fd="' + d.fd + '"]'); reveal($('.m3-fd[data-on]', K.root)); return true; }
  if (d.fu != null) { const f = K.B.fnd.L[+d.fu], i = f.I.length === 1 ? f.I[0] : {}; go(f.u, i, f.ty); return true; }
  if (d.yb != null) { go((K.B.block[d.yb] || {}).zone, { bk: d.yb }); return true; }
  if (d.sn != null) { clock(null, false); state(); return true; } if (d.sb === 'xls') { sheets(S.u); return true; } if (d.sb === 'pdf') { printing(S.u); return true; } return false;
}
/** the open kind on the model: colours, tags, key; where nothing of it can be seen the camera goes to it */
function show() {
  paint(); if (S.fd && !S.u) { const L = findings().filter((f) => f.ty === S.fd).map((f) => where(f.u)), p = S.place; if (L.length && !L.includes(p)) view(L.includes('vessel') ? 'iso' : L[0]); } info(); labels(); legend();
}
/** scrolls the panel, never the page around it: an opened part comes into view with its heading; top = it goes up to that distance from the edge */
function reveal(e, top) {
  let l = e && e.parentElement; while (l && l !== K.root && !(l.scrollHeight > l.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(l).overflowY))) l = l.parentElement; if (!l || l === K.root) return;
  const a = e.getBoundingClientRect(), b = l.getBoundingClientRect(), up = a.top - b.top - (top || 0); l.scrollTop += top || up < 0 ? up : Math.max(0, Math.min(up, a.bottom - b.bottom + 8));
}
const refocus = (q) => { const b = $(q, K.root); if (b) { b.focus({ preventScroll: true }); reveal(b); } return true; };
/** to the place of a finding; its kind stays open there */
function go(u, i, ty) { if (!u) return; select(u, i.bk ? blockOf(i.bk) : null, 'data', i.bk || '', i.tag || ''); S.tab = 'site'; if (ty) S.fd = ty; show(); }
