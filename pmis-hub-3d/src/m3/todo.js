/* Decisions, the last view of the exposure: what the review agrees on, with an owner and a date. Open ones come back every week until they are closed.
   They are kept in the project tables when the Web App has the extension for them (apps_script/Hub.gs), else on this device; the panel says which of the two.
   The proposals come from the other views: what wins days for the milestone, what fell back this week, what is latest. Nothing is decided by itself. */
import { S, K, F, C, $, $$, esc, ic, cut, small, paint, labels, legend, info } from './page.js';
import { spot, late } from './expo.js';
import { main, T, tx, num, days, date } from './brief.js';
import { review } from './review.js';
import * as rec from './recover.js';
import * as chg from './change.js';

const STORE = 'adh-decisions', LONG = 500, PORT = { id: 'decision_id', c: 'contract_id', made: 'review_date', dd: 'data_date', k: 'place_ref', n: 'place_name', t: 'decision', who: 'owner', due: 'due_date', st: 'status', shut: 'closed_date', src: 'source' };
let W = null;                                               // st state, L decisions, at where they are kept, can this role may write, err what went wrong, v version of the list, gone the one removed last
const CH = new Map(), LATER = new Map();                    // fields that wait to be saved, by decision; timers of the typing
const on = () => !!(S.x && S.x.v === 'act' && K.root.isConnected), ok = () => !!(W && W.st === 'ok' && W.key === stamp());
const stamp = () => [(HUB.session || {}).token, K.B.dd, K.B.scope].join('|'), show = () => { IX = null; if (!on()) return; paint(); labels(); legend(); info(); if (K.news) K.news(); };
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
export const over = (r) => r.st === 'OPEN' && !!r.due && r.due < today();
const mine = (r) => K.B.scope === 'ALL' || r.c === K.B.scope, find = (id) => W.L.find((r) => r.id === id), touch = (r, ...f) => { const s = CH.get(r.id) || new Set(); f.forEach((x) => s.add(x)); CH.set(r.id, s); };
const inn = (q) => { const r = {}; for (const k in PORT) r[k] = String(q[PORT[k]] == null ? '' : q[PORT[k]]); return r; }, out = (r, f) => { const q = { decision_id: r.id }; f.forEach((k) => { q[PORT[k]] = r[k] || ''; }); return q; };
const disk = () => { try { localStorage.setItem(STORE + '-t', '1'); localStorage.removeItem(STORE + '-t'); return true; } catch (e) { return false; } };
const kept = () => { const L = HUB.store.get(STORE); return Array.isArray(L) ? L.filter((r) => r && r.id && r.t != null) : []; }, keep = (L) => HUB.store.set(STORE, L, true);

