/* Changes, the second view of the exposure: which areas gained on their plan since the last report and which fell back.
   Progress comes from the weekly records, the same figures as on the Progress page: gained in the period against planned in the period, in points of the budget of the area.
   Dates come from the last two updates of the schedule. Days per area need an earlier update with all of its activities; where it is not there the panel says so. */
import { S, K, F, C, R, $, esc, ic, pc, cut, paint, labels, legend, info } from './page.js';
import { spot } from './expo.js';
import { block as facts } from './contents.js';
import { nm, T, tx, num, pct, pts, days, date, plus, two, list, cap } from './brief.js';

const SPAN = 14, STEPS = { 1: 0.5, 4: 1, 12: 3 };            // weeks kept; from how many points on a change counts as large
let W = null, N = 1;                                        // figures of this data set; weeks looked back
const on = () => !!(S.x && S.x.v === 'chg' && K.root.isConnected), ok = () => !!(W && W.st === 'ok' && W.key === stamp());
const stamp = () => [(HUB.session || {}).token, K.B.dd, K.B.scope].join('|');
const show = () => { if (!on()) return; paint(); labels(); legend(); info(); if (K.news) K.news(); };
/** signed points with one decimal */
const pp = (v, u) => (Math.abs(v) < 0.05 ? '0.0' : (v < 0 ? '−' : '+') + F.num(Math.abs(v), 1)) + (u === false ? '' : ' pp');
/** the same figures in the language that is spoken */
const n1 = (v) => num(v, 1).c, sp = (v) => (Math.abs(v) < 0.05 ? '' : v < 0 ? '−' : '+') + n1(Math.abs(v)) + ' pp';
const r1 = (v) => Math.round(v * 10) / 10, called = (u) => (/^F[12]0-/.test(u.k) ? u.k.slice(4) + ' ' : '') + u.name;

/* ---------------- figures ---------------- */
/** cumulative earned and planned value of the last weeks, per activity, area and work package */
function history() {
  const B = K.B, P = B.PE.P, w = P.weeks.filter((x) => x <= B.dd), q = Math.max(0, w.length - SPAN), m = w.length - q, E = new Map(), blank = () => ({ e: new Float64Array(m), p: new Float64Array(m), b: 0 });
  const raw = new Map(B.acts.map((o) => [o.id, new Float64Array(m).fill(NaN)])); w.forEach((x, i) => { const s = Math.max(0, i - q); for (const r of P.byWeek.get(x) || []) { const a = raw.get(r.activity_id); if (a) a[s] = C.n(r.earned_usd_cum) || 0; } });
  const H = { w: w.slice(q), m, U: {}, all: blank(), act: E }, plan = new Map();
  for (const [k, u] of Object.entries(B.U)) {
    if (!u.b) continue; const h = (H.U[k] = Object.assign(blank(), { W: new Map() }));
    for (const o of u.a) {
      const wp = (B.d.act[o.id] || {}).wp_id; if (!plan.has(wp)) plan.set(wp, B.PE.alloc(wp)); const e = raw.get(o.id), pl = plan.get(wp).get(o.id) || new Map(), p = new Float64Array(m); let last = 0;
      for (let i = 0; i < m; i++) { if (Number.isNaN(e[i])) e[i] = last; else last = e[i]; } for (const [x, v] of pl) { if (x > B.dd) continue; let i = H.w.indexOf(x); if (i < 0) i = 0; p[i] += v; } for (let i = 1; i < m; i++) p[i] += p[i - 1];
      const g = h.W.get(wp) || h.W.set(wp, blank()).get(wp); for (const z of [h, g, H.all]) { z.b += o.w; for (let i = 0; i < m; i++) { z.e[i] += e[i]; z.p[i] += p[i]; } }
    }
  }
  return H;
}
/** the period of n weeks: rows of the areas, worst first, and the project */
function period(n) {
  const w = W; if (w.P[n]) return w.P[n]; const { U, all, w: L, m } = w.H, a = Math.max(0, m - 1 - n), z = m - 1, B = K.B;
  const one = (h) => { const f = (i) => [h.b ? h.e[i] / h.b : 0, h.b ? Math.min(1, h.p[i] / h.b) : 0], [e0, p0] = f(a), [e1, p1] = f(z); return { e0, e1, p0, p1, gain: (e1 - e0) * 100, plan: (p1 - p0) * 100, g0: (e0 - p0) * 100, g1: (e1 - p1) * 100, d: (e1 - p1 - e0 + p0) * 100 }; };
  const rows = Object.keys(U).filter((k) => K.has[k]).map((k) => { const u = B.U[k], h = U[k], r = Object.assign(one(h), { id: k, k, n: u.name, kind: 'chg', u }); r.W = [...h.W].map(([id, g]) => { const q = one(g), s = g.b / h.b; return { id, n: (B.d.wp[id] || {}).wp_name || id, gain: q.gain * s, plan: q.plan * s, d: q.d * s }; }); return r; });
  const Q = (w.P[n] = { n, from: L[a], to: L[z], all: one(all), lim: STEPS[n] || 1, rows, by: new Map(rows.map((r) => [r.k, r])) }); for (const r of rows) r.c = tone(r1(r.d), Q.lim); rows.sort((x, y) => r1(x.d) - r1(y.d) || x.g1 - y.g1 || (x.k < y.k ? -1 : 1)); return Q;
}
const tone = (v, l) => (v <= -l ? 'dv-n4' : v < 0 ? 'dv-n2' : v >= l ? 'dv-p4' : v > 0 ? 'dv-p2' : 'dv-0');

