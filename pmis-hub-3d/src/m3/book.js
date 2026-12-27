/* The detailed report: as many pages as the model has something to say. First how late and because of what (vessel, field and onshore works), then each phase of the work with its late items,
   the condition on site with the register of findings, and after that one sheet for each block, module or area: its picture, coloured by what holds each discipline, the delay by phase and by discipline,
   the late items, what stands on site and what was found there. Every figure is one that the page shows as well: cause.js, site.js, expo.js and brief.js read it, nothing is calculated here.
   The pictures come from page.js (shots), the file from pdf.js; the tags beside the picture of a sheet are text of the file, so they can be searched. */
import { K, S, F, R, $, $$, esc, ic, pc, pp, dy, shots, where, front, cut, code, SUBK } from './page.js';
import { late, part } from './expo.js';
import { areas, settled } from './brief.js';
import { facts, inks, report } from './paper.js';
import { pdf, jpeg, width, fit, wrap } from './pdf.js';
import { PHASE, HOLD, LIM, cause, chip, grid, sev, trade, why } from './cause.js';
import { FIND, LEVEL, STATE, begun, count, complete, findings, kinds, share, status } from './site.js';
import { GRP } from './bind.js';
import { record } from './contents.js';
import { DIM } from './fpso.js';
import { rest, reviewing, stop } from './say.js';
import * as rec from './recover.js';
import * as chg from './change.js';
import * as act from './todo.js';

const M = 34, ZOOM = 1.7, WHITE = [1, 1, 1], BRIGHT = /^(sv-[034]|cs-[ecik]|bt)$/, dn = (v) => F.num(v, 0) + ' d', iso = (n) => K.B.iso(n), at = (n) => (n ? F.date(typeof n === 'number' ? iso(n) : n) : '–'), many = (n, a, b) => F.int(n) + ' ' + (n === 1 ? a : b || a + 's'), low = (s) => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s), name = (u) => (K.B.unit(u) || {}).name || u;
/** a date with its full year */
const day = (d) => F.date(d).replace(/ (\d\d)$/, (m, y) => ' ' + String(d).slice(0, 2) + y);
/** code of an area as it stands on the drawing */
const no = (u) => (/^F[12]0-/.test(u) ? code(u) : u);
const KINDS = { act: 'Activity', doc: 'Document', po: 'Order', blk: 'Block', lift: 'Lift-in' };
/** parts of the report before the sheets: title, line below the title */
export const PART = {
  sum: ['Summary', 'Position, main statements and contents'], sev: ['How late', 'Days behind the baseline, by area'], why: ['Because of what', 'The phase of the work that holds each area'], grid: ['Area by phase', 'Delay of the open late work of each phase'],
  e: ['Engineering', 'Late open work'], p: ['Procurement', 'Late orders and open work'], c: ['Construction', 'Late open work'], i: ['Installation and commissioning', 'Late lifts, marine work and open activities'], site: ['Site condition', 'What stands on site, against the plan'], find: ['Findings', 'Register at the data date'],
};

/* ---------------- what the sheets say ---------------- */
const units = () => areas().map((u) => { const x = K.B.k(u), q = why(u.k); return { k: u.k, n: u.name, u, x, q, d: x.open ? Math.max(0, x.delay || 0) : 0, h: q.h ? q.h.k : '' }; }).sort((a, b) => b.d - a.d || (a.k < b.k ? -1 : 1));
/** late open items of one phase in some areas, each of them once, lowest float first */
function items(p, U) {
  const m = new Map(); for (const u of U) for (const r of why(u.k).L) if (r.k === p) for (const x of r.I) { const id = x.w === 'lift' ? 'lift ' + u.k : x.id; if (!m.has(id)) m.set(id, Object.assign({ u: u.k, z: p }, x)); }
  return [...m.values()].sort((a, b) => (a.tf ?? 999) - (b.tf ?? 999) || b.d - a.d || (a.id < b.id ? -1 : 1));
}
/** one late item as a sentence, for the phase that holds a place */
const tale = (x) => (x.w === 'po' ? 'order ' + x.id + ' (' + x.n + ') arrives ' + at(x.fc) + ', ' + dn(x.d) + ' after ' + (x.need ? 'the date it is needed' : 'its baseline') : x.w === 'doc' ? 'document ' + x.id + ' is issued for construction ' + at(x.fc) + ', ' + dn(x.d) + ' after its baseline' : x.w === 'lift' ? 'the lift-in moves to ' + at(x.fc) + ', ' + dn(x.d) + ' after its baseline' : x.w === 'blk' ? low(x.n.split(',')[0]) + ' is erected ' + at(x.fc) + ', ' + dn(x.d) + ' after its baseline' : x.n + ' finishes ' + at(x.fc) + ', ' + dn(x.d) + ' after its baseline') + '.';
/** the reading of an area: when it finishes, what holds it, what else is late, where it stands on the way to first gas */
function reading(a) {
  const { q, x } = a, z = [], L = q.L.filter((r) => r.x && r !== q.h), l = K.B.lift[a.k];
  z.push(!x.open ? 'All work is finished, ' + at(x.fc) + '.' : a.d ? 'The forecast finish is ' + at(x.fc) + ', ' + dn(a.d) + ' after the baseline of ' + at(x.bl) + '.' : 'The forecast finish is ' + at(x.fc) + ', on time against the baseline.');
  if (q.h) z.push(q.h.n + ' holds it: ' + tale(q.h.x)); if (L.length) z.push((q.h ? 'Also late: ' : 'Late inside the area: ') + L.map((r) => low(r.n) + ', ' + many(r.I.length, 'item')).join('; ') + '.');
  if (l && !l.act && l.slip > 0 && !(q.h && q.h.x.w === 'lift')) z.push('The lift-in moves from ' + at(l.bl) + ' to ' + at(l.plan) + '.'); const s = rec.result() && rec.tagOf(a.k), g = s && low(rec.result().name); if (s) z.push(s.t === 'on the path' ? 'It lies on the longest path to ' + g + '.' : /^float/.test(s.t) ? 'It can slip ' + s.t.replace('float ', '') + ' before ' + g + ' moves.' : ''); return z.filter(Boolean);
}
/** as many late items as a table has rows: the phase that holds the area gives every second one, the others take turns; in the order of the phases */
function choice(a, n) {
  const L = a.q.L.filter((r) => r.x), h = a.q.h, T = new Map(L.map((r) => [r.k, 0])), all = L.reduce((s, r) => s + r.I.length, 0), turn = h ? L.flatMap((r) => (r === h ? [] : [h, r])) : L, W = turn.length ? turn : L; let k = 0;
  for (let i = 0; k < Math.min(n, all); i++) { const r = W[i % W.length], c = T.get(r.k); if (c < r.I.length) { T.set(r.k, c + 1); k++; } }
  return { all, L: (h ? [h, ...L.filter((r) => r !== h)] : L).flatMap((r) => r.I.slice(0, T.get(r.k)).map((x) => Object.assign({ z: r.k }, x))), more: L.map((r) => [r, r.I.length - T.get(r.k)]).filter((x) => x[1]) };
}

