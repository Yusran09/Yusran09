/* Statistics of the project, a facility or an area, and the model coloured by them.
   Same tables and same rules as the pages of the hub: quantities (Construction), hours and index (Productivity), inspection records and punch items (Completion),
   documents (Engineering), purchase orders (Procurement); welding from the weekly test records, items from the tag register. Each figure is loaded when it is first needed. */
import { S, K, F, C, $, esc, pc, bar, groupOf, inUnit, paint, legend, info, state, values, callouts, PS } from './page.js';
import { GRP } from './bind.js';
import { record } from './contents.js';
import { clamp } from './math.js';
import * as ahead from './ahead.js';
import * as cert from './cert.js';

export const SHARE = [['m3-s1', '0–20%'], ['m3-s2', '20–40%'], ['m3-s3', '40–60%'], ['m3-s4', '60–80%'], ['m3-s5', '80–100%']];
/** colour of a surface for a status word */
const PAINT = { ok: 'sv-0', warn: 'sv-1', crit: 'sv-3', neutral: 'cs-0' };
const five = (v) => 'm3-s' + (1 + clamp(Math.floor(v * 5 + 1e-9), 0, 4)), tot = (L, k) => L.reduce((s, r) => s + (r[k] || 0), 0), div = (a, b) => (b ? a / b : null), gi = (d) => GRP.findIndex((g) => g[2].test(d || ''));
const by = (L, f) => { const m = new Map(); L.forEach((r) => { const k = f(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return [...m]; }, uniq = (L) => [...new Map(L.map((r) => [r.id, r])).values()];
const disc = (c) => (K.B.d.disc[c] || {}).disc_name || c || 'Other', n0 = (v) => F.num(v, 0), many = (n, a, b) => n0(n) + ' ' + (n === 1 ? a : b || a + 's');

/** t = name, h = heading of the figure, g = figures per discipline too, key = title and classes of the colour key, note = how the figure is made.
    sum(rows) = totals; see(total) = v figure, s explanation, a share done, p mark on the bar, c colour class, r status, o order (worst first); split(rows) = lines of the breakdown */
export const STAT = {
  next: {
    t: 'Next 4 weeks', h: 'To build', key: ['', 'Work on site in the next 4 weeks', [['done', 'Built'], ['nx', 'Next 4 weeks'], ['todo', 'Later']]], note: 'Forecast of the current schedule, four weeks from the data date, weighted by budget. Bar: built now, mark: built after four weeks.',
    sum: ahead.total, see: ahead.see, split: ahead.split, more: ahead.parts,
  },
  qty: {
    t: 'Installed quantities', h: 'Installed', g: 1, key: ['', 'Installed quantities, by area and discipline', SHARE], note: 'Measured steps times their weight. The share of an area is weighted by budget hours.',
    sum: (L) => ({ n: L.length, a: div(L.reduce((s, r) => s + r.w * Math.min(1, r.i / r.q), 0), tot(L, 'w')) }), see: (t) => ({ v: pc(t.a), s: many(t.n, 'measured activity', 'measured activities'), a: t.a, c: five(t.a), o: t.a }),
    split: (L) => by(L, (r) => r.disc + '|' + r.uom).map(([k, Q]) => { const q = tot(Q, 'q'), i = tot(Q, 'i'), v = (i - tot(Q, 'i4')) / 4, [d, u] = k.split('|'); return { n: disc(d) + ', ' + u, v: n0(i) + ' of ' + n0(q), a: i / q, w: tot(Q, 'w'), s: i >= q * 0.9995 ? 'Complete' : v > 0 ? n0(v) + ' ' + u + ' a week, ' + many(Math.ceil((q - i) / v), 'week') + ' left at this rate' : 'Nothing installed in the last 4 weeks' }; }).sort((a, b) => b.w - a.w),
  },
  mh: {
    t: 'Manhours and productivity', h: 'PI', g: 1, key: ['', 'Productivity index, by area and discipline', [['sv-0', '≥ 0.95'], ['sv-1', '0.85–0.95'], ['sv-3', '< 0.85'], ['cs-0', 'No hours booked']]], note: 'PI = earned hours ÷ spent direct hours. Hours are booked per work package and shared between its areas by earned hours. Bar: earned, mark: spent, both of the budget.',
    sum: (L) => ({ b: tot(L, 'b'), e: tot(L, 'e'), a: tot(L, 'a'), e4: tot(L, 'e4'), a4: tot(L, 'a4') }), see: (t) => { const i = div(t.e, t.a), j = div(t.e4, t.a4), r = i == null ? 'neutral' : K.B.X.ragPI(i); return { v: i == null ? '–' : F.num(i, 2), s: n0(t.e) + ' h earned, ' + n0(t.a) + ' h spent' + (j == null ? '' : ', last 4 weeks ' + F.num(j, 2)), a: div(t.e, t.b), p: div(t.a, t.b), c: PAINT[r], r, o: i ?? 9 }; },
    split: (L) => by(L, (r) => r.disc).map(([d, Q]) => { const t = STAT.mh.sum(Q), v = STAT.mh.see(t); return { n: disc(d), v: 'PI ' + v.v, s: n0(t.e) + ' earned, ' + n0(t.a) + ' spent of ' + n0(t.b) + ' h', a: v.a, p: v.p, r: v.r, w: t.b }; }).sort((a, b) => b.w - a.w),
  },
  itr: {
    t: 'Inspection records', h: 'ITR A', key: ['', 'ITR A complete, by area', SHARE], note: 'ITR A closes construction, ITR B closes pre-commissioning. Records are kept per system and shared between its areas by the records their tags need. Mark: plan.',
    sum: (L) => ({ aS: tot(L, 'aS'), aD: tot(L, 'aD'), aP: tot(L, 'aP'), bS: tot(L, 'bS'), bD: tot(L, 'bD') }), see: (t) => { const a = div(t.aD, t.aS) || 0, p = div(t.aP, t.aS), r = t.aP ? K.B.X.ragHi(t.aD / t.aP, 0.95, 0.9) : 'neutral'; return { v: pc(a, 0), s: 'A ' + n0(t.aD) + ' of ' + n0(t.aS) + ', B ' + n0(t.bD) + ' of ' + n0(t.bS), a, p, c: five(a), r, o: a }; },
    split: (L) => by(L, (r) => r.id).map(([id, Q]) => { const t = STAT.itr.sum(Q), v = STAT.itr.see(t); return { n: Q[0].n || id, v: v.v, s: id + ' · ' + v.s, a: v.a, p: v.p, r: v.r, w: t.aS }; }).sort((a, b) => b.w - a.w),
  },
  cert: {
    t: 'Systems and certificates', h: 'RFSU', key: ['', 'Ready for start-up against the baseline, by area', [['sv-0', 'On time'], ['sv-1', '1–14 d'], ['sv-2', '15–30 d'], ['sv-3', '31–60 d'], ['sv-4', '> 60 d'], ['cs-0', 'No system']]], note: 'MCC mechanical completion, RFC ready for commissioning, RFSU ready for start-up. A system covers the areas of its tags. Bar: certificates signed.',
    sum: cert.total, see: cert.see, split: cert.split,
  },
  pun: {
    t: 'Punch items', h: 'Open', key: ['', 'Open punch items, by area', [['sv-0', 'None'], ['sv-1', '1–5'], ['sv-2', '6–10'], ['sv-3', '11–20'], ['sv-4', '> 20']]], note: 'Open at the data date. A must be closed before mechanical completion, B before start-up.',
    sum: (L) => ({ n: L.length, A: L.filter((r) => r.cat === 'A').length, B: L.filter((r) => r.cat === 'B').length, late: tot(L, 'late') }), see: (t) => ({ v: n0(t.n), s: t.n ? n0(t.A) + ' A, ' + n0(t.B) + ' B, ' + n0(t.late) + ' past the target date' : 'Nothing open', c: 'sv-' + (t.n > 20 ? 4 : t.n > 10 ? 3 : t.n > 5 ? 2 : t.n ? 1 : 0), r: t.A ? 'crit' : t.n ? 'warn' : 'ok', o: -t.n }), none: 1,
    split: (L) => { const m = by(L, (r) => r.cat).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([c, Q]) => ({ n: 'Category ' + c, v: n0(Q.length), c: Q.length, s: n0(tot(Q, 'late')) + ' past the target date' })), d = by(L, (r) => r.disc).map(([c, Q]) => ({ n: disc(c), v: n0(Q.length), c: Q.length })).sort((a, b) => b.c - a.c), x = Math.max(...m.concat(d).map((q) => q.c)); return m.concat(d).map((q) => Object.assign(q, { a: q.c / x })); },
  },
  ndt: {
    t: 'Welding', h: 'Rejects', key: ['', 'Rejected welds in the last 4 weeks, by area', [['sv-0', '≤ 2%'], ['sv-1', '2–5%'], ['sv-3', '> 5%'], ['cs-0', 'No welds tested']]], note: 'Rejected ÷ tested welds of the last 4 weeks. Target 2%.',
    sum: (L) => ({ t: tot(L, 't'), r: tot(L, 'r'), t4: tot(L, 't4'), r4: tot(L, 'r4') }), see: (t) => { const v = div(t.r4, t.t4), c = v == null ? 'neutral' : v <= 0.02 ? 'ok' : v <= 0.05 ? 'warn' : 'crit'; return { v: v == null ? '–' : pc(v), s: n0(t.r4) + ' of ' + n0(t.t4) + ' tested welds in 4 weeks, ' + pc(div(t.r, t.t)) + ' since the start', c: PAINT[c], r: c, o: v == null ? 9 : -v }; },
    split: (L) => { const Q = by(L, (r) => r.id).map(([id, q]) => { const t = STAT.ndt.sum(q), v = STAT.ndt.see(t); return { n: id.replace(/_/g, ' ').replace(/^PIPE /, 'Piping ').replace(/^STRUCT\w* ?/, 'Structure '), v: v.v, x: div(t.r4, t.t4) || 0, r: v.r, s: v.s }; }).sort((a, b) => b.x - a.x), m = Math.max(0.05, ...Q.map((q) => q.x)); return Q.map((q) => Object.assign(q, { a: q.x / m, p: 0.02 / m })); },
  },
  doc: {
    t: 'Documents', h: 'IFC', g: 1, key: ['', 'Documents issued for construction, by area and discipline', SHARE], note: 'Mark: documents due by the data date.',
    sum: (L) => ({ n: L.length, d: tot(L, 'done'), late: tot(L, 'late'), due: tot(L, 'due') }), see: (t) => ({ v: pc(t.d / t.n, 0), s: n0(t.d) + ' of ' + n0(t.n) + ' issued for construction, ' + n0(t.late) + ' late', a: t.d / t.n, p: t.due / t.n, r: t.due ? K.B.X.ragHi(t.d / t.due, 0.95, 0.9) : 'neutral', c: five(t.d / t.n), o: t.d / t.n }),
    split: (L) => by(L, (r) => r.disc).map(([d, Q]) => { const t = STAT.doc.sum(Q), v = STAT.doc.see(t); return { n: disc(d), v: v.v, s: n0(t.d) + ' of ' + n0(t.n) + ', ' + n0(t.late) + ' late', a: v.a, p: v.p, r: v.r, w: t.n }; }).sort((a, b) => b.w - a.w),
  },
  po: {
    t: 'Purchase orders', h: 'Delivered', key: ['', 'Purchase orders delivered, by area', SHARE], note: 'Orders for the items and activities of the area. One order can serve several areas.',
    sum: (L) => { const Q = uniq(L); return { n: Q.length, d: tot(Q, 'done'), late: Q.filter((r) => !r.done && r.fl < 0).length, v: tot(Q, 'v') }; }, see: (t) => ({ v: pc(t.d / t.n, 0), s: n0(t.d) + ' of ' + many(t.n, 'order') + ' delivered, ' + n0(t.late) + ' forecast after the need date', a: t.d / t.n, c: five(t.d / t.n), o: t.d / t.n }),
    split: (L) => { const Q = uniq(L), G = by(Q, (r) => r.st), x = Math.max(...G.map((g) => g[1].length)), late = Q.filter((r) => !r.done && r.fl < 0).sort((a, b) => a.fl - b.fl); return K.B.po$.filter((s) => G.some((g) => g[0] === s[0])).map(([s, n]) => { const q = G.find((g) => g[0] === s)[1]; return { n, v: n0(q.length), a: q.length / x, s: F.usd(tot(q, 'v')) }; }).concat(late.slice(0, 5).map((r) => ({ n: r.id + ' ' + (r.n || ''), v: n0(r.fl) + ' d', r: 'crit', s: 'Delivery ' + F.date(r.fc) + ', needed ' + F.date(r.ros), top: 'Largest negative float' }))); },
  },
  tag: {
    t: 'Items and weight', h: 'Items', key: ['', 'Items with a delivered order, by area', SHARE], note: 'Items of the tag register. Colour and bar: share of the items with a delivered purchase order.',
    sum: (L) => ({ n: L.length, w: tot(L, 'w'), d: tot(L, 'done') }), see: (t) => ({ v: n0(t.n), s: n0(t.w) + ' t dry weight, ' + pc(t.d / t.n, 0) + ' with a delivered order', a: t.d / t.n, c: five(t.d / t.n), o: t.d / t.n }),
    split: (L) => by(L, (r) => r.kind).map(([k, Q]) => { const t = STAT.tag.sum(Q); return { n: k, v: n0(t.n), a: t.d / t.n, s: n0(t.d) + ' delivered' + (t.w ? ', ' + n0(t.w) + ' t' : ''), w: t.n }; }).sort((a, b) => b.w - a.w),
  },
};

/* ---------------- rows of each figure: u = area, g = discipline group ---------------- */
const LOAD = {
  next: ahead.load,
  async cert(B, X, inK, k) { return cert.load(B, await comp(B), k); },
  async qty(B, X, inK) {
    const d4 = C.addDays(B.dd, -28), A = {}, Z = {}, sum = (M) => { const o = {}; Object.values(M).forEach((r) => { o[r.activity_id] = (o[r.activity_id] || 0) + (C.n(r.qty_cum) || 0) * (C.n(r.step_weight_pct) || 0); }); return o; };
    (await X.qty()).forEach((r) => { const k = r.activity_id + '|' + r.roc_step_id, w = r.w$ || (r.w$ = C.d10(r.week_ending)); if (!A[k] || w > A[k].w$) A[k] = r; if (w <= d4 && (!Z[k] || w > Z[k].w$)) Z[k] = r; });
    const now = sum(A), was = sum(Z), L = Object.keys(now).length ? B.d.actL.filter((a) => inK(a.contract_id) && /^[CIH]$/.test(a.phase_code) && C.n(a.budget_qty) > 0 && a.uom) : [], mh = L.every((a) => C.n(a.budget_mh) > 0);
    return L.map((a) => ({ u: a.area_code, disc: a.disc_code, uom: a.uom, q: C.n(a.budget_qty), i: now[a.activity_id] || 0, i4: was[a.activity_id] || 0, w: C.n(mh ? a.budget_mh : a.budget_usd) || 1 }));
  },
  async mh(B, X, inK) {
    const [pi, last, prog] = await Promise.all([X.pi(), X.last(), X.prog()]), d4 = C.addDays(B.dd, -28), wk = {}, out = []; prog.forEach((r) => { if (C.d10(r.week_ending) > d4) wk[r.activity_id] = (wk[r.activity_id] || 0) + (C.n(r.earned_mh_wk) || 0); });
    const act = X.grp(B.d.actL.filter((a) => C.n(a.budget_mh) > 0), 'wp_id'); Object.keys(pi.wps).forEach((id) => {
      const w = B.d.wp[id] || {}; if (!inK(w.contract_id)) return; const p = pi.wps[id], e = p.last || p.rows[p.rows.length - 1], a4 = p.last ? p.last.a4 : 0, L = (act[id] || []).map((a) => ({ u: a.area_code || a.facility_code, disc: a.disc_code, b: C.n(a.budget_mh), e: (last[a.activity_id] || {}).emh || 0, e4: wk[a.activity_id] || 0 })); if (!L.length) { out.push({ u: w.facility_code, disc: w.disc_code, b: C.n(w.budget_mh) || 0, e: e.ec, a: e.ac, e4: p.last ? p.last.e4 : 0, a4 }); return; }
      const E = tot(L, 'e'), E4 = tot(L, 'e4'), Q = tot(L, 'b'), z4 = p.last ? p.last.e4 : 0; L.forEach((r) => { const s = E ? r.e / E : r.b / Q, s4 = E4 ? r.e4 / E4 : r.b / Q; r.e = e.ec * s; r.a = e.ac * s; r.e4 = z4 * s4; r.a4 = a4 * s4; out.push(r); });
    }); return out;
  },
  async itr(B, X, inK, k) {
    const c = await comp(B), W = {}; (B.d.tagL || []).forEach((t) => { const s = W[t.system_code] || (W[t.system_code] = {}), u = record(t.tag_no, k).u, w = s[u] || (s[u] = { a: 0, b: 0 }); w.a += C.n(t.itr_a_req) || 0; w.b += C.n(t.itr_b_req) || 0; });
    return [].concat(...c.rows.filter((r) => r.aS || r.bS).map((r) => { const s = W[r.sys] || {}, U = Object.keys(s), A = U.reduce((x, u) => x + s[u].a, 0), Q = U.reduce((x, u) => x + s[u].b, 0), base = { id: r.sys, n: r.name }; if (!A && !Q) return [Object.assign({ u: r.f, aS: r.aS, aD: r.aD, aP: r.aP, bS: r.bS, bD: r.bD }, base)]; return U.map((u) => { const a = A ? s[u].a / A : s[u].b / Q, b = Q ? s[u].b / Q : a; return Object.assign({ u, aS: r.aS * a, aD: r.aD * a, aP: r.aP * a, bS: r.bS * b, bD: r.bD * b }, base); }); }));
  },
  async pun(B, X, inK, k) { const c = await comp(B); B.pun = !!(c.punch.length || c.rows.some((r) => r.aS)); return c.punch.map((p) => ({ u: p.tag ? record(p.tag, k).u : (B.d.sys[p.sys] || {}).facility_code || '', tag: p.tag, cat: p.cat, disc: p.disc, late: p.target && p.target < B.dd ? 1 : 0 })); },
  async ndt(B, X) { const d4 = C.addDays(B.dd, -28), L = await X.opt('fact_ndt', { where: "week_ending <= '" + B.dd + "'" }); return L.filter((r) => B.scope === 'ALL' || B.k(B.U[r.area_code])).map((r) => { const t = C.n(r.welds_tested) || 0, q = C.n(r.welds_rejected) || 0, on = C.d10(r.week_ending) > d4; return { u: r.area_code, id: r.weld_category || 'Welds', t, r: q, t4: on ? t : 0, r4: on ? q : 0 }; }); },
  async doc(B) { const e = await (await HUB.loadModule('engineering')).compute(B.scope); return e.reg.filter((r) => r.ifcBl).map((r) => ({ u: (B.d.act[r.act] || {}).area_code || r.f, disc: r.disc, done: r.ifcDone ? 1 : 0, late: r.ifcLate ? 1 : 0, due: r.ifcBl <= B.dd ? 1 : 0 })); },
  async po(B, X, inK, k) {
    const p = await (await HUB.loadModule('procurement')).compute(B.scope), at = {}, put = (po, u) => { if (po && u) (at[po] = at[po] || new Set()).add(u); }; B.po$ = p.pipe.map((q) => [q.stage, PS[q.stage] || q.stage]); (B.d.tagL || []).forEach((t) => put(t.po_no, record(t.tag_no, k).u)); B.d.actL.forEach((a) => put(a.po_no, a.area_code));
    return [].concat(...p.list.map((r) => (at[r.po] ? [...at[r.po]] : [(B.d.wp[r.wp] || {}).facility_code]).map((u) => ({ u, id: r.po, n: r.title, v: r.v, done: r.delivered ? 1 : 0, st: r.stage, fl: r.float == null ? 0 : r.float, fc: r.delFc || r.delBl, ros: r.ros }))));
  },
  async tag(B, X, inK, k) { const p = await (await HUB.loadModule('procurement')).compute(B.scope), ok = {}; p.list.forEach((r) => { if (r.delivered) ok[r.po] = 1; }); const KN = { vlv: 'Valves', ins: 'Instruments', eq: 'Equipment' }; return (B.d.tagL || []).filter((t) => inK(t.contract_id)).map((t) => { const r = record(t.tag_no, k); return { u: r.u, kind: /^(EQUIPMENT|VALVE|INSTRUMENT)?$/i.test(t.tag_type || '') ? KN[r.c] : 'Subsea and marine items', w: C.n(t.dry_weight_t) || 0, done: ok[t.po_no] || 0 }; }); },
};
const comp = (B) => B.comp || (B.comp = HUB.loadModule('completion').then((m) => m.compute(B.scope)));
/** rows of a figure; null while they are loading */
function rows(m) {
  const B = K.B, D = B.st || (B.st = {}); if (D[m] !== undefined) return D[m]; D[m] = null; B.vals = {};
  LOAD[m](B, B.X, B.X.inK(B.scope), K).then((L) => { L.forEach((r) => { if (STAT[m].g) r.g = gi(r.disc); }); D[m] = L; }, () => { D[m] = []; }).then(() => { if (!K || K.B !== B) return; B.vals = {}; if (K.news) K.news(); if (S.mode === m || (S.site && m === 'mh')) B.dye = true; clearTimeout(B.tm); B.tm = setTimeout(() => { const all = B.dye; B.dye = false; if (K && K.B === B) fresh(all); }, 50); }); return null;          // several tables arrive together: one of them may colour the model or bring the people on site
}
const fresh = (all) => { if (all) paint(); if (all || S.site) { values(); callouts(); } if (all || STAT[S.mode]) legend(); if (S.u ? S.tab === 'stat' || S.tab === 'items' : S.side === 'stat' || STAT[S.mode]) info(); else if (S.site && (S.u ? S.tab : S.side) === 'site') info(); };
/** a figure of the project (k = ''), a facility or an area; g = one discipline group. null = nothing in the tables */
function val(m, k, g) {
  const L = rows(m), B = K.B, id = m + k + (g ?? ''); if (!L) return null; if (id in B.vals) return B.vals[id]; const Q = pick(m, k, g), q = STAT[m];
  return (B.vals[id] = Q.length || (q.none && L && B.pun && (!k || B.k(B.unit(k)))) ? q.see(q.sum(Q)) : null);
}
const pick = (m, k, g) => rows(m).filter((r) => (!k || inUnit(r.u || '', k)) && (g == null || r.g === g));
/** totals and rows of a figure for the spoken status; null while they are loading */
export const rowsOf = (m, k) => (rows(m) ? pick(m, k) : null), total = (m, k) => { const L = rowsOf(m, k); return L && STAT[m].sum(L); };
export const statTone = (m, o) => { const v = (STAT[m].g && o.k && val(m, o.u, groupOf(o))) || val(m, o.u); return v ? v.c : 'cs-0'; };
export const statHead = (m) => [STAT[m].h, (x, w, k) => { const v = val(m, k === 'ALL' ? '' : k); return v ? [v.v, v.o, v.r || ''] : ['–', 99, '']; }];
/** open punch items of one tag; null = not known (yet) */
export const punchOf = (tag) => { const L = rows('pun'); return L && K.B.pun ? L.filter((r) => r.tag === tag).length : null; };

/* ---------------- lists ---------------- */
const lines = (L) => { let top = ''; return L.map((r) => { const h = r.top && r.top !== top ? '<p class="m3-st__t">' + (top = r.top) + '</p>' : ''; return h + '<div class="m3-st__l"><span>' + esc(r.n) + '</span><b' + (r.r ? ' data-rag="' + r.r + '"' : '') + '>' + esc(r.v) + '</b>' + (r.a == null ? '' : bar(r.a, r.p, r.b || r.r)) + (r.s ? '<small>' + esc(r.s) + '</small>' : '') + '</div>'; }).join(''); };
function part(m, k) {
  const q = STAT[m], L = rows(m), v = L && val(m, k), on = S.st === m; if (!v) return '<div class="m3-st" data-none><div class="m3-st__h"><span>' + q.t + '</span><small>' + (L ? 'No data in the tables' : 'Loading…') + '</small></div></div>';
  return '<div class="m3-st"' + (on ? ' data-on' : '') + '><button type="button" class="m3-st__h" data-st="' + m + '" aria-expanded="' + on + '"><span>' + q.t + '</span><b' + (v.r ? ' data-rag="' + v.r + '"' : '') + '>' + v.v + '</b>' + (v.a == null ? '' : bar(v.a, v.p, v.b || v.r)) + '<small>' + esc(v.s) + '</small></button>' + (on ? '<div class="m3-st__b">' + (q.more ? q.more(k) : '') + lines(q.split(pick(m, k))) + '<p class="m3-st__n">' + q.note + '</p></div>' + (k.length > 3 ? '' : rank(m, k)) : '') + '</div>';
}
/** the areas in order, the one that needs attention first */
function rank(m, k) {
  const L = Object.values(K.B.U).filter((u) => (!k || u.f === k) && K.has[u.k] && !/-A00$/.test(u.k)).map((u) => ({ u, v: val(m, u.k) })).filter((r) => r.v).sort((a, b) => a.v.o - b.v.o); if (L.length < 2) return '';
  return '<p class="m3-grp__t">By area</p>' + L.map(({ u, v }) => '<button type="button" class="m3-row m3-row--s" data-u="' + esc(u.k) + '"><span class="m3-row__c">' + esc(u.k) + '</span><span class="m3-row__n">' + esc(u.name) + '</span><span class="m3-row__v"' + (v.r ? ' data-rag="' + v.r + '"' : '') + '>' + v.v + '</span>' + (v.a == null ? '<i class="m3-dye" style="--c:var(--' + v.c + ')"></i>' : bar(v.a, v.p, v.b || v.r)) + '</button>').join('');
}
const all = (k) => '<p class="m3-st__n">Choose a figure to colour the model by it.</p>' + Object.keys(STAT).map((m) => part(m, k)).join('');
export const statList = () => all(''), statArea = (k) => all(k);
/** a click on a figure opens its breakdown and colours the model by it; a second click goes back */
export function onStat(d) {
  if (!d.st || !STAT[d.st]) return false; if (!STAT[S.mode]) S.back = S.mode; S.st = S.st === d.st ? '' : d.st; S.mode = S.st || S.back || 'model'; S.pick = ''; paint(); legend(); values(); callouts(); info(); state(); const b = S.st && $('[data-st=' + S.st + ']', K.root); if (b) { b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'nearest' }); } return true;
}
