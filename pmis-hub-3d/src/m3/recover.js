/* Recovery, the third view of the exposure: choose a place, pull its hand-over forward and see what first gas does.
   The dates come from logic.js, which runs on the network and with the forward pass of the Recovery plan page. It is a simulation: the project tables stay as they are.
   Colours of the model: how much the work of an area can slip before first gas moves, and what comes earlier in the simulation. */
import { S, K, F, R, $, esc, ic, dy, pc, paint, labels, legend, info, values, cut } from './page.js';
import { spot } from './expo.js';
import { block as facts } from './contents.js';
import { network } from './logic.js';
import { exec, nm, T, tx, num, days, date, money, plus, two, list, cap } from './brief.js';

let W = null;                                              // the simulation of this data set: st state, X network, pulls [{k place, d days}], free released start dates, S result, L gains on the path, cl classes of the areas
const on = () => !!(S.x && S.x.v === 'rec' && K.root.isConnected), ok = () => !!(W && W.st === 'ok' && W.key === stamp());
const stamp = () => [(HUB.session || {}).token, K.B.dd, ((HUB.p8 || {}).ui || {}).piBasis].join('|');
const area = (k) => k.length > 3 && !/-A00$/.test(k) && !!K.B.U[k] && !!K.has[k];
const called = (k) => { const u = K.B.unit(k); return u ? (/^F[12]0-/.test(k) ? k.slice(4) + ' ' : '') + u.name : k; }, dn = (v) => F.num(v, 0) + ' d', day = (n) => F.date(W.X.iso(n));

/* ---------------- the network ---------------- */
/** reads the schedule logic once per data set; what was pulled stays when the view is left */
export function load() {
  const key = stamp(); if (W && W.key === key && W.st !== 'err') return W.p; const w = (W = { key, st: 'load', pulls: [], free: new Set(), goal: '', cl: new Map() });
  w.p = Promise.resolve().then(() => (HUB.p8 ? HUB.p8.model() : null)).then((M) => {
    if (W !== w) return; w.st = 'no'; w.role = !!(M && M.denied && M.denied.some((t) => /^dim_activity|calendar|productivity/.test(t))); if (M && M.ok) { w.M = M; aim(w.goal); } show();
  }, () => { if (W === w) { w.st = 'err'; show(); } });
  return w.p;
}
/** the milestone that counts: first gas, or another one that was chosen */
function aim(goal) { const w = W; w.goal = goal; w.X = network({ M: w.M, R: window.RCV, E: window.P8E, goal: goal || 'MS-K0-02', has: area, name: called }); w.st = w.X ? 'ok' : 'no'; w.probe = new Map(); if (w.X) count(); }
/** calculates the simulation; the gains on the path follow, they take longer */
function count(live) {
  const w = W; w.pulls = w.pulls.filter((p) => p.d > 0); w.S = w.X.simulate(w.pulls, w.free); w.cl = new Map(); w.L = null; clearTimeout(w.lt);
  w.lt = setTimeout(() => { if (W !== w) return; w.L = w.X.levers(w.S); if (on()) info(); }, live ? 280 : 20);
}
const show = () => { if (!on()) return; paint(); labels(); legend(); info(); if (K.news) K.news(); };
/** pulls a place d days forward, 0 = as forecast; live = while the slider moves: the model follows a little later */
export function pull(k, d, live) {
  const w = W, p = w.pulls.find((x) => x.k === k); if (p) p.d = d; else w.pulls.push({ k, d }); count(live); if (!live) return show(); if (on()) info(); if (!w.tm) w.tm = setTimeout(() => { w.tm = 0; if (W === w && on()) { paint(); values(); legend(); } }, 110);
}
/** everything as forecast again */
export function reset() { if (!ok()) return; W.pulls = []; W.free = new Set(); count(); show(); }
/** a place as a row of the lists: rk in the simulation, k where it stands in the model */
export const rowOf = (rk) => ({ id: rk, rk, k: stand(rk), n: W.X.nameOf(rk), kind: 'rec' });
const stand = (rk) => { const a = rk.replace(/\+$/, ''); if (area(a)) return a; const f = (x) => (x && K.B.F[x] && Object.keys(K.has).some((u) => u.slice(0, 3) === x) ? x : ''); if (a.length === 3) return f(a); const o = W.X.endOf(rk), i = o && (o.e != null ? o.e : o.own[0]), v = i == null ? {} : W.X.act(i); return area(v.area_code || '') ? v.area_code : f(v.facility_code); };
/** the place in the simulation that belongs to a row of the other lists: an order that is not delivered yet, else its area */
export const placeOf = (r) => { if (r.rk) return r.rk; const p = r.p && !r.p.delivered && 'po:' + r.p.po; return p && W.X.endOf(p) ? p : r.k; };
/** how far the chosen place can come and what it waits for then; depends on the other pulls */
function reach(k) { const w = W, q = [k, w.pulls.filter((p) => p.k !== k).map((p) => p.k + p.d).sort(), [...w.free]].join('|'); let v = w.probe.get(q); if (v === undefined) w.probe.set(q, (v = w.X.probe(k, w.pulls, w.free))); return v; }
/** opens the view on a place. d = days, null = a first step of two weeks when nothing is pulled there yet */
export async function begin(r, d) {
  await load(); if (!ok()) return null; if (!r) return spot(null); const k = placeOf(r), z = W.X.endOf(k) && reach(k); if (!z) return spot(null); const p = W.pulls.find((x) => x.k === k); if (d != null || !p) pull(k, Math.min(z.max, d == null ? 14 : d), false); spot(rowOf(k)); return W.S;
}