/* ---------------- drawing ---------------- */
function pen(D, I) {
  const W = D.W - 2 * M, R0 = M + W, ink = I.text, soft = I['text-2'], thin = I.border, T = D.text, sm = { size: 7.5, c: soft }, tx = { size: 7.8, c: ink }, on = (c) => (BRIGHT.test(c) ? WHITE : ink);
  const Z = {
    D, I, W, R: R0, ink, soft, thin, T, sm, tx, end: D.H - M - 14,
    right: (s, x, y, z) => T(s, x, y, Object.assign({}, tx, z, { a: 'right' })),
    /** heading of a block with a line above it and a note at its end */
    head(t, x, y, w, note) { D.line(x, y, x + w, y, ink, 0.75); const e = T(t, x, y + 12.5, { size: 9.5, bold: true, c: ink }); if (note) T(note, x + w, y + 12.5, { size: 7.5, c: soft, a: 'right', w: w - (e - x) - 8 }); return y + 25; },
    chip(k, x, y, z) { z = z || 7.6; D.box(x, y - z * 0.86, z, z, I['cs-' + (k || '0')]); if (k) T(k.toUpperCase(), x + z / 2, y - z * 0.86 + z * 0.77, { size: z * 0.76, bold: true, a: 'centre', c: on('cs-' + k) }); return x + z + 4; },
    dot(c, x, y) { D.box(x, y - 5.6, 6, 6, I[c]); return x + 9; },
    /** a figure on the colour of its class */
    cell(c, x, y, w, h, s, n) { D.box(x, y, w, h, I[c]); T(s, n ? x + w / 2 - width(n, 6.4) / 2 - 1.5 : x + w / 2, y + h / 2 + 2.7, { size: 7.8, bold: true, a: 'centre', c: on(c) }); if (n) T(n, x + w - 4, y + h / 2 + 2.5, { size: 6.4, a: 'right', c: on(c) }); },
    /** done share against the plan: what is missing to the plan in the colour of its state, a tick at the plan */
    meter(x, y, w, a, p, rag) { const v = (q) => Math.max(0, Math.min(1, q || 0)) * w; D.box(x, y, w, 3.4, I['cs-0']); if (p != null && p > a) D.box(x, y, v(p), 3.4, I[rag === 'crit' ? 'sv-3' : rag === 'warn' ? 'sv-2' : 'sv-0']); D.box(x, y, v(a), 3.4, I['chart-actual']); if (p != null) D.line(x + v(p), y - 1.6, x + v(p), y + 5, ink, 0.9); },
    segs(x, y, w, L) { const n = L.reduce((s, q) => s + q[1], 0) || 1; for (const [s, v] of L) if (v) { const b = (v / n) * w; D.box(x, y, Math.max(0.6, b - 0.8), 3.4, I[STATE[s][1]]); x += b; } },
    /** key of the colours: [colour, text, figure] */
    key(x, y, L, t) { if (t) x = T(t, x, y, { size: 7.5, bold: true, c: ink }) + 11; for (const [c, s, n] of L) { D.box(x, y - 5.8, 7, 7, I[c]); x = T(s, x + 10, y, sm); if (n != null) x = T(String(n), x + 3.5, y, { size: 7.5, bold: true, c: ink }); x += 11; } return x; },
    /** figures in a row: [label, figure, note, late?, colour of a square before the figure or letter of a phase] */
    tiles(x, y, w, L) {
      const k = w / L.length; D.line(x, y, x + w, y, ink, 0.75); L.forEach(([l, a, n, bad, c], i) => { let X = x + i * k + (i ? 8 : 0); if (i) D.line(x + i * k, y + 8, x + i * k, y + 45, thin, 0.5); T(l, X, y + 14, Object.assign({ w: k - 10 }, sm)); if (c && c.length === 1) { Z.chip(c, X, y + 31, 10); X += 14; } else if (c) { D.box(X, y + 21.6, 9, 9, I[c]); X += 13; } let z = 14; while (z > 9 && width(a, z, true) > k - 12 - (c ? 14 : 0)) z -= 0.5; T(a, X, y + 31.4, { size: z, bold: true, c: ink }); X = x + i * k + (i ? 8 : 0); if (bad) { D.box(X, y + 37.8, 4.5, 4.5, I.crit); X += 7.5; } T(n, X, y + 42.4, { size: 7, c: soft, w: k - 10 - (bad ? 7.5 : 0) }); });
      return y + 54;
    },
    /** a table: C = [heading, width, text or drawing of a cell (row, x, y, width), 'r' = figures at the right], L = rows, h = height of a row; gives the baseline after the last row */
    table(x, y, C, L, h) {
      h = h || 10.6; const w = C.reduce((s, c) => s + c[1], 0); let X = x; for (const [t, b, , a] of C) { if (t) T(t, a === 'c' ? X + b / 2 : a ? X + b - 6 : X, y, { size: 7.2, c: soft, a: a === 'c' ? 'centre' : a ? 'right' : '', w: b - 4 }); X += b; } D.line(x, y + 3.6, x + w, y + 3.6, soft, 0.5); y += h + 2.4;
      L.forEach((r) => { X = x; for (const [, b, f, a] of C) { const s = f(r, X, y, b); if (typeof s === 'string' && s) T(s, a ? X + b - 6 : X, y, { size: 7.5, c: ink, a: a ? 'right' : '', w: b - 5 }); X += b; } y += h; }); return y;
    },
    /** lines of a paragraph with a bold word before it */
    note(t, s, x, y, w, n) { T(t, x, y, { size: 8, bold: true, c: ink }); return D.para(s, x + 62, y, w - 62, { size: 8, c: ink, line: 10.4, n: n || 3 }) + 3; },
  };
  return Z;
}
/** square in the colour of the days, then the days */
const late1 = (Z) => (r, x, y, w) => { Z.dot(sev(r.d), x + w - 39, y); Z.right(dy(r.d), x + w - 6, y, { size: 7.5 }); };

/* ---------------- pictures ---------------- */
const X0 = (ph) => ({ x: { v: 'late', k: 'area', at: null, full: true, ph: ph || '', was: {} } });
/** the places of the model that have work in this contract, the one with most of it first */
const places = () => { const f = { iso: 'vessel', field: 'field', shore: 'shore' }[front()], L = ['vessel', 'field', 'shore'].filter((p) => areas().some((u) => where(u.k) === p)); return L.sort((a, b) => (b === f) - (a === f)); };
/** frames for the pictures of the whole project: one large, the others in a column beside it */
function mosaic(y, h, w) {
  const P = places().slice(0, 3), n = P.length, a = n < 2 ? w : Math.round(w * 0.648), g = 10, t = n < 2 ? 0 : 11, H = n > 2 ? (h - g) / 2 : h; return P.map((p, i) => (i ? { p, x: M + a + g, y: y + (i - 1) * (H + g) + t, w: w - a - g, h: H - t, t } : { p, x: M, y: y + t, w: a, h: h - t, t }));
}
const shot = (f, s, q) => Object.assign({ w: Math.round(f.w * 1.72), h: Math.round(f.h * 1.72), z: ZOOM, s, v: { vessel: 'iso' }[f.p] || f.p, two: true }, q);
const whole = (y, h, w, s) => mosaic(y, h, w).map((f, i) => shot(f, s(), { f, codes: i > 0 }));
/** draws the pictures of a page at their places */
const hang = (Z, P) => P.forEach((p) => { Z.D.picture(p.img, p.q.f.x, p.q.f.y, p.q.f.w, p.q.f.h); if (p.q.f.t) Z.T({ vessel: 'FPSO', field: 'Subsea', shore: 'Onshore' }[p.q.f.p], p.q.f.x, p.q.f.y - 3.6, { size: 7.5, bold: true, c: Z.ink }); });
/** number of a tag without the code of its area */
const short = (t, u) => (t.startsWith(u + '-') ? t.slice(u.length + 1) : t);
/** what the tags beside the picture of an area say: its disciplines with late work and its late items, as far as they can be seen. x, y = the point they mean, 0 to 1; k = letter of the colour it has in the picture.
    seen = how much of the area is in the picture at all */