/** what the project tables record as finished since a day, the most important first */
async function finished() {
  const B = K.B, L = [], X = B.X, d10 = C.d10, all = B.scope === 'ALL', step = (id) => (B.d.roc[id] || {}).step_name || id, [bs, ins] = await Promise.all([X.opt('fact_block_status'), X.opt('fact_installation')]), put = (o) => { if (o.d && o.d <= B.dd) L.push(o); };
  for (const r of bs) { const b = B.d.blk[r.block_no]; if (r.actual_date && b && (all || (B.U[b.area_code] || {}).b)) { const s = step(r.roc_step_id); put({ d: d10(r.actual_date), o: /erection$/i.test(s) ? 1 : 5, what: s, id: r.block_no, n: b.block_type || 'Block', k: b.area_code, bk: r.block_no, g: 'Hull blocks' }); } }
  for (const [u, l] of Object.entries(B.lift)) if (l.act) put({ d: d10(l.act), o: 0, what: 'Lift-in', id: u.slice(4), n: B.U[u].name, k: u, g: 'Lift-ins' });
  for (const r of ins) { const t = B.d.tag[r.tag_no]; if (r.actual_date && (all || !r.contract_id || r.contract_id === B.scope)) put({ d: d10(r.actual_date), o: 2, what: step(r.roc_step_id), id: r.tag_no, n: (t || {}).tag_desc || r.tag_no, k: (t || {}).area_code || '', tag: r.tag_no, g: 'Offshore installation' }); }
  const at = {}; for (const t of B.d.tagL || []) if (t.po_no && !at[t.po_no]) at[t.po_no] = t; const PS = { PO_AWARD: 'Order placed', VDR_APPROVED: 'Vendor documents approved', MAT_RECEIVED: 'Material received', FABRICATION: 'Fabrication complete', FAT: 'Factory test passed', EXWORKS: 'Ready ex works', EX_WORKS: 'Ready ex works', DELIVERED: 'Delivered', DELIVERY: 'Delivered' };
  for (const p of Object.values(B.po)) for (const [s, q] of Object.entries(p.S || {})) if (q.ac) put({ d: d10(q.ac), o: /DELIV/.test(s) ? 1 : /FAT/.test(s) ? 3 : 4, what: PS[s] || cap(s.replace(/_/g, ' ').toLowerCase()), id: p.po, n: p.title || p.po, k: (at[p.po] || {}).area_code || '', g: 'Purchase orders' });
  return L.sort((a, b) => a.o - b.o || (a.d < b.d ? 1 : a.d > b.d ? -1 : 0) || (a.id < b.id ? -1 : 1));
}
/** the last two updates of the schedule: milestones that moved, and the finish of every area when the earlier update holds its activities */
async function dates() {
  const B = K.B, d10 = C.d10, ks = B.scope === 'ALL' ? null : [B.scope], last = {}; for (const s of B.d.snaps) { const d = d10(s.data_date); if (s.snapshot_type === 'UPDATE' && d < B.dd && (!ks || ks.includes(s.contract_id) || s.contract_id === 'K0') && !(last[s.contract_id] && last[s.contract_id].d >= d)) last[s.contract_id] = { id: s.snapshot_id, d }; }
  const L = Object.values(last); if (!L.length) return null; const D = { from: L.map((x) => x.d).sort().pop(), ms: [], U: {}, full: false }, [rows, up] = await Promise.all([HUB.read('fact_schedule_snapshot', { select: 'snapshot_id,activity_id,early_finish,actual_finish', where: "snapshot_id in ('" + L.map((x) => x.id).join("','") + "')" }), HUB.data.up()]);
  const was = new Map(rows.map((r) => [r.activity_id, d10(r.actual_finish || r.early_finish)])), now = (r) => r && d10(r.actual_finish || r.early_finish);
  for (const m of B.d.ms) { if (ks && !ks.includes(m.contract_id)) continue; const a = was.get(m.activity_id), r = up.map[m.activity_id], b = now(r); if (a && b) D.ms.push({ id: m.milestone_id, n: String(m.milestone_name || m.milestone_id).replace(/\s*\(.*$/, ''), k: m.contract_id, from: a, to: b, bl: d10(m.bl_date), done: !!r.actual_finish, d: C.days(b, a) }); }
  D.ms.sort((a, b) => Math.abs(b.d) - Math.abs(a.d) || (a.to < b.to ? -1 : 1)); let have = 0;
  for (const [k, u] of Object.entries(B.U)) { if (!u.b || !u.open) continue; let n = 0, f = 0; for (const o of u.a) { const v = was.get(o.id); if (v) { n++; f = Math.max(f, B.N(v)); } } if (u.a.length && n / u.a.length >= 0.9) { have++; D.U[k] = { from: B.iso(f), to: B.iso(u.ff), d: u.ff - f }; } } D.full = have > 0; return D;
}
/** the change of the progress is known; the finished items and the dates may still follow */
export const counted = () => (load(), W.q);
/** calculates once per data set; items and dates follow the progress */
export function load() {
  const key = stamp(); if (W && W.key === key && W.st !== 'err') return W.p; const w = (W = { key, st: 'load', P: {}, done: null, D: undefined }); let t0 = 0;
  w.q = new Promise((r) => setTimeout(r, 30)).then(() => { if (W !== w) return; w.H = history(); w.st = w.H.m > 1 ? 'ok' : 'no'; show(); }); w.p = w.q.then(() => { if (W !== w) return; return Promise.all([Promise.resolve(K.tables).then(finished).then((L) => { w.done = L; }, () => { w.done = []; }), dates().then((D) => { w.D = D; }, () => { w.D = null; })]); }).then(() => { if (W === w) show(); }, () => { if (W === w) { w.st = 'err'; show(); } });
  return w.p;
}
const P = () => period(N), since = () => W.done && W.done.filter((x) => x.d > P().from);

/* ---------------- colours and name tags ---------------- */
export const look = (o) => (ok() ? P().by.get(o.u) : null) || { c: 'dv-0' };
export const weight = () => 1;
export const tagOf = (u) => { const r = ok() && P().by.get(u); return r && (r1(r.d) || (S.x.at && S.x.at.k === u)) ? { c: r.c, t: pp(r.d), d: Math.abs(r.d) } : null; };
export const KEY = () => { const l = F.num(ok() ? P().lim : 0.5, 1).replace(/\.0$/, ''); return ['Changes', ok() ? 'Since ' + F.date(P().from) : 'Gap to the plan', [['dv-n4', l + ' pp or more worse'], ['dv-n2', 'Worse'], ['dv-0', 'No change'], ['dv-p2', 'Better'], ['dv-p4', l + ' pp or more better']]]; };
export const tally = (n) => { if (ok()) P().rows.forEach((r) => n[r.c]++); };
export const hint = (q) => (!q ? '' : q.t != null ? q.t + ' to the plan' : q.d == null ? '' : pp(q.d) + ' to the plan');
export const hit = (o) => (o && o.u && ok() && P().by.get(o.u)) || null;
/** a row of another list, or a place, as a row of this view */
export const rowFor = (r) => (ok() && r && P().by.get(r.k)) || null;

/* ---------------- the panel ---------------- */
const spanName = (n) => (n === 1 ? 'the last week' : 'the last ' + n + ' weeks');
export function head() {
  if (!ok()) return '<p class="m3-code">What moved since the last report</p>'; const q = P(), a = q.all, v = r1(a.d);
  return '<div class="m3-big"><b>' + pp(a.d) + '</b><span>' + (v < 0 ? 'further behind the plan' : v > 0 ? (a.g1 < 0 ? 'closer to the plan' : 'ahead of the plan') : 'to the plan, no change') + ' in ' + spanName(N) + '</span></div><p class="m3-code">Gained ' + F.num(a.gain, 1) + ' pp, planned ' + F.num(a.plan, 1) + ' pp. Gap now ' + pp(a.g1) + '</p><div class="ui-seg m3-wk" role="group" aria-label="Period">' + [1, 4, 12].filter((n) => n === 1 || W.H.m > n).map((n) => '<button type="button" data-cw="' + n + '" aria-pressed="' + (n === N) + '">' + (n === 1 ? '1 week' : n + ' weeks') + '</button>').join('') + '</div>';
}
/** gained and planned in every week of an area, in points */
function weeks(k) {
  const h = W.H.U[k], L = []; for (let i = 1; i < W.H.m; i++) L.push([W.H.w[i], ((h.e[i] - h.e[i - 1]) / h.b) * 100, ((h.p[i] - h.p[i - 1]) / h.b) * 100]); const mx = Math.max(0.1, ...L.map((x) => Math.max(x[1], x[2]))), y = (v) => ((Math.max(0, v) / mx) * 100).toFixed(1) + '%';
  return '<figure class="m3-wks"><figcaption><i></i>Gained<i data-p></i>Planned, points per week</figcaption><div style="--n:' + L.length + '">' + L.map((x, i) => '<span' + (i >= L.length - N ? ' data-on' : '') + ' data-tip="' + F.date(x[0]) + ': gained ' + F.num(x[1], 1) + ', planned ' + F.num(x[2], 1) + '"><u style="height:' + y(x[2]) + '"></u><b style="height:' + y(x[1]) + '"></b></span>').join('') + '</div><p><span>' + F.date(L[0][0]) + '</span><span>' + F.date(L[L.length - 1][0]) + '</span></p></figure>';
}
function card() {
  const a = S.x.at, r = a && P().by.get(a.k); if (!r) return ''; const D = W.D && W.D.U[r.k], w = r.W.filter((q) => Math.abs(q.d) >= 0.05).sort((x, y) => (r.d < 0 ? x.d - y.d : y.d - x.d)).slice(0, 4), mx = Math.max(0.1, ...w.map((q) => Math.abs(q.d)));
  return '<div class="m3-pull__h"><h3>' + esc(called(r.u)) + '</h3><button type="button" class="ui-iconbtn" data-cx aria-label="Back to the whole model" data-tip="Whole model">' + ic('x', 'sm') + '</button></div>' + facts('', [['Gap to the plan', pp(r.g1) + ', was ' + pp(r.g0), r1(r.d) < 0 ? 'crit' : r1(r.d) > 0 ? 'ok' : ''], ['Progress', pc(r.e1) + ', was ' + pc(r.e0)], ['Planned', pc(r.p1) + ', was ' + pc(r.p0)], D && ['Forecast finish', F.date(D.to) + (D.d ? ', ' + F.num(Math.abs(D.d), 0) + ' d ' + (D.d > 0 ? 'later' : 'earlier') + ' than on ' + F.date(W.D.from) : ', as on ' + F.date(W.D.from)), D.d > 0 ? 'crit' : D.d < 0 ? 'ok' : '']]) + weeks(r.k)
    + (w.length ? '<h4 class="m3-why">What made the difference</h4>' + w.map((q) => '<div class="m3-wp"><span>' + esc(cut(q.n, 64)) + '</span><b>' + pp(q.d) + '</b>' + bar(q.d, mx) + '<small>gained ' + F.num(q.gain, 1) + ', planned ' + F.num(q.plan, 1) + '</small></div>').join('') : '') + '<div class="m3-card__b"><button type="button" class="ui-btn ui-btn--sm" data-xo>' + ic('external', 'sm') + 'Open the record</button><button type="button" class="ui-btn ui-btn--sm" data-xy>' + ic('m3-early', 'sm') + 'Simulate recovery</button></div>';
}
/** a bar from the middle: worse to the left, better to the right */
const bar = (v, mx, c) => { const w = ((Math.min(1, Math.abs(v) / mx) * 50)).toFixed(1); return '<i class="m3-dv" aria-hidden="true"><b style="' + (v < 0 ? 'right:50%' : 'left:50%') + ';width:' + w + '%;background:var(--' + (c || (v < 0 ? 'dv-n4' : 'dv-p4')) + ')"></b></i>'; };
function areas() {
  const q = P(), L = q.rows.filter((r) => (S.pick ? r.c === S.pick : r1(r.d))), rest = q.rows.length - q.rows.filter((r) => r1(r.d)).length, mx = Math.max(0.1, ...q.rows.map((r) => Math.abs(r.d))), a = S.x.at;
  return '<h3 class="m3-grp__t">Areas</h3><p class="m3-sub m3-dir"><span>Behind the plan of the period</span><span>Ahead of it</span></p>' + (L.length ? '' : '<p class="m3-none">No area gained or lost against its plan.</p>') + L.map((r) => '<button type="button" class="m3-row m3-row--i m3-row--d" data-ck="' + esc(r.k) + '"' + (a && a.k === r.k ? ' aria-current="true"' : '') + '><span class="m3-row__n">' + esc(called(r.u)) + '</span><span class="m3-row__v">' + pp(r.d) + '</span>' + bar(r.d, mx, r.c) + '</button>').join('') + (!S.pick && rest ? '<p class="m3-sub">' + F.int(rest) + (rest === 1 ? ' more area' : ' more areas') + ' without a change against the plan.</p>' : '');
}
function achieved() {
  const L = since(); if (!L) return '<h3 class="m3-grp__t">Finished in the period</h3><p class="m3-sub">Reading the project tables…</p>'; const all = W.open, n = all ? L.length : 6;
  return '<h3 class="m3-grp__t">Finished in the period<b>' + F.int(L.length) + '</b></h3>' + (L.length ? L.slice(0, n).map((x, i) => '<button type="button" class="m3-row m3-row--i" data-ci="' + i + '"' + (x.k && K.has[x.k] ? '' : ' disabled') + '><span class="m3-row__c">' + esc(x.id + ', ' + cut(x.n, 40)) + '</span><span class="m3-row__n">' + esc(x.what) + '</span><span class="m3-row__v">' + F.date(x.d) + '</span></button>').join('') + (L.length > n ? '<button type="button" class="m3-link m3-more" data-cm>' + F.int(L.length - n) + ' more</button>' : '') : '<p class="m3-sub">No lift-in, block step, installation step or order step has an actual date after ' + F.date(P().from) + '.</p>');
}
function stones() {
  const D = W.D; if (D === undefined) return ''; const t = '<h3 class="m3-grp__t">Milestones, last two schedule updates</h3>'; if (!D || !D.ms.length) return t + '<p class="m3-sub">There is no earlier update of the schedule to compare with.</p>'; const L = D.ms.filter((m) => m.d), n = 8;
  return t + '<p class="m3-sub">' + F.date(D.from) + ' to ' + F.date(K.B.dd) + (L.length ? ', ' + F.int(L.length) + ' of ' + F.int(D.ms.length) + ' moved' : ', none of ' + F.int(D.ms.length) + ' moved') + '</p>' + L.slice(0, n).map((m) => '<div class="m3-mv"><span>' + esc(cut(m.n, 48)) + '</span><b data-rag="' + (m.d > 0 ? 'crit' : 'ok') + '">' + F.num(Math.abs(m.d), 0) + ' d ' + (m.d > 0 ? 'later' : 'earlier') + '</b><small>' + F.date(m.from) + ' to ' + F.date(m.to) + '</small></div>').join('') + (D.full ? '' : '<p class="m3-sub">The earlier update holds only part of the activities, so days per area cannot be compared yet. Keep every update of the schedule with all of its activities.</p>');
}
const WHY = { load: 'Reading the weekly records…', err: 'The weekly records could not be read. Try again in a moment.', no: 'There is only one week of progress records, so there is nothing to compare with.' };
export function body(b) {
  if (!ok()) { b.innerHTML = '<p class="m3-none" role="status">' + WHY[W ? (W.st === 'ok' ? 'load' : W.st) : 'load'] + '</p>'; return; }
  if (!$('.m3-chg', b)) b.innerHTML = '<section class="m3-pull m3-chg"></section><div></div><div></div><div></div>'; const [a, c, d, e] = b.children, put = (n, h) => { if (n._h !== h) n.innerHTML = n._h = h; }, was = a._h; put(a, card()); a.hidden = !a._h; put(c, areas()); put(d, achieved()); put(e, stones()); if (a._h && was !== undefined && a.dataset.k !== (S.x.at || {}).k) b.scrollTop = 0; a.dataset.k = (S.x.at || {}).k || '';
}
export function click(d) {
  if (d.cx != null) spot(null); else if (d.cw) { N = +d.cw; W.open = false; S.pick = ''; const a = S.x.at; if (a && a.kind === 'chg') S.x.at = P().by.get(a.k) || null; show(); const n = $('[data-cw="' + N + '"]', K.root); if (n) n.focus({ preventScroll: true }); } else if (d.ck) { const a = S.x.at; spot(a && a.k === d.ck ? null : P().by.get(d.ck)); } else if (d.ci) { const x = since()[+d.ci]; spot({ id: x.id + x.what, k: x.k, bk: x.bk, tag: x.tag, n: x.n, kind: 'chg' }); } else if (d.cm != null) { W.open = true; info(); } else return false; return true;
}
export const input = () => false, settle = () => {};
/** weeks looked back, for commands */
export const back = (n) => { N = STEPS[n] ? n : 1; if (on()) show(); };

/* ---------------- what it says ---------------- */
/** status and its word: the period against its plan, the gap to the plan, a date */
const met = (v) => (v < 0 ? ['crit', T('Below the plan', 'Di bawah rencana')] : ['ok', v > 0 ? T('Above the plan', 'Di atas rencana') : T('As planned', 'Sesuai rencana')]);
const gap = (v) => (v < 0 ? ['crit', T('Fell back', 'Makin tertinggal')] : v > 0 ? ['ok', T('Caught up', 'Mengejar')] : []);
const shifted = (d) => (d > 0 ? [R.delay(d), T('Later', 'Mundur')] : d < 0 ? ['ok', T('Earlier', 'Maju')] : []);
export function tell(add, s) {
  const wait = !W || W.st === 'load'; if (!ok()) { add('c0', wait ? T('One moment, I am reading the weekly records.', 'Sebentar, catatan mingguannya sedang dibaca.') : T('There is no earlier week to compare with.', 'Belum ada minggu sebelumnya untuk dibandingkan.')); return wait; }
  const q = P(), r = s && s.r !== undefined ? s.r : S.x && S.x.at, a = r && q.by.get(r.k), per = N === 1 ? T('In the last week', 'Dalam seminggu terakhir') : T(tx`In the last ${num(N)} weeks`, tx`Dalam ${num(N)} minggu terakhir`), fig = (x, t, v) => ({ n: T('Change to the plan', 'Perubahan ke rencana'), v: x, t: T('gap ', 'selisih ') + t, r: gap(v)[0], w: gap(v)[1] });
  if (a) { about(add, a, per); return W.D === undefined; }
  const g = q.all, v = r1(g.d);
  add('c1', two(T(tx`${per}, progress rose by ${pts(g.gain)}, against ${pts(g.plan)} planned.`, tx`${per} progres naik ${pts(g.gain)}, rencananya ${pts(g.plan)}.`), T(tx`${per} we gained ${pts(g.gain)}. The plan was ${pts(g.plan)}.`, tx`${per} progresnya naik ${pts(g.gain)}. Rencananya ${pts(g.plan)}.`)), { n: T('Gained, planned', 'Naik, rencana'), v: n1(g.gain) + ' / ' + n1(g.plan), t: T('points', 'poin'), r: met(v)[0], w: met(v)[1] });
  add('c2', v === 0 ? T(tx`The gap to the plan stays at ${pts(Math.abs(g.g1))}.`, tx`Selisih ke rencana tetap ${pts(Math.abs(g.g1))}.`) : T(tx`The gap to the plan ${v < 0 ? 'grew' : 'closed'} by ${pts(Math.abs(g.d))}, to ${pts(Math.abs(g.g1))}.`, tx`Selisih ke rencana ${v < 0 ? 'melebar' : 'mengecil'} ${pts(Math.abs(g.d))}, menjadi ${pts(Math.abs(g.g1))}.`), fig(sp(g.d), sp(g.g1), v));
  const bad = q.rows.filter((r) => r1(r.d) < 0), good = q.rows.filter((r) => r1(r.d) > 0).reverse();
  if (bad.length) add('c3', T(tx`${num(bad.length)} ${bad.length === 1 ? 'area' : 'areas'} fell further behind, most of all ${nm(bad[0].u)} with ${pts(Math.abs(bad[0].d))}${bad[1] ? tx`, then ${nm(bad[1].u)}` : ''}.`, tx`${num(bad.length)} area makin tertinggal, paling besar ${nm(bad[0].u)} ${pts(Math.abs(bad[0].d))}${bad[1] ? tx`, lalu ${nm(bad[1].u)}` : ''}.`), { n: T('Worse', 'Memburuk'), v: String(bad.length), t: bad[0].u.name + ' ' + sp(bad[0].d) });
  if (good.length) add('c4', T(tx`${num(good.length)} ${good.length === 1 ? 'area caught' : 'areas caught'} up, led by ${nm(good[0].u)} with ${pts(good[0].d)}.`, tx`${num(good.length)} area membaik, yang terbaik ${nm(good[0].u)} ${pts(good[0].d)}.`), { n: T('Better', 'Membaik'), v: String(good.length), t: good[0].u.name + ' ' + sp(good[0].d) });
  const L = since(); if (L && L.length) { const G = groups(L); add('c5', T(tx`Finished in that time: ${list(G.slice(0, 3).map((x) => tx`${num(x.n)} ${x.en}`))}.`, tx`Yang selesai: ${list(G.slice(0, 3).map((x) => tx`${num(x.n)} ${x.id}`))}.`), { n: T('Finished', 'Selesai'), v: String(L.length) }); }
  const D = W.D, m = D && D.ms.filter((x) => x.d); if (D) { const f = m.find((x) => /first gas/i.test(x.n)) || m[0]; if (f) add('c6', T(tx`Since the schedule update of ${date(D.from)}, ${f.n} moved ${days(Math.abs(f.d))} ${f.d > 0 ? 'later' : 'earlier'}, to ${date(f.to)}.`, tx`Dibanding update jadwal ${date(D.from)}, ${f.n} ${f.d > 0 ? 'mundur' : 'maju'} ${days(Math.abs(f.d))}, menjadi ${date(f.to)}.`), { n: f.n, v: plus(f.d), t: date(f.to, 1), r: shifted(f.d)[0], w: shifted(f.d)[1] }); else add('c6', T(tx`No milestone moved since the schedule update of ${date(D.from)}.`, tx`Tidak ada milestone yang bergeser sejak update jadwal ${date(D.from)}.`), { n: T('Milestones moved', 'Milestone yang bergeser'), v: '0' }); }
  return W.D === undefined || !W.done;
}
/** finished items by kind, for one sentence */
const WORD = { 'Lift-ins': ['module lift-in', 'module lift-ins', 'modul diangkat'], 'Hull blocks': ['step on a hull block', 'steps on hull blocks', 'tahap blok lambung'], 'Offshore installation': ['installation step offshore', 'installation steps offshore', 'tahap instalasi offshore'], 'Purchase orders': ['step of a purchase order', 'steps of purchase orders', 'tahap purchase order'] };
const groups = (L) => Object.keys(WORD).map((g) => { const n = L.filter((x) => x.g === g).length; return { n, en: WORD[g][n === 1 ? 0 : 1], id: WORD[g][2] }; }).filter((x) => x.n);
function about(add, r, per) {
  const v = r1(r.d), D = W.D && W.D.U[r.k], w = r.W.filter((q) => (r.d < 0 ? q.d <= -0.05 : q.d >= 0.05)).sort((x, y) => (r.d < 0 ? x.d - y.d : y.d - x.d))[0];
  add('d1', T(tx`${per}, ${nm(r.u)} gained ${pts(r.gain)}, against ${pts(r.plan)} planned.`, tx`${per} ${nm(r.u)} naik ${pts(r.gain)}, rencananya ${pts(r.plan)}.`), { n: T('Gained, planned', 'Naik, rencana'), v: n1(r.gain) + ' / ' + n1(r.plan), t: T('points', 'poin'), r: met(v)[0], w: met(v)[1] });
  add('d2', v === 0 ? T(tx`Its gap to the plan stays at ${pts(Math.abs(r.g1))}.`, tx`Selisih ke rencananya tetap ${pts(Math.abs(r.g1))}.`) : T(tx`Its gap to the plan ${v < 0 ? 'grew' : 'closed'} by ${pts(Math.abs(r.d))}.`, tx`Selisih ke rencananya ${v < 0 ? 'melebar' : 'mengecil'} ${pts(Math.abs(r.d))}.`), { n: T('Change to the plan', 'Perubahan ke rencana'), v: sp(r.d), t: T('gap ', 'selisih ') + sp(r.g1), r: gap(v)[0], w: gap(v)[1] });
  if (w) add('d3', T(tx`The main reason is ${w.n}, ${pts(Math.abs(w.d))} of it.`, tx`Penyebab utamanya ${w.n}, ${pts(Math.abs(w.d))} dari selisih itu.`), { n: T('Main reason', 'Penyebab utama'), v: sp(w.d), t: w.n });
  if (D) add('d4', D.d ? T(tx`Its finish moved ${days(Math.abs(D.d))} ${D.d > 0 ? 'later' : 'earlier'} since the last schedule update, to ${date(D.to)}.`, tx`Selesainya ${D.d > 0 ? 'mundur' : 'maju'} ${days(Math.abs(D.d))} dibanding update jadwal sebelumnya, menjadi ${date(D.to)}.`) : T(tx`Its finish stays on ${date(D.to)}.`, tx`Selesainya tetap ${date(D.to)}.`), { n: T('Forecast finish', 'Perkiraan selesai'), v: date(D.to, 1), t: D.d ? plus(D.d) : '', r: shifted(D.d)[0], w: shifted(D.d)[1] });
}

/* ---------------- workbook and figures for the report ---------------- */
export function sheets() {
  if (!ok()) return; const B = K.B, q = P(), c = (l, k, t, w) => ({ l, k, t, w }), L = since() || [], D = W.D, p2 = (k) => (r) => Math.round(r[k] * 100) / 100;
  B.X.book('ADH_Changes_' + N + 'w_' + B.dd, [
    { name: 'Areas', title: 'Gap to the plan, ' + F.date(q.from) + ' to ' + F.date(q.to) + ', in points', rows: q.rows, cols: [c('Area', 'k', '', 12), c('Name', 'n', '', 34), c('Section', (r) => B.fname(r.k.slice(0, 3)), '', 30), c('Progress before', 'e0', 'pct'), c('Progress now', 'e1', 'pct'), c('Gained, pp', p2('gain'), 'num'), c('Planned, pp', p2('plan'), 'num'), c('Gap before, pp', p2('g0'), 'num', 14), c('Gap now, pp', p2('g1'), 'num'), c('Change, pp', p2('d'), 'num')].concat(D && D.full ? [c('Finish, update of ' + F.date(D.from), (r) => (D.U[r.k] || {}).from || '', '', 20), c('Finish now', (r) => (D.U[r.k] || {}).to || '', '', 13), c('Moved, d', (r) => (D.U[r.k] ? D.U[r.k].d : ''), 'int')] : []) },
    { name: 'Work packages', title: 'Share of the work packages in the change of their area, in points', rows: q.rows.flatMap((r) => r.W.filter((w) => Math.abs(w.d) >= 0.005).map((w) => Object.assign({ a: r.k, an: r.n }, w))).sort((x, y) => x.d - y.d), cols: [c('Area', 'a', '', 12), c('Name', 'an', '', 30), c('Package', 'id', '', 20), c('Description', 'n', '', 50), c('Gained, pp', p2('gain'), 'num'), c('Planned, pp', p2('plan'), 'num'), c('Change, pp', p2('d'), 'num')] },
    L.length && { name: 'Finished', title: 'Finished after ' + F.date(q.from), rows: L, cols: [c('Date', 'd', '', 12), c('Kind', 'g', '', 22), c('Item', 'id', '', 18), c('Description', 'n', '', 44), c('Step', 'what', '', 30), c('Area', 'k', '', 12)] },
    D && D.ms.length && { name: 'Milestones', title: 'Milestones, schedule update of ' + F.date(D.from) + ' and ' + F.date(B.dd), rows: D.ms, cols: [c('Milestone', 'id', '', 14), c('Name', 'n', '', 44), c('Contract', 'k', '', 10), c('Baseline', 'bl', '', 13), c('Before', 'from', '', 13), c('Now', 'to', '', 13), c('Moved, d', 'd', 'int')] },
  ].filter(Boolean), 'Changes, data date ' + F.date(B.dd));
}
/** figures of the period for the report; n = weeks */
export const result = (n) => { if (!ok()) return null; const q = period(n || N), L = W.done && W.done.filter((x) => x.d > q.from); return { n: n || N, from: q.from, to: q.to, all: q.all, bad: q.rows.filter((r) => r1(r.d) < 0), good: q.rows.filter((r) => r1(r.d) > 0).reverse(), done: L || [], groups: L ? groups(L) : [], D: W.D || null, pp }; };
export const sim = () => W;
