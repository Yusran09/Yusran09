/* Measuring in the model: distance, chain, area, and the clearance between two parts. Places are taken from the drawing on the screen, the pointer catches corners.
   Also the lines that lie over the picture: measurements, the places of clashes. They stand in the scene, so they are placed again with every picture. */
import { S, K, F, A, $, $$, esc, ic, small, callouts, state } from './page.js';
import { add, sub, mul, cross, len } from './math.js';
import { near, toTri } from './clash.js';
import { at as partAt, shape, part, inch } from './takeoff.js';
import { DIM } from './fpso.js';
import { spots } from './conflict.js';

const KINDS = { dist: 'Distance', chain: 'Chain', area: 'Area', gap: 'Clearance' }, FIRST = { dist: 'Click the first point.', chain: 'Click the first point of the chain.', area: 'Click the first corner of the area.', gap: 'Click the first part.' };
const NEXT = { dist: 'Click the second point.', chain: 'Click the next point. Done ends the chain.', area: 'Click the next corner. Done closes the area.', gap: 'Click the second part.' };
export const long = (v) => (Math.abs(v) < 1 ? F.num(v * 1000, 0) + ' mm' : F.num(v, 2) + ' m'), wide = (v) => F.num(v, v < 10 ? 2 : 1) + ' m²'; const high = (p) => F.num(p[2] - DIM.KZ, 2) + ' m above keel', run = (P) => P.slice(1).reduce((s, p, i) => s + len(sub(p, P[i])), 0), mid = (a, b) => mul(add(a, b), 0.5);
/** flat area of a closed line in space, seen along its own normal */
const flat = (P) => { let n = [0, 0, 0]; for (let i = 1; i + 1 < P.length; i++) n = add(n, cross(sub(P[i], P[0]), sub(P[i + 1], P[0]))); return len(n) / 2; };

/* ---------------- shortest distance between two parts ---------------- */
const SET = 24;
/** a side as triangles in small sets with a box around each: [x y z of the corners …] */
function sets(T) { const L = []; for (let i = 0; i < T.length; i += 9 * SET) { const e = Math.min(T.length, i + 9 * SET), b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let k = i; k < e; k++) { const a = (k - i) % 3; if (T[k] < b[a]) b[a] = T[k]; if (T[k] > b[a + 3]) b[a + 3] = T[k]; } L.push({ i, e, b }); } return L; }
const apart = (a, b) => Math.hypot(...[0, 1, 2].map((i) => Math.max(0, a[i] - b[i + 3], b[i] - a[i + 3]))), tri = (T, i) => [[T[i], T[i + 1], T[i + 2]], [T[i + 3], T[i + 4], T[i + 5]], [T[i + 6], T[i + 7], T[i + 8]]], ball = (t) => { const c = mul(add(add(t[0], t[1]), t[2]), 1 / 3); return [c, Math.max(len(sub(t[0], c)), len(sub(t[1], c)), len(sub(t[2], c)))]; };
/** a side is { L lines, r radius } for pipes and tubes or { T corners of its triangles }; gives [distance, place on the first, place on the second] */
export function clear(X, Y) {
  if (X.T && Y.L) { const g = clear(Y, X); return [g[0], g[2], g[1]]; } let best = [1e9];
  if (X.L && Y.L) { for (const [a, b] of X.L) for (const [c, d] of Y.L) { const q = near(a, b, c, d), g = q[0] - X.r - Y.r; if (g < best[0]) best = [g, q[1], q[2], q[0]]; } const [g, p, q, l] = best, n = l ? mul(sub(q, p), 1 / l) : [0, 0, 0]; return [Math.max(0, g), g > 0 ? add(p, mul(n, X.r)) : mid(p, q), g > 0 ? add(q, mul(n, -Y.r)) : mid(p, q)]; }
  if (X.L) { for (const s of sets(Y.T)) for (const [a, b] of X.L) { const o = [0, 1, 2].map((i) => Math.min(a[i], b[i])).concat([0, 1, 2].map((i) => Math.max(a[i], b[i]))); if (apart(o, s.b) - X.r >= best[0]) continue; for (let i = s.i; i < s.e; i += 9) { const q = toTri(a, b, tri(Y.T, i)); if (q[0] - X.r < best[0]) best = [q[0] - X.r, q[1], q[2], q[0]]; } } const [g, p, q, l] = best; return [Math.max(0, g), g > 0 && l ? add(p, mul(sub(q, p), X.r / l)) : q, q]; }
  const P = sets(X.T), Q = sets(Y.T), W = []; for (const a of P) for (const b of Q) W.push([apart(a.b, b.b), a, b]); W.sort((a, b) => a[0] - b[0]); let n = 0;
  for (const [d, a, b] of W) { if (d >= best[0] || best[0] < 1e-4 || n > 4e6) break; const U = []; for (let j = b.i; j < b.e; j += 9) { const t = tri(Y.T, j); U.push([t, ball(t)]); } for (let i = a.i; i < a.e; i += 9) { const t = tri(X.T, i), [c, r] = ball(t); for (const [u, [e, s]] of U) { n++; if (len(sub(c, e)) - r - s >= best[0]) continue; for (let k = 0; k < 3; k++) { let q = toTri(t[k], t[(k + 1) % 3], u); if (q[0] < best[0]) best = q; q = toTri(u[k], u[(k + 1) % 3], t); if (q[0] < best[0]) best = [q[0], q[2], q[1]]; } } } } return best;
}
/** the part under the pointer: its exact shape when the area is open in full detail, else the drawn object */
function side(h, p) {
  const o = K.V.O[h.id] || (K.F && K.F.O[h.id - K.V.O.length]), Fd = K.F && K.F.O.includes(o) ? K.F : null, s = K.E.get(o.id), off = [s[8], s[9], s[10]], q = Fd && !(o.k === 'eq' && o.tag) && partAt(Fd.V.M.Q, sub(p, off), (i) => i === o.i, 0.4), n = o.tag || o.n, up = (v) => add(v, off); if (!q) return { n, T: K.E.shape(o.id) };
  const w = q[0], r = part(w, Fd.V.M.Q), m = shape(w, 0.004), nm = n + (r.k === 'line' ? ', ' + inch(r.n) : r.k === 'bar' ? ', ' + r.s : ''); if (w.t === 'pipe' || w.t === 'tube') { const P = w.p || [w.a, w.b]; return { n: nm, m, off, L: P.slice(1).map((b, i) => [up(P[i]), up(b)]), r: w.r + (w.ins ? 0.06 : 0) }; }
  const e = shape(w, 0), T = []; for (let t = 0; t < e.ni; t++) for (let a = 0; a < 3; a++) T.push(e.p[e.ix[t] * 3 + a] + off[a]); return { n: nm, m, off, T };
}

