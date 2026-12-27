/* Mesh builder: every primitive writes position, normal, material, object number and build order into one buffer.
   Build order t (0..1) decides which part of an object is drawn solid at a given progress. */
import { add, sub, mul, cross, norm, len, dot, clamp } from './math.js';

const grow = (a, n) => { if (n <= a.length) return a; const b = new a.constructor(Math.max(n, a.length * 2)); b.set(a); return b; };

export class Mesh {
  constructor() {
    this.p = new Float32Array(3 << 16); this.n = new Int8Array(4 << 16); this.c = new Uint8Array(4 << 16); this.o = new Uint16Array(2 << 16);
    this.ix = new Uint32Array(6 << 16); this.nv = 0; this.ni = 0;
    this.lp = new Float32Array(3 << 15); this.lo = new Uint16Array(2 << 15); this.lc = new Uint8Array(4 << 15); this.nl = 0;
    this.id = 0; this.k = 0; this.m = 0; this.s = 255; this.g = 60; this.t0 = 0; this.t1 = 1; this.tf = null; this.edge = true; this.box = [];
    this.T = null; this.mute = false; this.Q = null;
  }
  /** take-off: a part of the plant with its size and place (quantity.js, clash.js). Q is a list only where somebody asks for it */
  note(t, r) { if (!this.Q || this.mute) return; const p = !r.p ? r.a : Array.isArray(r.p[0]) ? r.p[r.p.length >> 1] : r.p; r.t = t; r.o = this.id; r.at = this.tf ? clamp(this.tf(p), 0, 1) : this.t0; this.Q.push(r); }          // at = its place in the order of assembly
  /** object number, material, gloss */
  obj(id) { this.id = id; if (!this.box[id]) this.box[id] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; return this; }
  mat(m, shade, gloss) { this.m = m; this.s = shade == null ? 255 : shade; this.g = gloss == null ? 60 : gloss; return this; }
  /** class of the details that follow: 0 always drawn, 1 to 5 smaller and smaller (left out when too small on the screen), + 8 = grating, seen through from close by */
  cls(k) { this.k = k || 0; return this; }
  /** fixed build order, or a function of the position */
  ord(t) { if (typeof t === 'function') this.tf = t; else { this.tf = null; this.t0 = t; } return this; }
  /** local frame: origin, x axis direction (yaw) and mirror in y */
  frame(o, yaw, my) { this.T = o ? { o, c: Math.cos(yaw || 0), s: Math.sin(yaw || 0), my: my || 1 } : null; return this; }
  w(p) { const T = this.T; if (!T) return p; const y = p[1] * T.my; return [T.o[0] + p[0] * T.c - y * T.s, T.o[1] + p[0] * T.s + y * T.c, T.o[2] + p[2]]; }
  wn(n) { const T = this.T; if (!T) return n; const y = n[1] * T.my; return [n[0] * T.c - y * T.s, n[0] * T.s + y * T.c, n[2]]; }

