/* The weekly exposure report: one page for the review, written from the views of the exposure, so its figures are those on the screen.
   It holds the position, a picture of the vessel, the S-curve, what changed in the week, what is behind the baseline, what decides first gas, and the decisions.
   pdf.js writes the file; the picture has the same size and view from every device. */
import { K, F, still } from './page.js';
import { late } from './expo.js';
import { exec, settled } from './brief.js';
import { pdf, jpeg, width, fit, wrap } from './pdf.js';
import * as rec from './recover.js';
import * as chg from './change.js';
import * as act from './todo.js';

const M = 34, dn = (v) => F.num(v, 0) + ' d', pc = (v, d) => F.num(v * 100, d == null ? 1 : d) + '%', plain = (s) => String(s || '').replace(/\s*\(.*$/, ''), low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), sign = (v, d) => (Math.abs(v) < 0.5 / Math.pow(10, d == null ? 1 : d) ? '' : v < 0 ? '−' : '+') + F.num(Math.abs(v), d == null ? 1 : d), n1 = (n, a, b) => F.int(n) + ' ' + (n === 1 ? a : b);
/** a date with its full year, for the head of the page */
const day = (d) => F.date(d).replace(/ (\d\d)$/, (m, y) => ' ' + String(d).slice(0, 2) + y);
/** a name shortened in the middle when its end tells it from the others: “Commissioning … stream 02” */
const mid = (s, w, z) => { if (width(s, z) <= w) return s; const i = s.lastIndexOf(' – '), t = i > 0 ? s.slice(i + 3) : ''; return t && width('…  ' + t, z) < w * 0.6 ? fit(s.slice(0, i) + ' ' + '~'.repeat(40), w - width(' ' + t, z), z).replace(/~+/g, '') + ' ' + t : fit(s, w, z); };
/** as many names of a list as two lines take */
const some = (a, L, w, z) => { let n = L.length; const s = () => a + L.slice(0, n).join(', ') + '.'; while (n > 1 && wrap(s(), w, z).length > 2) n--; return s(); };
let busy = null;

/** everything the page says, as plain figures */
export function facts() {
  const B = K.B, e = exec() || {}, p = e.progress, c = e.completion, Q = late(), r = rec.result(), w = chg.result(1), d = act.result(), cost = e.costOK && e.evm, dd = e.costOK ? e.sections.filter((s) => !s.done && s.float_tfc < 0).reduce((s, x) => s + (x.dd_exposure || 0), 0) : null, X = r && rec.sim().X, G = r ? r.gains() : [];
  const row = (x) => ({ n: (x.k && /^F[12]0-/.test(x.k) && !x.bk && !x.tag && !x.tags ? x.k.slice(4) + ' ' : x.bk ? x.bk + ' ' : '') + x.n, fc: x.fc, d: x.d, c: x.c });
  return {
    project: HUB.settings.PROJECT || '', scope: B.scope === 'ALL' ? 'all contracts' : 'contract ' + B.scope, dd: B.dd, made: act.today(), p, cost, cut: HUB.data.meta.cost_cutoff, c: c && c.fc && !c.done ? { n: plain(c.name), fc: c.fc, slip: c.slip } : null, dd1: dd,
    count: { sec: [Q.sec.length, Q.all.sec], area: [Q.area.length, Q.all.area], blk: Q.blk.length, item: Q.item.length }, late: ['sec', 'blk', 'item'].map((k) => [k, Q[k].slice(0, 3).map(row)]), max: Math.max(1, ...['sec', 'blk', 'item'].map((k) => (Q[k][0] || {}).d || 0)),
    w: w && { from: w.from, all: w.all, bad: w.bad.slice(0, 3).map((x) => ({ n: x.n, d: x.d })), good: w.good.slice(0, 3).map((x) => ({ n: x.n, d: x.d })), nb: w.bad.length, ng: w.good.length, done: w.done.length, groups: w.groups, ms: w.D ? w.D.ms.filter((m) => m.d) : [], msAll: w.D ? w.D.ms.length : 0, upd: w.D && w.D.from },
    r: r && { n: r.name, f0: r.f0, f1: r.f1, won: r.won, dd: r.dd, rows: r.rows, first: r.first, D0: X.D0, path: rec.sim().S.path.S.map((s) => ({ n: s.n, es: s.es, ef: s.ef, g: (G.find((x) => x.k === s.k) || {}).goal || 0 })), best: G[0] && { n: G[0].n, d: G[0].goal } },
    d: d && { L: d.open.map((x) => ({ t: x.t, who: x.who, due: x.due, late: act.over(x) })), P: act.suggest().map((x) => ({ t: x.t, why: x.why })) }, curve: B.curve,
  };
}
/** colours of the kit for paper */
export function inks() { const d = document.createElement('div'), o = {}; d.className = 'ui-paper'; d.style.cssText = 'position:absolute;visibility:hidden;width:0;height:0'; K.root.appendChild(d); for (const t of ['text', 'text-2', 'border', 'surface-2', 'crit', 'warn', 'ok', 'neutral', 'accent', 'chart-pv', 'chart-actual', 'sv-0', 'sv-1', 'sv-2', 'sv-3', 'sv-4', 'cs-0', 'cs-e', 'cs-p', 'cs-c', 'cs-i', 'cs-k', 'bt', 'dv-0', 'dv-p2', 'dv-p4']) { const i = document.createElement('i'); i.style.cssText = 'transition:none!important;color:var(--' + t + ')'; d.appendChild(i); o[t] = getComputedStyle(i).color.match(/[\d.]+/g).slice(0, 3).map((v) => v / 255); } d.remove(); return o; }