function pins(a, box) {
  const nx = 120, ny = Math.round((nx * box.h) / box.w), t = K.E.map(nx, ny), n0 = K.V.O.length, seen = new Map(), of = {}, sub = SUBK.test((K.V.O.find((o) => o.u === a.k) || {}).k || ''), max = Math.floor(box.h / 22), H = new Map(grid(a.k).map((g) => ['g' + g.g, g]));
  if (!t) return null; let lo = 1e9, hi = -1, le = 1e9, ri = -1, n = 0; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const v = t[j * nx + i], o = v && (K.V.O[v - 1] || (K.F && K.F.O[v - 1 - n0])); if (!o || o.u !== a.k) continue; n++; lo = Math.min(lo, j); hi = Math.max(hi, j); le = Math.min(le, i); ri = Math.max(ri, i); const g = 'g' + trade(o), k = H.has(g) || o.tag ? cause(o).slice(3) : ''; for (const q of [H.has(g) && H.get(g).h === k && g, o.tag]) if (q) { (seen.get(q) || seen.set(q, []).get(q)).push([i, j]); of[q] = k; } }
  const mid = (L) => { const x = L.reduce((s, c) => s + c[0], 0) / L.length, y = L.reduce((s, c) => s + c[1], 0) / L.length; return L.reduce((m, c) => { const d = Math.hypot(c[0] - x, c[1] - y); return d < m[2] ? [c[0], c[1], d] : m; }, [0, 0, 1e9]); };
  const L = [], Q = late().item.filter((r) => r.k === a.k).sort((p, q) => !!(q.p && q.z === 'p') - !!(p.p && p.z === 'p') || q.d - p.d); for (const r of Q) {
    if (L.length >= 7) break; const tag = r.tag || (r.tags && [...r.tags].find((x) => seen.has(x))), c = tag && seen.get(tag); if (!c) continue; const [i, j] = mid(c), po = r.z === 'p' && r.p, k = of[tag]; L.push({ x: (i + 0.5) / nx, y: (j + 0.5) / ny, t: r.n, s: (r.tag ? short(r.tag, a.k) : r.id) + ', ' + (po ? 'order ' + dy(Math.max(po.slip || 0, -po.float || 0)) : (r.z === k ? '' : low(PHASE[r.z][1]).replace(/\.$/, '') + ' ') + dy(r.d)), k });
  }
  const side = [L.filter((l) => l.x < 0.5), L.filter((l) => l.x >= 0.5)]; for (const s of [0, 1]) while (side[s].length > 5 || side[s].length > side[1 - s].length + 2) { const l = side[s].sort((p, q) => Math.abs(p.x - 0.5) - Math.abs(q.x - 0.5)).shift(); side[1 - s].push(l); }
  const G = sub ? [] : [...H.values()].filter((g) => g.g < 4 && seen.has('g' + g.g)); G.forEach((g, m) => {
    const s = side[0].length <= side[1].length ? 0 : 1; if (side[s].length >= max) return; const goal = lo + ((m + 0.7) / G.length) * (hi - lo), C = seen.get('g' + g.g), has = new Set(C.map((c) => c.join())), best = C.reduce((v, c) => { const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((q) => has.has([c[0] + q[0], c[1] + q[1]].join())).length, d = Math.abs(c[1] - goal) + 0.55 * (s ? ri - c[0] : c[0] - le) + (3 - Math.min(3, near)) * 4; return d < v[2] ? [c[0], c[1], d] : v; }, [0, 0, 1e9]);
    side[s].push({ x: (best[0] + 0.5) / nx, y: (best[1] + 0.5) / ny, t: GRP[g.g][1], s: PHASE[g.h][0] + ' ' + dy(g.d), k: g.h });
  });
  return { seen: n, side: side.map((s) => s.sort((p, q) => p.y - q.y)) };
}
/** the tags in two columns beside the picture, each on its own ground, with a line to the point it means */
function tags(Z, side, f) {
  const { D, T, I } = Z, w = 112, h = 19, gap = 21.6, fitted = (t, z, bold, m) => { while (z > 6.4 && width(t, z, bold) > m) z -= 0.2; return z; };
  side.forEach((L, s) => { const Y = L.map((l) => f.y + l.y * f.h - h / 2), lim = [f.y + 3, f.y + f.h - h - 3]; for (let i = 1; i < Y.length; i++) Y[i] = Math.max(Y[i], Y[i - 1] + gap); let b = lim[1]; for (let i = Y.length - 1; i >= 0; i--) { Y[i] = Math.min(Y[i], b); b = Y[i] - gap; } if (Y.length && Y[0] < lim[0]) { const d = lim[0] - Y[0]; Y.forEach((_, i) => { Y[i] += d; }); }
    L.forEach((l, i) => { const y = Y[i], z = fitted(l.t, 7.4, true, w - 18), z2 = fitted(l.s, 7, false, w - 18), W = Math.min(w, Math.max(width(l.t, z, true), width(l.s, z2)) + 18), x = s ? f.x + f.w - 3 - W : f.x + 3, e = s ? x : x + W, X = f.x + l.x * f.w, V = f.y + l.y * f.h; D.line(e, y + h / 2, X, V, Z.ink, 0.55); D.box(X - 1.4, V - 1.4, 2.8, 2.8, Z.ink); D.box(x, y, W, h, WHITE, Z.thin); if (l.k && l.k !== '0') Z.chip(l.k, s ? x + 3 : x + W - 11, y + 9.6, 8); else D.box(s ? x + 3 : x + W - 11, y + 2.7, 8, 8, I['cs-0']); const o = { a: s ? '' : 'right', w: w - 16 }, q = s ? x + 14.5 : x + W - 14.5; T(l.t, q, y + 8, Object.assign({ size: z, bold: true, c: Z.ink }, o)); T(l.s, q, y + 16, Object.assign({ size: z2, c: Z.soft }, o)); });
  });
}
/** outline of the vessel from above with the place of an area: bow to the right, port side up */
function keyplan(Z, u, x, y, w, h) {
  const { D, I } = Z, A = K.keyp || (K.keyp = (() => { const m = {}; for (const o of K.V.O) if (o.u && o.u.length > 3 && !o.yd && !/^(crn|out|moor|rsr)$/.test(o.k) && where(o.u) === 'vessel' && o.box && o.box[0] < 1e8 && !SUBK.test(o.k)) { const b = m[o.u] || (m[o.u] = [1e9, 1e9, -1e9, -1e9]); b[0] = Math.min(b[0], o.box[0]); b[1] = Math.min(b[1], o.box[1]); b[2] = Math.max(b[2], o.box[3]); b[3] = Math.max(b[3], o.box[4]); } return m; })());
  const k = Math.min(w / 372, h / 66), cx = x + w / 2, cy = y + h / 2, X = (v) => cx + (v - 3) * k, Y = (v) => cy - v * k, H = DIM.HB, hull = [[DIM.A0, -H * 0.86], [DIM.A0 + 14, -H], [118, -H], [148, -H * 0.8], [170, -H * 0.42], [180, 0], [170, H * 0.42], [148, H * 0.8], [118, H], [DIM.A0 + 14, H], [DIM.A0, H * 0.86], [DIM.A0, -H * 0.86]].map((p) => [X(p[0]), Y(p[1])]), box = (b, c, e) => D.box(X(b[0]), Y(b[3]), (b[2] - b[0]) * k, (b[3] - b[1]) * k, c, e);
  D.poly(hull, { c: Z.soft, w: 0.6, fill: I['surface-2'] }); const z = /^F10/.test(u) && u !== K.un.lq && K.cx && K.cx[u], c = I[sev((K.B.k(K.B.unit(u)) || {}).delay)];
  for (const q in A) A[q] = [Math.max(A[q][0], DIM.A0), A[q][1], Math.min(A[q][2], 176), A[q][3]]; for (const q in A) if (/^F20/.test(q) || q === K.un.lq || q === K.un.trt) if (q !== u) box(A[q], null, Z.thin); if (z) { const a = Math.max(z[0], DIM.A0), b = Math.min(z[1], 180), W = (v) => H * (v < DIM.A0 + 14 ? 0.86 + (0.14 * (v - DIM.A0)) / 14 : v <= 118 ? 1 : v <= 148 ? 1 - (0.2 * (v - 118)) / 30 : v <= 170 ? 0.8 - (0.38 * (v - 148)) / 22 : (0.42 * (180 - v)) / 10), P = [...new Set([a, ...[DIM.A0 + 14, 118, 148, 170].filter((v) => v > a && v < b), b])]; D.poly(P.map((v) => [X(v), Y(W(v))]).concat(P.slice().reverse().map((v) => [X(v), Y(-W(v))])), { c, w: 0.6, fill: c }); } else if (A[u]) box(A[u], c);
}