/* ---------------- where they are kept ---------------- */
/** reads the list; in a shared list again when the view is opened a minute later */
export function load() {
  const key = stamp(); IX = null; chg.load(); rec.load(); if (W && W.key === key) { if (W.st === 'ok' && W.at === 'project' && Date.now() - W.t > 6e4) read(W).then(show); return W.p; }
  const w = (W = { key, st: 'load', L: [], at: 'device', can: true, err: '', v: 0, t: 0, gone: null, idea: false }), all = () => { if (w.idea) return; w.idea = true; if (W === w && on()) info(); };
  Promise.all([chg.counted().then(() => K && K.tables), rec.load()]).then(all, all); setTimeout(all, 8000);          // the proposals appear together, so no button moves away under the finger
  w.p = read(w).then(() => { if (W !== w) return; if (w.at === 'device') w.L = kept(); w.st = 'ok'; w.v++; show(); }); return w.p;
}
const read = (w) => { w.t = Date.now(); return HUB.api('review.list', { contract: K.B.scope }, { quiet: true }).then((d) => { if (W !== w || !d || !d.on) return; const own = w.L.filter((r) => CH.has(r.id) || !r.t.trim()), ids = new Set(own.map((r) => r.id)); w.at = 'project'; w.can = d.can !== false; w.L = own.concat((d.rows || []).map(inn).filter((r) => !ids.has(r.id))); if (!typing()) w.v++; }, () => {}); };
const typing = () => { const a = document.activeElement; return !!(a && a.closest && a.closest('.m3-dl') && a.dataset.df); };
/** decisions of this device that the shared list does not have */
const waiting = () => { if (W.at !== 'project' || !W.can) return []; const had = new Set(W.L.map((r) => r.id)); return kept().filter((r) => mine(r) && r.st !== 'CANCELLED' && !had.has(r.id)); };
/** saves what changed; what the shared list does not take stays on this device and can be sent again */
async function save(rows) {
  const w = W; if (w.at === 'device') { rows.forEach((r) => CH.delete(r.id)); keep(w.L.filter((r) => r.st !== 'CANCELLED' && r.t.trim())); return line(); }
  const L = rows.filter((r) => r.t.trim() && CH.has(r.id)).map((r) => { const f = CH.get(r.id); CH.delete(r.id); return [r, f]; }), ids = new Set(L.map(([r]) => r.id)); if (!L.length) return; w.busy = 1 + (w.busy || 0); line();
  try {
    const d = await HUB.api('review.save', { rows: L.map(([r, f]) => out(r, f)) }, { quiet: true }); let more = false; w.err = ''; keep(kept().filter((r) => !ids.has(r.id)));
    for (const q of (d && d.rows) || []) { const r = w.L.find((x) => x.id === q.decision_id), n = inn(q); if (r && !CH.has(r.id) && Object.keys(n).some((k) => n[k] !== r[k])) { Object.assign(r, n); more = true; } } if (more && !typing()) w.v++;
  } catch (e) { L.forEach(([r, f]) => touch(r, ...f)); w.err = String((e && e.message) || 'The Web App did not answer.'); keep(kept().filter((r) => !ids.has(r.id)).concat(L.map(([r]) => r))); }
  w.busy--; line();
}
const soon = (r) => { clearTimeout(LATER.get(r.id)); LATER.set(r.id, setTimeout(() => { LATER.delete(r.id); if (W && W.L.includes(r)) save([r]); }, 900)); };
addEventListener('pagehide', () => { if (W && LATER.size) save(W.L.filter((r) => LATER.has(r.id))); });