/* ---------------- colours and name tags ---------------- */
/** class of an area: what comes earlier, else how far it can slip */
function classOf(u) {
  if (!ok()) return null; let q = W.cl.get(u); if (q !== undefined) return q; const { X, S: s } = W, r = X.room(u, s), e = X.endOf(u) ? X.earlier(u, s) : 0;
  q = e > 0 ? { c: 'dv-p' + (e <= 14 ? 2 : e <= 30 ? 3 : 4), d: 1e4 + e, t: dn(e) + ' earlier' } : r == null ? null : r <= 0 ? { c: 'crit', d: 1e3, t: 'on the path' } : { c: r <= 30 ? 'warn' : 'neutral', d: -r, t: 'float ' + dn(r) }; W.cl.set(u, q); return q;
}
/** areas without a relation to the milestone are drawn plain, so the vessel stays whole */
const PLAIN = { c: 'dv-0' };
export const look = (o) => classOf(o.u) || PLAIN;
export const weight = () => 1;
export const tagOf = (u) => classOf(u);
export const KEY = () => ['Recovery', 'Float to ' + (ok() ? lower(W.X.gname) : 'first gas'), [['crit', 'On the path'], ['warn', 'Up to 30 d'], ['neutral', 'More'], ['dv-p2', '1–14 d earlier'], ['dv-p3', '15–30 d'], ['dv-p4', '> 30 d']]];
export const tally = (n) => { for (const u of Object.keys(K.has)) if (u.length > 3) { const q = classOf(u); if (q) n[q.c]++; } };
export const hint = (q) => (q ? q.t[0].toUpperCase() + q.t.slice(1) + (/float/.test(q.t) ? ' to ' + lower(W.X.gname) : '') : ok() ? 'No relation to ' + lower(W.X.gname) + ' in the schedule' : '');
/** a click in the scene chooses a place */
export const hit = (o) => (o && o.u && ok() && W.X.endOf(o.u) ? rowOf(o.u) : null);
const lower = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);