/* ---------------- the pages ---------------- */
/** list of pages: t title, s line below it, L pictures, f(Z, P, y) draws the page, a = its area, sub = belongs to the sheets */
/** parts with nothing to show get no page: a phase in which nothing is late, the register without a finding */
const idle = (id) => (id === 'find' ? !findings('').length : /^[epci]$/.test(id) && !(id === 'i' ? ['i', 'k'] : [id]).some((p) => part(p).area.length));
function plan(o) {
  const U = units(), B = K.B, W = 841.89 - 2 * M, Q = [], add = (id, L, f, x) => Q.push(Object.assign({ id, t: PART[id][0], s: PART[id][1], L: L || [], f }, x)), has = (id) => o.parts.has(id) && !idle(id), lateU = U.filter((u) => u.d > 0), A = o.areas.map((k) => U.find((u) => u.k === k)).filter(Boolean).sort((a, b) => b.d - a.d || (a.k < b.k ? -1 : 1)), leaf = (k) => Q.findIndex((p) => p.a && p.a.k === k && !p.more), jump = (Z, k, x, y, w, h) => { const n = leaf(k); if (n > 0) Z.D.jump(x, y, w, h, n); };
  const L5 = LIM.map((t, i) => ['sv-' + i, i ? t : 'On time or finished', U.filter((u) => sev(u.d) === 'sv-' + i).length]).concat(B.scope === 'ALL' ? [] : [['cs-0', 'Other contracts']]), rest = (t) => (B.scope === 'ALL' ? t : t + ', or other contracts'), far = lateU.filter((u) => u.d > 60).length;
  /* summary */
  if (has('sum')) add('sum', [shot({ p: places()[0], x: M, y: 146, w: 462, h: 214 }, X0(), { f: { x: M, y: 146, w: 462, h: 214 } })], (Z, P, y) => {
    const q = facts(), p = q.p, c = q.c, v = q.cost, { D, T } = Z, x2 = M + 482, w2 = Z.R - x2;
    y = Z.tiles(M, y, Z.W, [p && ['Progress', pc(p.actual), 'plan ' + pc(p.plan) + ', ' + pp(p.var_pp), p.var_pp < -0.05], p && ['Schedule performance', F.num(p.spi, 2), p.spi_prev ? 'SPI, a week ago ' + F.num(p.spi_prev, 2) : 'SPI', p.spi < 0.95], v && v.cpi != null && ['Cost performance', F.num(v.cpi, 2), 'CPI, EAC ' + F.usd(v.eac), v.cpi < 0.95], c && [c.n, day(c.fc), c.slip ? dn(Math.abs(c.slip)) + (c.slip > 0 ? ' after' : ' before') + ' the baseline' : 'on the baseline', c.slip > 0], ['Areas behind the baseline', lateU.length + ' of ' + U.length, (far ? many(far, 'area') : 'none') + ' more than 60 d', lateU.length > 0], q.dd1 ? ['Delay damages exposure', F.usd(q.dd1), 'late contract sections', true] : null].filter(Boolean));
    hang(Z, P); let a = 146 + 214 + 11; Z.key(M, a, L5, 'Days behind the baseline'); let r = Z.head('In short', x2, y + 4, w2); say(U, c).forEach(([t, s]) => { r = Z.note(t, s, x2, r, w2, 4); }); y = Math.max(a + 10, r + 2);
    /* contents: the parts, then the sheets in columns */
    const G = 18, w1 = 168, n = A.length, cols = n > 26 ? 3 : 2, wc = (Z.W - w1 - G * cols) / cols; let l = Z.head('Contents', M, y, w1); Q.forEach((s, i) => { if (s.a || (i && Q[i - 1].id === s.id)) return; T(s.t, M, l, Object.assign({ w: w1 - 24 }, Z.tx)); Z.right(String(i + 1), M + w1, l); D.jump(M, l - 8, w1, 11, i); l += 11; }); if (!n) return;
    const top = Z.head('Sheets of the areas', M + w1 + G, y, Z.W - w1 - G, 'longest delay first'), room = Math.floor((Z.end - top) / 10.6), per = Math.max(Math.ceil(n / cols), Math.min(room, Math.ceil(n / cols))); A.forEach((u, i) => { const x = M + w1 + G + Math.floor(i / per) * (wc + G), Y = top + (i % per) * Math.min(10.6, (Z.end - top) / per); Z.dot(sev(u.d), x, Y); T(no(u.k), x + 10, Y, Z.tx); T(u.n, x + 56, Y, Object.assign({ w: wc - 56 - 62 }, Z.tx)); Z.chip(u.h, x + wc - 58, Y, 7.4); Z.right(u.d ? dy(u.d) : 'on time', x + wc - 17, Y); Z.right(String(leaf(u.k) + 1), x + wc, Y, { c: Z.soft }); D.jump(x, Y - 8, wc, 10.6, leaf(u.k)); });
  });
  /* how late */
  if (has('sev')) add('sev', whole(84, 238, W, () => X0()), (Z, P) => {
    hang(Z, P); let y = 84 + 238 + 12; Z.key(M, y, L5, 'Days behind the baseline'); y = Z.head('Areas, longest delay first', M, y + 9, Z.W, lateU.length + ' of ' + U.length + ' behind the baseline, with their forecast finish'); const n = U.length, cols = n > 28 ? 3 : 2, G = 20, wc = (Z.W - G * (cols - 1)) / cols, per = Math.ceil(n / cols), h = Math.min(11.4, (Z.end - y) / per), mx = Math.max(1, U[0].d);
    U.forEach((u, i) => { const x = M + Math.floor(i / per) * (wc + G), Y = y + (i % per) * h, b = wc - 214; Z.T(no(u.k), x, Y, Z.tx); Z.T(u.n, x + 46, Y, Object.assign({ w: 98 }, Z.tx)); Z.D.box(x + 148, Y - 5.4, (u.d / mx) * b, 5.6, Z.I[sev(u.d)]); Z.right(u.d ? dy(u.d) : 'on time', x + wc - 36, Y); Z.right(u.x.fc ? at(u.x.fc) : '', x + wc, Y, { size: 6.6, c: Z.soft }); jump(Z, u.k, x, Y - 8, wc, h); });
  });
  /* because of what */
  if (has('why')) add('why', whole(84, 238, W, () => ({ mode: 'cause' })), (Z, P) => {
    hang(Z, P); let y = 84 + 238 + 12; Z.key(M, y, HOLD.map(([c, t]) => [c, c === 'cs-0' ? rest(t) : t, U.filter((u) => 'cs-' + (u.h || '0') === c).length]), 'What holds the area'); y += 9; const G = 14, ks = Object.keys(PHASE), wc = (Z.W - G * (ks.length - 1)) / ks.length;
    ks.forEach((p, i) => { const x = M + i * (wc + G), H = U.filter((u) => u.h === p), I = items(p, U), Lp = U.filter((u) => u.q.L.some((r) => r.k === p && r.x)), by = Object.keys(KINDS).map((k) => [k, I.filter((v) => v.w === k).length]).filter((v) => v[1]); let r = y; Z.D.line(x, r, x + wc, r, Z.ink, 0.75); Z.chip(p, x, r + 13.4, 9.4); Z.T(PHASE[p][0], x + 14, r + 13, { size: 9.5, bold: true, c: Z.ink }); r += 27; Z.T(H.length ? 'Holds ' + many(H.length, 'area') : 'Holds no area', x, r, { size: 8, bold: true, c: Z.ink }); r += 10.6;
      r = Z.D.para(I.length ? 'Late open work in ' + many(Lp.length, 'area') + ': ' + by.map(([k, n]) => many(n, low(KINDS[k]), k === 'act' ? 'activities' : k === 'lift' ? 'lift-ins' : '')).join(', ') + '.' : 'No late open work.', x, r, wc, { size: 7.5, c: Z.soft, line: 9.4, n: 3 }) + 4; const S0 = (H.length ? H : Lp.map((u) => Object.assign({}, u, { d: u.q.L.find((q) => q.k === p).d })).sort((a, b) => b.d - a.d)).slice(0, Math.floor((Z.end - r - 12) / 10.6)); if (S0.length) { Z.T(H.length ? 'Longest delay' : 'Longest delay in this phase', x, r, { size: 7.2, c: Z.soft }); r += 10.6; } for (const u of S0) { const cx = /^F[12]0/.test(u.k) ? 21 : 38; Z.T(no(u.k), x, r, { size: 7.5, c: Z.ink }); Z.T(u.n, x + cx, r, { size: 7.5, c: Z.ink, w: wc - cx - 42 }); late1(Z)(u, x + wc - 60, r, 66); jump(Z, u.k, x, r - 8, wc, 10.6); r += 10.6; } });
  });
  /* area by phase */
  if (has('grid')) {
    const G = [...U].sort((a, b) => (a.k < b.k ? -1 : 1)), n = Math.ceil(G.length / 44); for (let i = 0; i < n; i++) add('grid', [], (Z, P, y) => {
      const L = G.slice(i * 44, (i + 1) * 44), h = Math.min(10.8, (Z.end - y - 34) / L.length), pw = 62; let sec = '', rest = []; const top = y + 12; y = top;
      Z.table(M, y, [['Section', 118, (r, x, Y) => { const f = r.k.slice(0, 3); if (f !== sec) { if (sec) Z.D.line(M, Y - h * 0.76, Z.R, Y - h * 0.76, Z.thin, 0.5); sec = f; const own = L.filter((v) => v.k.slice(0, 3) === f).length; rest = wrap(K.B.fname(f), 112, 7.5); if (rest.length > own) rest = [fit(rest.slice(0, own).join(' ') + ' ' + rest.slice(own).join(' '), 112, 7.5)]; } return rest.shift() || ''; }], ['Area', 46, (r) => no(r.k)], ['Name', 130, (r, x, Y) => { jump(Z, r.k, x - 46, Y - 8, 176, h); return r.n; }], ['Held by', 30, (r, x, Y) => { if (r.h) Z.chip(r.h, x + 8, Y, 7.4); }], ['Behind baseline', 62, (r, x, Y, w) => Z.cell(sev(r.d), x + 2, Y - h * 0.74, w - 4, h - 1, r.d ? dy(r.d) : '0'), 'c']]
        .concat(Object.keys(PHASE).map((p) => [PHASE[p][0], pw, (r, x, Y, w) => { const q = r.q.L.find((v) => v.k === p); if (!q) return; if (q.x) Z.cell(sev(q.d), x + 1, Y - h * 0.74, w - 2, h - 1, dy(q.d), F.int(q.I.length)); else Z.T(q.closed ? 'done' : 'on time', x + w / 2, Y, { size: 7, c: Z.soft, a: 'centre' }); }, 'c']), [['Forecast', 47, (r) => at(r.x.fc), 'r'], ['Float, d', 31, (r) => (r.x.tf == null ? '–' : F.num(r.x.tf, 0)), 'r']]), L, h);
      Z.right('Days: the late open item of the phase that finishes last. Small figure: number of late items.', Z.R, Z.end + 2, { size: 7, c: Z.soft }); Z.key(M, Z.end + 2, LIM.map((t, j) => ['sv-' + j, t]));
    }, n > 1 ? { s: PART.grid[1] + ', ' + (i + 1) + ' of ' + n } : null);
  }
  /* phase by phase */
  for (const id of ['e', 'p', 'c', 'i']) if (has(id)) {
    const ps = id === 'i' ? ['i', 'k'] : [id], U1 = part(ps[0]).area.length ? part(ps[0]).area : part(ps[ps.length - 1]).area, ph = part(ps[0]).area.length ? ps[0] : ps[ps.length - 1], spot = places().map((p) => [p, U1.filter((r) => where(r.k) === p).length]).sort((a, b) => b[1] - a[1])[0], f = { p: spot ? spot[0] : places()[0], x: M, y: 84, w: 462, h: 208 }, I = [].concat(...ps.map((p) => items(p, U))); I.sort((a, b) => (b.w !== 'act') - (a.w !== 'act') || (a.tf ?? 999) - (b.tf ?? 999) || b.d - a.d);
    add(id, U1.length ? [shot(f, X0(ph), { f })] : [], (Z, P, y) => {
      hang(Z, P); const x2 = M + 482, w2 = Z.R - x2, H = U.filter((u) => ps.includes(u.h)); let a = 84 + 208 + 11; if (P.length) Z.key(M, a, LIM.slice(1).map((t, i) => ['sv-' + (i + 1), t, U1.filter((r) => sev(r.d) === 'sv-' + (i + 1)).length]).concat([['cs-0', rest('Nothing late'), U.length - U1.length]]), PHASE[ph][0]); else Z.T('No open work of this phase is forecast after its baseline.', M, 98, Z.tx);
      let r = Z.head('Areas with late work', x2, 84, w2, many(U1.length, 'area') + ', holds ' + H.length); const n = Math.floor((a + 4 - r) / 10.6), mx = Math.max(1, ...U1.map((u) => u.d)); U1.slice(0, n).forEach((u) => { const hold = H.some((q) => q.k === u.k); if (hold) Z.chip(why(u.k).h.k, x2, r, 7.4); Z.T(no(u.k), x2 + 12, r, Z.tx); Z.T(u.n, x2 + 56, r, Object.assign({ w: 104 }, Z.tx)); Z.D.box(x2 + 164, r - 5.4, (u.d / mx) * (w2 - 164 - 40), 5.6, Z.I[sev(u.d)]); Z.right(dy(u.d), Z.R, r); jump(Z, u.k, x2, r - 8, w2, 10.6); r += 10.6; });
      y = Z.head(I.some((v) => v.w !== 'act') ? { p: 'Late orders, then late activities by lowest float', c: 'Late blocks, then late activities by lowest float', i: 'Late lift-ins, then late activities by lowest float' }[id] || 'Late items by lowest float' : 'Late activities by lowest float', M, a + 9, Z.W, many(I.length, 'late open item')); const rows = I.slice(0, Math.floor((Z.end - y - 18) / 10.4)), po = (g) => (v) => (v.p1 ? g(v.p1) : ''), PO = (v) => (v.w === 'po' ? K.B.po[v.id] : null);
      y = Z.table(M, y, [[ps.length > 1 ? 'Phase' : 'Kind', 50, (v, x, Y) => { if (ps.length < 2) return KINDS[v.w]; Z.chip(v.z, x, Y, 7.4); Z.T(v.w === 'act' ? 'Activity' : KINDS[v.w], x + 11, Y, { size: 7.5, c: Z.ink }); }], ['Number', 104, (v) => (v.w === 'lift' ? (K.B.lift[v.u] || {}).id || '' : v.id)], ['What', id === 'p' ? 190 : 292, (v) => (v.w === 'lift' ? 'Lift-in of ' + name(v.u) : v.n)]].concat(id === 'p' ? [['Vendor and stage', 102, (v) => { const q = PO(v); return q ? [q.vendor, STAGE(q.stage)].filter(Boolean).join(', ') : ''; }]] : [], [['Area', 142, (v) => no(v.u) + ' ' + name(v.u)], [id === 'p' ? 'Baseline or need' : 'Baseline', 60, (v) => at(v.bl), 'r'], ['Forecast', 50, (v) => at(v.fc), 'r'], ['Late', 44, late1(Z), 'r'], ['Float, d', 32, (v) => (v.tf == null ? '–' : F.num(v.tf, 0)), 'r']]), rows, 10.4);
      if (I.length > rows.length) Z.T(many(I.length - rows.length, 'more late item') + ' with more float. The sheets of the areas show those that finish last.', M, Z.end + 2, { size: 7, c: Z.soft });
    });
  }
  /* site condition */
  if (has('site')) add('site', [{ p: places()[0], x: M, y: 84, w: 490, h: 250 }].map((f) => shot(f, { site: true }, { f, pad: f.p === 'vessel' ? [14, 104, 14, 58] : null })), (Z, P) => {
    hang(Z, P); const x2 = M + 510, w2 = Z.R - x2, st = status('', K.B.D0, false).flatMap((s) => (s.id !== 'sec' ? [s] : s.f ? [Object.assign({}, s, { id: s.f })] : s.U.map((u) => ({ id: u.u, n: u.n, sh: u.sh, p: u.p, dr: u.dr })))), L = findings(''), n = count(L); let r = Z.head('Status', x2, 84, w2, 'mark = plan'); const idle = st.filter((s) => s.sh == null && !s.a && !s.p && !(s.seg && s.seg.some((q) => q[1] && q[0] !== 'no')) && !/in work/.test((s.s || '').replace(/none in work/i, ''))); for (const s of st.filter((v) => !idle.includes(v)).slice(0, 13)) { const sh = s.sh != null, sec = s.id.length === 3 && /^F\d/.test(s.id), Y = r - 4 + (sec ? 9 : 0); Z.T(s.n, x2, r, Object.assign({ w: sec ? w2 - 56 : 104 }, Z.tx)); if (s.seg) Z.segs(x2 + 108, Y, w2 - 108 - 52, s.seg); else Z.meter(x2 + 108, Y, w2 - 108 - 52, sh ? s.sh : s.a / s.b, s.p == null ? null : sh ? s.p : s.p / s.b, s.p == null ? '' : sh ? R.prog(s.sh, s.p) : s.a >= s.p ? 'ok' : s.a >= s.p * 0.9 ? 'warn' : 'crit'); Z.right(sh ? pc(s.sh) : F.int(s.a) + ' of ' + F.int(s.b), Z.R, r, { bold: true, size: 7.6 }); r += 9; Z.T(sec ? 'Plan ' + pc(s.p) + (s.dr ? ', drilling' : '') : (s.p == null ? '' : 'Plan ' + (sh ? pc(s.p) : F.int(s.p)) + '. ') + (s.seg ? s.seg.filter((q) => q[1]).map((q, i) => (i ? low : String)(STATE[q[0]][0]) + ' ' + F.int(q[1])).join(', ') : s.s || ''), x2, r, { size: 6.8, c: Z.soft, w: sec ? 104 : w2 }); r += 12; }
    if (idle.length) { r = Z.D.para('Not begun and not due yet: ' + idle.map((s) => low(s.n.replace(/ (installed|erected|lifted in)$/, '')) + ' (' + F.int(s.b) + ')').join(', ') + '.', x2, r + 2, w2, { size: 7.5, c: Z.soft, line: 9.6, n: 3 }) + 4; }
    let y = Math.max(84 + 250 + 8, r - 2); if (st.some((s) => s.seg)) Z.key(M, 84 + 250 + 10, Object.keys(STATE).map((k) => [STATE[k][1], STATE[k][0]]), 'Equipment'); y = Z.head('Findings', M, y + 6, Z.W, L.length ? many(L.length, 'finding') + ', ' + n[0] + ' high, ' + n[1] + ' medium, ' + n[2] + ' low' : 'none'); if (!L.length) return Z.T('Nothing to follow up at the data date.', M, y, Z.tx); const ck = (s) => (q, x, Y, w) => { const v = q.q.filter((f) => f.sev === s).length; if (v) Z.cell(LEVEL[s][1], x + 4, Y - 7.6, w - 8, 9.4, F.int(v)); };
    Z.table(M, y, [['Finding', 150, (q) => FIND[q.ty][0]], ['High', 36, ck(3), 'c'], ['Medium', 36, ck(2), 'c'], ['Low', 36, ck(1), 'c'], ['', 8, () => ''], ['Largest one', 128, (q) => no(q.q[0].u) + ' ' + name(q.q[0].u)], ['Figure', 44, (q) => q.q[0].v, 'r'], ['What was found', 262, (q) => q.q[0].s], ['Follow-up', 74, (q) => FIND[q.ty][1]]], kinds(L), 11.4);
  });
  /* register of findings */
  if (has('find')) {
    const L = findings(''), per = 44, n = Math.max(1, Math.ceil(L.length / per)); for (let i = 0; i < n; i++) add('find', [], (Z, P, y) => {
      if (!L.length) return Z.T('Nothing to follow up at the data date.', M, y + 14, Z.tx); Z.table(M, y + 12, [['Level', 50, (f, x, Y) => { Z.dot(LEVEL[f.sev][1], x, Y); Z.T(LEVEL[f.sev][0], x + 10, Y, { size: 7.5, c: Z.ink }); }], ['Finding', 152, (f) => FIND[f.ty][0]], ['Area', 46, (f, x, Y) => { jump(Z, f.u, x, Y - 8, 170, 10.6); return no(f.u); }], ['Name', 118, (f) => name(f.u)], ['Figure', 48, (f) => f.v, 'r'], ['What was found', 280, (f) => f.s], ['Follow-up', 80, (f) => FIND[f.ty][1]]], L.slice(i * per, (i + 1) * per), Math.min(10.7, (Z.end - y - 30) / per));
    }, { s: PART.find[1] + (n > 1 ? ', ' + (i + 1) + ' of ' + n : '') });
  }
  /* one sheet for each area */
  for (const a of A) {
    const f1 = { x: M, y: 150, w: 470, h: 206 }, f2 = { x: M + 490, y: 0, w: W - 490, h: 104 }, u = K.can.has(a.k), box = K.V.O.some((v) => v.u === a.k && !v.yd), st = status(a.k, B.D0, false), fz = findings(a.k), li = a.q.L.filter((r) => r.x).reduce((s, r) => s + r.I.length, 0), bare = SUBK.test((K.V.O.find((v) => v.u === a.k) || {}).k || '') && !late().item.some((r) => r.k === a.k), L = [];
    if (box) { L.push(shot(f1, { mode: 'cause', u: a.k, iso: where(a.k) === 'vessel', tab: 'items', lab: false }, { f: f1, u: u && o.fine ? a.k : '', pad: bare ? [16, 14, 16, 14] : [184, 12, 184, 12], snug: 1.03, see: a, two: false })); if (st.length) L.push(shot(f2, { site: true, u: a.k, iso: true, lab: false }, { f: f2, u: u && o.fine ? a.k : '', pad: [8, 8, 8, 8], snug: 1.03, see: a, two: false })); }
    Q.push({ id: 'area', t: no(a.k) + ' ' + a.n, s: a.k + ', ' + B.fname(a.k.slice(0, 3)), a, L, f: (Z, P) => sheet(Z, P, a, st, fz) });
    if (o.full && (li > 14 || fz.length > 6)) { const all = a.q.L.filter((r) => r.x).flatMap((r) => r.I.map((x) => Object.assign({ z: r.k }, x))), per = 44, n = Math.ceil(all.length / per); for (let i = 0; i < n; i++) Q.push({ id: 'area', more: 1, t: no(a.k) + ' ' + a.n, s: 'All late open items, ' + (i + 1) + ' of ' + n, a, L: [], f: (Z, P, y) => { Z.table(M, y + 12, lateCols(Z, 330), all.slice(i * per, (i + 1) * per), Math.min(10.7, (Z.end - y - 30) / per)); } }); }
  }
  Q.push({ id: 'how', t: 'How the figures are made', s: 'Terms, classes and sources', L: [], f: basis }); return Q;
}
const STAGE = (s) => ({ 'Not awarded': 'not awarded', PO_AWARD: 'awarded', VDR_APPROVED: 'vendor data approved', MAT_RECEIVED: 'material received', FABRICATION: 'fabrication', FAT: 'factory test', SHIPPED: 'shipped' }[s] || low(String(s || '')));
const lateCols = (Z, w) => [['', 12, (v, x, Y) => { Z.chip(v.z, x, Y, 7.4); }], ['Late item', w, (v) => (v.w === 'act' ? '' : v.w === 'lift' ? '' : KINDS[v.w] + ' ') + v.n], ['Number', w > 200 ? 130 : 100, (v) => (v.w === 'lift' ? '' : v.id)], ['Baseline', 46, (v) => at(v.bl), 'r'], ['Forecast', 46, (v) => at(v.fc), 'r'], ['Late', 44, late1(Z), 'r'], ['Float, d', 32, (v) => (v.tf == null ? '–' : F.num(v.tf, 0)), 'r']];

