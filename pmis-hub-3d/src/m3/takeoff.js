/* Quantities of the drawn parts: length, size, weight, surface, welds. The parts come from the drawing itself (Mesh.note in geom.js).
   Nothing here knows the page; the same code runs in the thread of dense.js for all areas. */
import { add, sub, mul, dot, len, norm, clamp } from './math.js';
import { near } from './clash.js';
import { Mesh } from './geom.js';

/** steel pipe of standard wall, ASME B36.10M: nominal size in inches, outside diameter and wall in millimetres */
const PIPE = [[0.5, 21.3, 2.77], [0.75, 26.7, 2.87], [1, 33.4, 3.38], [1.5, 48.3, 3.68], [2, 60.3, 3.91], [3, 88.9, 5.49], [4, 114.3, 6.02], [6, 168.3, 7.11], [8, 219.1, 8.18], [10, 273, 9.27], [12, 323.8, 9.53], [14, 355.6, 9.53], [16, 406.4, 9.53], [18, 457, 9.53], [20, 508, 9.53], [24, 610, 9.53], [30, 762, 9.53], [36, 914, 9.53], [42, 1067, 9.53], [48, 1219, 9.53]];
/** density of steel in t/m³, length of a pipe between two welds in m, thickness of the insulation in m */
const RHO = 7.85, SPOOL = 12, INS = 0.06;
/** nominal size next to a drawn radius */
export const bore = (r) => PIPE.reduce((b, p) => (Math.abs(p[1] - r * 2000) < Math.abs(b[1] - r * 2000) ? p : b));
export const inch = (n) => ({ 0.5: '1/2', 0.75: '3/4', 1.5: '1 1/2' }[n] || String(n)) + ' in';
const run = (P) => { let l = 0; for (let i = 1; i < P.length; i++) l += len(sub(P[i], P[i - 1])); return l; }, legs = (q) => q.p.slice(1).map((b, i) => [q.p[i], b]), away = (q, x) => Math.min(...legs(q).map(([a, b]) => near(a, b, x, x)[0]));