  v(P, N) {
    if (this.mute) return 0; const p = this.w(P), n = this.wn(N), i = this.nv++;
    if (this.nv * 4 > this.n.length) { this.p = grow(this.p, this.nv * 3 + 3); this.n = grow(this.n, this.nv * 4 + 4); this.c = grow(this.c, this.nv * 4 + 4); this.o = grow(this.o, this.nv * 2 + 2); }
    if (i * 3 + 3 > this.p.length) this.p = grow(this.p, i * 3 + 3);
    this.p[i * 3] = p[0]; this.p[i * 3 + 1] = p[1]; this.p[i * 3 + 2] = p[2];
    this.n[i * 4] = n[0] * 127; this.n[i * 4 + 1] = n[1] * 127; this.n[i * 4 + 2] = n[2] * 127;
    this.c[i * 4] = this.m; this.c[i * 4 + 1] = this.s; this.c[i * 4 + 2] = this.g; this.c[i * 4 + 3] = this.k;
    this.o[i * 2] = this.id; this.o[i * 2 + 1] = clamp(this.tf ? this.tf(p) : this.t0, 0, 1) * 65535;
    const b = this.box[this.id];
    for (let k = 0; k < 3; k++) { if (p[k] < b[k]) b[k] = p[k]; if (p[k] > b[k + 3]) b[k + 3] = p[k]; }
    return i;
  }
  tri(a, b, c) {
    if (this.mute) return; if (this.ni + 3 > this.ix.length) this.ix = grow(this.ix, this.ni + 3);
    const f = this.T && this.T.my < 0;
    this.ix[this.ni++] = a; this.ix[this.ni++] = f ? c : b; this.ix[this.ni++] = f ? b : c;
  }
  quad(a, b, c, d, n) {
    const N = n || norm(cross(sub(b, a), sub(d, a))), i = this.v(a, N), j = this.v(b, N), k = this.v(c, N), l = this.v(d, N);
    this.tri(i, j, k); this.tri(i, k, l);
  }
  /** feature line. wire = thickness in centimetres of a rope, rail or wire, which is drawn in every style; 0 = edge, drawn only in the drawn styles */
  line(a, b, alpha, wire) {
    if (this.mute) return; if (wire == null) wire = alpha >= 130 ? 5 : 0; const P = this.w(a), Q = this.w(b);
    if (this.nl + 2 > this.lp.length / 3) { this.lp = grow(this.lp, (this.nl + 2) * 3); this.lo = grow(this.lo, (this.nl + 2) * 2); this.lc = grow(this.lc, (this.nl + 2) * 4); }
    if ((this.nl + 2) * 2 > this.lo.length) this.lo = grow(this.lo, (this.nl + 2) * 2);
    if ((this.nl + 2) * 4 > this.lc.length) this.lc = grow(this.lc, (this.nl + 2) * 4);
    for (const p of [P, Q]) {
      const i = this.nl++;
      this.lp[i * 3] = p[0]; this.lp[i * 3 + 1] = p[1]; this.lp[i * 3 + 2] = p[2];
      this.lo[i * 2] = this.id; this.lo[i * 2 + 1] = clamp(this.tf ? this.tf(p) : this.t0, 0, 1) * 65535;
      this.lc[i * 4] = this.m; this.lc[i * 4 + 1] = alpha == null ? 90 : alpha; this.lc[i * 4 + 2] = wire;
    }
  }
  poly(pts, close, alpha) { for (let i = 0; i + 1 < pts.length + (close ? 1 : 0); i++) this.line(pts[i], pts[(i + 1) % pts.length], alpha); }