/* ---------------- the list ---------------- */
/** the contract a place belongs to: the one with most of its work */
const contract = (k) => { if (K.B.scope !== 'ALL') return K.B.scope; const u = K.B.unit(k), M = {}; for (const o of (u && u.a) || []) { const c = (K.B.d.act[o.id] || {}).contract_id; if (c) M[c] = (M[c] || 0) + (o.w || 1); } return Object.keys(M).sort((a, b) => M[b] - M[a])[0] || 'K0'; };
/** q = {t text, k place, n its name, id where the proposal came from, who, due} */
export function add(q) {
  const d = today(), r = { id: 'RD-' + d.replace(/-/g, '') + '-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b & 31]).join(''), c: contract(q.k), made: d, dd: K.B.dd, k: q.k || '', n: q.n || '', t: (q.t || '').slice(0, LONG), who: q.who || '', due: q.due || '', st: 'OPEN', shut: '', src: q.id || '' };
  W.L.unshift(r); W.v++; W.gone = null; touch(r, ...Object.keys(PORT).filter((k) => k !== 'id')); if (r.t) save([r]); return r;
}
export const open = () => (W ? W.L.filter((r) => r.st === 'OPEN' && mine(r)).sort((a, b) => over(b) - over(a) || (a.due || '9').localeCompare(b.due || '9') || (a.made < b.made ? -1 : a.made > b.made ? 1 : 0)) : []);
const closed = () => (W ? W.L.filter((r) => r.st === 'DONE' && mine(r)).sort((a, b) => (a.shut < b.shut ? 1 : a.shut > b.shut ? -1 : 0)) : []);
/** the order that is not delivered and has the least float to its need date */
export const urgent = () => late().item.filter((x) => x.p && !x.p.delivered).sort((a, b) => (a.p.float ?? 999) - (b.p.float ?? 999) || b.d - a.d)[0];
/** topics for the review, from the figures of the project; k = place in the model, why = what it rests on */
export function suggest() {
  const L = [], B = K.B, r = rec.result(), c = chg.result(1), Q = late(), low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), dn = (v) => F.num(v, 0) + ' d', put = (id, k, t, why) => { const u = k && (K.has[k] || B.F[k]) ? B.unit(k) : null; L.push({ id, k: u ? k : '', n: u ? u.name : '', t, why: why || '' }); };
  if (r && r.won > 0) put('sim:' + r.rows.map((x) => x.k + x.d).join(), rec.rowOf(r.rows[0].k).k, 'Carry out the recovery: ' + r.rows.slice(0, 2).map((x) => cut(x.n, 70) + ', ' + dn(x.d) + ' earlier').join(' and ') + '.', r.name + ' ' + F.date(r.f1) + ' instead of ' + F.date(r.f0));
  else if (r && r.gains().length) { const g = r.gains()[0]; put('rec:' + g.k, rec.rowOf(g.k).k, 'Shorten ' + cut(g.n, 90) + '.', 'Wins up to ' + dn(g.goal) + ' for ' + low(r.name)); }
  if (r && r.first.why === 'plan') put('plan:' + r.first.n, '', 'Check whether ' + cut(r.first.n, 90) + ' can start before ' + F.date(r.first.d) + '.', 'Planned date at the start of the path to ' + low(r.name));
  const w = c && c.bad[0]; if (w) { const m = w.W.slice().sort((a, b) => a.d - b.d)[0]; put('chg:' + w.k, w.k, 'Bring ' + w.n + ' back to its plan.', 'Lost ' + F.num(Math.abs(w.d), 1) + ' pp in the last week' + (m && m.d < -0.05 ? ', mainly ' + cut(m.n, 60) : '')); }
  const l = Q.blk.find((x) => x.l); if (l) put('lift:' + l.k, l.k, 'Confirm the lift-in of ' + l.n + ' on ' + F.date(l.fc) + '.', dn(l.d) + ' after the baseline');
  const p = urgent(); if (p) put('po:' + p.p.po, p.k, 'Expedite ' + cut(p.p.title || p.n, 70) + ', ' + p.p.po + '.', 'Delivery ' + F.date(p.p.delFc || p.p.delBl) + (p.p.float != null && p.p.float < 0 ? ', ' + dn(-p.p.float) + ' after the need date' : ', ' + dn(p.d) + ' after the baseline'));
  const s = Q.sec[0], a = s && main(B.unit(s.k)); if (a) put('sec:' + s.k + a.id, s.k, 'Agree on a recovery date for ' + cut(a.n, 90) + '.', 'Largest delay in ' + s.n + ', ' + dn(a.ef - a.f0));
  const had = new Set(open().map((x) => x.src)); return L.filter((x) => !had.has(x.id));
}

/* ---------------- colours and name tags ---------------- */
let IX = null;                                              // open decisions by place, for one drawing of the model
const by = (u) => { if (!IX) IX = { L: open(), m: new Map() }; let L = IX.m.get(u); if (!L) IX.m.set(u, (L = IX.L.filter((r) => r.k === u || (r.k.length === 3 && u.slice(0, 3) === r.k)))); return L; }, tone = (L) => (L.some(over) ? 'crit' : 'warn');
export const look = (o) => { const L = o.u ? by(o.u) : []; return { c: L.length ? tone(L) : 'dv-0' }; };
export const weight = () => 1;
/** decisions for a whole section have one tag, not one at each of its areas */
export const whole = () => [...new Set(open().map((r) => r.k))].filter((k) => k.length === 3 && place(k)).map((k) => ({ k, n: K.B.unit(k).name }));
export const tagOf = (u) => { const L = by(u).filter((r) => r.k === u); return L.length ? { c: tone(L), t: L.length + (L.length === 1 ? ' decision' : ' decisions') } : null; };
export const KEY = () => ['Decisions', 'Open decisions, by area', [['crit', 'Overdue'], ['warn', 'Open'], ['dv-0', 'None']]];
export const tally = (n) => { for (const u of Object.keys(K.has)) if (u.length > 3 && K.B.k(K.B.unit(u))) { const L = by(u); n[L.length ? tone(L) : 'dv-0']++; } };
export const hint = (q) => (q && q.t) || '';
const place = (k) => { const u = k && K.B.unit(k); return u ? { id: k, k, n: u.name, kind: 'act' } : null; };
export const hit = (o) => (o && o.u ? place(o.u) : null), rowFor = (r) => place(r && r.k);

