/* Clash test of one area: pipework, steel, cable ladders, equipment and the headroom over stairs against each other.
   The parts come from the drawing itself (Mesh.note in geom.js): a pipe is a round bar with its insulation, steel and cable ladders are boxes, equipment is its surface.
   Left out, because it touches by design: a line and the header it ends in, a line and the equipment it starts at, supports, what is mounted on a line, lines through a deck.
   The code has no connection to the page; it runs in the thread of dense.js. */
import { add, sub, mul, dot, cross, norm, len, clamp } from './math.js';

/** tests: kinds of the two sides, smallest overlap that counts, smallest free distance (0 = contact only), both in metres */
export const TESTS = [['P', 'S', 0.025, 0], ['P', 'P', 0.025, 0], ['P', 'T', 0.02, 0.1], ['P', 'E', 0.03, 0], ['T', 'S', 0.025, 0], ['E', 'S', 0.05, 0], ['P', 'H', 0.05, 0], ['T', 'H', 0.05, 0]];
const CELL = 1.6;

/* ---------------- distances ---------------- */
/** nearest points of two lines a-b and c-d */
export function near(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), q = A * C - B * B; let s, t;
  if (A < 1e-9) { s = 0; t = C < 1e-9 ? 0 : clamp(E / C, 0, 1); } else if (C < 1e-9) { t = 0; s = clamp(-D / A, 0, 1); } else { s = q > 1e-9 ? clamp((B * E - C * D) / q, 0, 1) : 0.5; t = (B * s + E) / C; if (t < 0) { t = 0; s = clamp(-D / A, 0, 1); } else if (t > 1) { t = 1; s = clamp((B - D) / A, 0, 1); } }
  const p = add(a, mul(u, s)), r = add(c, mul(v, t)); return [len(sub(p, r)), p, r, s, t];
}
const inside = (p, [a, b, c], n) => { for (const [u, v] of [[a, b], [b, c], [c, a]]) if (dot(cross(sub(v, u), sub(p, u)), n) < 0) return false; return true; };
/** line and triangle */
export function toTri(a, b, T) {
  const n = cross(sub(T[1], T[0]), sub(T[2], T[0])), l = len(n); let best = [1e9]; const da = l ? dot(sub(a, T[0]), n) / l : 0, db = l ? dot(sub(b, T[0]), n) / l : 0;
  if (l && da * db < 0) { const p = add(a, mul(sub(b, a), da / (da - db))); if (inside(p, T, n)) return [0, p, p]; }
  for (let i = 0; i < 3; i++) { const q = near(a, b, T[i], T[(i + 1) % 3]); if (q[0] < best[0]) best = q; }
  if (l) for (const [p, d] of [[a, da], [b, db]]) if (Math.abs(d) < best[0] && inside(p, T, n)) best = [Math.abs(d), p, sub(p, mul(n, d / l))]; return best;
}
/** box of a steel section or a cable ladder: centre, axes, half sizes */
export const boxOn = (a, b, w, h, up) => { const d = norm(sub(b, a)), s = norm(cross(d, up)), u = cross(s, d); return { c: mul(add(a, b), 0.5), x: [d, s, u], h: [len(sub(b, a)) / 2, w / 2, h / 2] }; };
const local = (B, p) => { const q = sub(p, B.c); return B.x.map((e) => dot(q, e)); }, world = (B, q) => add(B.c, add(mul(B.x[0], q[0]), add(mul(B.x[1], q[1]), mul(B.x[2], q[2]))));
/** round bar of radius r and box: free distance (negative = overlap: the shortest way out) and the place */
export function toBox(a, b, r, B) {
  const p = local(B, a), v = sub(local(B, b), p), at = (t) => add(p, mul(v, t)), off = (t) => { let s = 0; for (let i = 0; i < 3; i++) { const d = Math.abs(p[i] + v[i] * t) - B.h[i]; if (d > 0) s += d * d; } return s; };
  let lo = 0, hi = 1; for (let i = 0; i < 28; i++) { const x = lo + (hi - lo) * 0.382, y = lo + (hi - lo) * 0.618; if (off(x) <= off(y)) hi = y; else lo = x; } const m = (lo + hi) / 2, d = Math.sqrt(off(m)); if (d >= r) { const q = at(m); return [d - r, world(B, q)]; }
  let t0 = 0, t1 = 1; for (let i = 0; i < 3; i++) { const e = B.h[i] + r; if (Math.abs(v[i]) < 1e-9) continue; const x = (-e - p[i]) / v[i], y = (e - p[i]) / v[i]; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); } if (t0 > t1) return [d - r, world(B, at(m))];
  const x = at(t0), y = at(t1); let k = 1e9; for (let i = 0; i < 3; i++) { const e = B.h[i] + r, l = Math.min(x[i], y[i]), h = Math.max(x[i], y[i]); k = Math.min(k, h + e, e - l); } return [-k, world(B, at((t0 + t1) / 2))];
}
/** nearest place of a box to a point */
export const onBox = (B, p) => world(B, local(B, p).map((v, i) => clamp(v, -B.h[i], B.h[i])));
/** two sets of corners along the axes in L: free distance along the best axis, negative = overlap */
const apart = (P, Q, L) => { let k = 1e9; for (const n of L) { const l = len(n); if (l < 1e-6) continue; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of P) { const d = dot(p, n) / l; if (d < a0) a0 = d; if (d > a1) a1 = d; } for (const p of Q) { const d = dot(p, n) / l; if (d < b0) b0 = d; if (d > b1) b1 = d; } const o = Math.min(a1 - b0, b1 - a0); if (o <= 0) return 0; if (o < k) k = o; } return -k; };
export const corners = (B) => { const L = []; for (let i = 0; i < 8; i++) L.push(world(B, [i & 1 ? B.h[0] : -B.h[0], i & 2 ? B.h[1] : -B.h[1], i & 4 ? B.h[2] : -B.h[2]])); return L; };
const boxBox = (A, B) => { const L = A.x.concat(B.x); for (const a of A.x) for (const b of B.x) L.push(cross(a, b)); return apart(A.p, B.p, L); };
const boxTri = (B, T) => { const e = [sub(T[1], T[0]), sub(T[2], T[1]), sub(T[0], T[2])], L = B.x.concat([cross(e[0], e[1])]); for (const a of B.x) for (const b of e) L.push(cross(a, b)); return apart(B.p, T, L); };

