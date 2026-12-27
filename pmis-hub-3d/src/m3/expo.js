/* Exposure: one click shows what is late. The model keeps its colours only where open work is forecast after its baseline; the panel lists it, longest delay first, as sections,
   areas, blocks and equipment; a round flies to the largest ones and a frame closes around each of them. Three more views share the panel: what changed (change.js), what helps (recover.js),
   what was agreed (todo.js). The weekly review (review.js) leads through all of them, and the report puts them on one page (paper.js).
   Each row says which phase of the work holds it (cause.js); the phase filter lists and colours only what is late in one phase, with the days of that phase.
   Days are forecast date minus baseline date, the same figures as in the records: finish of a section or area, lift-in of a module, erection of a block, installation or delivery of an item. */
import { S, K, F, C, R, $, $$, esc, ic, pc, dy, small, calm, inUnit, select, view, front, paint, labels, legend, info, state, tint, clock, curve, url, hearBtn, cut, pads, where, moved, blockOf, PS } from './page.js';
import { record, block as facts } from './contents.js';
import { leave } from './inside.js';
import { areas, sections, main, exec, order, driver, position, nm, T, tx, num, days, date, money, plus, two, shift, tagged, alt, list, cap } from './brief.js';
import { play, stop, rest, quietly } from './say.js';
import * as rec from './recover.js';
import * as chg from './change.js';
import * as act from './todo.js';
import { printing } from './book.js';
import { rule } from './measure.js';
import { LIM, PHASE, chip, phases, sev, why } from './cause.js';

/** the views of the panel; each of them brings its own colours, tags, lists and words */
const VIEWS = { late: 'Late now', chg: 'Changes', rec: 'Recovery', act: 'Decisions' }, MORE = { rec, chg, act }, more = () => MORE[S.x.v];
/** address and question names of the views */
export const SHOW = { exposure: 'late', changes: 'chg', recovery: 'rec', decisions: 'act' }, shown = () => Object.keys(SHOW).find((k) => SHOW[k] === S.x.v);

export const KIND = { sec: 'Sections', area: 'Areas', blk: 'Blocks', item: 'Equipment' };
/** delay class of a number of days, the same steps as the colour mode Delay */
const step = sev, sumOf = (L, f) => L.reduce((s, r) => s + (f(r) || 0), 0);