/* ---------------- the panel ---------------- */
export function head() {
  if (!ok()) return '<p class="m3-code">What the review agrees on, with an owner and a date</p>'; const L = open(), o = L.filter(over).length, free = L.filter((r) => !r.who.trim()).length;
  return '<div class="m3-big"><b>' + F.int(L.length) + '</b><span>' + (L.length === 1 ? 'open decision' : 'open decisions') + (o ? ', ' + F.int(o) + ' overdue' : '') + (free ? ', ' + F.int(free) + ' without an owner' : '') + '</span></div><div class="m3-dn">' + (read1() ? '' : '<button type="button" class="ui-btn ui-btn--sm" data-dn>' + ic('plus', 'sm') + 'New decision</button>') + '<button type="button" class="ui-btn ui-btn--sm" data-rv>' + ic('m3-play', 'sm') + 'Weekly review</button></div>';
}
const read1 = () => W.at === 'project' && !W.can;
const note = () => { if (W.busy) return 'Saving…'; if (W.err) return '<b>Not saved in the project tables.</b> ' + esc(W.err) + ' Kept on this device. <button type="button" class="m3-link" data-dr>Try again</button>'; if (W.at === 'project') { const n = waiting().length; return (W.can ? 'Saved in the project tables, for everyone with access.' : 'From the project tables. Your role can read them.') + (n ? ' <button type="button" class="m3-link" data-du>Add ' + F.int(n) + ' from this device</button>' : ''); } return (disk() ? 'Kept on this device only.' : 'Kept until this page is closed.') + ' The report takes them to the others.'; };
const line = () => { const n = on() && $('.m3-where', K.root), h = n && note(); if (n && n._h !== h) n.innerHTML = n._h = h; };
const row = (r) => { const o = over(r), ro = read1() ? ' readonly' : '', a = S.x.at; return '<div class="m3-dc" data-id="' + esc(r.id) + '"' + (o ? ' data-late' : '') + (a && a.k && a.k === r.k ? ' data-on' : '') + '><textarea rows="2" maxlength="' + LONG + '" data-df="t" aria-label="Decision"' + ro + ' placeholder="What was agreed">' + esc(r.t) + '</textarea><div><label><span>Owner</span><input type="text" class="ui-input" maxlength="80" data-df="who" list="m3-own" autocomplete="off" spellcheck="false" value="' + esc(r.who) + '"' + ro + '></label><label><span>Due</span><input type="date" class="ui-input" data-df="due" value="' + esc(r.due) + '"' + ro + '></label></div><p><span>' + [o ? '<b data-rag="crit">' + F.num(C.days(today(), r.due), 0) + ' d overdue</b>' : '', r.made < today() ? 'since ' + F.date(r.made) : '', place(r.k) && r.n ? '<button type="button" class="m3-link" data-dk="' + esc(r.k) + '">' + esc(cut(r.n, 30)) + '</button>' : ''].filter(Boolean).join(', ') + '</span>' + (ro ? '' : '<button type="button" class="ui-iconbtn" data-dx="' + esc(r.id) + '" aria-label="Remove this decision" data-tip="Remove">' + ic('trash', 'sm') + '</button><button type="button" class="ui-btn ui-btn--sm" data-dd="' + esc(r.id) + '">' + ic('check', 'sm') + 'Close</button>') + '</p></div>'; };
export function body(b) {
  if (!ok()) { b.innerHTML = '<p class="m3-none" role="status">Reading the decisions…</p>'; b._v = null; return; }
  if (!$('.m3-dl', b)) { b.innerHTML = '<p class="m3-sub m3-where" role="status"></p><div class="m3-dl"></div><div></div><div></div><datalist id="m3-own"></datalist>'; b._v = null; } const [, l, s, c, d] = b.children, put = (n, h) => { if (n._h !== h) n.innerHTML = n._h = h; }, at = S.x.at && S.x.at.k, v = W.v + '|' + at; line();
  if (b._v !== v) {
    const far = b._v && b._v.split('|')[0] === String(W.v); b._v = v; const L = open(), g = W.gone; if (far) $$('.m3-dc', l).forEach((n) => { n.toggleAttribute('data-on', !!at && (find(n.dataset.id) || {}).k === at); }); else l.innerHTML = (g ? '<p class="m3-sub">Removed: ' + esc(cut(g.r.t, 60)) + ' <button type="button" class="m3-link" data-dz>Put it back</button></p>' : '') + (L.length ? L.map(row).join('') : g ? '' : '<p class="m3-none">No open decision. Take over a proposal below, or write a new one.</p>');
    const n = at && $('.m3-dc[data-on]', l); if (n && far) n.scrollIntoView({ block: 'nearest' });
  }
  const P = read1() || !W.idea ? [] : suggest(), Z = closed(), few = Z.slice(0, W.all ? 200 : 5);
  put(s, !W.idea && !read1() ? '<p class="m3-none" role="status">Collecting proposals from the project data…</p>' : P.length ? '<h3 class="m3-grp__t">Proposed from the project data</h3>' + P.map((q) => '<div class="m3-pr"><span>' + esc(q.t) + '</span><button type="button" class="ui-btn ui-btn--sm" data-da="' + esc(q.id) + '" aria-label="Add: ' + esc(q.t) + '">' + ic('plus', 'sm') + 'Add</button><small>' + esc(q.why) + '</small></div>').join('') : '');
  put(c, Z.length ? '<h3 class="m3-grp__t">Closed<b>' + F.int(Z.length) + '</b></h3>' + few.map((r) => '<div class="m3-pr"><span>' + esc(r.t) + '</span>' + (read1() ? '' : '<button type="button" class="m3-link" data-dd="' + esc(r.id) + '" aria-label="Open again: ' + esc(r.t) + '">Open again</button>') + '<small>' + esc([r.who, r.shut ? 'closed ' + F.date(r.shut) : ''].filter(Boolean).join(', ')) + '</small></div>').join('') + (Z.length > few.length ? '<button type="button" class="m3-link m3-more" data-dm>' + F.int(Z.length - few.length) + ' more</button>' : '') : '');
  put(d, [...new Set(W.L.map((r) => r.who.trim()).filter(Boolean))].slice(0, 40).map((x) => '<option value="' + esc(x) + '"></option>').join(''));
}
/** a new decision that is open for writing: the cursor stands where something is missing */
export function write(q) { const r = add(q); show(); field(r.id, !r.t ? 't' : !r.who ? 'who' : 'due'); return r; }
const field = (id, f) => { const n = $$('.m3-dc', K.root).find((e) => e.dataset.id === id), i = n && $('[data-df=' + f + ']', n); if (i) { i.focus({ preventScroll: true }); n.scrollIntoView({ block: small() ? 'start' : 'nearest' }); } };          // on a phone the keyboard takes the lower half
export function click(d) {
  if (d.rv != null) review(); else if (d.dn != null) { if (!ok()) return true; const u = S.x.at && place(S.x.at.k), r = add(u ? { k: u.k, n: u.n } : {}); show(); field(r.id, 't'); }
  else if (d.da) { const q = suggest().find((x) => x.id === d.da); if (q) { const r = add(q); show(); field(r.id, 'who'); } }
  else if (d.dd) { const r = find(d.dd), z = r && r.st === 'DONE'; if (r) { r.st = z ? 'OPEN' : 'DONE'; r.shut = z ? '' : today(); touch(r, 'st', 'shut'); W.v++; W.gone = null; save([r]); show(); } }
  else if (d.dx) { const r = find(d.dx); if (r && r.t.trim()) { W.gone = { r }; r.st = 'CANCELLED'; r.shut = today(); touch(r, 'st', 'shut'); save([r]); } else if (r) { W.L.splice(W.L.indexOf(r), 1); CH.delete(r.id); } W.v++; show(); const n = $('[data-dz]', K.root) || $('[data-dn]', K.root); if (n) n.focus(); }
  else if (d.dz != null) { const r = W.gone.r; W.gone = null; r.st = 'OPEN'; r.shut = ''; touch(r, 'st', 'shut'); W.v++; save([r]); show(); field(r.id, 't'); }
  else if (d.dm != null) { W.all = true; info(); } else if (d.dr != null) save(W.L.filter((r) => CH.has(r.id)));
  else if (d.du != null) { const L = waiting(); L.forEach((r) => { W.L.push(r); touch(r, ...Object.keys(PORT).filter((k) => k !== 'id')); }); W.v++; save(L).then(show); show(); }
  else if (d.dk) { const a = S.x.at; spot(a && a.k === d.dk ? null : place(d.dk)); } else return false; return true;
}
export function input(e) { const t = e.target, f = t.dataset && t.dataset.df, n = f && t.closest('.m3-dc'), r = n && find(n.dataset.id); if (!r) return false; r[f] = t.value; touch(r, f); soon(r); return true; }
/** a field was left: the head, the colours and the mark of an overdue one follow */
export function settle(e) { const n = e.target.dataset && e.target.dataset.df && e.target.closest('.m3-dc'), r = n && find(n.dataset.id); if (!r) return; n.toggleAttribute('data-late', over(r)); const h = $('.m3-xh', K.root), x = head(); if (h && h._h !== x) h.innerHTML = h._h = x; IX = null; paint(); labels(); legend(); }