  /** axis-aligned block; faces: string of x X y Y z Z to leave out */
  block(x0, y0, z0, x1, y1, z1, skip) {
    const s = skip || '', a = [x0, y0, z0], b = [x1, y0, z0], c = [x1, y1, z0], d = [x0, y1, z0], e = [x0, y0, z1], f = [x1, y0, z1], g = [x1, y1, z1], h = [x0, y1, z1];
    if (!s.includes('z')) this.quad(a, d, c, b, [0, 0, -1]);
    if (!s.includes('Z')) this.quad(e, f, g, h, [0, 0, 1]);
    if (!s.includes('y')) this.quad(a, b, f, e, [0, -1, 0]);
    if (!s.includes('Y')) this.quad(d, h, g, c, [0, 1, 0]);
    if (!s.includes('x')) this.quad(a, e, h, d, [-1, 0, 0]);
    if (!s.includes('X')) this.quad(b, c, g, f, [1, 0, 0]);
    if (this.edge) { this.poly([a, b, c, d], 1); this.poly([e, f, g, h], 1); this.line(a, e); this.line(b, f); this.line(c, g); this.line(d, h); }
    return this;
  }
  /** centred block */
  cube(cx, cy, z0, lx, ly, h, skip) { return this.block(cx - lx / 2, cy - ly / 2, z0, cx + lx / 2, cy + ly / 2, z0 + h, skip); }
  /** steel member between two points */
  beam(a, b, w, h, caps) {
    const d = norm(sub(b, a)), up = Math.abs(d[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1], s = norm(cross(d, up)), u = cross(s, d), W = mul(s, w / 2), H = mul(u, (h || w) / 2);
    const q = (p, i, j) => add(p, add(mul(W, i), mul(H, j)));
    const A = [q(a, -1, -1), q(a, 1, -1), q(a, 1, 1), q(a, -1, 1)], B = [q(b, -1, -1), q(b, 1, -1), q(b, 1, 1), q(b, -1, 1)], ns = [mul(u, -1), s, u, mul(s, -1)];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.quad(A[i], B[i], B[j], A[j], ns[i]); }
    if (caps) { this.quad(A[0], A[1], A[2], A[3], mul(d, -1)); this.quad(B[3], B[2], B[1], B[0], d); }
    return this;
  }
  ring(p, d, r, seg) {
    const up = Math.abs(d[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1], s = norm(cross(d, up)), u = cross(s, d), o = [];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.283185, n = add(mul(s, Math.cos(a)), mul(u, Math.sin(a))); o.push([add(p, mul(n, r)), n]); }
    return o;
  }
  /** cylinder or cone; caps: 0 none, 1 start, 2 end, 3 both */
  cyl(a, b, r0, r1, seg, caps, edge) {
    const d = norm(sub(b, a)), A = this.ring(a, d, r0, seg), B = this.ring(b, d, r1, seg), sl = (r0 - r1) / (len(sub(b, a)) || 1), I = [], J = [];
    for (let i = 0; i < seg; i++) { const n = norm(add(A[i][1], mul(d, sl))); I.push(this.v(A[i][0], n)); J.push(this.v(B[i][0], n)); }
    for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.tri(I[i], J[j], J[i]); this.tri(I[i], I[j], J[j]); }
    if (caps & 1) this.fan(a, A, mul(d, -1), 1);
    if (caps & 2) this.fan(b, B, d, 0);
    if (edge) { this.poly(A.map((x) => x[0]), 1, edge); this.poly(B.map((x) => x[0]), 1, edge); }
    return this;
  }
  fan(p, R, n, flip) {
    const c = this.v(p, n), I = R.map((x) => this.v(x[0], n));
    for (let i = 0; i < I.length; i++) { const j = (i + 1) % I.length; if (flip) this.tri(c, I[j], I[i]); else this.tri(c, I[i], I[j]); }
  }
  /** dished head; inn = seen from the inside */
  dish(p, d, r, h, seg, N = 3, inn) {
    const g = inn ? -1 : 1; let prev = this.ring(p, d, r, seg).map((x) => this.v(x[0], mul(x[1], g)));
    for (let k = 1; k <= N; k++) {
      const a = (k / N) * 1.5708, rr = r * Math.cos(a), hh = h * Math.sin(a);
      if (k === N) { const c = this.v(add(p, mul(d, h)), mul(d, g)); for (let i = 0; i < seg; i++) this.tri(prev[i], prev[(i + 1) % seg], c); break; }
      const cur = this.ring(add(p, mul(d, hh)), d, rr, seg).map((x) => this.v(x[0], mul(norm(add(mul(x[1], Math.cos(a) / r), mul(d, Math.sin(a) / h))), g)));
      for (let i = 0; i < seg; i++) { const j = (i + 1) % seg; this.tri(prev[i], cur[j], cur[i]); this.tri(prev[i], prev[j], cur[j]); }
      prev = cur;
    }
    return this;
  }
  /** vessel: shell with two dished heads */
  vessel(a, b, r, seg) {
    const d = norm(sub(b, a)); this.cyl(a, b, r, r, seg || 18, 0);
    this.dish(a, mul(d, -1), r, r * 0.5, seg || 18); this.dish(b, d, r, r * 0.5, seg || 18);
    this.poly(this.ring(a, d, r, 18).map((x) => x[0]), 1, 60); this.poly(this.ring(b, d, r, 18).map((x) => x[0]), 1, 60);
    return this;
  }
  /** pipe along a polyline with bends; n = steps in a bend */
  pipe(pts, r, seg, bend, n = 3) {
    const S = seg || 8, P = [], R0 = bend == null ? r * 2.2 : bend; pts = pts.filter((p, i) => !i || len(sub(p, pts[i - 1])) > 1e-4); if (pts.length < 2) return this;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (!R0 || !i || i === pts.length - 1) { P.push(p); continue; }
      const a = sub(pts[i - 1], p), b = sub(pts[i + 1], p), la = len(a), lb = len(b), c = dot(a, b) / (la * lb || 1);
      if (c < -0.995) { P.push(p); continue; }
      const R = Math.min(R0, la * 0.45, lb * 0.45), A = add(p, mul(a, R / la)), B = add(p, mul(b, R / lb));
      for (let k = 0; k <= n; k++) { const t = k / n; P.push(add(add(mul(A, (1 - t) * (1 - t)), mul(p, 2 * t * (1 - t))), mul(B, t * t))); }
    }
    let prev = null, u = null;
    for (let i = 0; i < P.length; i++) {
      const d = norm(i === 0 ? sub(P[1], P[0]) : i === P.length - 1 ? sub(P[i], P[i - 1]) : add(norm(sub(P[i], P[i - 1])), norm(sub(P[i + 1], P[i]))));
      if (!u) { const up = Math.abs(d[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1]; u = norm(cross(cross(d, up), d)); } else u = norm(sub(u, mul(d, dot(u, d))));
      const s = cross(d, u), cur = [];
      for (let k = 0; k < S; k++) { const a = (k / S) * 6.283185, n = add(mul(s, Math.cos(a)), mul(u, Math.sin(a))); cur.push(this.v(add(P[i], mul(n, r)), n)); }
      if (prev) for (let k = 0; k < S; k++) { const j = (k + 1) % S; this.tri(prev[k], cur[j], cur[k]); this.tri(prev[k], prev[j], cur[j]); }
      prev = cur;
    }
    return this;
  }
  /** rolled steel section from a to b: web and two flanges; h height, w width, t thickness, up = direction of the web. Its thin edges belong to a smaller class */
  sec(a, b, h, w, t, up) {
    const d = norm(sub(b, a)), U = up || (Math.abs(d[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1]), s = norm(cross(d, U)), u = cross(s, d), H = h / 2, W = w / 2, e = t / 2, f = t * 1.4, k = this.k; if (this.Q) this.note('sec', { a: this.w(a), b: this.w(b), h, w, e: t, u: this.wn(u) });
    const q = (p, i, j) => [p[0] + s[0] * i + u[0] * j, p[1] + s[1] * i + u[1] * j, p[2] + s[2] * i + u[2] * j], g = (i0, j0, i1, j1, n) => this.quad(q(a, i0, j0), q(b, i0, j0), q(b, i1, j1), q(a, i1, j1), n), S = mul(s, -1), D = mul(u, -1);
    g(-W, H, W, H, u); g(-W, -H, W, -H, D); g(-W, H - f, -e, H - f, D); g(e, H - f, W, H - f, D); g(-W, f - H, -e, f - H, u); g(e, f - H, W, f - H, u); g(-e, f - H, -e, H - f, S); g(e, f - H, e, H - f, s);
    this.k = Math.max(k, 4); g(-W, H - f, -W, H, S); g(W, H - f, W, H, s); g(-W, -H, -W, f - H, S); g(W, -H, W, f - H, s); this.k = k; return this;
  }
  /** ring of round bar: centre, axis, radius, bar radius */
  torus(p, d, R, r, n, seg) {
    const L = this.ring(p, d, R, n).map((x) => this.ring(x[0], norm(cross(d, x[1])), r, seg || 4).map((y) => this.v(y[0], y[1]))), s = seg || 4;
    for (let i = 0; i < n; i++) { const A = L[i], B = L[(i + 1) % n]; for (let k = 0; k < s; k++) { const j = (k + 1) % s; this.tri(A[k], B[j], B[k]); this.tri(A[k], A[j], B[j]); } } return this;
  }
  /** extruded convex outline */
  prism(pts, z0, z1, skip) {
    const s = skip || '', n = pts.length, lo = pts.map((p) => [p[0], p[1], z0]), hi = pts.map((p) => [p[0], p[1], z1]);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(lo[i], lo[j], hi[j], hi[i]); }
    if (!s.includes('Z')) { const I = hi.map((p) => this.v(p, [0, 0, 1])); for (let i = 1; i + 1 < n; i++) this.tri(I[0], I[i], I[i + 1]); }
    if (!s.includes('z')) { const I = lo.map((p) => this.v(p, [0, 0, -1])); for (let i = 1; i + 1 < n; i++) this.tri(I[0], I[i + 1], I[i]); }
    if (this.edge) { this.poly(hi, 1); this.poly(lo, 1); }
    return this;
  }
  /** square lattice (tower, boom) from a to b */
  lattice(a, b, w0, w1, bays, t, up) {
    const d = norm(sub(b, a)), U = up || (Math.abs(d[2]) > 0.94 ? [1, 0, 0] : [0, 0, 1]), s = norm(cross(d, U)), u = cross(s, d), L = len(sub(b, a));
    const at = (k) => { const f = k / bays, w = (w0 + (w1 - w0) * f) / 2, c = add(a, mul(d, L * f)); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((q) => add(c, add(mul(s, q[0] * w), mul(u, q[1] * w)))); };
    const e = this.edge; this.edge = false;
    let P = at(0);
    for (let k = 1; k <= bays; k++) {
      const Q = at(k);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; this.beam(P[i], Q[i], t, t); this.beam(k & 1 ? P[i] : P[j], k & 1 ? Q[j] : Q[i], t * 0.6, t * 0.6); this.beam(Q[i], Q[j], t * 0.6, t * 0.6); }
      P = Q;
    }
    this.edge = e; return this;
  }
  /** handrail as lines */
  rail(pts, close, h) {
    const H = h || 1.1, m = this.m; this.m = 16;
    for (let i = 0; i + 1 < pts.length + (close ? 1 : 0); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], n = Math.max(1, Math.round(len(sub(b, a)) / 2.6));
      this.line(add(a, [0, 0, H]), add(b, [0, 0, H]), 120, 5); this.line(add(a, [0, 0, H * 0.5]), add(b, [0, 0, H * 0.5]), 70, 4);
      for (let k = 0; k <= n; k++) { const p = add(a, mul(sub(b, a), k / n)); this.line(p, add(p, [0, 0, H]), 90, 5); }
    }
    this.m = m; return this;
  }
  /** triangles by object and class, corners in the order of their use: an area in full detail switches between classes all the time */
  sort() {
    const T = this.ni / 3, ix = this.ix, key = new Uint32Array(T), n = this.box.length * 16, at = new Uint32Array(n + 1); for (let t = 0; t < T; t++) { const v = ix[t * 3]; key[t] = this.o[v * 2] * 16 + this.c[v * 4 + 3]; at[key[t] + 1]++; } for (let i = 0; i < n; i++) at[i + 1] += at[i];
    const jx = new Uint32Array(this.ni), to = new Int32Array(this.nv).fill(-1), p = new Float32Array(this.nv * 3), m = new Int8Array(this.nv * 4), c = new Uint8Array(this.nv * 4), o = new Uint16Array(this.nv * 2), seq = new Uint32Array(T); let k = 0; for (let t = 0; t < T; t++) seq[at[key[t]]++] = t;
    for (let s = 0; s < T; s++) for (let e = 0; e < 3; e++) { const v = ix[seq[s] * 3 + e]; let w = to[v]; if (w < 0) { w = to[v] = k++; for (let i = 0; i < 3; i++) p[w * 3 + i] = this.p[v * 3 + i]; for (let i = 0; i < 4; i++) { m[w * 4 + i] = this.n[v * 4 + i]; c[w * 4 + i] = this.c[v * 4 + i]; } o[w * 2] = this.o[v * 2]; o[w * 2 + 1] = this.o[v * 2 + 1]; } jx[s * 3 + e] = w; }
    this.ix = jx; this.p = p; this.n = m; this.c = c; this.o = o; this.nv = k; return this;
  }
  done() {
    return { p: this.p.subarray(0, this.nv * 3), n: this.n.subarray(0, this.nv * 4), c: this.c.subarray(0, this.nv * 4), o: this.o.subarray(0, this.nv * 2), ix: this.ix.subarray(0, this.ni),
      lp: this.lp.subarray(0, this.nl * 3), lo: this.lo.subarray(0, this.nl * 2), lc: this.lc.subarray(0, this.nl * 4), box: this.box, nv: this.nv, ni: this.ni, nl: this.nl };
  }
}