/** the sheet of an area */
function sheet(Z, P, a, st, fz) {
  const { D, T, I } = Z, B = K.B, { q, x } = a, ves = where(a.k) === 'vessel', all = st.find((s) => s.id === 'all'), eq = st.find((s) => s.id === 'eq'), wT = Z.W - (ves ? 168 : 0), n = count(fz), l = B.lift[a.k]; if (ves) keyplan(Z, a.k, Z.R - 156, M - 6, 156, 40);
  let y = Z.tiles(M, 72, Z.W, [['Behind the baseline', a.d ? dn(a.d) : 'On time', 'baseline ' + at(x.bl), false, sev(a.d)], ['Forecast finish', at(x.fc), a.d ? dn(a.d) + ' later' : 'as planned', a.d > 0], ['Held by', q.h ? q.h.n : 'Nothing', q.h ? many(q.h.I.length, 'late item') + ' in this phase' : 'no late finish', false, q.h ? q.h.k : ''], ['Progress', pc(x.act), 'plan ' + pc(x.plan) + ', ' + pp(x.vr), x.vr < -0.05], ['SPI', x.spi == null ? '–' : F.num(x.spi, 2), 'earned to planned value', x.spi != null && x.spi < 0.95], ['Lowest float', x.tf == null ? '–' : dn(x.tf), F.int(x.crit) + ' critical activities', x.tf != null && x.tf <= 0], all ? ['Built on site', pc(all.sh), 'plan ' + pc(all.p), all.sh < all.p - 0.0005] : null, ['Findings', F.int(fz.length), n[0] + ' high', n[0] > 0]].filter(Boolean));
  { const s = reading(a).join(' '); D.para(s, M, y + 5, Z.W, { size: 8.2, c: Z.ink, line: 10.6, n: 2 }); }
  /* left: the picture with its tags, below it what is late */
  const f = { x: M, y: 150, w: 470, h: 206 }, x2 = M + 490, w2 = Z.R - x2, p1 = P.find((p) => p.q.see && !p.q.s.site), p2 = P.find((p) => p.q.s.site && p.pins && p.pins.seen > 5 && !(all && all.sh < 0.02)), dark = P.length > 1 && !p2; if (p1) { D.picture(p1.img, f.x, f.y, f.w, f.h); if (p1.pins) tags(Z, p1.pins.side, f); Z.key(M, f.y + f.h + 11, HOLD.map((h) => [h[0], h[1]]), 'Held by'); } else T('This area is not drawn in the model.', M, f.y + 12, Z.sm);
  { const Y = f.y + f.h + 20, room = Math.floor((Z.end - Y - 25 - 16) / 10.4), c = choice(a, room); let r = Z.head('Late open items', M, Y, f.w, c.all ? c.L.length + ' of ' + c.all + ', last finish of each phase first' : 'none'); if (c.all) { r = Z.table(M, r, lateCols(Z, 190), c.L, 10.4); if (c.more.length) T('Not listed: ' + c.more.map(([h, m]) => low(h.n) + ' ' + F.int(m)).join(', ') + '.', M, Z.end + 2, { size: 7, c: Z.soft }); } else T('No open work is forecast after its baseline.', M, r, Z.tx); }
  /* right: by phase, by discipline, on site */
  let r = Z.head('Delay by phase', x2, f.y - 2, w2), mx = Math.max(1, ...q.L.map((v) => v.d)); for (const v of q.L) { Z.chip(v.k, x2, r); T(v.n, x2 + 12, r, Object.assign({}, Z.tx, { bold: v === q.h })); if (v.x) { D.box(x2 + 72, r - 5.4, Math.max(1, (v.d / mx) * 62), 5.6, I[sev(v.d)]); Z.right(dy(v.d), x2 + 166, r); T(many(v.I.length, 'item') + ', last ' + at(v.fc), x2 + 174, r, { size: 7.2, c: Z.soft, w: w2 - 174 }); } else T(v.closed ? 'finished ' + at(v.fc) : v.open ? F.int(v.open) + ' open, on time' : 'no open work', x2 + 72, r, { size: 7.2, c: Z.soft }); r += 10.8; }
  const G = grid(a.k); if (G.length > 1) { r = Z.head('Delay by discipline', x2, r, w2, 'days, by phase'); const cw = (w2 - 100) / 5; Object.keys(PHASE).forEach((p, i) => T(PHASE[p][1], x2 + 100 + (i + 0.5) * cw, r, { size: 7.2, c: Z.soft, a: 'centre' })); r += 10; for (const g of G) { T(GRP[g.g][1], x2, r, Object.assign({ w: 96 }, Z.tx)); Object.keys(PHASE).forEach((p, i) => { const c = g.c[p]; if (c) Z.cell(sev(c.d), x2 + 100 + i * cw + 1, r - 7.6, cw - 2, 9.6, F.num(c.d, 0)); else T('–', x2 + 100 + (i + 0.5) * cw, r, { size: 7.2, c: Z.soft, a: 'centre' }); }); r += 10.8; } }
  r = Z.head('On site', x2, r + 1, w2, 'model of ' + at(B.dd)); const fk = kinds(fz), left = Z.end - r + 8, rows = Math.min(6, fk.length), more = st.filter((s) => s.sh == null && !s.seg && s.id !== 'mod' && s.b), low1 = 12 + (eq ? 20 : 0) + (l ? 10 : 0) + more.length * 10.6 + (dark ? 10 : 0) + 12 + rows * 10.4, h = p2 ? Math.min(104, Math.max(0, left - low1)) : 0;
  if (h > 40) { const c = p2.img, k = h / 104; D.picture(c, x2 + (w2 - w2 * k) / 2, r - 9, w2 * k, h); r += h + 1; }
  if (dark) { T(P.some((p) => p.q.s.site && p.pins && p.pins.seen > 5) ? 'Too little stands there to show it in a picture.' : all && all.sh > 0 ? 'Nothing is installed at its place yet.' : 'Nothing of this area stands on site yet.', x2, r, Object.assign({ w: w2 }, Z.tx)); r += 10.6; }
  if (l) { T(l.act ? 'On board since ' + at(l.act) + '.' : (begun(a.k, B.D0, false) ? 'On the quay. Lift-in ' : 'Lift-in ') + at(l.plan || l.bl) + ', baseline ' + at(l.bl) + '.', x2, r, Object.assign({ w: w2 }, Z.tx)); r += 10.6; } if (all) { T('Built ' + pc(all.sh) + ', plan ' + pc(all.p), x2, r, Object.assign({ w: 110 }, Z.tx)); Z.meter(x2 + 112, r - 4.4, w2 - 112, all.sh, all.p, R.prog(all.sh, all.p)); r += 10.6; }
  for (const s of more) { T(s.n + ' ' + F.int(s.a) + ' of ' + F.int(s.b), x2, r, Object.assign({ w: 110 }, Z.tx)); Z.meter(x2 + 112, r - 4.4, w2 - 112, s.a / s.b, s.p == null ? null : s.p / s.b, s.p == null ? '' : s.a >= s.p ? 'ok' : s.a >= s.p * 0.9 ? 'warn' : 'crit'); r += 10.6; }
  if (eq) { T('Equipment ' + F.int(eq.a) + ' of ' + F.int(eq.b), x2, r, Object.assign({ w: 110 }, Z.tx)); Z.segs(x2 + 112, r - 4.4, w2 - 112, eq.seg); r += 9; let X = x2; for (const [s, v] of eq.seg) if (v) { D.box(X, r - 5, 5.4, 5.4, I[STATE[s][1]]); X = T(low(STATE[s][0]) + ' ' + F.int(v), X + 7.6, r, { size: 6.8, c: Z.soft }) + 8; } r += 10.4; }
  if (rows) { r += 1; const nf = Math.max(0, Math.min(rows, Math.floor((Z.end + 4 - r) / 10.4))); for (const { ty, q: V } of fk.slice(0, nf)) { const v = V[0]; Z.dot(LEVEL[v.sev][1], x2, r); T(FIND[ty][0] + (V.length > 1 ? ' (' + V.length + ')' : ''), x2 + 10, r, Object.assign({ w: w2 - 66 }, Z.tx)); Z.right(v.v, Z.R, r); r += 10.4; } }
  /* what is left of the column: the built share over time */
  if (all && Z.end - r > 92) { r = Z.head('Work on site over time', x2, r + 3, w2); let X = x2; D.line(X, r - 3, X + 12, r - 3, I['chart-pv'], 1.1); X = T('plan', X + 15, r, { size: 7.2, c: Z.soft }) + 10; D.line(X, r - 3, X + 12, r - 3, Z.ink, 1.6); X = T('built', X + 15, r, { size: 7.2, c: Z.soft }) + 10; D.poly([[X, r - 3], [X + 12, r - 3]], { c: Z.ink, w: 1, dash: [2.4, 1.8] }); T('forecast', X + 15, r, { size: 7.2, c: Z.soft }); course(Z, a.u, x2, r + 3, w2, Math.min(150, Z.end - r - 4)); }
}
/** built share of an area over time: the plan, what is done up to the data date and the forecast after it */
function course(Z, u, x, y, w, h) {
  const { D, T, I } = Z, B = K.B, [a, b] = B.span, n = 90, L = Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [t, share([u], t, true) || 0, share([u], t, false) || 0]; }), i0 = Math.max(0, L.findIndex((q) => q[1] > 0 || q[2] > 0) - 1), i1 = L.findIndex((q) => q[1] > 0.9995 && q[2] > 0.9995), t0 = L[i0][0], t1 = L[i1 < 0 ? n : Math.min(n, i1 + 1)][0], X = (t) => x + 22 + ((t - t0) / (t1 - t0)) * (w - 26), Y = (v) => y + h - 11 - v * (h - 16);
  for (const v of [0, 0.5, 1]) { D.line(x + 22, Y(v), x + w - 4, Y(v), Z.thin, 0.4); T(v * 100 + '%', x + 19, Y(v) + 2.4, { size: 6.4, c: Z.soft, a: 'right' }); }
  for (let j = +iso(t0).slice(0, 4) + 1; j <= +iso(t1).slice(0, 4); j++) { const t = B.N(j + '-01-01'), q = X(t); if (q > x + 30 && q < x + w - 12) { D.line(q, Y(0), q, Y(0) + 2.4, Z.soft, 0.5); T(String(j), q, y + h - 2, { size: 6.4, c: Z.soft, a: 'centre' }); } }
  const P = Array.from({ length: 61 }, (_, i) => t0 + ((t1 - t0) * i) / 60), line = (f, r, o) => { const Q = P.filter(r).map((t) => [X(t), Y(f(t))]); if (Q.length > 1) D.poly(Q, o); }, now = (t) => share([u], t, false) || 0, d = Math.max(t0, Math.min(t1, B.D0));
  line((t) => share([u], t, true) || 0, () => true, { c: I['chart-pv'], w: 1.1 }); P.push(d); P.sort((p, q) => p - q); line(now, (t) => t >= d, { c: Z.ink, w: 1, dash: [2.4, 1.8] }); line(now, (t) => t <= d, { c: Z.ink, w: 1.6 }); D.line(X(d), Y(1), X(d), Y(0), I.accent, 1.2); D.box(X(d) - 1.7, Y(now(d)) - 1.7, 3.4, 3.4, Z.ink);
}
/** main statements of the summary: [word, sentences] */
function say(U, c) {
  const L = U.filter((u) => u.d > 0), H = Object.keys(PHASE).map((p) => [p, U.filter((u) => u.h === p)]).filter((x) => x[1].length).sort((a, b) => b[1].length - a[1].length), r = rec.result(), st = status('', K.B.D0, false), one = (id) => st.find((s) => s.id === id), all = one('all'), mo = one('mod'), eq = one('eq'), fz = findings(''), kd = kinds(fz).sort((a, b) => b.q.length - a.q.length), n = count(fz), every = K.B.scope === 'ALL', G = r ? r.gains().filter((g) => every || (K.B.U[g.k.replace(/\+$/, '')] || {}).n) : [], far = L.filter((u) => u.d > 60).length, top = L[0], same = L.filter((u) => top && u.d === top.d).length;
  return [
    ['Delay', L.length ? L.length + ' of ' + many(U.length, 'area') + (L.length === 1 ? ' finishes after its baseline' : ' finish after their baseline') + '. The longest delay is ' + dn(top.d) + ', in ' + top.n + (same > 1 ? ' and ' + (same - 1) + ' more' : '') + '. ' + (far ? many(far, 'area is', 'areas are') : 'No area is') + ' more than 60 d late.' : 'No area is forecast after its baseline.'],
    H.length ? ['Cause', H.map(([p, l], i) => (i ? low(PHASE[p][0]) : PHASE[p][0]) + (i ? ' ' : ' holds ') + many(l.length, 'area')).join(', ') + '. Engineering or procurement holds a place as long as one of them has late open work there.'] : null,
    c ? [c.n.replace(/^Project /, '').replace(/^./, (s) => s.toUpperCase()).slice(0, 14), 'Forecast ' + day(c.fc) + (c.slip ? ', ' + dn(Math.abs(c.slip)) + (c.slip > 0 ? ' after' : ' before') + ' the baseline' : ', on the baseline') + '.' + (r ? ' The longest path to ' + low(r.name) + ' starts ' + (r.first.why === 'plan' ? 'on a planned date: ' + r.first.n + ', ' + at(r.first.d) + '.' : 'with ' + r.first.n + '.') : '')] : null,
    all ? ['Site', pc(all.sh) + ' of the work on site is done, the plan is ' + pc(all.p) + '.' + (mo ? ' ' + mo.a + ' of ' + mo.b + ' modules are lifted in' + (eq ? ', ' + eq.a + ' of ' + eq.b + ' equipment items are installed.' : '.') : '')] : null,
    fz.length ? ['Findings', (fz.length === 1 ? 'One is open' : fz.length + ' are open, ' + n[0] + ' of them high') + '. The most frequent one is ' + low(FIND[kd[0].ty][0]) + ', in ' + many(kd[0].q.length, 'place') + '.'] : null,
    G[0] ? ['Recovery', G[0].n + ' can win up to ' + dn(G[0].goal) + ' for ' + low(r.name) + '. That is the largest gain of a single place on the path' + (every ? '.' : ' in this contract.')] : null,
  ].filter(Boolean);
}
/** the last page: what the words and classes mean, where the figures come from */
function basis(Z, P, y) {
  const w = (Z.W - 24) / 2, L = [
    ['Behind the baseline', 'Days between the forecast finish and the baseline finish of the last activity of an area, from the current schedule update. An area without open work is not late.'],
    ['Late open item', 'An open activity, a document that is not issued for construction, an order that is not delivered, a hull block that is not erected or a module that is not lifted in, when its forecast date is after its baseline date. An order also counts when it arrives after the date it is needed.'],
    ['Delay of a phase', 'The delay of its late open item that finishes last. The figure beside it counts all of them.'],
    ['What holds a place', 'Engineering or procurement as long as one of them has late open work there, the one that finishes later. After that the first late phase of the work on site: construction, installation, commissioning. The same rule is used for a discipline inside an area. A tagged item with an order or activities of its own counts for itself.'],
    ['Not a claim', 'The cause follows from forecast and baseline dates. It does not say who is responsible for a delay under a contract.'],
    ['Classes of delay', '1 to 14 d yellow, 15 to 30 d orange, 31 to 60 d red, more than 60 d violet. Green means on time or finished.'],
    ['Site condition', 'What the progress records say is built, installed or delivered at the data date. A module stands on the quay until its lift-in is recorded, delivered equipment lies in the laydown area until its installation starts. The order in which steel, deck, equipment, piping and cables appear is the usual order of assembly.'],
    ['Built share', 'Construction, installation and hook-up of an area, for wells drilling and completion, weighted by budget. The plan is the baseline at the same date.'],
    ['Findings', 'High: more than 30 d late, 10 points or more behind plan, or a limit exceeded. Medium: 15 to 30 d, 5 to 10 points, or close to a limit. Low: up to 14 d.'],
    ['The drawing', 'The model is drawn from the project tables: areas, modules, blocks, tags, dates and progress. It shows the arrangement, not surveyed positions.'],
    ['Path and float', 'From the schedule logic of all contracts. The lowest float of an area is that of its open activities in the current update.'],
    ['Sources', 'Weekly progress records, schedule update, purchase orders, document register, block and lift registers, punch list and weld records at ' + day(K.B.dd) + '.'],
  ], h = Math.ceil(L.length / 2); [0, 1].forEach((c) => { let r = y + 12; for (const [t, s] of L.slice(c * h, (c + 1) * h)) { const x = M + c * (w + 24); Z.D.line(x, r - 10, x + w, r - 10, Z.thin, 0.5); Z.T(t, x, r + 2, { size: 8.6, bold: true, c: Z.ink }); r = Z.D.para(s, x + 104, r + 2, w - 104, { size: 8.2, c: Z.ink, line: 10.8 }) + 12; } });
}