/* ---------------- what it says ---------------- */
const bare = (r) => cut(r.t.trim().replace(/[.!?\s]+$/, ''), 120);
export function tell(add) {
  if (!ok()) { add('a0', T('One moment, I am reading the decisions.', 'Sebentar, daftar keputusannya sedang dibaca.')); return true; } const L = open(), o = L.filter(over), free = L.filter((r) => !r.who.trim()).length, nx = L.find((r) => r.due && !over(r)), P = suggest(), N = T('Open decisions', 'Keputusan terbuka');
  if (!L.length) add('a1', P.length ? T(tx`There is no open decision yet. The data suggests ${num(P.length)} ${P.length === 1 ? 'topic' : 'topics'}; choose what you want to agree on.`, tx`Belum ada keputusan yang terbuka. Dari datanya ada ${num(P.length)} usulan, tinggal pilih mana yang disepakati.`) : T('There is no open decision.', 'Tidak ada keputusan yang terbuka.'), { n: N, v: '0' });
  else add('a1', T(tx`${num(L.length)} ${L.length === 1 ? 'decision is' : 'decisions are'} open${o.length ? tx`, ${num(o.length)} of them overdue` : ''}${free ? tx`, and ${num(free)} still ${free === 1 ? 'needs' : 'need'} an owner` : ''}.`, tx`Ada ${num(L.length)} keputusan terbuka${o.length ? tx`, ${num(o.length)} di antaranya lewat tenggat` : ''}${free ? tx`, dan ${num(free)} belum punya penanggung jawab` : ''}.`), { n: N, v: String(L.length), r: o.length ? 'crit' : '', w: o.length ? num(o.length).c + T(' overdue', ' lewat tenggat') : '' });
  if (o[0]) add('a2', T(tx`Overdue the longest: ${bare(o[0])}. It was due on ${date(o[0].due)}.`, tx`Yang paling lama lewat: ${bare(o[0])}. Tenggatnya ${date(o[0].due)}.`), { n: T('Overdue', 'Lewat tenggat'), v: num(C.days(today(), o[0].due)).c + T(' d', ' hari'), t: cut(o[0].t, 90) });
  if (nx) add('a3', T(tx`Next is ${bare(nx)}, due on ${date(nx.due)}${nx.who.trim() ? tx`, with ${nx.who.trim()}` : ''}.`, tx`Berikutnya ${bare(nx)}, tenggatnya ${date(nx.due)}${nx.who.trim() ? tx`, oleh ${nx.who.trim()}` : ''}.`), { n: T('Next due', 'Tenggat berikutnya'), v: date(nx.due, 1), t: nx.who.trim() });
}

/* ---------------- workbook and list for the report ---------------- */
export function sheets() { if (!ok()) return; const c = (l, k, w) => ({ l, k, t: '', w }), Z = open().concat(closed()); K.B.X.book('ADH_Decisions_' + today(), [{ name: 'Decisions', title: 'Decisions of the weekly review', rows: Z, cols: [c('No.', 'id', 22), c('Contract', 'c', 10), c('Agreed', 'made', 12), c('Decision', 't', 80), c('Place', 'n', 30), c('Owner', 'who', 24), c('Due', 'due', 12), c('Status', (r) => (over(r) ? 'Overdue' : r.st === 'DONE' ? 'Closed' : 'Open'), 12), c('Closed', 'shut', 12)] }], 'Decisions, ' + F.date(today())); }
export const sim = () => W, mayWrite = () => ok() && !read1(), redraw = () => show();
export const result = () => (ok() ? { open: open(), closed: closed(), at: W.at } : null);