/* ---------------- the panel ---------------- */
/** what the hand-over of a place is called */
const hand = (k) => (/^po:/.test(k) ? 'Delivery' : W.X.endOf(k).e != null && /^F20-(M\d\d|PR)$/.test(k) ? 'Lift-in' : 'Finish');
/** what the chosen place waits for when it cannot come any earlier */
const waits = (s) => (!s ? '' : s.fixed ? cut(s.n, 60) + ', planned start ' + day(s.es) : cut(s.n, 60) + ', ' + day(s.ef));
/** the baseline belongs to a contract: named when all of them are shown */
const of = (X) => (K.B.scope === 'ALL' && X.gc && X.gc !== 'K0' ? ' of ' + X.gc : '');
const saved = () => { const e = exec(); return e && e.costOK && W.S.dd.won > 0 ? W.S.dd.won : 0; };
export function head() {
  if (!ok()) return '<p class="m3-code">What first gas gains when work is finished earlier</p>'; const { X, S: s } = W, m = s.ms.find((q) => q.goal), v = s.won, n = W.pulls.length, u = saved();
  return '<div class="m3-big"><b>' + (!n ? day(m.f0) : v > 0 ? dn(v) + ' earlier' : dn(0)) + '</b><span>' + esc(X.gname) + (!n ? ', ' + (m.s0 == null ? 'forecast' : dy(m.s0) + ' to the baseline' + of(X)) : v > 0 ? ' ' + day(m.f1) + ' instead of ' + day(m.f0) : ' stays on ' + day(m.f0)) + '</span></div>' + (u ? '<p class="m3-code">Delay damages avoided ' + F.usd(u) + '</p>' : '');
}
function card() {
  const a = S.x.at; if (!a || !a.rk) return '<p class="m3-none">Choose an area in the model or a step on the path below, then pull its date forward.</p>'; const { X } = W, k = a.rk, o = X.endOf(k), z = o && reach(k), f = X.room(k.replace(/\+$/, '')), top = '<div class="m3-pull__h"><h3>' + esc(a.n) + '</h3><button type="button" class="ui-iconbtn" data-rx aria-label="Back to the whole model" data-tip="Whole model">' + ic('x', 'sm') + '</button></div>';
  if (!z) return top + '<p class="m3-code">No open work here in the schedule.</p>'; const e = at(o, X.base), own = X.act(o.e != null ? o.e : o.own[0]), bl = K.B.N && (W.M.snap[own.id] || {}).bf, l = bl ? e - K.B.N(bl) : null, p = /[+:]/.test(k) ? null : f;
  return top + '<p class="m3-code">' + hand(k) + ' ' + day(e) + (l ? ' (' + dy(l) + ')' : '') + (p == null ? '' : p > 0 ? ', ' + dn(p) + ' of float to ' + esc(lower(X.gname)) : ', on the path to ' + esc(lower(X.gname))) + '</p>' + (z.max < 1 ? '' : '<div class="m3-slide"><input type="range" min="0" max="' + z.max + '" step="1" data-rs="' + esc(k) + '" aria-label="Days earlier, ' + esc(a.n) + '"><output></output></div><div class="m3-slide__t"><span>As forecast</span><span>' + dn(z.max) + ' at most</span></div>');
}
const at = (o, r) => (o.e != null ? r.EFi[o.e] : o.own.reduce((m, i) => Math.max(m, r.EFi[i]), 0));
/** what the pull of the chosen place does and what it takes */
function effect() {
  const a = S.x.at; if (!a || !a.rk) return ''; const { X, S: s } = W, k = a.rk, o = X.endOf(k), z = o && reach(k), r = s.rows.find((q) => q.k === k); if (!z) return ''; const L = [], g = lower(X.gname);
  if (z.max < 1) return facts('', [['Cannot come earlier', z.stop ? 'waits for ' + waits(z.stop) : 'every step already takes the shortest time']]) + move(z.stop);
  if (!r || !r.d) return '<p class="m3-card__n">Move the slider to see what ' + esc(g) + ' does.</p>';
  L.push([hand(k), day(r.to) + ' (' + dn(r.d) + ' earlier)'], [cap(g), r.goal > 0 ? dn(r.goal) + ' earlier' : 'does not move, ' + (X.room(k.replace(/\+$/, ''), s) > 0 ? dn(X.room(k.replace(/\+$/, ''), s)) + ' of float' : 'another path decides it'), r.goal > 0 ? 'ok' : 'warn'], ['Work to shorten', F.int(r.tasks.length) + (r.tasks.length === 1 ? ' activity, ' : ' activities, ') + pc(r.less, 0) + ' less time', r.less > 0.25 ? 'warn' : '']);
  if (/^po:/.test(k)) L.push(['Takes', 'an agreement with the vendor']); else { const M = need(r), y = M.filter((m) => m.set), x = M.filter((m) => m.near), c = y.reduce((q, m) => q + m.set.cost, 0), e = exec(); y.slice(0, 3).forEach((m, j) => L.push([j ? '' : 'Measures', m.n + ': ' + how(m) + (e && e.costOK ? ', ' + F.usd(m.set.cost) : '')])); x.slice(0, 2).forEach((m, j) => L.push([j ? '' : 'Not enough', m.n + ': crews and longer hours give ' + pc(m.near.less, 0) + ', ' + pc(m.less, 0) + ' is needed', 'crit'])); if (y.length > 1 && e && e.costOK) L.push(['Cost of the measures', F.usd(c)]); const q = M.filter((m) => !m.f).length; if (q) L.push(['Not estimated', q === M.length ? 'no productivity data for this work' : F.int(q) + (q === 1 ? ' more package' : ' more packages') + ' without productivity data']); }
  if (r.stop && r.d >= z.max) L.push(['Earlier than that', 'waits for ' + waits(r.stop)]); return facts('', L) + (r.d >= z.max ? move(r.stop) : '');
}
const need = (r) => r.need || (r.need = W.X.measures(r, W.S));
/** the cheapest set of measures of a work front in words */
const how = (m) => { const l = m.set.L, L = []; if (l.addCrews) L.push('+' + l.addCrews + (l.addCrews === 1 ? ' crew' : ' crews') + ' per shift'); if (l.shifts) L.push('second shift'); if (l.hours) L.push(l.hours + ' h shift'); if (l.days) L.push('7-day week'); return L.join(', '); };
/** a planned start date that is later than its logic can be released, for the simulation only */
const move = (s) => (!s ? '' : s.fixed ? '<button type="button" class="m3-link" data-rf="' + s.i + '">Let this planned date move</button>' : s.k && W.X.endOf(s.k) ? '<button type="button" class="m3-link" data-rk="' + esc(s.k) + '">Go to ' + esc(cut(W.X.nameOf(s.k), 40)) + '</button>' : '');
function chosen() {
  const { X, S: s } = W, L = s.rows.filter((r) => r.d > 0), a = S.x.at; if (!L.length && !W.free.size) return '';
  return '<h3 class="m3-grp__t">In the simulation<button type="button" class="m3-link" data-rr>Reset</button></h3>' + L.map((r) => '<button type="button" class="m3-row m3-row--i" data-rk="' + esc(r.k) + '"' + (a && a.rk === r.k ? ' aria-current="true"' : '') + '><span class="m3-row__c">' + (r.goal > 0 ? esc(X.gname) + ' ' + dn(r.goal) + ' earlier' : 'No effect on ' + esc(lower(X.gname))) + '</span><span class="m3-row__n">' + esc(X.nameOf(r.k)) + '</span><span class="m3-row__v">' + dn(r.d) + ' earlier</span></button>').join('')
    + [...W.free].map((i) => '<button type="button" class="m3-row m3-row--i" data-rf="' + i + '"><span class="m3-row__c">Planned date ' + day(X.base.ESi[i]) + ' released, select to fix it again</span><span class="m3-row__n">' + esc(X.act(i).activity_name) + '</span><span class="m3-row__v">' + (X.base.ESi[i] - s.r.ESi[i] > 0 ? dn(X.base.ESi[i] - s.r.ESi[i]) + ' earlier' : '') + '</span></button>').join('');
}
/** the chain that decides the date, on a time axis, with the days every step can win */
function path() {
  const { X, S: s, L } = W, P = s.path, z = Math.max(X.base.EFi[X.gi], s.r.EFi[X.gi]), a = X.D0, w = Math.max(1, z - a), x = (d) => (((d - a) / w) * 100).toFixed(2) + '%', tick = []; for (let y = new Date(a * 864e5).getUTCFullYear() + 1; ; y++) { const d = Date.UTC(y, 0, 1) / 864e5; if (d >= z) break; tick.push('<span style="left:' + x(d) + '">' + y + '</span>'); }
  const best = L && L[0], sel = S.x.at && S.x.at.rk, rows = P.S.map((q) => { const b0 = q.going ? a : Math.min(...q.ids.map((i) => X.base.ESi[i])), b1 = Math.max(...q.ids.map((i) => X.base.EFi[i])), g = L && L.find((l) => l.k === q.k), won = g ? g.goal : 0; return '<button type="button" class="m3-row m3-row--i m3-row--g" data-rk="' + esc(q.k) + '"' + (sel === q.k ? ' aria-current="true"' : '') + '><span class="m3-row__n">' + esc(cut(q.n, 52)) + '</span><span class="m3-row__v"' + (best && g === best ? ' data-best' : '') + '>' + (!L ? '…' : won ? 'up to ' + dn(won) : '–') + '</span><i class="m3-gt" aria-hidden="true"><u style="left:' + x(b0) + ';right:' + (100 - parseFloat(x(b1 + 1))).toFixed(2) + '%"></u><b style="left:' + x(q.es) + ';right:' + (100 - parseFloat(x(q.ef + 1))).toFixed(2) + '%"' + (s.rows.some((r) => r.k === q.k && r.d > 0) ? ' data-on' : '') + '></b></i><span class="sr-only">' + day(q.es) + ' to ' + day(q.ef) + '</span></button>'; }).join('');
  const i = P.first, f = P.why === 'plan' ? '<div class="m3-hold"><p>The path starts on a planned date: ' + esc(cut(X.act(i).activity_name, 70)) + ', ' + day(s.r.ESi[i]) + '. What comes before allows ' + dn(P.room) + ' earlier.</p><button type="button" class="ui-btn ui-btn--sm" data-rf="' + i + '">Let this date move</button></div>' : P.why === 'fixed' ? '<div class="m3-hold"><p>The path starts on a fixed date: ' + esc(cut(X.act(i).activity_name, 70)) + ', ' + day(s.r.ESi[i]) + '.</p></div>' : '';
  return '<h3 class="m3-grp__t">Path to <select class="m3-aim" aria-label="Milestone">' + X.goals.concat(X.goals.some((q) => W.M.msAct[q[0]] === X.goal) ? [] : [[W.goal || 'MS-K0-02', X.gname]]).map(([id, n]) => '<option value="' + id + '"' + (W.M.msAct[id] === X.goal ? ' selected' : '') + '>' + esc(n) + '</option>').join('') + '</select></h3><p class="m3-sub">Longest path, and the days each step can win for it</p>' + f + '<div class="m3-ax" aria-hidden="true">' + tick.join('') + '</div>' + rows;
}
/** key milestones: days behind the baseline now and in the simulation */
function stones() {
  const L = W.S.ms.filter((m) => m.s0 != null); if (!L.length) return ''; const mx = Math.max(10, ...L.map((m) => Math.max(m.s0, m.s1))), x = (v) => ((Math.max(0, v) / mx) * 100).toFixed(1) + '%', sim = W.S.won || W.S.ms.some((m) => m.d);
  return '<h3 class="m3-grp__t">Key milestones</h3><p class="m3-sub m3-dkey"><i></i>Forecast' + (sim ? '<i data-on></i>Simulation' : '') + ', days behind the baseline</p>' + L.map((m) => '<div class="m3-db"><span>' + esc(m.n) + '</span><b>' + (m.d ? F.num(m.s0, 0) + ' → ' + dn(m.s1) : dn(m.s0)) + '</b><i aria-hidden="true" style="--a:' + x(m.s0) + ';--b:' + x(m.s1) + '"' + (m.d ? ' data-on' : '') + '></i><small>' + (m.d ? F.date(W.X.iso(m.f1)) + ', forecast ' + F.date(W.X.iso(m.f0)) : F.date(W.X.iso(m.f0))) + '</small></div>').join('');
}
const WHY = { load: 'Reading the schedule logic…', err: 'The schedule logic could not be read. Try again in a moment.', no: 'No relation in the schedule leads to a key milestone, so its dates cannot be simulated.', role: 'This role has no access to the schedule logic.' };
/** fills the list of the panel part by part, so the slider keeps the finger while everything else follows */
export function body(b) {
  if (!ok()) { b.innerHTML = '<p class="m3-none" role="status">' + WHY[!W ? 'load' : W.st === 'no' && W.role ? 'role' : W.st === 'ok' ? 'load' : W.st] + '</p>' + (W && W.st === 'err' ? '<button type="button" class="ui-btn ui-btn--sm m3-again" data-ra>Try again</button>' : ''); return; }
  if (!$('.m3-pull', b)) b.innerHTML = '<section class="m3-pull"><div></div><div></div></section><div></div><div></div><div></div><button type="button" class="m3-link m3-more" data-rp>Open the Recovery plan</button>';
  const [p, c, d, e] = b.children, put = (n, h) => { if (n._h !== h) n.innerHTML = n._h = h; }; put(p.children[0], card()); put(p.children[1], effect()); put(c, chosen()); put(d, path()); put(e, stones());
  const i = $('[data-rs]', p), v = i && (W.pulls.find((q) => q.k === i.dataset.rs) || { d: 0 }).d; if (i) { if (+i.value !== v) i.value = v; i.style.setProperty('--v', (100 * v) / i.max + '%'); const r = W.S.rows.find((q) => q.k === i.dataset.rs); $('output', p).textContent = v && r && r.d ? dn(r.d) + ' earlier' : 'As forecast'; i.setAttribute('aria-valuetext', $('output', p).textContent); }
}
/** clicks in the list; false = not for this view */
export function click(d) {
  if (d.rx != null) spot(null); else if (d.rk) { const a = S.x.at; spot(a && a.rk === d.rk ? null : rowOf(d.rk)); } else if (d.rr != null) reset(); else if (d.rf != null) { const i = +d.rf, f = new Set(W.free); if (!f.delete(i)) f.add(i); W.free = f; count(); show(); } else if (d.ra != null) load(); else if (d.rp != null) HUB.go('recovery'); else return false; return true;
}
export function input(e) { const t = e.target; if (t.dataset.rs) pull(t.dataset.rs, +t.value, true); else if (t.classList.contains('m3-aim')) { aim(t.value); show(); $('.m3-aim', K.root).focus({ preventScroll: true }); } else return false; return true; }
export const settle = (e) => { if (e.target.dataset.rs && ok()) show(); };