/* ---------------- making it ---------------- */
/** makes the file. o = {parts, areas, fine: areas in full detail, full: all late items}; tell(picture, of, page) while it works; o.stop ends it. Answers with its name, null when it was stopped */
export async function make(o, tell) {
  const B = K.B; await Promise.race([Promise.all([K.tables, rec.load(), chg.load(), act.load(), settled(), complete()]), new Promise((f) => setTimeout(f, 25000))]); const Q = plan(o), I = inks(), L = [].concat(...Q.map((p, i) => p.L.map((q) => Object.assign(q, { page: i })))), G = Q.map(() => []), t0 = Date.now(); if (o.stop) return null;
  await shots(L, async (c, q, i) => { const p = { q, pins: q.see ? pins(q.see, q.f) : null }; p.img = await jpeg(c, 0.8); G[q.page].push(p); tell(i + 1, L.length, Q[q.page], q.page, Q.length, (Date.now() - t0) / (i + 1)); return !o.stop; }, () => o.stop); if (o.stop) return null;
  const one = o.areas.length === 1 && !o.parts.size && Q[0].a, title = one ? 'Delay sheet ' + Q[0].t : 'Detailed delay report', D = pdf({ title: title + ', ' + (HUB.settings.PROJECT || '') + ', ' + F.date(B.dd), w: 841.89, h: 595.28 }), Z = pen(D, I), scope = B.scope === 'ALL' ? 'all contracts' : 'contract ' + B.scope, first = Q[0].id === 'sum'; let sub = false;
  Q.forEach((p, i) => {
    if (i) D.page(); const big = i === 0 && first; D.text(big ? 'Detailed delay report' : p.t, M, M + 13, { size: 16, bold: true, c: Z.ink }); D.text(big ? [HUB.settings.PROJECT, scope].filter(Boolean).join(', ') : p.s, M, M + 27, { size: 9, c: Z.soft }); if (!p.a) { Z.right('Data date ' + day(B.dd), Z.R, M + 13, { size: 9.5, bold: true }); Z.right(big ? 'Printed ' + day(act.today()) : [HUB.settings.PROJECT, scope].filter(Boolean).join(', '), Z.R, M + 27, { size: 7.5, c: Z.soft }); }
    p.f(Z, G[i], M + 38); const y = D.H - M + 6; D.line(M, y - 9, Z.R, y - 9, Z.thin, 0.5); const e = D.text([big ? 'Detailed delay report' : title, F.date(B.dd)].join(', '), M, y, { size: 7, c: Z.soft }); if (first && i) { const x = D.text('Contents', e + 14, y, { size: 7, bold: true, c: Z.ink }); D.jump(e + 12, y - 8, x - e, 11, 0); } Z.right('Page ' + (i + 1) + ' of ' + Q.length, Z.R, y, { size: 7, c: Z.soft });
    if (p.more) return; if (p.a && !sub && first) sub = true; const again = i && Q[i - 1].id === p.id && !p.a; if (!again) D.mark(p.t + (p.a && p.a.d ? ', ' + dy(p.a.d) : ''), !!p.a && first);
  });
  const b = await D.file(), file = 'ADH_' + (one ? one.k + '_' : 'Detailed_delay_report_' + (B.scope === 'ALL' ? '' : B.scope + '_')) + B.dd + '.pdf', a = document.createElement('a'), u = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); a.href = u; a.download = file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
  K.book = { name: file, size: b.length, pages: Q.map((p) => p.t), pictures: L.length, ms: Date.now() - t0 }; return file;
}