/* ---------------- what is late ---------------- */
/** the four lists, worst first, once per data set. A row: id, k place in the model, n name, d days, c colour, fc and bl forecast and baseline date, tf float; tag, bk or ids = what is spotted in that place */
export function late() {
  const B = K.B; if (B.late && B.late.full === B.full) return B.late; const Q = (B.late = { full: B.full, all: {}, by: {}, ph: {} }), D = (a, b) => (a && b ? C.days(a, b) : 0), U = areas(), P = new Map(), I = [];
  const unit = (u, n) => { const x = B.k(u), l = B.lift[u.k]; return { id: u.k, k: u.k, n, d: x.open ? x.delay || 0 : 0, fc: x.fc, bl: x.bl, tf: x.tf, w: u.b, x, l: l && !l.act && l.slip > 0 ? l : null }; };
  const mods = U.filter((u) => B.lift[u.k] && !B.lift[u.k].act), blk = (B.d.blkL || []).filter((b) => K.has[b.area_code] && B.block[b.block_no]).map((b) => [b, B.block[b.block_no]]), open = blk.filter((b) => !b[1].erected);
  for (const t of B.full ? B.d.tagL || [] : []) {
    const r = record(t.tag_no), i = B.inst[r.tag], own = (B.tag[r.tag] || []).filter((a) => /^[CIH]$/.test(a.ph)), last = own.filter((a) => !a.done).sort((a, b) => (b.ef || 0) - (a.ef || 0))[0], p = B.po[t.po_no], q = p && !p.delivered ? p : null, slip = q ? Math.max(0, q.slip || 0) : 0, need = q && q.float < 0 ? -q.float : 0; if (!K.has[r.u]) continue;
    const ef = Math.max(0, ...own.map((a) => a.ef || a.f0 || 0)), f0 = Math.max(0, ...own.map((a) => a.f0 || 0)), done = i ? i.done : own.length && own.every((a) => a.done), ins = done ? 0 : i ? D(i.fcF, i.blF) : f0 ? ef - f0 : 0, tf = own.filter((a) => !a.done && a.tf != null).map((a) => a.tf), d = ins > 0 ? ins : slip || need;
    if (r.c !== 'eq') { if (slip || need) { const o = P.get(p.po) || P.set(p.po, { id: p.po, k: r.u, n: p.title || p.po, d: slip || need, tf: q.float, fc: p.delFc, bl: p.delBl, p, z: 'p', tags: new Set() }).get(p.po); o.tags.add(r.tag); } continue; }          // valves and instruments: one row per order
    if (d > 0) I.push({ id: r.tag, tag: r.tag, k: r.u, n: r.n, d, ins: ins > 0, fc: ins > 0 ? (i ? i.fcF : B.iso(ef)) : p.delFc, bl: ins > 0 ? (i ? i.blF : B.iso(f0)) : p.delBl, tf: tf.length ? Math.min(...tf) : q ? q.float : null, w: C.n(t.dry_weight_t), p, open: !!q, z: q && (slip || need) ? 'p' : i || (last && last.ph !== 'C') ? 'i' : 'c' });
  }
  const hold = (k) => { const h = why(k).h; return h ? h.k : ''; }; Q.sec = sections().map((f) => unit(B.F[f], B.fname(f))); Q.area = U.map((u) => unit(u, u.name)); Q.sec.concat(Q.area).forEach((r) => { r.z = hold(r.k); }); Q.unit = { sec: Q.sec, area: Q.area }; Q.all = { sec: Q.sec.length, area: Q.area.length };
  Q.blk = mods.map((u) => { const l = B.lift[u.k]; return { id: u.k, k: u.k, n: u.name, d: l.slip || 0, fc: l.plan, bl: l.bl, tf: B.k(u).tf, l, z: hold(u.k) || 'i' }; }).concat(open.map(([b, q]) => ({ id: b.block_no, bk: b.block_no, k: b.area_code, n: [q.type, B.U[b.area_code].name].filter(Boolean).join(', '), d: D(q.fcEr, q.blEr), fc: q.fcEr, bl: q.blEr, tf: null, w: q.t, q, z: /^[ep]$/.test(hold(b.area_code)) ? hold(b.area_code) : 'c' })));
  Q.item = I.concat([...P.values()]);
  rank(Q);
  const a = S.x && S.x.v === 'late' && S.x.at; if (a && !a.ids) S.x.at = Q.by[a.kind].get(a.id) || null; return Q;                          // the tables have arrived: the same row with all of its figures
}
/** order, colour and look-up of the four lists */
function rank(Q) {
  for (const k in KIND) {
    const L = (Q[k] = Q[k].filter((r) => r.d > 0).sort((a, b) => b.d - a.d || !!b.open - !!a.open || (a.tf ?? 999) - (b.tf ?? 999) || (b.w || 0) - (a.w || 0) || (a.id < b.id ? -1 : 1))), m = (Q.by[k] = new Map()); L.forEach((r) => { r.kind = k; r.c = step(r.d); (r.tags || [r.id]).forEach((x) => m.has(x) || m.set(x, r)); });
    if (k === 'blk') L.forEach((r) => { if (r.bk && !m.has(r.k) && !K.V.O.some((o) => o.block === r.bk)) m.set(r.k, r); });          // blocks of the living quarters are drawn as one house
  } return Q;
}
/** the same lists for one phase of the work: places with late open work in it, by the days of that phase; blocks and items that wait for it */
export function part(p) {
  const Q = late(), B = K.B; if (Q.ph[p]) return Q.ph[p]; const own = (r) => { const x = why(r.k).L.find((q) => q.k === p); return x && x.x ? Object.assign({}, r, { d: x.d, fc: B.iso(x.fc), bl: B.iso(x.bl), tf: x.tf, z: p, ph: x, l: null }) : null; };
  return (Q.ph[p] = rank({ all: Q.all, by: {}, sec: Q.unit.sec.map(own).filter(Boolean), area: Q.unit.area.map(own).filter(Boolean), blk: Q.blk.filter((r) => r.z === p), item: Q.item.filter((r) => r.z === p) }));
}
/** the lists that are shown now */
const cur = () => (S.x && S.x.ph && S.x.v === 'late' ? part(S.x.ph) : late());
/** row of the open list a drawn object belongs to. In a report (full) the vessel stays whole: green for what is on time, grey for what has nothing late in the phase that is asked for and for the work of other contracts. A part without an area of its own, such as a deck crane, goes with its section, as in the mode Delay */
const PLAIN = { c: 'sv-0' }, AWAY = { c: 'cs-0' }, ours = (u) => K.B.scope === 'ALL' || Object.values(K.B.U).some((q) => q.n && inUnit(q.k, u)), row = (o) => { const k = S.x.k, m = cur().by[k]; return m.get(k === 'sec' ? o.u.slice(0, 3) : k === 'item' ? o.tag : o.block && m.has(o.block) ? o.block : o.u); };
/** nothing at all is late: the model stands there whole, as in a report */
const clean = () => S.x.v === 'late' && !S.x.ph && !late()[S.x.k].length;
export const look = (o) => (more() ? more().look(o) : row(o) || (S.x.full || clean() ? (S.x.ph || !ours(o.u) ? AWAY : late().by.sec.get(o.u) || PLAIN) : undefined));
/** how strong an object is drawn: late work full, all else as a shadow; with one of them in the frame the others step back */
export const weight = (o, r) => { if (more()) return more().weight(o, r); if (S.x.full || clean()) return 1; const a = S.x.at; return !a ? (r ? 1 : 0.1) : r && (r === a || (a.ids && a.ids.has(r.id))) ? 1 : inUnit(o.u, a.k) ? 0.26 : r ? 0.16 : 0.07; };
/** figure and colour of the name tag of a place, or of the item in the frame; d = its weight when there is no room for all tags */
export function tagOf(u, item) {
  if (more()) return more().tagOf(u, item); if (clean()) return { c: 'sv-0', d: 0, t: LIM[0] };
  const k = S.x.k, L = item ? [S.x.at || cur().by.item.get(item.tag)].filter(Boolean) : cur()[k].filter((r) => (k === 'sec' ? r.id : r.k) === u), n = L.length; if (!n) return null;
  return { c: L[0].c, d: L[0].d, t: n > 1 ? n + (k === 'item' ? ' items' : ' blocks') : k === 'item' && !item ? '1 item' : dy(L[0].d) };
}
/** sections that stand as one name tag each: at the area closest to their middle. Late ones replace the tags of their areas, decisions for a whole section stand beside them */
export const heads = (box, an) => (S.x.v === 'act' ? act.whole() : clean() ? late().unit.sec : cur().sec).map((r) => { const b = box(r.k), m = b && areas(r.k).filter((u) => an[u.k]).sort((p, q) => { const d = (u) => Math.hypot(an[u.k][0] - (b[0] + b[3]) / 2, an[u.k][1] - (b[1] + b[4]) / 2); return d(p) - d(q); })[0]; return m && { u: r.k, b, at: m.k, t: cut(r.n, 26) }; }).filter(Boolean);
export const bySec = () => (S.x.v === 'act' ? 'add' : S.x.v === 'late' && S.x.k === 'sec');
export const KEY = () => more() ? more().KEY() : ['Exposure', 'Days behind the baseline, by ' + { sec: 'section', area: 'area', blk: 'block and module', item: 'item' }[S.x.k] + (S.x.ph ? ', ' + PHASE[S.x.ph][0].toLowerCase() : ''), LIM.map((s, i) => ['sv-' + i, s]).slice(clean() ? 0 : 1)];
/** counts of the colour key; the line under the pointer */
export const tally = (n) => { if (more()) more().tally(n); else if (clean()) n['sv-0'] = late().all[S.x.k]; else cur()[S.x.k].forEach((r) => n[r.c]++); };
export const hint = (l, o) => { const q = l ? tagOf(l.u, l.item) : look(o); return more() ? more().hint(q) : q && q.d ? (l ? q.t : dy(q.d)) + ' behind the baseline' : 'Not behind the baseline'; };