/* ---------------- the page ---------------- */
export function compose(q, I, img, o) {
  const title = 'Weekly exposure report', D = pdf({ title: title + ', ' + q.project + ', ' + F.date(q.dd) }), W = D.W - 2 * M, R = M + W, G = 20, cw = (W - G) / 2, x2 = M + cw + G, ink = I.text, soft = I['text-2'], thin = I.border, T = D.text, sm = { size: 7.5, c: soft }, tx = { size: 8, c: ink };
  const head = (t, x, y, w, note) => { D.line(x, y, x + w, y, ink, 0.75); const e = T(t, x, y + 12.5, { size: 9.5, bold: true, c: ink }); if (note) T(note, x + w, y + 12.5, { size: 7.5, c: soft, a: 'right', w: w - (e - x) - 8 }); return y + 26; }, right = (s, x, y, z) => T(s, x, y, Object.assign({}, tx, z, { a: 'right' }));
  /* title */
  T(title, M, M + 14, { size: 17, bold: true, c: ink }); T([q.project, q.scope].filter(Boolean).join(', '), M, M + 28, { size: 9, c: soft }); right('Data date ' + day(q.dd), R, M + 14, { size: 9.5, bold: true }); right('Printed ' + day(q.made), R, M + 28, sm);
  /* key figures */
  const p = q.p, c = q.c, v = q.cost, KP = [p && ['Progress', pc(p.actual), 'plan ' + pc(p.plan) + ', ' + sign(p.var_pp) + ' pp', p.var_pp < -0.05], p && ['Schedule performance', F.num(p.spi, 2), p.spi_prev ? 'SPI, a week ago ' + F.num(p.spi_prev, 2) : 'SPI', p.spi < 0.95], v && v.cpi != null && ['Cost performance', F.num(v.cpi, 2), 'CPI, EAC ' + F.usd(v.eac), v.cpi < 0.95], c && [c.n, day(c.fc), c.slip ? dn(Math.abs(c.slip)) + (c.slip > 0 ? ' after' : ' before') + ' the baseline' : 'on the baseline', c.slip > 0], q.dd1 ? ['Delay damages exposure', F.usd(q.dd1), 'late contract sections', true] : ['Areas behind the baseline', q.count.area[0] + ' of ' + q.count.area[1], 'forecast after the baseline', q.count.area[0] > 0]].filter(Boolean);
  let y = M + 42; const kw = W / KP.length; D.line(M, y, R, y, ink, 0.75); KP.forEach(([l, a, n, bad], i) => { const x = M + i * kw + (i ? 9 : 0); if (i) D.line(M + i * kw, y + 8, M + i * kw, y + 46, thin, 0.5); T(width(l, 7.5) > kw - 12 ? l.split(/ & |, /)[0] : l, x, y + 14, Object.assign({ w: kw - 12 }, sm)); T(a, x, y + 32, { size: 15, bold: true, c: ink, w: kw - 10 }); if (bad) D.box(x, y + 38.6, 4.5, 4.5, I.crit); T(n, x + (bad ? 7.5 : 0), y + 43, { size: 7, c: soft, w: kw - 18 }); }); y += 56;
  /* the vessel */
  const ph = (W * img.h) / img.w; D.picture(img, M, y, W, ph); y += ph + 10; { let x = T('Days behind the baseline, by area', M, y, { size: 7.5, bold: true, c: ink }) + 12; for (const [t, s] of [['sv-0', 'On time or finished'], ['sv-1', '1–14 d'], ['sv-2', '15–30 d'], ['sv-3', '31–60 d'], ['sv-4', 'more than 60 d']].concat(K.B.scope === 'ALL' ? [] : [['cs-0', 'Other contracts']])) { D.box(x, y - 5.8, 7, 7, I[t], thin); x = T(s, x + 10, y, sm) + 11; } T(o && o.note ? o.note : '', R, y, Object.assign({ a: 'right' }, sm)); } y += 9;
  /* S-curve | the week */
  const y1 = y; { const cv = q.curve, wk = cv.weeks, h = 78, a = Date.parse(wk[0]), z = Date.parse(wk[wk.length - 1]), y0 = head('Progress', M, y, cw), X0 = M + 22, w = cw - 26, X = (t) => X0 + ((Date.parse(t) - a) / (z - a)) * w, Y = (s) => y0 + h - s * h, now = wk.map((x) => x <= q.dd), last = cv.i != null ? cv.i : now.lastIndexOf(true), line = (A, n, st) => D.poly(wk.slice(0, n + 1).map((t, i) => [X(t), Y((A[i] || 0) / cv.bac)]), st);
    for (const s of [0, 0.5, 1]) { D.line(X0, Y(s), X0 + w, Y(s), thin, 0.5); T(F.num(s * 100, 0) + '%', X0 - 4, Y(s) + 2.6, { size: 7, c: soft, a: 'right' }); } for (let j = new Date(a).getUTCFullYear() + 1; Date.UTC(j, 0, 1) < z; j++) { const x = X(j + '-01-01'); D.line(x, y0 + h, x, y0 + h + 3, thin, 0.5); T(String(j), x, y0 + h + 10, { size: 7, c: soft, a: 'centre' }); }
    D.line(X(q.dd), y0, X(q.dd), y0 + h, I.warn, 0.75); line(cv.cumPv, wk.length - 1, { c: I['chart-pv'], w: 1.2 }); line(cv.cumEv, last, { c: I['chart-actual'], w: 1.8 }); let e = M + cw; for (const [s, k, b] of [['Actual', 'chart-actual', 1.8], ['Plan', 'chart-pv', 1.2]]) { e = e - width(s, 7.5); T(s, e, y1 + 12.5, sm); D.line(e - 15, y1 + 10, e - 4, y1 + 10, I[k], b); e -= 24; } T('Data date', X(q.dd) + 3, y0 + 6, { size: 7, c: soft }); y = y0 + h + 14; }
  { const w = q.w; let r = head('Changes in the last week', x2, y1, cw, w ? 'since ' + F.date(w.from) : ''); if (!w) T('There is no earlier week to compare with.', x2, r, sm); else {
    const g = w.all, L = w.bad.map((x) => [x, 'sv-3']).concat(w.good.map((x) => [x, 'dv-p4'])), mx = Math.max(0.1, ...L.map(([x]) => Math.abs(x.d))), bx = x2 + 178, bw = 30; T('Gained ' + F.num(g.gain, 1) + ' pp, planned ' + F.num(g.plan, 1) + ' pp. Gap to the plan ' + sign(g.g1) + ' pp, was ' + sign(g.g0) + ' pp.', x2, r - 1, Object.assign({ w: cw }, tx)); r += 12;
    L.forEach(([x, k]) => { T(x.n, x2, r, Object.assign({ w: 140 }, tx)); D.line(bx, r - 6.5, bx, r + 2.5, soft, 0.5); const b = (Math.abs(x.d) / mx) * bw; D.box(x.d < 0 ? bx - b : bx, r - 5.4, b, 5.4, I[k]); right(sign(x.d) + ' pp', x2 + cw, r); r += 10.6; }); r += 1.5;
    const note = Object.assign({ n: 2, line: 9.4 }, sm); { const s = n1(w.nb, 'area', 'areas') + ' fell further behind, ' + F.int(w.ng) + ' caught up.'; r = D.para(w.done ? some(s + ' Finished: ', w.groups.map((x) => x.n + ' ' + x.en), cw, 7.5) : s, x2, r, cw, note); } const ms = w.ms.filter((m) => m.d > 0).slice(0, 4); if (ms.length) r = D.para(some('Moved since the schedule update of ' + F.date(w.upd) + ': ', ms.map((m) => m.n + ' ' + dn(m.d) + ' later'), cw, 7.5), x2, r + 1, cw, note); r -= 4; y = Math.max(y, r); } }
  /* behind the baseline | what decides first gas */
  y += 9; const y3 = y; let ya = head('Behind the baseline', M, y, cw, q.count.area[0] + ' of ' + q.count.area[1] + ' areas'), yb = y; { const nx = M + cw - 118, name = { sec: 'Sections, ' + q.count.sec[0] + ' of ' + q.count.sec[1], blk: 'Module lift-in and block erection, ' + F.int(q.count.blk), item: 'Equipment installation, ' + F.int(q.count.item) };
    for (const [k, L] of q.late) { T(name[k], M, ya, { size: 7.5, bold: true, c: soft }); if (k === 'sec') T('Forecast', nx, ya, sm); ya += 10.4; if (!L.length) { T('Nothing behind the baseline.', M, ya, sm); ya += 10.4; } for (const x of L) { T(x.n, M, ya, Object.assign({ w: cw - 124 }, tx)); T(F.date(x.fc), nx, ya, Object.assign({}, tx, { size: 7.5 })); const b = (x.d / q.max) * 34; D.box(nx + 52, ya - 5.4, b, 5.4, I[x.c]); right(dn(x.d), M + cw, ya); ya += 10.4; } ya += 2.6; } }
  { const r = q.r; yb = head('What decides ' + (r ? low(r.n) : 'first gas'), x2, y, cw, r ? 'forecast ' + F.date(r.f0) : ''); if (!r) T('The schedule logic is not available for this contract or role.', x2, yb, sm); else {
    const P = r.path, more = Math.max(0, P.length - 7), L = P.slice(0, 7), day = 864e5, a = r.D0, z = Math.max(...P.map((s) => s.ef)), gx = x2 + 138, gw = 72, X = (d) => gx + ((d - a) / Math.max(1, z - a)) * gw; for (let j = new Date(a * day).getUTCFullYear() + 1; Date.UTC(j, 0, 1) / day < z; j++) { const x = X(Date.UTC(j, 0, 1) / day); D.line(x, yb + 3, x, yb + 2 + L.length * 10.4, thin, 0.5); T(String(j), x, yb, { size: 7, c: soft, a: 'centre' }); } T('Step', x2, yb, sm); right('Can win', x2 + cw, yb, sm); yb += 10.4;
    L.forEach((s) => { T(mid(s.n, 130, 8), x2, yb, tx); D.box(X(s.es), yb - 5.4, Math.max(1.2, X(s.ef + 1) - X(s.es)), 5.4, s.g ? I['chart-actual'] : I.neutral); right(s.g ? dn(s.g) : '–', x2 + cw, yb); yb += 10.4; }); if (more) { T(n1(more, 'more step', 'more steps') + ' up to ' + low(r.n) + '.', x2, yb, sm); yb += 10.4; } yb += 2.6;
    if (r.won > 0) { const N = r.rows.flatMap((x) => x.need.filter((m) => m.set)), usd = N.reduce((s, m) => s + m.set.cost, 0); T('Simulated recovery', x2, yb, { size: 7.5, bold: true, c: soft }); yb = D.para(r.rows.map((x) => x.n + ', ' + dn(x.d) + ' earlier').join('; ') + ': ' + low(r.n) + ' ' + F.date(r.f1) + ', ' + dn(r.won) + ' earlier.' + (q.cost && usd ? ' Measures about ' + F.usd(usd) + '.' : '') + (r.dd ? ' Delay damages avoided ' + F.usd(r.dd) + '.' : ''), x2, yb + 10.4, cw, Object.assign({ n: 3, line: 10.4 }, tx)); }
    else { T('Largest gain', x2, yb, { size: 7.5, bold: true, c: soft }); yb = D.para(r.best ? r.best.n + ' can win up to ' + dn(r.best.d) + ' for ' + low(r.n) + (r.first.why === 'plan' ? '. The path starts on a planned date: ' + r.first.n + ', ' + F.date(r.first.d) : '') + '.' : 'No step on the path can be shortened.', x2, yb + 10.4, cw, Object.assign({ n: 3, line: 10.4 }, tx)); } } }
  y = Math.max(ya, yb) + 6;
  /* decisions */
  { const L = q.d ? q.d.L : [], P = q.d ? q.d.P : [], foot = D.H - M - 12, wx = R - 180, dx = R - 56, open = L.length, od = L.filter((x) => x.late).length; let r = head('Decisions', M, y, W, open ? n1(open, 'open', 'open') + (od ? ', ' + od + ' overdue' : '') : 'none open'); T('Owner', wx, r, sm); T('Due', dx, r, sm); r += 3.4; const step = 15, room = Math.max(1, Math.floor((foot - r) / step)), A = L.slice(0, room).map((x, i) => [String(i + 1), x.t, x.who, x.due ? F.date(x.due) + (x.late ? ', late' : '') : '', x.late]), B = P.slice(0, Math.max(0, room - A.length)).map((x) => { const W = [x.t, ...x.why.split(', ')], ok = (n) => { const s = W[0] + (n > 1 ? ' ' + W.slice(1, n).join(', ') + '.' : ''); return n < 2 || width(s, 8) <= R - M - 40 ? s : ok(n - 1); }; return ['', ok(x.why ? W.length : 1), '', '', false, 1]; });
    for (const [n, t, who, due, bad, idea] of A.concat(B)) { D.line(M, r, R, r, thin, 0.5); T(n, M, r + 10, tx); if (idea) T('Proposed', M, r + 10, { size: 7, c: soft }); T(t, M + 36, r + 10, Object.assign({ w: (idea ? R : wx - 8) - M - 36 }, tx, { c: idea ? soft : ink })); T(who, wx, r + 10, Object.assign({ w: dx - wx - 6 }, tx)); if (bad) D.box(dx - 7, r + 5.2, 4.5, 4.5, I.crit); T(due, dx, r + 10, tx); r += step; } for (let i = A.length + B.length; i < room; i++, r += step) D.line(M, r, R, r, thin, 0.5); D.line(M, r, R, r, thin, 0.5); if (open > room) T(n1(open - room, 'more decision is', 'more decisions are') + ' in the hub.', M, r + 9, sm); }
  T('Sources: weekly progress records, schedule update and purchase orders of ' + F.date(q.dd) + (q.cost && q.cut ? ', cost to ' + F.date(q.cut) : '') + '. Simulated dates are not part of the schedule.', M, D.H - M + 4, { size: 7, c: soft, w: W });
  return D;
}

/* ---------------- making it ---------------- */
const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]), beat = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
/** makes the file and saves it; answers with its name */
export function report() {
  if (busy) return busy; const A = window.ADH, t = A.toast('Preparing the report…', { timeout: 0 });
  busy = (async () => {
    await wait(Promise.all([K.tables, act.load(), rec.load(), chg.load(), settled()]), 25000); const s = chg.sim(); if (s && s.p) await wait(s.p, 8000); await beat(); await beat();
    const q = facts(), c = still(960, 410, 2, { v: 'late', k: 'area', at: null, full: true, was: {} }), img = await jpeg(c, 0.9), D = compose(q, inks(), img), b = D.bytes(), name = 'ADH_Weekly_exposure_' + (K.B.scope === 'ALL' ? '' : K.B.scope + '_') + q.dd + '.pdf', a = document.createElement('a'), u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' }));
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); K.report = { q, name, size: b.length }; t.close(); A.toast('Report saved: ' + name, { tone: 'ok' }); return name;
  })().catch((e) => { t.close(); A.toast('The report could not be made. ' + ((e && e.message) || ''), { tone: 'crit' }); throw e; }).finally(() => { busy = null; });
  busy.catch(() => {}); return busy;
}