/* ---------------- the dialog ---------------- */
/** what to print: the view, the weekly page, or the detailed report with its parts and areas. k = area that is chosen on the model, pre = the areas to begin with */
export function printing(k, what, pre) {
  const A = window.ADH, U = units(), one = U.find((u) => u.k === k), sel = new Set((one ? [one] : U.filter(pre && U.some(pre) ? pre : (u) => u.d > 0)).map((u) => u.k)), parts = new Set(one ? [] : Object.keys(PART)), o = { parts, areas: [], fine: !K.lo, full: !!one, stop: false }; let kind = what || 'book', running = false; if (reviewing()) rest(); else stop();
  const sets = [['late', 'Late', (u) => u.d > 0]].concat(Object.keys(PHASE).map((p) => ['h' + p, PHASE[p][0], (u) => u.h === p]), [['60', 'More than 60 d', (u) => u.d > 60], ['all', 'All', () => true]]).map((s) => s.concat(U.filter(s[2]).length)).filter((s) => s[3]), same = (f) => U.every((u) => f(u) === sel.has(u.k)), box = (n, v, t, on) => '<label class="hub-check"><input type="checkbox" data-' + n + '="' + v + '"' + (on ? ' checked' : '') + '> ' + t + '</label>', pick = (v, t, s) => '<label class="m3-bk__k"><input type="radio" name="bk" value="' + v + '"' + (v === kind ? ' checked' : '') + '><b>' + t + '</b><span>' + s + '</span></label>';
  const body = document.createElement('div'); body.className = 'm3-bk'; body.innerHTML = '<div role="radiogroup" aria-label="What to print">' + pick('view', 'This view', 'The model as it is on the screen, with the list beside it.') + pick('week', 'Weekly exposure report', 'One page: position, changes, what decides first gas, decisions.') + pick('book', 'Detailed delay report', 'How late and because of what, then a sheet for each block, module and area.') + '</div><div class="m3-bk__o"><p class="m3-grp__t">Areas <span></span></p><div class="m3-bk__q" role="group" aria-label="Choose areas">' + (one ? '<button type="button" class="ui-btn ui-btn--sm" data-bq="one">' + esc(no(one.k)) + '</button>' : '') + sets.concat([['none', 'None', () => false, '']]).map((s) => '<button type="button" class="ui-btn ui-btn--sm" data-bq="' + s[0] + '">' + (/^h/.test(s[0]) ? chip(s[0][1]) : '') + s[1] + ' <b>' + s[3] + '</b></button>').join('') + '</div><div class="m3-bk__l" role="group" aria-label="Areas in the report" tabindex="0">' + U.map((u) => '<label><input type="checkbox" data-bu="' + esc(u.k) + '"><i class="m3-dot" style="--c:var(--' + sev(u.d) + ',var(--neutral))"></i><span>' + esc(no(u.k)) + '</span><b>' + esc(u.n) + '</b>' + (u.h ? chip(u.h, PHASE[u.h][0]) : '<i></i>') + '<em>' + (u.d ? dy(u.d) : 'On time') + '</em></label>').join('') + '</div><p class="m3-grp__t">Before the sheets</p><div class="m3-bk__p">' + Object.keys(PART).map((p) => box('bp', p, PART[p][0] + '<em></em>', parts.has(p))).join('') + '</div><p class="m3-grp__t">Sheets</p><div class="m3-bk__p">' + box('bo', 'fine', 'Areas in full detail, slower', o.fine) + box('bo', 'full', 'All late items of each area', o.full) + '</div></div>';
  const g = A.modal({ title: 'Print', body, footer: '<span class="m3-bk__n" role="status"></span><button type="button" class="ui-btn" data-bx>Cancel</button><button type="button" class="ui-btn ui-btn--primary" data-bg></button>', onClose: () => { o.stop = true; } }); g.el.classList.add('m3-bkd'); const go = $('[data-bg]', g.el), n = $('.m3-bk__n', g.el);
  const count1 = () => { o.areas = U.filter((u) => sel.has(u.k)).map((u) => u.k); const c = plan(o).length; return c > 1 ? c : 0; };
  const show = () => { $('.m3-bk__o', body).hidden = kind !== 'book'; $$('[data-bp]', body).forEach((c) => { const p = c.dataset.bp, z = idle(p); c.disabled = z; c.checked = !z && parts.has(p); $('em', c.parentNode).textContent = z ? (p === 'find' ? '(none)' : '(nothing late)') : ''; }); $$('[data-bu]', body).forEach((c) => { c.checked = sel.has(c.dataset.bu); }); $$('[data-bq]', body).forEach((b) => { const s = sets.find((q) => q[0] === b.dataset.bq); b.setAttribute('aria-pressed', s ? same(s[2]) : b.dataset.bq === 'none' ? !sel.size : sel.size === 1 && sel.has(one.k)); }); $('.m3-grp__t span', body).textContent = sel.size + ' of ' + U.length; const c = kind === 'book' ? count1() : 1; n.textContent = kind === 'book' ? (c ? many(c, 'page') + ', A4 landscape' : 'Choose an area or a part') : kind === 'week' ? '1 page, A4' : ''; go.textContent = kind === 'view' ? 'Print' : 'Make PDF'; go.disabled = !c; };
  body.addEventListener('change', (e) => { const d = e.target.dataset; if (e.target.name === 'bk') kind = e.target.value; else if (d.bu) sel[e.target.checked ? 'add' : 'delete'](d.bu); else if (d.bp) parts[e.target.checked ? 'add' : 'delete'](d.bp); else if (d.bo) o[d.bo] = e.target.checked; show(); });
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-bq]'); if (!b) return; const s = sets.find((q) => q[0] === b.dataset.bq), no1 = b.dataset.bq === 'none'; sel.clear(); U.filter((u) => (s ? s[2](u) : !no1 && u === one)).forEach((u) => sel.add(u.k)); if (no1) return show(); if (!s) parts.clear(); else if (!parts.size) Object.keys(PART).forEach((p) => parts.add(p)); show(); });
  $('[data-bx]', g.el).onclick = () => g.close(); const veil = g.el.previousElementSibling; if (veil) veil.addEventListener('click', (e) => { if (running) e.stopImmediatePropagation(); }, true);
  go.onclick = async () => {
    if (kind === 'view') { g.close(); setTimeout(() => window.print(), 320); return; } if (kind === 'week') { g.close(); report(); return; }
    running = true; count1(); body.innerHTML = '<div class="m3-bk__w"><p role="status">Reading the project tables…</p><i class="m3-pb" aria-hidden="true" data-np style="--a:0;--p:0;--k:var(--chart-actual)"></i><small>Keep this tab in view until the file is saved. In the background it waits.</small></div>'; go.hidden = true; n.textContent = ''; $('[data-bx]', g.el).textContent = 'Stop'; const p = $('p', body), b = $('.m3-pb', body), s = $('small', body);
    try { const f = await make(o, (i, all, q, pg, of, each) => { p.textContent = 'Page ' + (pg + 1) + ' of ' + of + ', ' + q.t; b.style.setProperty('--a', (i / all).toFixed(3)); if (i > 5) { const left = ((all - i) * each) / 1000; s.textContent = (left > 90 ? 'About ' + Math.round(left / 60) + ' minutes left. ' : left > 8 ? 'About ' + Math.ceil(left / 10) * 10 + ' seconds left. ' : 'Writing the file. ') + 'Keep this tab in view until the file is saved. In the background it waits.'; } }); running = false; g.close(); if (f) A.toast('Report saved: ' + f, { tone: 'ok' }); }
    catch (e) { running = false; g.close(); A.toast('The report could not be made. ' + ((e && e.message) || ''), { tone: 'crit' }); }
  };
  show(); complete().then(() => { if (!running && g.el.isConnected) show(); }); return g;
}