/* ---------------- on, off, one of them ---------------- */
/** switches it on, starts the round (run), or switches it off again; v = the view it opens with */
export function expose(run, v) {
  S.w = ''; S.c = null; rule(false);
  if (S.x) return hide(); stop(); if (K.in) leave(true); const r = K.root, e = K.E;
  const was = { mode: S.mode, pick: S.pick, T: S.T, plan: S.plan, iso: S.iso, u: S.u, o: S.o, tag: S.tag, bk: S.bk, tab: S.tab, cam: Object.assign({}, e.goal() || e.cam), view: S.view, place: S.place, panel: r.getAttribute('data-panel') };
  S.iso = false; if (S.T != null || S.plan) clock(null, false, true); S.x = { v: v || 'late', k: 'sec', ph: '', at: null, was }; if (more() && more().load) more().load(); if (!late().sec.length) S.x.k = Object.keys(KIND).find((k) => late()[k].length) || 'sec';
  if (was.panel === 'off') { r.setAttribute('data-panel', 'on'); curve(); } spot(null); tint('expo'); if (run) play(round(), true);
}
/** another view of the panel; what was in the frame stays there when the new view knows it */
export function turnTo(v, quiet) {
  const X = S.x, r = X.at; if (X.v === v) return; if (!quiet) rest(); X.v = v; S.pick = ''; if (v !== 'late') { const m = more(); m.load(); if (r && m.sim() && m.sim().st === 'ok') return after(m === rec ? rec.rowOf(rec.placeOf(r)) : m.rowFor(r)); } after(null);
}
const after = (r) => { spot(r); paint(); labels(); legend(); info(); url(); };
/** the recovery of a place, by hand or by voice: d days, null = a first step */
export async function recover(r, d) { if (!S.x) expose(false, 'rec'); else if (S.x.v !== 'rec') { rest(); S.x.v = 'rec'; S.pick = ''; } const s = await rec.begin(r, d); if (S.x && S.x.v === 'rec') { paint(); labels(); legend(); info(); url(); } return s; }
/** the scene of a stop of a round: its view and what stands in the frame */
export function stage(q) { if (!S.x) return; if (S.x.ph && !q.ph && (!q.r || !q.r.ph)) S.x.ph = ''; if (S.x.v !== (q.v || 'late')) turnTo(q.v || 'late', true); if (!q.v) return spot(q.r, q.r ? q.r.kind : q.x === 'pos' ? 'sec' : ''); if (q.r || (q.r === null && S.x.at)) spot(q.r); }
/** everything as it was before; at = a record that is opened instead */
export function hide(at) {
  const w = S.x.was; stop(); S.x.go = 1; quietly(() => select('')); if (w.T != null || w.plan) clock(w.T, w.plan, true); tint(w.mode, w.pick);
  if (at) return at.k && select(at.k, at.bk ? K.V.O.find((o) => o.block === at.bk) : null, 'data', at.bk || '', at.tag || '');
  if (w.panel === 'off') { K.root.setAttribute('data-panel', 'off'); curve(); } S.iso = w.iso && !!w.u; if (w.u) quietly(() => { select(w.u, w.o, '', w.bk, w.tag); S.tab = w.tab; info(); }); if (w.place !== S.place) view(w.view, 0); S.view = w.view; K.E.go(Object.assign({}, w.cam, { pad: pads() }), calm() ? 0 : 520); state();
}
/** the frame around one row of the lists: the camera flies there; null = all of the list */
export function spot(r, k) {
  const X = S.x, far = more(); if (k) X.k = k; X.at = r || null; X.go = 1; quietly(() => select(r ? r.k : '', (r && r.bk && blockOf(r.bk)) || null, far ? '' : 'data', (r && r.bk) || '', (r && r.tag) || '')); X.go = 0;
  const p = far && r && r.k && where(r.k); if (K.in) return; if (!r) view(front()); else if (p && p !== S.place) view(p === 'vessel' ? 'iso' : p);          // the other views show what one place does to all the others: the camera stays outside
}
/** another list; a sentence of the round changes only the colours */
export function kind(k) { const X = S.x; if (more() || (X.k === k && !X.at)) return; const far = !X.at; X.k = k; S.pick = ''; if (!far) return spot(null); paint(); labels(); legend(); info(); }
/** only what is late in one phase of the work; '' = all of it */
export function phase(p) { const X = S.x, r = X.at, k = X.k; X.ph = p; S.pick = ''; const Q = cur(); if (!Q[k].length) X.k = Object.keys(KIND).find((x) => Q[x].length) || k; after(r && k === X.k ? Q[k].find((q) => q.id === r.id) || null : null); }
/** a click in the scene: on something late it goes into the frame, elsewhere all of the list is shown again */
export function hit(o, tag) { if (more()) { const q = more().hit(o); if ((q && q.id) === (S.x.at && S.x.at.id)) return; rest(); return spot(q); } const r = o && o.u && (tag ? (o.item && S.x.at) || cur()[S.x.k].find((q) => q.id === o.u || q.k === o.u) : row(o)); if (r && r === S.x.at) return; rest(); if (r || S.x.at) spot(r || null); }
/** corners of the frame in the picture, null = nothing in the frame */
export function frame(screen, W, H) {
  const a = S.x && S.x.at; if (!a || !a.k) return null; const ids = a.ids || (a.bk && new Set([a.bk])), L = (K.F && K.F.u === a.k ? K.F.O : []).concat(K.V.O), own = a.tags ? L.filter((o) => a.tags.has(o.tag)) : a.tag ? [S.o || L.find((o) => o.tag === a.tag)] : ids ? L.filter((o) => ids.has(o.block)) : [];
  const O = own.filter(Boolean).length ? own : K.V.O.filter((o) => inUnit(o.u, a.k) && o.k !== 'crn' && !o.gone), b = [1e9, 1e9, -1e9, -1e9]; for (const o of O) { const q0 = o.core && own.length ? o.core : o.box; if (!q0 || q0[0] > 1e8) continue; const q = moved(o, q0); for (let i = 0; i < 8; i++) { const p = screen([q[i & 1 ? 3 : 0], q[i & 2 ? 4 : 1], q[i & 4 ? 5 : 2]]); if (!(p[2] > 0)) continue; b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } }
  const g = 9, x0 = Math.max(8, b[0] - g), y0 = Math.max(8, b[1] - g), x1 = Math.min(W - 8, b[2] + g), y1 = Math.min(H - 8, b[3] + g), l = Math.max(10, Math.min(30, (x1 - x0) * 0.24, (y1 - y0) * 0.3)); if (x1 - x0 < 12 || y1 - y0 < 12) return null;
  return [[x0, y0 + l, x0, y0, x0 + l, y0], [x1 - l, y0, x1, y0, x1, y0 + l], [x1, y1 - l, x1, y1, x1 - l, y1], [x0 + l, y1, x0, y1, x0, y1 - l]];
}