/* ---------------- the tool ---------------- */
export const on = () => !!(K && K.me);
export function rule(yes) {
  if (yes === on()) return; K.me = yes ? { k: 'dist', P: [], G: [], L: [], h: null } : null; K.root.toggleAttribute('data-rule', yes); $('.m3-tip', K.root).hidden = true; K.E.beside('rule', null); box(); over(); if (!yes) callouts(); state();
}
/** ends what is under way; gives false when there was nothing to end */
export function undo() { const m = K.me; if (!m) return false; if (m.P.length || m.G.length) { m.P = []; m.G = []; paintSides(); box(); over(); return true; } rule(false); return true; }
function paintSides() { const m = K.me, c = K.col; K.E.beside('rule', m && m.G.length ? m.G.filter((g) => g.m).map((g, i) => [g.m, { tint: [...c[i ? 'cl-b' : 'cl-a'].slice(0, 3), 1], off: g.off }]) : null); }
export function probe(h, p) { const m = K.me, q = h && p ? K.E.place(p[0], p[1], h, small() ? 22 : 13) : null; m.h = q; K.cv.toggleAttribute('data-hit', !!q); over(); }
export function tap(h, p, e) {
  const m = K.me; if (!h) return; const q = K.E.place(p[0], p[1], h, e && e.pointerType === 'touch' ? 24 : 13), P = m.P; m.h = null;
  if (m.k === 'gap') { m.G.push(side(h, K.E.place(p[0], p[1], h).p)); paintSides(); if (m.G.length === 2) { const [a, b] = m.G, g = clear(a, b); m.L.push({ k: 'gap', P: [g[1], g[2]], v: g[0], t: g[0] < 5e-4 ? 'Contact' : long(g[0]), R: [['Item 1', a.n], ['Item 2', b.n], ['Height', high(mid(g[1], g[2]))]] }); m.G = []; setTimeout(() => { if (K && K.me === m && !m.G.length) paintSides(); }, 2600); } }
  else if (!P.length || len(sub(P[P.length - 1], q.p)) > 0.004) { P.push(q.p); if (m.k === 'dist' && P.length === 2) done(); } box(); over();
}
/** closes a chain or an area */
export function done() {
  const m = K.me, P = m.P, a = P[0], b = P[P.length - 1]; if (P.length < (m.k === 'area' ? 3 : 2)) return; const d = sub(b, a), h = Math.hypot(d[0], d[1]), way = (v, x, y) => (Math.abs(v) < 5e-4 ? '0 mm' : long(Math.abs(v)) + ' ' + (v > 0 ? x : y));
  if (m.k === 'dist') m.L.push({ k: 'dist', P, v: len(d), t: long(len(d)), R: [['Along the vessel', way(d[0], 'forward', 'aft')], ['Across', way(d[1], 'to port', 'to starboard')], ['Height', way(d[2], 'up', 'down')], ['Level distance', long(h)], h > 0.02 && Math.abs(d[2]) > 0.02 ? ['Slope', F.num((Math.atan2(Math.abs(d[2]), h) * 180) / Math.PI, 1) + '°'] : null, ['From', high(a)], ['To', high(b)]] });
  else if (m.k === 'chain') m.L.push({ k: 'chain', P, v: run(P), t: long(run(P)), R: [['Sections', F.num(P.length - 1, 0)], ['Straight from start to end', long(len(d))], ['Height', way(d[2], 'up', 'down')]] }); else { const c = P.concat([a]); m.L.push({ k: 'area', P: c, v: flat(P), t: wide(flat(P)), R: [['Edge length', long(run(c))], ['Corners', F.num(P.length, 0)], ['Height', high(mul(P.reduce(add), 1 / P.length))]] }); }
  m.P = []; box(); over();
}
export function dbl() { const m = K.me; if (m && m.P.length > 1 && m.k !== 'dist') done(); }
function box() {
  const b = $('.m3-mt', K.root), m = K.me; b.hidden = !m; if (!m) { b.innerHTML = ''; return; } const l = m.L[m.L.length - 1], n = m.P.length, live = n || m.G.length, now = live && m.k === 'chain' && n > 1 ? long(run(m.P)) : live && m.k === 'area' && n > 2 ? wide(flat(m.P)) : '';
  b.innerHTML = '<div class="ui-seg" role="group" aria-label="What is measured">' + Object.keys(KINDS).map((k) => '<button type="button" data-mk="' + k + '" aria-pressed="' + (m.k === k) + '">' + KINDS[k] + '</button>').join('') + '</div>' +
    (!live && l ? '<p class="m3-mt__v"><b>' + l.t + '</b><span>' + KINDS[l.k] + (m.L.length > 1 ? ', ' + m.L.length + ' of ' + m.L.length : '') + '</span></p><dl>' + l.R.filter(Boolean).map((r) => '<dt>' + r[0] + '</dt><dd>' + esc(r[1]) + '</dd>').join('') + '</dl>' : '<p class="m3-mt__v">' + (now ? '<b>' + now + '</b>' : '') + '<span>' + (live ? NEXT[m.k] + (m.G.length ? ' First: ' + esc(m.G[0].n) + '.' : '') : FIRST[m.k] + (m.k === 'gap' ? ' The shortest way between the two is measured.' : ' The pointer catches corners.')) + '</span></p>') +
    '<div class="m3-mt__f">' + (n > 1 && m.k !== 'dist' ? '<button type="button" class="ui-btn ui-btn--sm ui-btn--primary" data-mx="done">Done</button>' : '') + (live || m.L.length ? '<button type="button" class="ui-btn ui-btn--sm" data-mx="undo">Undo</button>' : '') + (m.L.length ? '<button type="button" class="ui-btn ui-btn--sm" data-mx="clear">Clear</button>' : '') + '<button type="button" class="ui-btn ui-btn--sm" data-mx="off">Close</button></div>';
}
export function onRule(e) {
  const b = e.target.closest('button'), m = K.me; if (!b || !m) return; const d = b.dataset; if (d.mk) { m.k = d.mk; m.P = []; m.G = []; paintSides(); } else if (d.mx === 'done') return done(); else if (d.mx === 'undo') { if (m.P.length) m.P.pop(); else if (m.G.length) m.G.pop(); else m.L.pop(); paintSides(); } else if (d.mx === 'clear') { m.L = []; m.P = []; m.G = []; paintSides(); } else if (d.mx === 'off') return rule(false); box(); over(); const f = d.mk ? $('[data-mk=' + d.mk + ']', K.root) : null; if (f) f.focus({ preventScroll: true });
}