/* ---------------- what it says ---------------- */
/** name of a place for a sentence: without the code of a module */
const spoken = (k) => { const a = k.replace(/\+$/, ''), u = K.B.unit(a); return u ? (a === k ? nm(u) : T(tx`${nm(u)} after lift-in`, tx`${nm(u)} setelah pengangkatan`)) : W.X.nameOf(k); };
const gn = () => { const n = W.X.gname; return /^First gas$/.test(n) ? T('first gas', 'first gas') : n; };
export function tell(add) {
  const wait = !W || W.st === 'load'; if (!ok()) { add('r0', wait ? T('One moment, I am reading the schedule logic.', 'Sebentar, logika jadwalnya sedang dibaca.') : T('The schedule logic is not available, so there is no simulation.', 'Logika jadwal tidak tersedia, jadi simulasi belum bisa dijalankan.')); return wait; } const { X, S: s } = W, m = s.ms.find((q) => q.goal), f0 = X.iso(m.f0), f1 = X.iso(m.f1), g = gn(), L = s.rows.filter((r) => r.d > 0), fig = (v, t, r) => ({ n: X.gname, v, t, r }), a = S.x && S.x.at && S.x.at.rk, z = a && X.endOf(a) && reach(a), top = z && L.some((r) => r.k === a && r.d >= z.max);
  if (z && z.max < 1) add('r8', T(tx`${cap(spoken(a))} cannot come any earlier${z.stop ? tx`, because of ${cut(z.stop.n, 60)}` : '. Every step already takes its shortest time'}.`, tx`${cap(spoken(a))} tidak bisa lebih cepat lagi${z.stop ? tx`, masih menunggu ${cut(z.stop.n, 60)}` : ' karena semua langkahnya sudah di durasi terpendek'}.`), { n: W.X.nameOf(a), v: num(0).c + T(' d earlier', ' hari lebih cepat') });
  if (!L.length) {
    add('r1', two(T(tx`${cap(g)} is forecast for ${date(f0)}${m.s0 > 0 ? tx`, ${days(m.s0)} after the baseline${of(X)}` : ''}.`, tx`${cap(g)} diperkirakan ${date(f0)}${m.s0 > 0 ? tx`, ${days(m.s0)} setelah baseline${of(X).replace('of', 'kontrak')}` : ''}.`), T(tx`Right now, ${g} is on ${date(f0)}${m.s0 > 0 ? tx`, ${days(m.s0)} late` : ''}.`, tx`Sekarang ${g} ada di ${date(f0)}${m.s0 > 0 ? tx`, mundur ${days(m.s0)}` : ''}.`)), fig(date(f0, 1), m.s0 == null ? '' : plus(m.s0), R.delay(m.s0)));
    const P = s.path.S.map((q) => spoken(q.k)).filter((n, i, A) => A.findIndex((y) => (y.c ?? y) === (n.c ?? n)) === i), z = P.slice(0, 3); if (z.length) add('r2', T(tx`The date is decided by ${list(z)}${P.length > 3 ? tx`, followed by ${num(P.length - 3)} more ${P.length === 4 ? 'step' : 'steps'}` : ''}.`, tx`Tanggal itu ditentukan oleh ${list(z)}${P.length > 3 ? tx`, lalu ${num(P.length - 3)} langkah lagi` : ''}.`), { n: T('Path to ', 'Jalur ke ') + X.gname, v: num(s.path.S.length).c + T(' steps', ' langkah') }); best(add); return;
  }
  const w = L.map((r) => T(tx`${spoken(r.k)} pulled forward by ${days(r.d)}`, tx`${spoken(r.k)} dimajukan ${days(r.d)}`)), y = L.map((r) => tx`${spoken(r.k)} forward by ${days(r.d)}`), v = s.won; add('r3', v > 0 ? two(T(tx`With ${list(w)}, ${g} moves to ${date(f1)}, ${days(v)} earlier than the forecast.`, tx`Dengan ${list(w)}, ${g} menjadi ${date(f1)}, ${days(v)} lebih cepat dari perkiraan.`), T(tx`If we pull ${list(y)}, ${g} comes in on ${date(f1)}. That's ${days(v)} earlier.`, tx`Kalau ${list(w)}, ${g} jadi ${date(f1)}. Maju ${days(v)}.`)) : two(T(tx`With ${list(w)}, ${g} stays on ${date(f0)}.`, tx`Dengan ${list(w)}, ${g} tetap ${date(f0)}.`), T(tx`Pulling ${list(y)} doesn't help ${g}. It stays on ${date(f0)}.`, tx`${cap(list(w))} pun belum membantu ${g}. Tanggalnya tetap ${date(f0)}.`)), fig(v > 0 ? num(v).c + T(' d earlier', ' hari lebih cepat') : date(f0, 1), v > 0 ? date(f1, 1) : T('not moved', 'tidak bergeser')));
  if (top) add('r9', T(tx`More than ${days(z.max)} is not possible for ${spoken(a)}${z.stop ? tx`, because of ${cut(z.stop.n, 60)}` : ''}.`, tx`Untuk ${spoken(a)}, lebih dari ${days(z.max)} tidak bisa${z.stop ? tx`, masih menunggu ${cut(z.stop.n, 60)}` : ''}.`), { n: W.X.nameOf(a), v: num(z.max).c + T(' d at most', ' hari paling banyak') });
  if (v <= 0) { const r = L[0], f = X.room(r.k.replace(/\+$/, ''), s), h = s.path.S[0]; if (f > 0) add('r4', T(tx`${cap(spoken(r.k))} has ${days(f)} of float. What decides the date is ${spoken(h.k)}.`, tx`${cap(spoken(r.k))} punya float ${days(f)}. Yang menentukan tanggalnya ${spoken(h.k)}.`), { n: 'Float', v: num(f).c + T(' d', ' hari') }); }
  else { const u = saved(); if (u) add('r5', T(tx`That avoids ${money(u)} of delay damages.`, tx`Denda keterlambatan yang bisa dihindari ${money(u)}.`), { n: T('Delay damages avoided', 'Denda yang dihindari'), v: money(u).c }); }
  const M = L.filter((r) => !/^po:/.test(r.k)).flatMap((r) => need(r)).filter((q) => q.set); if (M.length) { const q = M.sort((a, b) => b.set.cost - a.set.cost)[0], e = exec(), c = M.reduce((a, b) => a + b.set.cost, 0), l = q.set.L, en = [], id = []; if (l.addCrews) en.push(tx`${num(l.addCrews)} more ${l.addCrews === 1 ? 'crew' : 'crews'} per shift`), id.push(tx`tambahan ${num(l.addCrews)} kru per shift`); if (l.shifts) en.push('a second shift'), id.push('shift kedua'); if (l.hours) en.push(tx`${num(l.hours)}-hour shifts`), id.push(tx`shift ${num(l.hours)} jam`); if (l.days) en.push('a seven-day week'), id.push('kerja tujuh hari seminggu'); add('r6', T(tx`For ${q.n} that takes ${list(en)}${e && e.costOK ? tx`, about ${money(c)}${M.length > 1 ? ' for all measures' : ''}` : ''}.`, tx`Untuk ${q.n} butuh ${list(id)}${e && e.costOK ? tx`, sekitar ${money(c)}${M.length > 1 ? ' untuk semua langkah' : ''}` : ''}.`), { n: T('Measures', 'Langkah'), v: e && e.costOK ? money(c).c : num(M.length).c, t: how(q) }); }
  if (v <= 0) best(add);
}
/** the step on the path that wins the most */
function best(add) { const l = (W.L || (W.L = W.X.levers(W.S)))[0]; if (l) add('r7', T(tx`The largest gain is in ${spoken(l.k)}, up to ${days(l.goal)}.`, tx`Yang paling besar hasilnya ${spoken(l.k)}, sampai ${days(l.goal)}.`), { n: T('Largest gain', 'Hasil terbesar'), v: num(l.goal).c + T(' d', ' hari'), t: W.X.nameOf(l.k) }); }