/** a line: size, length, bends, what sits on it, weight of the pipe, surface, butt welds (two at a bend, one or two at a flange, one every 12 m) and their inches */
export function line(q, Q) {
  const [n, od, w] = bore(q.r), S = legs(q), L = run(q.p), J = S.reduce((s, [a, b]) => s + Math.floor(len(sub(b, a)) / SPOOL), 0), r = { k: 'line', n, od, w, L, bend: 0, fl: 0, vl: 0, sup: 0, ins: q.ins }; let fw = 0;
  for (let i = 1; i < S.length; i++) if (dot(norm(sub(S[i - 1][1], S[i - 1][0])), norm(sub(S[i][1], S[i][0]))) < 0.985) r.bend++;
  const lo = [0, 1, 2].map((i) => Math.min(...q.p.map((p) => p[i])) - q.r - 0.3), hi = [0, 1, 2].map((i) => Math.max(...q.p.map((p) => p[i])) + q.r + 0.3);
  for (const x of Q) if (x.p && x.p.length === 3 && !Array.isArray(x.p[0]) && x.p.every((v, i) => v > lo[i] && v < hi[i]) && Math.abs(x.r - q.r) < q.r * 0.35 + 0.01 && away(q, x.p) < (x.t === 'sup' ? q.r + 0.12 : 0.06)) { if (x.t === 'flg') { r.fl++; fw += x.one ? 1 : 2; } else if (x.t === 'vlv') r.vl++; else if (x.t === 'sup') r.sup++; }
  r.weld = r.bend * 2 + J + fw; r.di = r.weld * n; r.t = (0.0246615 * w * (od - w) * L) / 1000; r.m2 = Math.PI * (od / 1000 + (q.ins ? 2 * INS : 0)) * L; return r;
}
/** a steel member: section, length, weight, surface to be coated */
export function bar(q) {
  const L = len(sub(q.b, q.a)), mm = (v) => Math.round(v * 1000); if (q.t === 'tube') { const d = q.r * 2; return { k: 'bar', s: 'Tube ' + mm(d) + ' × ' + (q.e * 1000).toFixed(q.e < 0.02 ? 1 : 0), L, t: Math.PI * (d - q.e) * q.e * RHO * L, m2: Math.PI * d * L }; }
  const f = q.e * 1.4; return { k: 'bar', s: 'I ' + mm(q.h) + ' × ' + mm(q.w), L, t: (2 * q.w * f + (q.h - 2 * f) * q.e) * RHO * L, m2: (2 * q.h + 4 * q.w - 2 * q.e) * L };
}
/** quantity of one part */
export function part(q, Q) {
  if (q.t === 'pipe') return line(q, Q); if (q.t === 'sec' || q.t === 'tube') return bar(q); const d = q.a && sub(q.b, q.a);
  if (q.t === 'tray') return { k: 'tray', w: Math.round(q.w * 1000), L: len(d) }; if (q.t === 'deck') return { k: 'deck', m2: Math.abs(d[0] * d[1]), plate: q.s, lx: Math.abs(d[0]), ly: Math.abs(d[1]) };
  if (q.t === 'rail') return { k: 'rail', L: run(q.p) }; if (q.t === 'stair') return { k: 'stair', L: len(d), h: Math.abs(d[2]) }; if (q.t === 'ladder') return { k: 'ladder', L: len(d), h: Math.abs(d[2]) }; return null;
}
const WHOLE = /^(pipe|sec|tube|tray|deck|rail|stair|ladder)$/;
/** the parts of an object that are counted on their own, in the order of the drawing */
export const partsOf = (Q, i) => Q.filter((q) => q.o === i && WHOLE.test(q.t));
/** the part that is nearest to a point, with its distance; ok = which objects count */
export function at(Q, x, ok, m = 0.9) {
  let b = null; const seg = (a, c) => near(a, c, x, x)[0]; for (const q of Q) {
    if (!WHOLE.test(q.t) || !ok(q.o)) continue;
    const d = q.t === 'pipe' ? away(q, x) - q.r : q.t === 'tube' ? seg(q.a, q.b) - q.r : q.t === 'sec' ? Math.max(0, seg(q.a, q.b) - Math.max(q.h, q.w) / 2) : q.t === 'tray' ? Math.max(0, seg(q.a, q.b) - q.w / 2) : q.t === 'rail' ? Math.max(0, away(q, [x[0], x[1], clamp(x[2], x[2] - 1.15, q.p[0][2])]) - 0.05) : q.t === 'deck' ? Math.hypot(...[0, 1, 2].map((e) => Math.max(0, Math.min(q.a[e], q.b[e]) - x[e], x[e] - Math.max(q.a[e], q.b[e])))) : Math.max(0, seg(q.a, q.b) - 0.5);
    if (d < m) { m = d; b = q; }
  } return b && [b, m];
}
/** totals of the parts of one object, null when it has none: n parts, L m, t, m2, di, weld and the sizes with their share */
export function sum(Q, i) {
  const P = partsOf(Q, i); if (!P.length) return null; const T = { n: P.length, L: 0, t: 0, m2: 0, di: 0, weld: 0, by: {}, k: {} };
  for (const q of P) { const r = part(q, Q), s = r.k === 'line' ? inch(r.n) : r.k === 'bar' ? r.s : r.k === 'tray' ? r.w + ' mm' : ''; for (const f of ['L', 't', 'm2', 'di', 'weld']) T[f] += r[f] || 0; const K = T.k[r.k] || (T.k[r.k] = { n: 0, L: 0, m2: 0, h: 0 }); K.n++; K.L += r.L || 0; K.m2 += r.m2 || 0; K.h += r.h || 0; if (s) { const b = T.by[s] || (T.by[s] = { n: 0, L: 0, t: 0, o: r.n || 0 }); b.n++; b.L += r.L; b.t += r.t || 0; } } return T;
}
/** quantities of a whole area by trade: O = objects, Q = notes */
export function survey(O, Q) {
  const R = { pip: { n: 0, L: 0, t: 0, di: 0, weld: 0 }, str: { n: 0, L: 0, t: 0, m2: 0 }, tray: { n: 0, L: 0 }, deck: 0, rail: 0, vlv: 0, sup: 0, eq: O.filter((o) => o.k === 'eq' && o.tag).length };
  for (const q of Q) {
    const o = O[q.o] || {}; if (q.t === 'vlv') R.vlv++; else if (q.t === 'sup') R.sup++; if (o.k === 'eq' || o.n === 'Pipe supports') continue;
    if (q.t === 'pipe') { const r = line(q, Q); R.pip.n++; R.pip.L += r.L; R.pip.t += r.t; R.pip.di += r.di; R.pip.weld += r.weld; } else if (q.t === 'sec' || q.t === 'tube') { const r = bar(q); R.str.n++; R.str.L += r.L; R.str.t += r.t; R.str.m2 += r.m2; } else if (q.t === 'tray') { R.tray.n++; R.tray.L += len(sub(q.b, q.a)); } else if (q.t === 'deck') R.deck += part(q).m2; else if (q.t === 'rail') R.rail += run(q.p);
  } return R;
}

/** a part as a small mesh of its own, a finger thicker than the drawn one, to mark it in the scene */
export function shape(q, g = 0.014) {
  const M = new Mesh(), up = [0, 0, g]; M.obj(0).mat(0, 255, 90).cls(0); M.edge = false;
  if (q.t === 'pipe') M.pipe(q.p, q.r + (q.ins ? INS : 0) + g, 16, (q.r + (q.ins ? INS : 0)) * 3, 5); else if (q.t === 'tube') M.cyl(q.a, q.b, q.r + g, q.r + g, 20, 3); else if (q.t === 'sec') { M.sec(q.a, q.b, q.h + 2 * g, q.w + 2 * g, q.e + 2 * g, q.u); M.c.forEach((v, i) => { if ((i & 3) === 3) M.c[i] = 0; }); }
  else if (q.t === 'tray') { const d = norm(sub(q.b, q.a)); M.beam(add(q.a, mul(d, -g)), add(q.b, mul(d, g)), q.w + 2 * g, 0.13 + 2 * g, 1); } else if (q.t === 'deck') { const a = [0, 1, 2].map((i) => Math.min(q.a[i], q.b[i])), b = [0, 1, 2].map((i) => Math.max(q.a[i], q.b[i])); M.block(a[0], a[1], a[2] - 0.02, b[0], b[1], b[2] + (q.s ? 0.1 : 0.01) + g); }
  else if (q.t === 'rail') for (const h of [1.1, 0.55]) M.pipe(q.p.map((p) => [p[0], p[1], p[2] + h]), 0.03, 6, 0); else if (q.t === 'stair') M.beam(add(q.a, up), add(q.b, up), 1, 0.3, 1); else if (q.t === 'ladder') M.beam(q.a, q.b, 0.56, 0.06, 1); return M;
}