/* ---------------- parts of an area ---------------- */
/** O = objects of the area, Q = notes, d = its mesh. Gives solid parts { k, o, i, … } with their outer box */
export function parts(O, Q, d) {
  const L = [], put = (e, pts, r) => { e.lo = [0, 1, 2].map((i) => Math.min(...pts.map((p) => p[i])) - r); e.hi = [0, 1, 2].map((i) => Math.max(...pts.map((p) => p[i])) + r); L.push(e); }, bx = (e, B) => { B.p = corners(B); e.B = B; put(e, B.p, 0); };
  Q.forEach((q, i) => {
    const o = O[q.o] || {}, eq = o.k === 'eq', sup = o.n === 'Pipe supports'; if (o.it || sup) return;
    if (q.t === 'pipe') { const r = q.r + (q.ins ? 0.06 : 0); for (let j = 0; j + 1 < q.p.length; j++) put({ k: eq ? 'E' : 'P', o: q.o, i, a: q.p[j], b: q.p[j + 1], r, e: q.p }, [q.p[j], q.p[j + 1]], r); }
    else if (q.t === 'sec') { if (o.k === 'ei') return; bx({ k: eq ? 'E' : 'S', o: q.o, i }, boxOn(q.a, q.b, q.w, q.h, q.u)); }
    else if (q.t === 'tube') put({ k: 'S', o: q.o, i, a: q.a, b: q.b, r: q.r }, [q.a, q.b], q.r);
    else if (q.t === 'tray') { if (len(sub(q.b, q.a)) > 2 && Math.abs(q.a[2] - q.b[2]) < 0.1) bx({ k: 'T', o: q.o, i }, boxOn(q.a, q.b, q.w, 0.12, q.u)); }
    else if (q.t === 'stair') { const up = [0, 0, 1.15]; bx({ k: 'H', o: q.o, i }, boxOn(add(q.a, up), add(q.b, up), 0.8, 1.7, [0, 0, 1])); }
  });
  /* surface of the equipment: its large parts */
  const own = new Uint8Array(O.length); O.forEach((o, i) => { if (o.k === 'eq') own[i] = 1; }); const at = (v) => [d.p[v * 3], d.p[v * 3 + 1], d.p[v * 3 + 2]];
  for (let t = 0; t < d.ni; t += 3) { const v = d.ix[t], o = d.o[v * 2]; if (!own[o] || (d.c[v * 4 + 3] & 7)) continue; const T = [at(v), at(d.ix[t + 1]), at(d.ix[t + 2])]; put({ k: 'E', o, i: -1, T }, T, 0); }
  return L;
}