/* ---------------- workbook and figures for the report ---------------- */
export function sheets() {
  if (!ok()) return; const { X, S: s } = W, B = K.B, c = (l, k, t, w) => ({ l, k, t, w }), iso = (n) => X.iso(n), A = s.rows.flatMap((r) => r.tasks.map((i) => ({ i, k: X.nameOf(r.k), a: X.act(i) }))), P = s.path.S, M = s.rows.flatMap((r) => need(r).map((m) => Object.assign({ k: X.nameOf(r.k) }, m))), e = exec(), usd = e && e.costOK;
  B.X.book('ADH_Recovery_simulation_' + B.dd, [
    s.rows.length && { name: 'Simulation', title: 'Pulled forward, ' + X.gname + ' ' + F.date(iso(s.r.EFi[X.gi])) + ' instead of ' + F.date(iso(X.base.EFi[X.gi])), rows: s.rows, cols: [c('Place', (r) => X.nameOf(r.k), '', 44), c('Earlier, d', 'd', 'int'), c('Hand-over forecast', (r) => iso(at(X.endOf(r.k), X.base)), '', 18), c('Hand-over simulated', (r) => iso(at(X.endOf(r.k), s.r)), '', 18), c('Activities shortened', (r) => r.tasks.length, 'int', 18), c('Less time', 'less', 'pct'), c(X.gname + ' earlier, d', 'goal', 'int', 20)] },
    { name: 'Key milestones', title: 'Key milestones, forecast and simulation', rows: s.ms, cols: [c('Milestone', 'n', '', 34), c('Baseline', 'bl', '', 13), c('Forecast', (m) => iso(m.f0), '', 13), c('Simulation', (m) => iso(m.f1), '', 13), c('Earlier, d', 'd', 'int'), c('Behind baseline now, d', 's0', 'int', 20), c('Behind baseline simulated, d', 's1', 'int', 24)] },
    A.length && { name: 'Activities', title: 'Activities with a shorter duration, for the schedule update', rows: A, cols: [c('Activity ID', (r) => r.a.id, '', 24), c('Activity', (r) => r.a.activity_name, '', 54), c('Place', 'k', '', 34), c('WBS package', (r) => r.a.wp_id, '', 20), c('Remaining, workdays', (r) => W.M.cpm.rd[r.i], 'int', 18), c('Shortened to, workdays', (r) => s.rd.get(r.i), 'int', 20), c('Forecast finish', (r) => iso(X.base.EFi[r.i]), '', 14), c('Simulated finish', (r) => iso(s.r.EFi[r.i]), '', 15)] },
    M.length && { name: 'Measures', title: 'What the shorter durations take', rows: M, cols: [c('Place', 'k', '', 34), c('Work package', 'n', '', 44), c('Less time needed', 'less', 'pct', 16), c('Measures', (m) => (m.set ? how(m) : m.near ? 'Crews and longer hours give ' + pc(m.near.less, 0) : 'No productivity data'), '', 40), usd && c('Cost, USD', (m) => (m.set ? Math.round(m.set.cost) : ''), 'int', 14)].filter(Boolean) },
    { name: 'Path', title: 'Longest path to ' + X.gname, rows: P, cols: [c('Step', 'n', '', 54), c('Start', (q) => iso(q.es), '', 13), c('Finish', (q) => iso(q.ef), '', 13), c('Activities', (q) => q.ids.length, 'int'), c('Can win, d', (q) => { const l = (W.L || (W.L = X.levers(s))).find((v) => v.k === q.k); return l ? l.goal : 0; }, 'int')] },
  ].filter(Boolean), 'Simulation on the schedule of ' + F.date(B.dd) + ', dates of the project tables are not changed');
}
/** the simulation in figures: null as long as there is none */
export const result = () => { if (!ok()) return null; const { X, S: s } = W, m = s.ms.find((q) => q.goal); return { name: X.gname, f0: X.iso(m.f0), f1: X.iso(m.f1), slip: m.s0, won: s.won, rows: s.rows.filter((r) => r.d > 0).map((r) => ({ k: r.k, n: X.nameOf(r.k), d: r.d, goal: r.goal, less: r.less, hand: hand(r.k), to: X.iso(r.to), need: need(r) })), path: s.path.S.map((q) => ({ k: q.k, n: q.n })), first: { why: s.path.why, n: X.act(s.path.first).activity_name, d: X.iso(s.r.ESi[s.path.first]) }, gains: () => W.L || (W.L = X.levers(s)), dd: saved(), ms: s.ms }; };
export const sim = () => W;