/* ---------------- lines over the picture ---------------- */
/** what the tool has to show: lines, points, texts */
function marks() {
  const m = K.me; if (!m) return []; const L = [], put = (P, t, n) => { for (let i = 1; i < P.length; i++) L.push({ k: 'line', a: P[i - 1], b: P[i], t: t && (P.length === 2 ? t : ''), s: n }); P.forEach((p) => L.push({ k: 'pt', p })); };
  m.L.forEach((q) => { if (q.k === 'area') L.push({ k: 'fill', P: q.P }); put(q.P, q.t); if (q.P.length > 2) L.push({ k: 'text', p: q.k === 'area' ? mul(q.P.slice(1).reduce(add), 1 / (q.P.length - 1)) : q.P[q.P.length - 1], t: q.t }); });
  if (m.P.length) { put(m.P, ''); const a = m.P[m.P.length - 1]; if (m.h) L.push({ k: 'line', a, b: m.h.p, t: long(len(sub(m.h.p, a))), s: 1 }); if (m.k === 'area' && m.P.length > 1 && m.h) L.push({ k: 'line', a: m.h.p, b: m.P[0], s: 1, t: '' }); } if (m.h) L.push({ k: m.h.corner ? 'corner' : 'cross', p: m.h.p, t: m.k !== 'gap' && !m.P.length ? high(m.h.p) : '' }); return L;
}
/** the piece of a line in front of the eye, on the screen */
function seg(a, b) {
  const E = K.E, lim = 0.06, p = E.screen(a), q = E.screen(b); if (p[2] < lim && q[2] < lim) return null; const cut = (u, v) => { let x = 0, y = 1; for (let i = 0; i < 16; i++) { const m = (x + y) / 2; if (E.screen(add(u, mul(sub(v, u), m)))[2] < lim) x = m; else y = m; } return E.screen(add(u, mul(sub(v, u), y))); }; return [p[2] < lim ? cut(a, b) : p, q[2] < lim ? cut(b, a) : q];
}
/** places the lines for the picture that is on the screen; g = the drawing goes onto this canvas instead */
export function over(g) {
  const v = $('.m3-ov', K.root); if (!v || !K.E.vp) return; const E = K.E, W = K.cv.clientWidth, H = K.cv.clientHeight, L = K.std ? [] : marks().concat(spots()), O = [], T = [], f = (n) => n.toFixed(1), css = g && getComputedStyle(K.root), col = (n) => css.getPropertyValue('--' + n).trim(); K.ov = L; if (!L.length && !K.ow && !g) return; K.ow = L.length;
  const line = (P, w, c, dash, close) => { if (!g) { const d = P.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ' ' + f(p[1])).join('') + (close ? 'Z' : ''); O.push(w ? '<path class="h" d="' + d + '"/><path d="' + d + '"' + (dash ? ' class="s"' : '') + '/>' : '<path class="f" d="' + d + '"/>'); return; } g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); if (close) g.closePath(); if (!w) { g.globalAlpha = 0.22; g.fillStyle = col('accent'); g.fill(); g.globalAlpha = 1; return; } g.setLineDash([]); g.strokeStyle = col('surface'); g.lineWidth = w + 3; g.stroke(); if (dash) g.setLineDash([5, 4]); g.strokeStyle = col('text'); g.lineWidth = w; g.stroke(); g.setLineDash([]); };
  const text = (x, y, t) => T.push([Math.max(6, Math.min(W - 6, x)), Math.max(14, Math.min(H - 6, y)), t]), ring = (x, y, r, w, c) => { if (!g) { O.push('<circle class="h" cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '"/><circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + r + '"' + (c ? ' class="d" style="fill:var(--' + c + ')"' : '') + '/>'); return; } g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = col('surface'); g.lineWidth = w + 3; g.stroke(); if (c) { g.fillStyle = col(c); g.fill(); } g.strokeStyle = col(c ? 'surface' : 'text'); g.lineWidth = w; g.stroke(); };
  for (const q of L) {
    if (q.k === 'line') { const s = seg(q.a, q.b); if (!s) continue; line(s, 1.6, 'text', q.s); if (q.t) text((s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2 - 8, q.t); continue; } if (q.k === 'fill') { const P = q.P.map((p) => E.screen(p)); if (P.every((p) => p[2] > 0.06)) line(P, 0, '', 0, true); continue; }
    const s = E.screen(q.p); q.xy = null; if (!(s[2] > 0.06) || s[0] < -20 || s[1] < -20 || s[0] > W + 20 || s[1] > H + 20) continue; q.xy = [s[0], s[1]]; const [x, y] = s; if (q.k === 'dot') ring(x, y, 4.5, 1.5, q.c); else if (q.k === 'ring') { ring(x, y, 13, 2); if (q.t) text(x, y - 22, q.t); } else if (q.k === 'pt') ring(x, y, 2.6, 1.2, 'text'); else if (q.k === 'corner') { line([[x - 5, y - 5], [x + 5, y - 5], [x + 5, y + 5], [x - 5, y + 5]], 1.6, 'text', 0, true); if (q.t) text(x, y - 14, q.t); } else if (q.k === 'cross') { line([[x - 6, y], [x + 6, y]], 1.4); line([[x, y - 6], [x, y + 6]], 1.4); if (q.t) text(x, y - 14, q.t); } else if (q.k === 'text') text(x, y - 12, q.t);
  }
  if (g) { g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '600 13px ' + css.fontFamily; for (const [x, y, t] of T) { g.strokeStyle = col('surface'); g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = col('text'); g.fillText(t, x, y); } g.textAlign = 'left'; return; }
  v.innerHTML = O.join('') + T.map(([x, y, t]) => '<text x="' + f(x) + '" y="' + f(y) + '">' + esc(t) + '</text>').join('');
}