/** overlap (negative) or free distance of two parts, and the place */
function gap(a, b) {
  if (a.a && b.a) { const q = near(a.a, a.b, b.a, b.b); return [q[0] - a.r - b.r, mul(add(q[1], q[2]), 0.5)]; }
  if (a.a && b.B) return toBox(a.a, a.b, a.r, b.B); if (a.B && b.a) return toBox(b.a, b.b, b.r, a.B);
  if (a.a && b.T) { const q = toTri(a.a, a.b, b.T); return [q[0] - a.r, q[2]]; } if (a.T && b.a) { const q = toTri(b.a, b.b, a.T); return [q[0] - b.r, q[2]]; }
  const mid = [0, 1, 2].map((i) => (Math.max(a.lo[i], b.lo[i]) + Math.min(a.hi[i], b.hi[i])) / 2); if (a.B && b.B) return [boxBox(a.B, b.B) || 1, mid]; if (a.T && b.B) return [boxTri(b.B, a.T) || 1, mid]; if (a.B && b.T) return [boxTri(a.B, b.T) || 1, mid]; return [1, mid];
}
/** tall equipment that goes through a deck: the steel around it is an opening, not a clash */
const opening = (e, s) => e && s.hi[2] - s.lo[2] < 1 && e[2] < s.lo[2] - 0.4 && e[5] > s.hi[2] + 0.4;
/** the line of a (its corners a.e) ends in the line of b */
const joins = (a, b, p) => { for (const e of [a.e[0], a.e[a.e.length - 1]]) if (len(sub(e, p)) < (a.r + b.r) * 2 + 0.6 && near(e, e, b.a, b.b)[0] < a.r + b.r + 0.15) return true; return false; };

/** the clashes of an area: { k = kinds, d = overlap (negative) or free distance in metres, p = place, a and b = [object, note] }, one for each pair of parts */
export function clash(O, Q, d) {
  const L = parts(O, Q, d), G = new Map(), out = new Map(), key = (x, y, z) => (x + 500) * 4194304 + (y + 500) * 2048 + z + 100, cells = (e, f, m) => { const a = e.lo.map((v) => Math.floor((v - m) / CELL)), b = e.hi.map((v) => Math.floor((v + m) / CELL)); for (let x = a[0]; x <= b[0]; x++) for (let y = a[1]; y <= b[1]; y++) for (let z = a[2]; z <= b[2]; z++) f(key(x, y, z)); };
  L.forEach((e, n) => { e.n = n; cells(e, (k) => { const c = G.get(k); if (c) c.push(e); else G.set(k, [e]); }, 0); });
  /* what a line starts at: its own equipment */
  const home = new Map(), box = O.map((o, j) => (o.k === 'eq' ? o.box || (d.box && d.box[j]) : null)); Q.forEach((q, i) => { if (q.t !== 'pipe') return; const H = new Set(); for (const p of [q.p[0], q.p[q.p.length - 1]]) box.forEach((b, j) => { if (b && b[0] < 1e8 && Math.hypot(...[0, 1, 2].map((c) => Math.max(0, b[c] - p[c], p[c] - b[c + 3]))) < 0.2) H.add(j); }); home.set(i, H); });
  for (const [ka, kb, tol, free] of TESTS) for (const a of L) {
    if (a.k !== ka) continue; const seen = new Set(); cells(a, (c) => { for (const b of G.get(c) || []) {
      if (b.k !== kb || b.n === a.n || b.o === a.o && (kb !== 'P' || b.i === a.i) || (ka === kb && b.n < a.n) || seen.has(b.n)) continue; seen.add(b.n);
      if (a.lo.some((v, i) => v > b.hi[i] + free || b.lo[i] > a.hi[i] + free)) continue; if (kb === 'E' && ka === 'P' && home.get(a.i).has(b.o)) continue; if (ka === 'E' && kb === 'S' && (O[b.o].g || opening(box[a.o], b))) continue;
      const [g, p] = gap(a, b); if (g > (free ? free : -tol) || (free && g <= 0 && g > -tol)) continue; if (a.e && b.e && (joins(a, b, p) || joins(b, a, p))) continue; if (ka === 'E' && p[2] < box[a.o][2] + 0.25) continue;
      const id = ka + kb + '|' + a.o + ',' + (ka === 'E' ? 'x' : a.i) + '|' + b.o + ',' + (kb === 'E' ? 'x' : b.i), o = out.get(id); if (!o || g < o.d) out.set(id, { k: ka + kb, d: g, p, a: [a.o, ka === 'E' ? -1 : a.i], b: [b.o, kb === 'E' ? -1 : b.i] });
    } }, free);
  }
  return [...out.values()];
}