/* ---------------- the round and what it says ---------------- */
/** all together, the worst area of the three worst sections, blocks and lifts, three items in different areas, and what it means for the project */
export function round() {
  if (S.x && S.x.ph) { const R = part(S.x.ph).area.slice(0, 4).map((r) => ({ k: r.k, x: 'at', r })); return [{ k: '', x: 'ph', ph: S.x.ph }].concat(R, R.length ? [{ k: '', x: 'end', ph: S.x.ph }] : []); }
  const Q = late(), L = [{ k: '', x: 'all' }], seen = new Set(), put = (r) => { if (r && L.length < 10) { seen.add(r.k); L.push({ k: r.k, tag: r.tag, x: 'at', r }); } };
  Q.sec.slice(0, 3).forEach((s) => put(Q.area.find((r) => r.k.slice(0, 3) === s.k) || s)); const b = Q.blk.filter((r) => r.bk), l = Q.blk.find((r) => r.l && !seen.has(r.k)); put(l);
  if (b.length) { const G = b.filter((r) => r.k === b[0].k); put(G.length > 1 ? Object.assign({}, b[0], { bk: '', ids: new Set(G.map((r) => r.id)), G }) : b[0]); }
  const I = Q.item.filter((r) => !seen.has(r.k) && seen.add(r.k)); (I.length ? I : Q.item).slice(0, 3).forEach(put); if (L.length > 1) L.push({ k: '', x: 'end' }); return L;
}
/** the stop for what is in the frame, or the whole round */
export const now = () => (more() ? [{ k: S.x.at ? S.x.at.k : '', x: S.x.v, v: S.x.v }] : S.x.at ? [{ k: S.x.at.k, tag: S.x.at.tag, x: 'at', r: S.x.at }] : round());
/** delay damages of the contract sections that are forecast after their date; 0 for a role without cost data */
const harm = (e) => (e && e.costOK ? sumOf(e.sections.filter((s) => !s.done && s.float_tfc < 0), (s) => s.dd_exposure) : 0);
export function tell(add, q) {
  if (q.x === 'pos') return position(add); if (q.v) return MORE[q.v].tell(add, q); if (q.x === 'why') return because(add, q); if (q.x === 'ph') return inPhase(add, q.ph);
  const Q = late(), B = K.B, r = q.r, e = exec(), m = e && e.completion, n = (k) => Q[k].length, of = (k) => T(tx`${num(n(k))} of ${num(Q.all[k])}`, tx`${num(n(k))} dari ${num(Q.all[k])}`);
  if (q.x === 'at') { const u = B.unit(r.k), f = { n: T('Behind the baseline', 'Mundur dari baseline'), v: plus(r.d), t: date(r.fc, 1), r: R.delay(r.d) }; if (r.tag || r.tags) return item(add, r, u, f); return (r.G || r.bk ? blocks : r.kind === 'blk' ? lift : place)(add, r, u, f); }
  const c = m && m.fc && !m.done ? m : null, w = c && String(c.name || '').replace(/\s*\(.*$/, ''), dd = harm(e);
  if (q.x === 'end') {
    if (c && c.slip > 0) add('ms', two(T(tx`With this, ${w} is forecast for ${date(c.fc)}, ${days(c.slip)} after the baseline.`, tx`Dengan kondisi ini, ${w} diperkirakan ${date(c.fc)}, ${days(c.slip)} setelah baseline.`), T(tx`So as it stands, ${w} moves to ${date(c.fc)}${shift(c.slip)}.`, tx`Jadi kalau kondisinya tetap begini, ${w} mundur ke ${date(c.fc)}. Selisihnya ${days(c.slip)} dari baseline.`)), { n: w, v: date(c.fc, 1), t: plus(c.slip), r: R.delay(c.slip) }, { x: 'area' });
    else add('end', T(tx`That was the exposure at ${date(B.dd)}.`, tx`Itulah eksposur per ${date(B.dd)}.`), { n: T('Data date', 'Tanggal data'), v: date(B.dd, 1), r: '' }, { x: 'area' });
    if (dd > 0) add('dd', two(T(tx`The delay damages exposure of the contract sections adds up to ${money(dd)}.`, tx`Total eksposur denda keterlambatan seksi kontrak ${money(dd)}.`), T(tx`Add up the possible delay damages of the contract sections, and you get ${money(dd)}.`, tx`Kalau dijumlah, potensi denda keterlambatan dari semua seksi kontrak ${money(dd)}.`)), { n: T('Delay damages exposure', 'Eksposur denda'), v: money(dd).c, r: 'crit' }); return;
  }
  const a = Q.sec[0], bl = Q.blk.filter((x) => x.bk).length, li = n('blk') - bl, fig = (x, v, t) => ({ n: x, v: v.c, t: t || '', r: 'crit' }), late1 = T('Late against the baseline', 'Mundur dari baseline');
  if (!n('sec') && !n('area') && !n('blk') && !n('item')) return add('x0', T(tx`No open work in this scope is forecast after its baseline.`, tx`Tidak ada pekerjaan terbuka dalam lingkup ini yang diperkirakan melewati baseline.`), { n: late1, v: '0', r: 'ok' });
  if (a) add('x1', two(T(tx`${of('sec')} sections are forecast to finish after their baseline. The longest delay is in ${nm(B.F[a.k])}, ${days(a.d)}.`, tx`${of('sec')} section diperkirakan selesai setelah baseline. Yang terlama ${nm(B.F[a.k])}, ${days(a.d)}.`), T(tx`Okay, let's see what's late. ${of('sec')} sections have moved past their baseline, and ${nm(B.F[a.k])} the most, by ${days(a.d)}.`, tx`Oke, kita lihat mana saja yang telat. ${of('sec')} section sudah mundur dari baseline, paling jauh ${nm(B.F[a.k])}, ${days(a.d)}.`)), fig(T('Sections', 'Section'), of('sec'), late1), { x: 'sec' });
  if (n('area')) add('x2', two(T(tx`Within them, ${of('area')} areas are late.`, tx`Di dalamnya, ${of('area')} area terlambat.`), T(tx`By area, that's ${num(n('area'))} out of ${num(Q.all.area)}.`, tx`Kalau dilihat per area, ada ${of('area')} yang telat.`)), fig(T('Areas', 'Area'), of('area'), late1), { x: 'area' });
  if (n('blk')) add('x3', two(T(tx`${li ? tx`${num(li)} ${li === 1 ? 'module is' : 'modules are'} lifted in later than planned` : ''}${li && bl ? ', and ' : ''}${bl ? tx`${num(bl)} hull ${bl === 1 ? 'block is' : 'blocks are'} erected later than planned` : ''}.`, tx`${li ? tx`${num(li)} modul diangkat lebih lambat dari baseline` : ''}${li && bl ? ', dan ' : ''}${bl ? tx`${num(bl)} blok lambung terpasang lebih lambat dari baseline` : ''}.`), T(tx`${li ? tx`${num(li)} ${li === 1 ? 'module' : 'modules'} will be lifted in late` : ''}${li && bl ? ', and ' : ''}${bl ? tx`${num(bl)} hull ${bl === 1 ? "block isn't" : "blocks aren't"} up yet` : ''}.`, tx`${li ? tx`Lalu ${num(li)} modul jadwal angkatnya mundur` : ''}${li && bl ? ', dan ' : ''}${bl ? tx`${num(bl)} blok lambung belum terpasang` : ''}.`)), fig(T('Modules and blocks', 'Modul dan blok'), num(n('blk')), late1), { x: 'blk' });
  if (n('item')) add('x4', two(T(tx`${num(n('item'))} equipment ${n('item') === 1 ? 'item is' : 'items are'} late in installation or delivery.`, tx`${num(n('item'))} equipment terlambat, dalam instalasi atau pengirimannya.`), T(tx`And ${num(n('item'))} pieces of equipment are late too.${q.own ? '' : " Let's look at the big ones first."}`, tx`Untuk equipment, ada ${num(n('item'))} yang telat.${q.own ? '' : ' Kita lihat dulu yang paling besar.'}`)), fig('Equipment', num(n('item')), late1), { x: 'item' });
}
/** the phase that holds a place, and the item in it that finishes last */
export const PID = { e: ['engineering', 'engineering'], p: ['procurement', 'procurement'], c: ['construction', 'konstruksi'], i: ['installation', 'instalasi'], k: ['commissioning', 'commissioning'] };
function holds(add, r) {
  const h = r.ph || why(r.k).h, x = h && h.x; if (!x) return false; const w = T(...(h.n === 'Drilling' ? ['drilling', 'pengeboran'] : PID[h.k])), day = date(K.B.iso(x.fc));
  add('why', two(T(tx`The open work that holds it is ${w}: “${x.n}”, forecast for ${day}, ${days(x.d)} late.`, tx`Yang menahan adalah ${w}: “${x.n}”, perkiraan ${day}, terlambat ${days(x.d)}.`), alt ? T(tx`Here it's ${w}: “${x.n}”.`, tx`Di sini masalahnya ${w}, “${x.n}”.`) : T(tx`It's waiting on ${w}: “${x.n}”, now ${day}.`, tx`Penahannya ada di ${w}, “${x.n}”, sekarang ${day}.`)), { n: T('Held by', 'Penahan'), v: T(h.n, { e: 'Engineering', p: 'Procurement', c: 'Konstruksi', i: 'Instalasi', k: 'Commissioning' }[h.k]), t: plus(x.d), r: R.delay(x.d) }); return true;
}
/** a phase of the work: the areas it holds and its late open work */
const upper = (p) => cap(T(...PID[p])), late1 = () => T('Late items', 'Item terlambat');
function inPhase(add, p) {
  const Q = part(p), H = late().unit.area.filter((r) => r.z === p).length, n = sumOf(Q.area, (r) => r.ph.I.length), N = Q.area.length, w = T(...PID[p]); if (!N) return void add('h0', T(tx`No open work of ${w} is late.`, tx`Tidak ada pekerjaan ${w} yang terlambat.`), { n: upper(p), v: '0', r: 'ok' });
  add('h1', two(H ? T(tx`${upper(p)} holds ${num(H)} ${H === 1 ? 'area' : 'areas'}.`, tx`${upper(p)} menahan ${num(H)} area.`) : T(tx`${upper(p)} holds no area at the moment.`, tx`Saat ini ${w} tidak menahan area mana pun.`), H ? T(tx`Let's look at ${w}. It holds ${num(H)} ${H === 1 ? 'area' : 'areas'}.`, tx`Kita lihat ${w}. Ada ${num(H)} area yang tertahan di sini.`) : 0), { n: T('Areas held', 'Area tertahan'), v: num(H).c, r: H ? 'crit' : 'ok' }, { x: 'area' });
  add('h2', two(T(tx`Late open work of this phase: ${num(n)} ${n === 1 ? 'item' : 'items'} in ${num(N)} ${N === 1 ? 'area' : 'areas'}.`, tx`Pekerjaan terlambat di fase ini: ${num(n)} item di ${num(N)} area.`), T(tx`${num(n)} open ${n === 1 ? 'item is' : 'items are'} late, spread over ${num(N)} ${N === 1 ? 'area' : 'areas'}.`, tx`Yang masih telat ${num(n)} item, tersebar di ${num(N)} area.`)), { n: late1(), v: num(n).c, r: 'crit' }, { x: 'area' });
}
/** why a place is late, or what holds the late areas of the project or of a section */
function because(add, q) {
  const B = K.B, U = late().unit.area.filter((r) => !q.k || inUnit(r.k, q.k)), P = Object.keys(PHASE); if (q.k && q.k.length > 3) {
    const r = U[0], u = B.unit(q.k), y = why(q.k); if (!r || !u) return; if (y.h) place(add, Object.assign({}, r, { l: null }), u, { n: T('Behind the baseline', 'Mundur dari baseline'), v: plus(r.d), t: date(r.fc, 1), r: R.delay(r.d) }); else add('p1', T(tx`${nm(u)} is not late. Its forecast finish is ${date(r.fc)}.`, tx`${nm(u)} tidak terlambat. Perkiraan selesainya ${date(r.fc)}.`), { n: T('Forecast finish', 'Perkiraan selesai'), v: date(r.fc, 1), r: 'ok' });
    const O = y.L.filter((v) => v.x && v !== y.h), n = sumOf(O, (v) => v.I.length); if (O.length) add('w5', two(T(tx`${y.h ? 'Also late' : 'Late inside the area'}: ${list(O.map((v) => tx`${T(...PID[v.k])}, ${num(v.I.length)} ${v.I.length === 1 ? 'item' : 'items'}`))}.`, tx`${y.h ? 'Yang juga terlambat' : 'Yang terlambat di dalamnya'}: ${list(O.map((v) => tx`${T(...PID[v.k])} ${num(v.I.length)} item`))}.`), 0), { n: late1(), v: num(n).c, r: 'crit' }); return;
  }
  const L = U.filter((r) => r.d > 0), H = P.map((p) => [p, L.filter((r) => r.z === p)]).filter((x) => x[1].length).sort((a, b) => b[1].length - a[1].length), of = T(tx`${num(L.length)} of ${num(U.length)}`, tx`${num(L.length)} dari ${num(U.length)}`); if (!L.length) return void add('w1', T(tx`No area here is forecast after its baseline.`, tx`Tidak ada area di sini yang diperkirakan melewati baseline.`), { n: T('Areas', 'Area'), v: '0', r: 'ok' });
  add('w1', two(T(tx`${of} ${U.length === 1 ? 'area' : 'areas'} ${L.length === 1 ? 'finishes after its' : 'finish after their'} baseline.`, tx`${of} area selesai setelah baseline.`), T(tx`Let's see what holds the work. ${of} ${U.length === 1 ? 'area is' : L.length === 1 ? 'areas is' : 'areas are'} behind the baseline.`, tx`Kita lihat apa penahannya. ${of} area mundur dari baseline.`)), { n: T('Areas', 'Area'), v: of.c, t: T('late', 'terlambat'), r: 'crit' });
  if (H.length) add('w2', T(tx`${cap(list(H.map(([p, l], i) => (i ? tx`${T(...PID[p])} ${num(l.length)}` : tx`${T(...PID[p])} holds ${num(l.length)} ${l.length === 1 ? 'area' : 'areas'}`))))}.`, tx`${cap(list(H.map(([p, l], i) => (i ? tx`${T(...PID[p])} ${num(l.length)}` : tx`${T(...PID[p])} menahan ${num(l.length)} area`))))}.`), { n: cap(T(...PID[H[0][0]])), v: num(H[0][1].length).c, t: T('areas held', 'area tertahan'), r: 'crit' });
  H.slice(0, 2).forEach(([p, l], i) => { const r = l.reduce((a, b) => (b.d > a.d ? b : a)); add('w3' + i, two(T(tx`The longest delay held by ${T(...PID[p])} is in ${nm(B.unit(r.k))}, ${days(r.d)}.`, tx`Yang paling lama tertahan ${T(...PID[p])} adalah ${nm(B.unit(r.k))}, ${days(r.d)}.`), 0), { n: B.unit(r.k).name, v: plus(r.d), r: R.delay(r.d) }); });
  const F1 = P.filter((p) => !H.some((x) => x[0] === p)).map((p) => [p, U.map((r) => why(r.k).L.find((v) => v.k === p && v.x)).filter(Boolean)]).filter((x) => x[1].length); if (F1.length) add('w4', two(T(tx`Late as well, without holding an area: ${list(F1.map(([p, l]) => tx`${T(...PID[p])}, ${num(sumOf(l, (v) => v.I.length))} ${sumOf(l, (v) => v.I.length) === 1 ? 'item' : 'items'}`))}.`, tx`Juga terlambat, tetapi tidak menahan area: ${list(F1.map(([p, l]) => tx`${T(...PID[p])} ${num(sumOf(l, (v) => v.I.length))} item`))}.`), 0), { n: late1(), v: num(sumOf(F1, (x) => sumOf(x[1], (v) => v.I.length))).c, r: 'warn' });
}
const place = (add, r, u, f) => {
  if (r.ph) {
    const x = r.ph.x, n = r.ph.I.length, w = T(...(r.ph.n === 'Drilling' ? ['drilling', 'pengeboran'] : PID[r.ph.k])); add('p1', two(T(tx`${nm(u)}: ${w} is forecast to finish on ${date(r.fc)}, ${days(r.d)} after its baseline.`, tx`${nm(u)}: ${w} diperkirakan selesai ${date(r.fc)}, ${days(r.d)} setelah baseline.`), T(tx`In ${nm(u)}, ${w} moves to ${date(r.fc)}${shift(r.d)}.`, tx`Di ${nm(u)}, ${w} baru selesai ${date(r.fc)}${shift(r.d)}.`)), f);
    return void add('p2', two(T(tx`${n > 1 ? tx`${num(n)} items are late. The last one is` : 'The late item is'} “${x.n}”.`, tx`${n > 1 ? tx`${num(n)} item terlambat. Yang terakhir` : 'Yang terlambat'} “${x.n}”.`), 0), { n: late1(), v: num(n).c, t: x.w === 'act' ? x.id : '', r: 'crit' });
  }
  add('p1', two(T(tx`${nm(u)} is forecast to finish on ${date(r.fc)}, ${days(r.d)} after its baseline.`, tx`${nm(u)} diperkirakan selesai ${date(r.fc)}, ${days(r.d)} setelah baseline.`), alt ? T(tx`${nm(u)}: ${days(r.d)} late as well, with the finish now on ${date(r.fc)}.`, tx`${nm(u)} juga mundur, ${days(r.d)}. Selesainya jadi ${date(r.fc)}.`) : T(tx`The finish of ${nm(u)} moves to ${date(r.fc)}${shift(r.d)}.`, tx`${nm(u)} baru selesai ${date(r.fc)}${shift(r.d)}.`)), f);
  if (r.l) add('p2', two(T(tx`Lift-in is planned for ${date(r.l.plan)}, ${days(r.l.slip)} after the baseline.`, tx`Pengangkatan modul direncanakan ${date(r.l.plan)}, ${days(r.l.slip)} setelah baseline.`), T(tx`The module goes up on ${date(r.l.plan)}, ${days(r.l.slip)} later than planned.`, tx`Modulnya diangkat ${date(r.l.plan)}, mundur ${days(r.l.slip)}.`)), { n: T('Lift-in', 'Pengangkatan'), v: date(r.l.plan, 1), t: plus(r.l.slip), r: R.delay(r.l.slip) }); holds(add, r) || driver(add, u, r.d);
};
const lift = (add, r, u, f) => add('p1', two(T(tx`${nm(u)} is not lifted in yet. Lift-in is planned for ${date(r.fc)}, ${days(r.d)} after the baseline.`, tx`${nm(u)} belum diangkat. Pengangkatan direncanakan ${date(r.fc)}, ${days(r.d)} setelah baseline.`), T(tx`${nm(u)} is still in the yard. It goes up on ${date(r.fc)}${shift(r.d)}.`, tx`${nm(u)} masih di yard. Rencana angkatnya ${date(r.fc)}${shift(r.d)}.`)), Object.assign(f, { n: T('Lift-in', 'Pengangkatan') }));
const blocks = (add, r0, u, f) => { const n = r0.G ? r0.G.length : 1, r = r0.G ? r0.G.reduce((a, b) => (b.fc > a.fc ? b : a)) : r0, st = [...new Set((r0.G || [r]).map((x) => x.q.stageName).filter(Boolean))]; add('p1', two(T(tx`${num(n)} ${n === 1 ? 'block' : 'blocks'} of ${nm(u)} ${n === 1 ? 'is' : 'are'} not erected yet. ${n === 1 ? 'Erection' : 'The last erection'} is forecast for ${date(r.fc)}, ${days(r.d)} after the baseline.${st.length === 1 ? tx` The last step is “${st[0]}”.` : ''}`, tx`${num(n)} blok ${nm(u)} belum terpasang. Perkiraan erection${n === 1 ? '' : ' terakhir'} ${date(r.fc)}, ${days(r.d)} setelah baseline.${st.length === 1 ? tx` Langkah terakhir “${st[0]}”.` : ''}`), T(tx`At ${nm(u)}, ${num(n)} ${n === 1 ? "block isn't" : "blocks aren't"} up yet. ${n === 1 ? "It's" : 'The last one is'} now planned for ${date(r.fc)}${shift(r.d)}.${st.length === 1 ? tx` So far ${n === 1 ? "it's" : "they're"} at “${st[0]}”.` : ''}`, tx`Di ${nm(u)}, masih ada ${num(n)} blok yang belum terpasang. ${n === 1 ? 'Perkiraannya' : 'Yang terakhir'} ${date(r.fc)}${shift(r.d)}.${st.length === 1 ? tx` Sekarang masih di tahap “${st[0]}”.` : ''}`)), Object.assign(f, { n: T('Erection', 'Erection') })); };
const item = (add, r, u, f) => {
  if (r.tags) add('p1', T(tx`${r.n}, ${num(r.tags.size)} ${r.tags.size === 1 ? 'item' : 'items'}, most of them in ${nm(u)}.`, tx`${r.n}, ${num(r.tags.size)} item, sebagian besar di ${nm(u)}.`), f);
  else if (r.ins) add('p1', two(T(tx`${r.n} in ${nm(u)}: installation is forecast to finish on ${date(r.fc)}, ${days(r.d)} after the baseline.`, tx`${r.n} di ${nm(u)}: instalasi diperkirakan selesai ${date(r.fc)}, ${days(r.d)} setelah baseline.`), alt ? T(tx`In ${nm(u)} there's the ${r.n}. The installation slips ${days(r.d)}, to ${date(r.fc)}.`, tx`Di ${nm(u)} ada ${r.n}. Instalasinya mundur ${days(r.d)}, jadi ${date(r.fc)}.`) : T(tx`${r.n} in ${nm(u)}. Its installation moves to ${date(r.fc)}${shift(r.d)}.`, tx`${r.n} di ${nm(u)}. Instalasinya baru selesai ${date(r.fc)}${shift(r.d)}.`)), Object.assign(f, { n: T('Installation', 'Instalasi') }));
  else add('p1', T(tx`${r.n} stands in ${nm(u)}.`, tx`${r.n} berada di ${nm(u)}.`), Object.assign(f, { n: T('Delivery', 'Pengiriman') }));
  if (r.p && (!r.p.delivered || !r.ins)) order(add, r.p);
};

/* ---------------- the panel ---------------- */
const day = (v) => (v ? F.date(v) : '–');
/** record of the row in the frame */
function card(r) {
  const B = K.B, u = B.unit(r.k), a = !r.tag && !r.tags && !r.bk && main(u), t = r.tag && record(r.tag), p = r.p, L = [];
  if (r.kind === 'blk') L.push([r.l ? 'Lift-in' : 'Erection', day(r.fc) + ' (' + dy(r.d) + ')', R.delay(r.d)], ['Baseline', day(r.bl)], r.l ? ['Lift weight', r.l.w ? F.num(r.l.w, 0) + ' t' : ''] : ['Last step', r.q.stageName || 'Not started'], ['Area', r.l ? '' : B.U[r.k].name]);
  else if (r.kind === 'item') { if (r.ins) L.push(['Installation', day(r.fc) + ' (' + dy(r.d) + ')', R.delay(r.d)], ['Baseline', day(r.bl)]); L.push(['Area', u.name], t && t.t.dry_weight_t && ['Dry weight', F.num(C.n(t.t.dry_weight_t), 1) + ' t'], p && ['Purchase order', p.po], p && ['Stage', PS[p.stage] || p.stage], p && !p.delivered && ['Delivery', day(p.delFc || p.delBl) + (p.slip ? ' (' + dy(p.slip) + ')' : ''), R.delay(p.slip)], p && !p.delivered && p.float != null && ['Float to need date', F.num(p.float, 0) + ' d', p.float < 0 ? 'crit' : ''], r.tags && ['Items', r.tags.size]); }
  else if (r.ph) L.push([r.ph.n + ' finish', day(r.fc) + ' (' + dy(r.d) + ')', R.delay(r.d)], ['Baseline', day(r.bl)], ['Open activities', F.int(r.ph.open) + ' of ' + F.int(r.ph.num)], ['Late', F.int(r.ph.I.length)], ['Lowest float', r.tf == null ? '' : F.num(r.tf, 0) + ' d', r.tf < 0 ? 'crit' : '']);
  else L.push(['Forecast finish', day(r.fc) + ' (' + dy(r.d) + ')', R.delay(r.d)], ['Baseline', day(r.bl)], ['Lowest float', r.tf == null ? '' : F.num(r.tf, 0) + ' d', r.tf < 0 ? 'crit' : ''], ['Progress', pc(r.x.act) + ', plan ' + pc(r.x.plan)], r.l && ['Lift-in', day(r.l.plan) + ' (' + dy(r.l.slip) + ')', R.delay(r.l.slip)], a && ['Main driver', a.n + ' (' + dy(a.ef - a.f0) + ')']);
  return '<div class="m3-card">' + facts('', L) + (r.kind === 'sec' || r.kind === 'area' ? phases(r.k, true) : '') + '<div class="m3-card__b">' + (a ? '<button type="button" class="ui-btn ui-btn--sm" data-act="' + esc(a.id) + '">' + ic('schedule', 'sm') + 'Main driver</button>' : '') + '<button type="button" class="ui-btn ui-btn--sm" data-xo>' + ic('external', 'sm') + 'Open the record</button></div><button type="button" class="ui-btn ui-btn--sm ui-btn--primary m3-card__r" data-xy>' + ic('m3-early', 'sm') + 'Simulate recovery</button></div>';
}
/** head with the switch of the views, foot with the exports */
const nav = () => '<div class="m3-nav"><h2>Exposure</h2>' + hearBtn() + '<button type="button" class="ui-iconbtn" data-xc aria-label="Close the exposure" data-tip="Close">' + ic('x') + '</button></div><div class="ui-seg m3-vw" role="tablist" aria-label="Views of the exposure">' + Object.keys(VIEWS).map((v) => '<button type="button" role="tab" data-xv="' + v + '" aria-selected="' + (v === S.x.v) + '" aria-pressed="' + (v === S.x.v) + '">' + VIEWS[v] + '</button>').join('') + '</div>';
const foot = () => '<div class="m3-ft"><button type="button" class="ui-btn ui-btn--sm ui-btn--primary" data-xp>' + ic('reports', 'sm') + 'Report (PDF)</button><button type="button" class="ui-btn ui-btn--sm" data-xb>' + ic('table', 'sm') + 'Excel</button><button type="button" class="ui-btn ui-btn--sm" data-xs>' + ic('m3-cam', 'sm') + 'Picture</button></div>';
/** filter by phase: how many places, blocks or items of the open list are late in it */
const filter = () => '<div class="m3-ph" role="group" aria-label="Late in which phase">' + ['', ...Object.keys(PHASE)].map((p) => { const n = (p ? part(p) : late())[S.x.k].length; return '<button type="button" data-xh="' + p + '" aria-pressed="' + (S.x.ph === p) + '"' + (n || S.x.ph === p ? '' : ' disabled') + (p ? ' aria-label="' + PHASE[p][0] + ', ' + n + '"' : '') + '><b>' + (p ? chip(p) : '') + n + '</b><span>' + (p ? PHASE[p][1] : 'All') + '</span></button>'; }).join('') + '</div>';
/** the lists in the panel beside the model */
export function expo(p) {
  const m = more(); if (m) { if (p.dataset.u !== 'x' + S.x.v || !$('.m3-xb', p)) { p.dataset.u = 'x' + S.x.v; p.innerHTML = '<div class="m3-hd"><div class="m3-xn"></div><div class="m3-xh"></div></div><div class="m3-list m3-xb" role="tabpanel"></div>' + foot(); } const put = (q, h) => { const n = $(q, p); if (n._h !== h) n.innerHTML = n._h = h; }; put('.m3-xn', nav()); put('.m3-xh', m.head()); return m.body($('.m3-xb', p)); }
  const Q = cur(), X = S.x, B = K.B, L = Q[X.k].filter((r) => !S.pick || r.c === S.pick), mx = L.length ? L[0].d : 1, e = exec(), c = e && e.completion, dd = harm(e), on = (r) => X.at && (X.at === r || (X.at.ids && X.at.ids.has(r.id))), old = $('.m3-list', p), top = old && p.dataset.u === 'x' + X.k + X.ph ? old.scrollTop : 0; p.dataset.u = 'x' + X.k + X.ph; let first = 0;
  p.innerHTML = '<div class="m3-hd">' + nav() + (c && c.fc && !c.done && c.slip ? '<div class="m3-big"><b>' + dy(c.slip) + '</b><span>' + esc(String(c.name).replace(/\s*\(.*$/, '')) + ', forecast ' + F.date(c.fc) + '</span></div>' : '') + '<p class="m3-code">' + (dd ? 'Delay damages exposure ' + F.usd(dd) + '. ' : '') + 'Open work forecast after its baseline, ' + F.date(B.dd) + '</p>'
    + '<div class="ui-seg m3-tabs" role="tablist">' + Object.keys(KIND).map((k) => '<button type="button" role="tab" data-xk="' + k + '" aria-selected="' + (k === X.k) + '" aria-pressed="' + (k === X.k) + '"' + (Q[k].length || k === X.k ? '' : ' disabled') + '>' + KIND[k] + ' <b>' + (Q[k].length || (B.full || /sec|area/.test(k) ? 0 : '…')) + '</b></button>').join('') + '</div></div>' + filter()
    + '<div class="m3-list" role="tabpanel">' + (L.length ? '' : '<p class="m3-none">' + (B.full || /sec|area/.test(X.k) ? (X.ph ? 'Nothing here is late in ' + PHASE[X.ph][0].toLowerCase() + '.' : 'Nothing here is forecast after its baseline.') : 'Reading the project tables…') + '</p>') + L.map((r) => { const q = on(r), h = '<button type="button" class="m3-row m3-row--' + (r.tag || r.p ? 'i' : 'x') + '" data-xr="' + esc(r.id) + '"' + (q ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + esc(r.tag ? r.tag + ', ' + B.fname(r.k.slice(0, 3)) : r.p ? r.id + ', ' + r.tags.size + (r.tags.size === 1 ? ' item' : ' items') : r.bk || (r.k.length > 3 ? r.k : '')) + '</span><span class="m3-row__n">' + esc(r.n) + '</span><span class="m3-row__v">' + (r.z ? chip(r.z, PHASE[r.z][0]) : '') + dy(r.d) + '</span><i class="m3-pb" aria-hidden="true" data-np style="--a:' + (r.d / mx).toFixed(3) + ';--p:0;--k:var(--' + r.c + ')"></i></button>'; if (!q || first++) return h; return h + card(X.at.ids ? r : X.at); }).join('') + '</div>'
    + foot();
  const b = $('.m3-list', p), a = $('[aria-current]', b); b.scrollTop = top; if (a && X.seen !== X.at) { const y = a.offsetTop; if (y < b.scrollTop || y > b.scrollTop + b.clientHeight - 260) b.scrollTop = Math.max(0, y - 40); } X.seen = X.at;
}
/** clicks in the lists; false = not for them */
export function onExpo(d, save) {
  if (d.xv) { turnTo(d.xv); $('[data-xv=' + d.xv + ']', K.root).focus({ preventScroll: true }); return true; } if (d.xy != null) { recover(S.x.at); return true; } if (more() && more().click(d)) return true;
  if (d.xh != null) { rest(); phase(d.xh); const n = $('[data-xh="' + d.xh + '"]', K.root); if (n) n.focus({ preventScroll: true }); return true; }
  if (d.xk) { rest(); kind(d.xk); $('[data-xk=' + d.xk + ']', K.root).focus({ preventScroll: true }); } else if (d.xr) { const r = cur()[S.x.k].find((q) => q.id === d.xr), off = r === S.x.at; rest(); spot(off ? null : r); const n = $$('[data-xr]', K.root).find((b) => b.dataset.xr === d.xr); if (n) n.focus({ preventScroll: true }); } else if (d.xo != null) hide(S.x.at); else if (d.xc != null) hide(); else if (d.xs != null) save(); else if (d.xb != null) sheets(); else if (d.xp != null) printing(''); else return false; return true;
}
/** sliders and lists of choice of the other views */
export const onInput = (e) => { const m = S.x && more(); if (m && m[e.type === 'change' ? 'settle' : 'input']) m[e.type === 'change' ? 'settle' : 'input'](e); };
/** the four lists as one workbook */
function sheets() {
  if (more()) return more().sheets();
  const Q = cur(), B = K.B, hx = (r) => r.ph || why(r.k).h, c = (l, k, t, w) => ({ l, k, t, w }), sec = (r) => B.fname(r.k.slice(0, 3)), who = (r) => { const a = main(B.unit(r.k)); return a ? a.id + ' ' + a.n : ''; }, p = (f) => (r) => (r.p ? f(r.p) : '');
  B.X.book('ADH_Exposure_' + B.scope + '_' + B.dd, Object.keys(KIND).filter((k) => Q[k].length).map((k) => ({ name: KIND[k], title: KIND[k] + ' behind the baseline at ' + F.date(B.dd), rows: Q[k], cols: [c('Code', 'id', '', 20), c('Name', 'n', '', 38), k !== 'sec' && c('Section', sec, '', 24), k !== 'sec' && k !== 'area' && c('Area', (r) => r.k, '', 14), c('Behind baseline, d', 'd', 'int', 16), c('Forecast', 'fc', '', 13), c('Baseline', 'bl', '', 13), c('Lowest float, d', 'tf', 'int', 14), c('Held by', (r) => (r.z ? PHASE[r.z][0] : ''), '', 15)].concat(k === 'item' ? [c('Late in', (r) => (r.ins ? 'Installation' : 'Delivery'), '', 13), c('Purchase order', p((q) => q.po)), c('Stage', p((q) => PS[q.stage] || q.stage)), c('Delivery forecast', p((q) => q.delFc), '', 16), c('Float to need date, d', p((q) => q.float), 'int', 18)] : k === 'blk' ? [c('Last step', (r) => (r.q ? r.q.stageName : 'Lift-in'), '', 24)] : [c('Progress', (r) => r.x.act, 'pct'), c('Plan', (r) => r.x.plan, 'pct'), c('Late items of that phase', (r) => { const h = hx(r); return h ? h.I.length : ''; }, 'int', 14), c('Finishes last', (r) => { const h = hx(r), x = h && h.x; return x ? (x.w === 'lift' ? '' : x.id + ' ') + x.n : ''; }, '', 60), c('Its forecast', (r) => { const h = hx(r); return h && h.x ? B.iso(h.x.fc) : ''; }, '', 13), c('Its delay, d', (r) => { const h = hx(r); return h && h.x ? h.x.d : ''; }, 'int', 12), c('Critical driver', who, '', 60)]).filter(Boolean) })), 'Exposure, ' + (B.scope === 'ALL' ? 'all contracts' : B.scope));
}
/** for the question panel: the four counts and the longest delays */
export const brief = () => { const Q = late(); return { n: Object.keys(KIND).map((k) => [k, Q[k].length, Q.all[k]]), L: Q.item.slice(0, 3).concat(Q.area.slice(0, 3)).length ? { area: Q.area.slice(0, 4), item: Q.item.slice(0, 4), blk: Q.blk.slice(0, 2) } : null }; };
