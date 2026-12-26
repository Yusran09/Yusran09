/* Draws the scene on the processor. No graphics card, driver or WebGL is involved, so the model appears in every browser
   and nothing can be lost while it is on screen. One picture:
   1. depth and triangle number of every pixel, 2. colour of the visible surface with the shadow of the sun,
   3. transparent parts, sea, feature lines, outline of the selection.
   The same routines give the sun shadow, the soft shading of corners and the object under the pointer.
   The function uses nothing from outside, because its text also runs in the helpers of engine.js, each drawing a strip of the picture.
   The whole vessel is always there in light form. The area somebody looks at is drawn in full detail: its parts come as a second set (B.slot)
   that takes the place of the light one, with a sharper sun shadow and its own corner shading. */
/** mesh.shut[object] = 1: closed part, its far side is never seen. S = state per object (16 numbers, see engine.js). E = camera, light, section box and theme */
export function renderer(E, mesh, S, mat, inv) {
  const F32 = Float32Array, ceil = Math.ceil, MANY = 65535, CUT = 32 * 3;             // CUT: material of section faces
  const SIZE = [1e9, 0.5, 0.2, 0.09, 0.04, 0.015];           // size of the details per class (4th colour byte, bits 0-2) in metres: too small on the screen = not drawn. Bit 3: grating
  let NEAR = 0.5, CL = null, GR = 0, SOL = false, pic = 0;   // nearest distance, section box, way to draw gratings (SOL: closed), number of the picture in its series
  /** how far something is under water for the fade: the hull (down to 19 m) keeps its paint, mooring lines and risers below it fade away */
  const dip = (z) => (z < -19 ? z + 15.2 : z * 0.2);
  const upTo = (f) => (f >= 0.9999 ? MANY : f <= 0 ? -1 : MANY * (f + 0.0002));             // build order that is reached at a progress
  /** light curve: linear light -> screen value */
  const TONE = new Uint8Array(16385); for (let i = 0; i < 16385; i++) TONE[i] = Math.pow(1 - Math.exp((-i / 4096) * 1.28), 0.4545) * 255 + 0.5;

  let { p, n, c, o, ix, nv, ni, lp, lc, lo, nl, shut } = mesh, o0 = mesh.o0, o1 = mesh.o1;
  /** triangles ia to ib in chunks of one object and one class: corner range, bounding sphere, triangles sorted by build order (o0 = lowest corner,
      o1 = highest). All triangles get the same direction, so the front of a triangle can be told from its outline */
  function chunks(ia, ib) {
    const L = [], K = new Float64Array(200), I = new Uint32Array(600), Q = [];
    for (let a = ia; a < ib;) {
      const id = o[ix[a] * 2], f = c[ix[a] * 4 + 3]; let e = a, v0 = 1e9, v1 = 0, last = -1, up = true, x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
      for (; e < ib && e - a < 600 && o[ix[e] * 2] === id && c[ix[e] * 4 + 3] === f; e += 3) {
        let j = ix[e + 1], k = ix[e + 2]; const i = ix[e], A = i * 3, J = j * 3, G = k * 3, r = i * 4, s = j * 4, u = k * 4, ax = p[J] - p[A], ay = p[J + 1] - p[A + 1], az = p[J + 2] - p[A + 2], bx = p[G] - p[A], by = p[G + 1] - p[A + 1], bz = p[G + 2] - p[A + 2];
        if ((ay * bz - az * by) * (n[r] + n[s] + n[u]) + (az * bx - ax * bz) * (n[r + 1] + n[s + 1] + n[u + 1]) + (ax * by - ay * bx) * (n[r + 2] + n[s + 2] + n[u + 2]) < 0) { ix[e + 1] = k; ix[e + 2] = j; }
        const q0 = o[i * 2 + 1], q1 = o[j * 2 + 1], q2 = o[k * 2 + 1], lo = Math.min(q0, q1, q2), t = e / 3; o0[t] = lo; o1[t] = Math.max(q0, q1, q2); if (lo < last) up = false; last = lo; K[(e - a) / 3] = lo;
        for (const v of [i, j, k]) { if (v < v0) v0 = v; if (v > v1) v1 = v; const w = v * 3, x = p[w], y = p[w + 1], z = p[w + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      }
      if (!up) { const m = (e - a) / 3; Q.length = 0; for (let i = 0; i < m; i++) Q.push(i); Q.sort((u, v) => K[u] - K[v]); I.set(ix.subarray(a, e)); const h = o1.slice(a / 3, e / 3); Q.forEach((s, i) => { const g = a + i * 3; ix[g] = I[s * 3]; ix[g + 1] = I[s * 3 + 1]; ix[g + 2] = I[s * 3 + 2]; o0[g / 3] = K[s]; o1[g / 3] = h[s]; }); }
      L.push({ id, a, e, v0, v1: v1 + 1, f, d: SIZE[f & 7], g: f & 8, m: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 }); a = e;
    }
    return L;
  }
  if (!mesh.L) { o0 = mesh.o0 = new Uint16Array(ni / 3); o1 = mesh.o1 = new Uint16Array(ni / 3); mesh.L = chunks(0, ni); }
  const L0 = mesh.L, nv0 = nv, ni0 = ni, nl0 = nl; let ALL = L0, L1 = [];                                                      // chunks of the vessel, of the area in full detail
  let X = new F32(nv), Y = new F32(nv), Z = new F32(nv), lit = new F32(nv * 12), seen = new Int32Array(nv * 2), ao = new F32(nv).fill(0.8); const B = { ao };
  let F = 0, T, J, ex = 0, ey = 0, ez = 0, acc = [0, 0, 0], vis = [];
  /** put the parts of an area in full detail in the place of its light parts. q = mesh with own object numbers from q.n0 on, q.hide = objects it replaces; no q = back to the light vessel */
  B.slot = (q) => {
    if (!q) { ALL = L0; L1 = []; nl = nl0; return; }
    const fit = (a, m) => { if (a.length >= m) return a; const b = new a.constructor(Math.ceil(m * 1.15)); b.set(a); return b; }, V = nv0 + q.nv, I = ni0 + q.ni, G = nl0 + q.nl;
    p = fit(p, V * 3); n = fit(n, V * 4); c = fit(c, V * 4); o = fit(o, V * 2); ix = fit(ix, I); o0 = fit(o0, I / 3); o1 = fit(o1, I / 3); lp = fit(lp, G * 3); lo = fit(lo, G * 2); lc = fit(lc, G * 4); shut = fit(shut, q.n0 + q.shut.length); ao = B.ao = fit(ao, V);
    if (X.length < V) { const m = Math.ceil(V * 1.15); X = new F32(m); Y = new F32(m); Z = new F32(m); lit = new F32(m * 12); seen = new Int32Array(m * 2); } else seen.fill(0);
    nv = X.length; p.set(q.p, nv0 * 3); n.set(q.n, nv0 * 4); c.set(q.c, nv0 * 4); o.set(q.o, nv0 * 2); shut.set(q.shut, q.n0); ao.fill(0.8, nv0); for (let i = nv0 * 2; i < V * 2; i += 2) o[i] += q.n0; lp.set(q.lp, nl0 * 3); lo.set(q.lo, nl0 * 2); lc.set(q.lc, nl0 * 4); for (let i = nl0 * 2; i < G * 2; i += 2) lo[i] += q.n0; nl = G;
    if (q.L) { ix.set(q.ix, ni0); o0.set(q.o0, ni0 / 3); o1.set(q.o1, ni0 / 3); L1 = q.L; } else { for (let i = 0; i < q.ni; i++) ix[ni0 + i] = q.ix[i] + nv0; L1 = q.L = chunks(ni0, I); q.ix = ix.slice(ni0, I); q.v0 = nv0; q.o0 = o0.slice(ni0 / 3, I / 3); q.o1 = o1.slice(ni0 / 3, I / 3); }
    const off = new Set(q.hide); ALL = L0.filter((k) => !off.has(k.id)).concat(L1);
  };

  /* ---------------- triangles ---------------- */
  let W = 0, H = 0, D = null, N = null;                     // picture size, depth (larger = nearer), triangle or object number
  const target = (w, h, d, num) => { W = w; H = h; D = d; N = num; };
  /** screen position of the corners of a chunk; depth = 1 / distance for the camera, 1 - depth for the sun */
  const put = (k, m, dx, dy, dz, sun) => {
    const m0 = m[0], m1 = m[1], m3 = m[3], m4 = m[4], m5 = m[5], m7 = m[7], m8 = m[8], m9 = m[9], m11 = m[11], hw = W / 2, hh = H / 2, tx = m0 * dx + m4 * dy + m8 * dz + m[12], ty = m1 * dx + m5 * dy + m9 * dz + m[13], tw = m3 * dx + m7 * dy + m11 * dz + m[15];
    if (sun) { const a = -m[2] / 2, b = -m[6] / 2, d = -m[10] / 2, t = 0.5 - (m[2] * dx + m[6] * dy + m[10] * dz + m[14]) / 2; for (let v = k.v0, i = v * 3; v < k.v1; v++, i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; X[v] = (m0 * x + m4 * y + m8 * z + tx) * hw + hw; Y[v] = hh - (m1 * x + m5 * y + m9 * z + ty) * hh; Z[v] = a * x + b * y + d * z + t; } return; }
    const nr = NEAR; for (let v = k.v0, i = v * 3; v < k.v1; v++, i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], w = m3 * x + m7 * y + m11 * z + tw; if (w < nr) { Z[v] = -1; continue; }
      const q = 1 / w; X[v] = (m0 * x + m4 * y + m8 * z + tx) * q * hw + hw; Y[v] = hh - (m1 * x + m5 * y + m9 * z + ty) * q * hh; Z[v] = q;
    }
  };
  /** one triangle; the centre of the pixel decides, so neighbours never overlap and leave no gaps */
  const tri = (x0, y0, z0, x1, y1, z1, x2, y2, z2, id) => {
    let t; if (y1 < y0) { t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; t = z0; z0 = z1; z1 = t; } if (y2 < y0) { t = x0; x0 = x2; x2 = t; t = y0; y0 = y2; y2 = t; t = z0; z0 = z2; z2 = t; } if (y2 < y1) { t = x1; x1 = x2; x2 = t; t = y1; y1 = y2; y2 = t; t = z1; z1 = z2; z2 = t; }
    let y = ceil(y0 - 0.5), e = ceil(y2 - 0.5); if (y < 0) y = 0; if (e > H) e = H; if (y >= e) return;
    const h = y2 - y0, A = (x1 - x0) * h - (x2 - x0) * (y1 - y0); if (!A) return;
    const gx = ((z1 - z0) * h - (z2 - z0) * (y1 - y0)) / A, gy = ((z2 - z0) * (x1 - x0) - (z1 - z0) * (x2 - x0)) / A, sl = (x2 - x0) / h, s1 = (x1 - x0) / (y1 - y0), s2 = (x2 - x1) / (y2 - y1), d = D, m = N;
    for (; y < e; y++) {
      const c = y + 0.5, a = x0 + (c - y0) * sl, b = c < y1 ? x0 + (c - y0) * s1 : x1 + (c - y1) * s2; let l, r;
      if (A > 0) { l = ceil(a - 0.5); r = ceil(b - 0.5); } else { l = ceil(b - 0.5); r = ceil(a - 0.5); }
      if (l < 0) l = 0; if (r > W) r = W; if (l >= r) continue;
      let z = z0 + (c - y0) * gy + (l + 0.5 - x0) * gx, q = y * W + l; const f = y * W + r;
      if (GR) { for (let x = l; q < f; q++, x++, z += gx) if (z > d[q] && (GR < 2 ? (x + y) & 1 : bar(x, y, z))) { d[q] = z; if (m) m[q] = id; } }
      else if (m) { for (; q < f; q++, z += gx) if (z > d[q]) { d[q] = z; m[q] = id; } } else for (; q < f; q++, z += gx) if (z > d[q]) d[q] = z;
    }
  };
  /** grating at a pixel: bars 0.12 m apart, cross rods 0.5 m apart. Finer than a pixel they become a share of the pixels, far away a closed plate */
  let ray = null, foot = 0;
  const bar = (x, y, z) => {
    const w = 1 / z, f = w * foot; if (f > 0.14) return true; const R = ray, u = (ex + (R[0][0] + R[1][0] * x + R[2][0] * y) * w) / 0.5, v = (ey + (R[0][1] + R[1][1] * x + R[2][1] * y) * w) / 0.12, c = (d, b, s) => { const g = f / s, a = (b / 2 + g / 2 - Math.abs(d - Math.round(d))) / g; return g > 0.9 ? b : a < 0 ? 0 : a > 1 ? 1 : a; };
    let a = 1 - (1 - c(v, 0.36, 0.12)) * (1 - c(u, 0.1, 0.5)); if (f > 0.03) a += (1 - a) * (f - 0.03) * 9.1; return a > (x * 0.7548777 + y * 0.5698403 + pic * 0.618034) % 1;
  };
  /** triangle cut by planes: nearest distance of the camera, section box (cm = planes that cross the chunk), build order lim */
  const cutTri = (i, j, l, m, sun, dx, dy, dz, id, lim, cm) => {
    let P = [i, j, l].map((v) => { const x = p[v * 3] + dx, y = p[v * 3 + 1] + dy, z = p[v * 3 + 2] + dz, at = (r) => m[r] * x + m[r + 4] * y + m[r + 8] * z + m[r + 12]; return [at(0), at(1), sun ? 1 : at(3), sun ? 0.5 - at(2) / 2 : 0, x, y, z, o[v * 2 + 1]]; });
    const cut = (f) => { const R = [], n = P.length; for (let a = 0; a < n; a++) { const u = P[a], v = P[(a + 1) % n], s = f(u), t = f(v); if (s >= 0) R.push(u); if (s >= 0 !== t >= 0) { const q = s / (s - t); R.push(u.map((c, i) => c + (v[i] - c) * q)); } } P = R; };
    if (!sun) cut((u) => u[2] - NEAR); if (lim < MANY) cut((u) => lim - u[7]); if (cm) for (let b = 0; b < 3; b++) { if (cm & (1 << b)) cut((u) => u[4 + b] - CL[b]); if (cm & (8 << b)) cut((u) => CL[b + 3] - u[4 + b]); }
    const R = P.map((q) => [((q[0] / q[2] + 1) * W) / 2, ((1 - q[1] / q[2]) * H) / 2, sun ? q[3] : 1 / q[2]]); for (let a = 1; a + 1 < R.length; a++) tri(...R[0], ...R[a], ...R[a + 1], id);
  };
  /** a triangle and the section box: 0 inside, 1 crossing, 2 outside */
  const side = (i, j, l, cm, d) => { let r = 0; for (let b = 0; b < 3; b++) { const u = p[i * 3 + b] + d[b], v = p[j * 3 + b] + d[b], w = p[l * 3 + b] + d[b]; if (cm & (1 << b)) { const g = CL[b], k = (u < g) + (v < g) + (w < g); if (k === 3) return 2; if (k) r = 1; } if (cm & (8 << b)) { const g = CL[b + 3], k = (u > g) + (v > g) + (w > g); if (k === 3) return 2; if (k) r = 1; } } return r; };
  /** outline touches no pixel centre */
  const tiny = (a, b, c, max) => { const lo = a < b ? (a < c ? a : c) : b < c ? b : c, hi = a > b ? (a > c ? a : c) : b > c ? b : c; return hi < 0.5 || lo > max || ceil(lo - 0.5) === ceil(hi - 0.5); };
  /** the part of a chunk that is built; id = 0: triangle numbers; one = front sides only (never at a section: there the inside is seen) */
  const fill = (k, lim, m, dx, dy, dz, id, one, sun) => {
    const all = lim >= MANY, cm = CL ? k.m : 0, D = cm ? [dx, dy, dz] : null, gr = GR; if (k.g && !SOL) GR = sun ? 1 : 2; if (cm) one = 0; for (let a = k.a, t = a / 3; a < k.e; a += 3, t++) {
      if (!all && o0[t] > lim) break; const i = ix[a], j = ix[a + 1], l = ix[a + 2], z0 = Z[i], z1 = Z[j], z2 = Z[l], back = z0 < 0 || z1 < 0 || z2 < 0; let cut = back || !(all || o1[t] <= lim);
      if (back && !(z0 > 0 || z1 > 0 || z2 > 0)) continue; const x0 = X[i], x1 = X[j], x2 = X[l], y0 = Y[i], y1 = Y[j], y2 = Y[l]; if (!back && ((one && (x1 - x0) * (y2 - y0) >= (x2 - x0) * (y1 - y0)) || tiny(y0, y1, y2, H) || tiny(x0, x1, x2, W))) continue;
      if (cm) { const s = side(i, j, l, cm, D); if (s > 1) continue; if (s) cut = true; }
      if (cut) cutTri(i, j, l, m, sun, dx, dy, dz, id || t + 1, lim, cm); else tri(x0, y0, z0, x1, y1, z1, x2, y2, z2, id || t + 1);
    } GR = gr;
  };
  /** chunks inside the view of a matrix and inside the section box; px = pixels per metre at a distance of 1 m (0 = all sizes of detail), flat = the matrix has no perspective */
  const inView = (m, px, flat) => {
    const Q = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const q = [0, 1, 2, 3].map((i) => m[i * 4 + 3] + a * m[i * 4] + b * m[i * 4 + 1]), l = Math.hypot(q[0], q[1], q[2]); return q.map((v) => v / l); }), C = CL;
    return ALL.filter((k) => {
      const s = k.id * 16, x = k.x + S[s + 8], y = k.y + S[s + 9], z = k.z + S[s + 10], r = k.r; if (S[s + 5] < 0.004 || Q.some((q) => q[0] * x + q[1] * y + q[2] * z + q[3] < -r)) return false;
      if (px && k.d < 9 && k.d * px < (flat ? 1 : Math.max(NEAR, m[3] * x + m[7] * y + m[11] * z + m[15] - r))) return false;
      if (C) { if (x + r < C[0] || x - r > C[3] || y + r < C[1] || y - r > C[4] || z + r < C[2] || z - r > C[5]) return false; k.m = (x - r < C[0] ? 1 : 0) | (y - r < C[1] ? 2 : 0) | (z - r < C[2] ? 4 : 0) | (x + r > C[3] ? 8 : 0) | (y + r > C[4] ? 16 : 0) | (z + r > C[5] ? 32 : 0); }
      return true;
    });
  };

  /* ---------------- light ---------------- */
  /** light of a corner seen from the front (s = 0) or the back (1): part from the sky rgb, part from the sun rgb. The inside of the hull has the inner paint (25), not the outer ones (0 to 2) */
  const light = (v, s) => {
    const q = (v + s * nv) * 6, k = o[v * 2] * 16, m = (s && c[v * 4] < 3 ? 25 : c[v * 4]) * 3, sh = c[v * 4 + 1] / 255, gl = c[v * 4 + 2] / 255, P = T.pal, ts = S[k + 3], hl = S[k + 6], a = ao[v], sk = T.sky, gd = T.gnd, su = T.sun, L = E.sun; seen[v + s * nv] = F;
    let r = P[m] * sh, g = P[m + 1] * sh, b = P[m + 2] * sh; if (ts > 0) { const f = (0.62 + 0.62 * Math.sqrt(0.3 * r + 0.55 * g + 0.15 * b)) * ts, u = 1 - ts; r = r * u + S[k] * f; g = g * u + S[k + 1] * f; b = b * u + S[k + 2] * f; }
    const d = s ? -1 / 127 : 1 / 127, nx = n[v * 4] * d, ny = n[v * 4 + 1] * d, nz = n[v * 4 + 2] * d; let vx = ex - p[v * 3] - S[k + 8], vy = ey - p[v * 3 + 1] - S[k + 9], vz = ez - p[v * 3 + 2] - S[k + 10]; const l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz); vx *= l; vy *= l; vz *= l;
    const vn = nx * vx + ny * vy + nz * vz, f = 1 - (vn > 0 ? vn : 0), ln = nx * L[0] + ny * L[1] + nz * L[2], h = nz * 0.5 + 0.5, lm = E.lamp || 0, w = CL ? 0.4 + 0.6 * a : 0.16 + 0.84 * a, w2 = w + (0.55 + 0.5 * a + 0.35 * vn - w) * lm, fr = f * f * f * 0.2 * gl * a, hx = L[0] + vx, hy = L[1] + vy, hz = L[2] + vz, hn = (nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz);
    const sp = hn > 0.75 ? Math.pow(hn, 18 + 52 * gl) * gl * 0.34 : 0, dl = ln > 0 ? ln * (0.6 + 0.4 * a) : 0, mu = hl > 2 ? 1 : hl > 1.5 ? 1.108 : hl > 0.5 ? 1.13 : 1, ad = hl === 2 ? 0.144 : 0;
    const hh = h + (1 - h) * 0.6 * lm; lit[q] = (r * (gd[0] + (sk[0] - gd[0]) * hh) * w2 + sk[0] * fr) * mu + ad * acc[0]; lit[q + 1] = (g * (gd[1] + (sk[1] - gd[1]) * hh) * w2 + sk[1] * fr) * mu + ad * acc[1]; lit[q + 2] = (b * (gd[2] + (sk[2] - gd[2]) * hh) * w2 + sk[2] * fr) * mu + ad * acc[2];
    lit[q + 3] = su[0] * (r * dl + sp) * mu; lit[q + 4] = su[1] * (g * dl + sp) * mu; lit[q + 5] = su[2] * (b * dl + sp) * mu;
  };
  /** depth pictures of the built parts seen from the sun: of the vessel and, finer, of the area in full detail. m = matrix, w x h = size */
  let sz = null, SW = 0, SH = 0, sm = null, s2 = null, S2 = null;
  const sunPic = (m, w, h, z) => { target(w, h, z, null); for (const k of inView(m, (w * Math.hypot(m[0], m[4], m[8])) / 2.4, 1)) { const s = k.id * 16, f = S[s + 4]; if (S[s + 5] < 0.99 || f <= 0) continue; put(k, m, S[s + 8], S[s + 9], S[s + 10], 1); fill(k, upTo(f), m, S[s + 8], S[s + 9], S[s + 10], 1, f >= 0.9999 && shut[k.id], 1); } };
  B.shadow = (m, w, h, m2, w2, h2) => {
    CL = E.clip || null; if (SW !== w || SH !== h) { SW = w; SH = h; sz = new F32(w * h); } else sz.fill(0); sm = m; sunPic(m, w, h, sz); S2 = null; if (!m2) return;
    if (!s2 || s2.length !== w2 * h2) s2 = new F32(w2 * h2); else s2.fill(0); sunPic(m2, w2, h2, s2); const at = (r, W1, W2) => { const i = [0, 4, 8].reduce((a, b) => (Math.abs(m[r + b]) > Math.abs(m[r + a]) ? b : a)), k = (m2[r + i] * W2) / (m[r + i] * W1), g = r ? -1 : 1; return [k, (g * m2[r + 12] * W2) / 2 + W2 / 2 - k * ((g * m[r + 12] * W1) / 2 + W1 / 2)]; };
    const [kx, qx] = at(0, w, w2), [ky, qy] = at(1, h, h2); S2 = [kx, qx, ky, qy, w2, h2];                                             // a point of the first picture -> the same point in the second one
  };
  /** soft shading of corners: how much of the sky a corner sees, measured on the complete model from one direction after the other. area = 1: only for the parts in full detail, seen from closer */
  let bz = null, sum = null; const last = mesh.n1 == null ? 1e9 : mesh.n1, near = () => L0.filter((k) => k.id < last && Math.abs(k.x) < 200 + k.r && Math.abs(k.y) < 70 + k.r);          // objects from n1 on are the yard: it is not there most of the time
  B.shade = (m, d, w, area) => {
    const s = 640, N = area ? L1 : near(), v0 = area ? nv0 : 0; if (!sum) sum = new F32((area ? X.length - nv0 : nv0) * 2); if (!bz) bz = new F32(s * s); CL = null;
    bz.fill(0); target(s, s, bz, null); for (const k of area ? inView(m, (s * Math.hypot(m[0], m[4], m[8])) / 2, 1) : N) { put(k, m, 0, 0, 0, 1); fill(k, MANY, m, 0, 0, 0, 1, shut[k.id], 1); }
    if (area) for (const k of N) put(k, m, 0, 0, 0, 1);
    const f = (area ? 0.1 : 0.3) / 127, far = area ? 0.0003 : 0.001, a0 = m[0] * f * s / 2, a4 = m[4] * f * s / 2, a8 = m[8] * f * s / 2, b1 = -m[1] * f * s / 2, b5 = -m[5] * f * s / 2, b9 = -m[9] * f * s / 2, c2 = -m[2] * f / 2, c6 = -m[6] * f / 2, c10 = -m[10] * f / 2, dx = d[0] / 127, dy = d[1] / 127, dz = d[2] / 127;
    for (const k of N) for (let v = k.v0; v < k.v1; v++) {
      const x = n[v * 4], y = n[v * 4 + 1], z = n[v * 4 + 2], g = x * dx + y * dy + z * dz; if (g <= 0) continue; const sx = X[v] + x * a0 + y * a4 + z * a8, sy = Y[v] + x * b1 + y * b5 + z * b9, q = (v - v0) * 2, i = g * w; sum[q + 1] += i;
      if (!(sx >= 0 && sy >= 0 && sx < s && sy < s) || bz[(sy | 0) * s + (sx | 0)] <= Z[v] + x * c2 + y * c6 + z * c10 + far) sum[q] += i;
    }
  };
  /** sums of the directions done so far; add = sums of a helper */
  B.shadeSum = (add, area) => { if (!sum) sum = new F32((area ? X.length - nv0 : nv0) * 2); if (add) for (let i = 0; i < add.length; i++) sum[i] += add[i]; return sum; };
  B.shadeEnd = (area) => { const v0 = area ? nv0 : 0; ao.fill(1, v0, area ? ao.length : nv0); for (const k of area ? L1 : near()) for (let v = k.v0; v < k.v1; v++) { const q = (v - v0) * 2; ao[v] = sum[q + 1] > 0 ? sum[q] / sum[q + 1] : 0.8; } bz = sum = null; seen.fill(0); };
  B.shadeNew = () => { sum = null; };

  /* ---------------- 1. what is visible, 2. its colour ---------------- */
  let w0 = 0, h0 = 0, zb = null, tb = null, px = null, img = null, mk = null, od = null;
  /** direction of the view ray per pixel, for a distance of 1 along the view axis: first pixel, step to the right, step down */
  const rays = () => {
    const I = inv(J), f = (a, b) => { const x = (a / W) * 2 - 1, y = 1 - (b / H) * 2, w = I[3] * x + I[7] * y + I[15], P = [0, 1, 2].map((i) => (I[i] * x + I[i + 4] * y + I[i + 12]) / w), d = J[3] * P[0] + J[7] * P[1] + J[11] * P[2] + J[15]; return [(P[0] - ex) / d, (P[1] - ey) / d, (P[2] - ez) / d]; };
    const O = f(0.5, 0.5), A = f(W - 0.5, 0.5), G = f(0.5, H - 0.5); return [O, A.map((q, i) => (q - O[i]) / (W - 1 || 1)), G.map((q, i) => (q - O[i]) / (H - 1 || 1))];
  };
  const surface = ([O, A, G], j0, j1, fine) => {
    const m = sm, aw = SW / 2, ah = -SH / 2, m0 = m[0] * aw, m4 = m[4] * aw, m8 = m[8] * aw, m1 = m[1] * ah, m5 = m[5] * ah, m9 = m[9] * ah, m2 = -m[2] / 2, m6 = -m[6] / 2, m10 = -m[10] / 2, qx = m0 * ex + m4 * ey + m8 * ez + m[12] * aw + aw + j0, qy = m1 * ex + m5 * ey + m9 * ez + m[13] * ah - ah + j1, qz = m2 * ex + m6 * ey + m10 * ez + 0.5 - m[14] / 2, two = !!S2, [kx, k0, ky, k1, W2, H2] = S2 || [0, 0, 0, 0, 0, 0], cf = [CUT, CUT + 1, CUT + 2].map((i) => T.pal[i] * (T.sky[0] * 0.55 + T.sun[0] * 0.3));
    const wet = 0.02 * E.wet, deep = wet > 0.001 ? -15 - 2.1 / wet : -1e9, sr = T.bg[0] * 255, sg = T.bg[1] * 255, sb = T.bg[2] * 255, BG = 0xff000000 | (Math.round(sb) << 16) | (Math.round(sg) << 8) | Math.round(sr), [mx, my, d0, d1] = E.rim, d02 = d0 * d0, ax = A[0], ay = A[1], az = A[2], hx = m0 * ax + m4 * ay + m8 * az, hy = m1 * ax + m5 * ay + m9 * az, hz = m2 * ax + m6 * ay + m10 * az;
    for (let y = 0, q = 0; y < H; y++) {
      const rx = O[0] + G[0] * y, ry = O[1] + G[1] * y, rz = O[2] + G[2] * y, i0 = m0 * rx + m4 * ry + m8 * rz, i1 = m1 * rx + m5 * ry + m9 * rz, i2 = m2 * rx + m6 * ry + m10 * rz, yc = y + 0.5;
      let now = -1, e1 = 0, f1 = 0, e2 = 0, f2 = 0, a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0, c0 = 0, c1 = 0, c2 = 0, u0 = 0, u1 = 0, u2 = 0, v0 = 0, v1 = 0, v2 = 0, n0 = 0, n1 = 0, n2 = 0, sun = false, ox = 0, oy = 0, oz = 0, ux = 0, uy = 0, uz = 0;
      for (let x = 0; x < W; x++, q++) {
        const t = tb[q]; if (!t) { px[q] = BG; continue; }
        if (t !== now) {                                     // next triangle: colours of its corners, blended across it
          now = t; const g = t * 3 - 3, i = ix[g], j = ix[g + 1], k = ix[g + 2], x0 = X[i], y0 = Y[i], x1 = X[j] - x0, y1 = Y[j] - y0, x2 = X[k] - x0, y2 = Y[k] - y0, cut = Z[i] < 0 || Z[j] < 0 || Z[k] < 0, ar = cut ? 0 : x1 * y2 - x2 * y1, bk = ar > 0 ? 1 : 0, bo = bk * nv;
          if (seen[i + bo] !== F) light(i, bk); if (seen[j + bo] !== F) light(j, bk); if (seen[k + bo] !== F) light(k, bk);
          if (!ar) e1 = f1 = e2 = f2 = 0; else { const r = Z[j] / ar, s = Z[k] / ar; f1 = y2 * r; e1 = ((0.5 - x0) * y2 - x2 * (yc - y0)) * r; f2 = -y1 * s; e2 = (x1 * (yc - y0) - (0.5 - x0) * y1) * s; }
          const P = (i + bo) * 6, Q = (j + bo) * 6, R = (k + bo) * 6; a0 = lit[P]; a1 = lit[Q] - a0; a2 = lit[R] - a0; b0 = lit[P + 1]; b1 = lit[Q + 1] - b0; b2 = lit[R + 1] - b0; c0 = lit[P + 2]; c1 = lit[Q + 2] - c0; c2 = lit[R + 2] - c0;
          u0 = lit[P + 3]; u1 = lit[Q + 3] - u0; u2 = lit[R + 3] - u0; v0 = lit[P + 4]; v1 = lit[Q + 4] - v0; v2 = lit[R + 4] - v0; n0 = lit[P + 5]; n1 = lit[Q + 5] - n0; n2 = lit[R + 5] - n0; sun = u0 + lit[Q + 3] + lit[R + 3] > 0;
          const s = (bk ? -0.3 : 0.3) / 127, nx = n[i * 4] * s, ny = n[i * 4 + 1] * s, nz = n[i * 4 + 2] * s; ox = m0 * nx + m4 * ny + m8 * nz; oy = m1 * nx + m5 * ny + m9 * nz; oz = m2 * nx + m6 * ny + m10 * nz; ux = ox * 0.2 * kx + k0; uy = oy * 0.2 * ky + k1; uz = oz * 0.2 + 0.00012; oz += 0.0006;
          if (CL && bk && shut[o[i * 2]]) { a0 = cf[0]; b0 = cf[1]; c0 = cf[2]; a1 = a2 = b1 = b2 = c1 = c2 = 0; sun = false; }                                           // section face: one flat colour
        }
        const w = 1 / zb[q], l1 = (e1 + x * f1) * w, l2 = (e2 + x * f2) * w, z = ez + (rz + x * az) * w; let r = a0 + l1 * a1 + l2 * a2, g = b0 + l1 * b1 + l2 * b2, b = c0 + l1 * c1 + l2 * c2;
        if (z < deep) { r += u0; g += v0; b += n0; } else if (sun) {
          const gx = qx + (i0 + x * hx) * w, gy = qy + (i1 + x * hy) * w, gz = qz + (i2 + x * hz) * w; let s = 1, sx = gx + ox, sy = gy + oy, d = gz + oz, M = sz, V = SW, Q = SH;
          if (two) { const a = gx * kx + ux, b = gy * ky + uy; if (a > 1 && b > 1 && a < W2 - 2 && b < H2 - 2) { sx = a; sy = b; d = gz + uz; M = s2; V = W2; Q = H2; } }                // inside the area in full detail: its own sun picture
          if (sx >= 0.5 && sy >= 0.5 && sx < V - 0.5 && sy < Q - 0.5) {                                      // share of the shadow: one value of the sun picture, or a smooth mix of four
            if (!fine) s = M[(sy | 0) * V + (sx | 0)] > d ? 0 : 1; else { const u = sx - 0.5, v = sy - 0.5, k = (v | 0) * V + (u | 0), fx = u - (u | 0), fy = v - (v | 0); s = ((M[k] > d ? 0 : 1 - fx) + (M[k + 1] > d ? 0 : fx)) * (1 - fy) + ((M[k + V] > d ? 0 : 1 - fx) + (M[k + V + 1] > d ? 0 : fx)) * fy; }
            if (z < 0 && s < 1) { const g = z < -76 ? 0.85 : -z / 90; s = g + (1 - g) * s; }                 // light scatters under water
          }
          if (s > 0) { r += (u0 + l1 * u1 + l2 * u2) * s; g += (v0 + l1 * v1 + l2 * v2) * s; b += (n0 + l1 * n1 + l2 * n2) * s; }
        }
        r = TONE[r > 4 ? 16384 : (r * 4096) | 0]; g = TONE[g > 4 ? 16384 : (g * 4096) | 0]; b = TONE[b > 4 ? 16384 : (b * 4096) | 0];
        if (z < 0) {                                         // under water: colour of the sea by depth, fading out at the edge of the scene
          const f = Math.exp(dip(z) * wet), X0 = ex + (rx + x * ax) * w - mx, Y0 = ey + (ry + x * ay) * w - my, d = X0 * X0 + Y0 * Y0; r = sr + (r - sr) * f; g = sg + (g - sg) * f; b = sb + (b - sb) * f;
          if (d > d02) { const v = (Math.sqrt(d) - d0) / (d1 - d0), h = v > 1 ? 1 : v * v * (3 - 2 * v); r += (sr - r) * h; g += (sg - g) * h; b += (sb - b) * h; }
        }
        px[q] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
    }
  };

  /* ---------------- 3. parts to come, water line, ink lines, outline ---------------- */
  let gz = null, gt = null, s0 = 0, sX = 0, sY = 0;                               // depth and triangle of the parts to come; depth of the water line: s0 + x sX + y sY
  /** front of everything that is not built yet. Only the nearest surface counts, so parts to come never pile up into a haze */
  const rest = () => {
    target(W, H, gz, gt); let n = 0;
    for (const k of vis) {
      const s = k.id * 16, lim = S[s + 5] > 0.99 ? upTo(S[s + 4]) : -1, one = shut[k.id]; if (lim === MANY || S[s + 5] * S[s + 11] < 0.012) continue; n++; const cm = CL ? k.m : 0, D = [S[s + 8], S[s + 9], S[s + 10]];
      for (let a = k.a, t = a / 3; a < k.e; a += 3, t++) {
        if (o1[t] <= lim) continue; const i = ix[a], j = ix[a + 1], l = ix[a + 2], z0 = Z[i], z1 = Z[j], z2 = Z[l]; if (z0 < 0 || z1 < 0 || z2 < 0) continue;
        const x0 = X[i], x1 = X[j], x2 = X[l], y0 = Y[i], y1 = Y[j], y2 = Y[l]; if ((one && !cm && (x1 - x0) * (y2 - y0) >= (x2 - x0) * (y1 - y0)) || tiny(y0, y1, y2, H) || tiny(x0, x1, x2, W)) continue; if (cm) { const q = side(i, j, l, cm, D); if (q) { if (q < 2) cutTri(i, j, l, J, 0, ...D, t + 1, MANY, cm); continue; } } tri(x0, y0, z0, x1, y1, z1, x2, y2, z2, t + 1);
      }
    }
    return n;
  };
  const BIAS = 1.0004;                                       // a part to come lies in front of a built one only if it is nearer by this factor
  /** colour of the parts to come: white like paper; hatched where the plan says they should be there. w = 1 only behind the water line, 2 only in front of it */
  const paper = ([O, A, G], w) => {
    const L = E.sun, pr = T.paper.map((v) => v * 255), lr = T.late.map((v) => v * 255), lp = T.late2.map((v) => v * 255), per = 1 / Math.pow(2, Math.ceil(Math.log2((6 * E.dist) / E.px))), wet = 0.011 * E.wet;
    const lum = (v, sg) => { const d = sg / 127, nz = n[v * 4 + 2] * d, l = n[v * 4] * d * L[0] + n[v * 4 + 1] * d * L[1] + nz * L[2]; return (0.8 + 0.1 * nz + 0.1 * l) * (0.8 + 0.2 * ao[v]); };
    for (let y = 0, q = 0; y < H; y++) {
      const yc = y + 0.5, rx = O[0] + G[0] * y, ry = O[1] + G[1] * y, rz = O[2] + G[2] * y; let now = -1, e1 = 0, f1 = 0, e2 = 0, f2 = 0, a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0, op = 0, l2 = -1, cr = 0, cg = 0, cb = 0;
      for (let x = 0; x < W; x++, q++) {
        const t = gt[q]; if (!t) continue; const z = gz[q]; if (z <= zb[q] * BIAS || (w && z < s0 + sY * y + sX * x === (w === 2))) continue;
        if (t !== now) {
          now = t; const g = t * 3 - 3, i = ix[g], j = ix[g + 1], k = ix[g + 2], x0 = X[i], y0 = Y[i], x1 = X[j] - x0, y1 = Y[j] - y0, x2 = X[k] - x0, y2 = Y[k] - y0, ar = x1 * y2 - x2 * y1, sg = ar > 0 ? -1 : 1, s = o[i * 2] * 16;
          if (!ar) e1 = f1 = e2 = f2 = 0; else { const r = Z[j] / ar, s = Z[k] / ar; f1 = y2 * r; e1 = ((0.5 - x0) * y2 - x2 * (yc - y0)) * r; f2 = -y1 * s; e2 = (x1 * (yc - y0) - (0.5 - x0) * y1) * s; }
          a0 = lum(i, sg); a1 = lum(j, sg) - a0; a2 = lum(k, sg) - a0; b0 = o[i * 2 + 1]; b1 = o[j * 2 + 1] - b0; b2 = o[k * 2 + 1] - b0; op = S[s + 11] * Math.min(1, S[s + 5]); l2 = S[s + 5] > 0.99 && S[s + 12] > S[s + 4] ? upTo(S[s + 12]) : -1;
          const u = S[s + 3] * S[s + 7] * 0.5, m = (v, i) => v + ((u ? TONE[Math.min(16384, (S[s + i] * T.lit * 4096) | 0)] : 0) - v) * u; cr = m(pr[0], 0); cg = m(pr[1], 1); cb = m(pr[2], 2);
        }
        const v = 1 / z, m1 = (e1 + x * f1) * v, m2 = (e2 + x * f2) * v, l = a0 + m1 * a1 + m2 * a2, pz = ez + (rz + x * A[2]) * v; let r = cr, g = cg, b = cb, a = op;
        if (l2 >= 0 && b0 + m1 * b1 + m2 * b2 <= l2) { const h = (ex + (rx + x * A[0]) * v + ey + (ry + x * A[1]) * v + pz) * per, c = h - Math.floor(h) < 0.3 ? lr : lp; r = c[0]; g = c[1]; b = c[2]; a = op < 0.5 ? op * 1.7 : 0.88; }
        if (pz < 0) a *= Math.exp(dip(pz) * wet); const d = px[q], D0 = d & 255, D1 = (d >> 8) & 255, D2 = (d >> 16) & 255; px[q] = 0xff000000 | ((D2 + (b * l - D2) * a) << 16) | ((D1 + (g * l - D1) * a) << 8) | (D0 + (r * l - D0) * a);
      }
    }
  };
  /** water line: a flat sheet with a grid of 10 and 50 m, as on a drawing; the vessel throws its shadow on it */
  const water = ([O, A, G], j0, j1) => {                    // E.dry: outline of the hull at the water line, there is no water inside it
    const dry = E.dry || [1e9, 1], dn = dry.length - 2, op = E.sea * T.seaA, m = sm, aw = SW / 2, ah = -SH / 2, up = ez > 0, sr = T.sea[0] * 255, sg = T.sea[1] * 255, sb = T.sea[2] * 255, gr = T.grid[0] * 255, gg = T.grid[1] * 255, gb = T.grid[2] * 255, [mx, my, d0, d1] = E.rim, d02 = d0 * d0, d12 = d1 * d1;
    const m0 = m[0] * aw, m4 = m[4] * aw, mc = m[12] * aw + aw + j0, m1 = m[1] * ah, m5 = m[5] * ah, md = m[13] * ah - ah + j1, m2 = -m[2] / 2, m6 = -m[6] / 2, mz = 0.5006 - m[14] / 2, ax = A[0], ay = A[1];
    const row = (v, f, g) => { const t = v / g, d = Math.abs(t - Math.round(t)) * g, k = 1 - (f * 5) / g; return k <= 0 || d >= f ? 0 : (1 - d / f) * k; };
    for (let y = 0; y < H; y++) {
      let dx = O[0] + G[0] * y, dy = O[1] + G[1] * y, s = s0 + sY * y, q = y * W;
      for (let x = 0; x < W; x++, q++, s += sX, dx += ax, dy += ay) {
        if (s <= zb[q] || s < 0.0003) continue;
        const w = 1 / s, X0 = ex + dx * w, Y0 = ey + dy * w, e = (X0 - mx) * (X0 - mx) + (Y0 - my) * (Y0 - my); if (e >= d12) continue; if (up && zb[q] > 0) { const i = (X0 - dry[0]) / dry[1]; if (i >= 0 && i < dn && Math.abs(Y0) < dry[(i | 0) + 2]) continue; } let k = 1; if (e > d02) { const v = (Math.sqrt(e) - d0) / (d1 - d0); k = 1 - v * v * (3 - 2 * v); }
        let a = op * k, r = sr, g = sg, b = sb;
        if (up) {
          const sx = m0 * X0 + m4 * Y0 + mc, sy = m1 * X0 + m5 * Y0 + md; if (sx >= 0 && sy >= 0 && sx < SW && sy < SH && sz[(sy | 0) * SW + (sx | 0)] > m2 * X0 + m6 * Y0 + mz) { r *= 0.84; g *= 0.85; b *= 0.86; a += (1 - a) * 0.16 * E.sea; }
          const p = sX * w, t = sY * w, fx = (Math.abs(ax - dx * p) + Math.abs(G[0] - dx * t)) * w, fy = (Math.abs(ay - dy * p) + Math.abs(G[1] - dy * t)) * w, l = Math.max(row(X0, fx, 50), row(Y0, fy, 50), 0.35 * row(X0, fx, 10), 0.35 * row(Y0, fy, 10)) * T.gridA * k * E.sea; if (l > 0) { r += (gr - r) * l; g += (gg - g) * l; b += (gb - b) * l; a += (1 - a) * l; }
        } else a *= 0.4;
        const d = px[q], D0 = d & 255, D1 = (d >> 8) & 255, D2 = (d >> 16) & 255; px[q] = 0xff000000 | ((D2 + (b - D2) * a) << 16) | ((D1 + (g - D1) * a) << 8) | (D0 + (r - D0) * a);
      }
    }
  };
  /** ink along the edges, as in a drawing: where the depth picture jumps or bends. on = parts to come */
  const ink = ([O, A, G], on, u) => {
    const d = on ? gz : zb, P = E.px * u, wet = 0.02 * E.wet, C = on ? T.line : T.ink, cr = C[0] * 255, cg = C[1] * 255, cb = C[2] * 255, lr = T.late.map((v) => v * 190);
    for (let y = 1; y < H - 1; y++) for (let x = 1, q = y * W + 1; x < W - 1; x++, q++) {
      const z = d[q]; if (!z || (on && z <= zb[q] * BIAS)) continue; const n = P / z; let a = (2 * z - d[q - 1] - d[q + 1]) * n, b = (2 * z - d[q - W] - d[q + W]) * n; if (a < 0) a = a < -9 ? 0 : -a; if (b < 0) b = b < -9 ? 0 : -b; const e = a + b; if (e < 1 || (!on && z * 0.14 > foot && c[ix[tb[q] * 3 - 3] * 4 + 3] & 8)) continue;
      const f = E.px * z, h = ez + (O[2] + G[2] * y + A[2] * x) / z; let k = (f > 20 ? 0.78 : 0.2 + f * 0.029) * (e < 2.6 ? (e - 1) / 1.6 : 1); if (h < 0) k *= Math.exp(dip(h) * wet); let r = cr, g = cg, b2 = cb;
      if (on) { const s = o[ix[gt[q] * 3 - 3] * 2] * 16; k *= Math.min(1, S[s + 5]) * T.lineA; if (S[s + 12] > S[s + 4] && S[s + 5] > 0.99 && o0[gt[q] - 1] <= upTo(S[s + 12])) { r = lr[0]; g = lr[1]; b2 = lr[2]; } }
      const v = px[q], D0 = v & 255, D1 = (v >> 8) & 255, D2 = (v >> 16) & 255; px[q] = 0xff000000 | ((D2 + (b2 - D2) * k) << 16) | ((D1 + (g - D1) * k) << 8) | (D0 + (r - D0) * k);
    }
  };
  /** feature lines of the built parts (on = false) or of the parts to come; thinner with the distance */
  const lines = (sc, on) => {
    const m = J, wet = 0.02 * E.wet, hw = W / 2, hh = H / 2, vw = new Uint8Array(S.length / 16), C = (on ? T.line : T.ink).map((v) => v * 255); for (const k of vis) vw[k.id] = 1;
    for (let e = 0; e < nl; e += 2) {
      const id = lo[e * 2]; if (!vw[id]) continue; const s = id * 16, al = S[s + 5], lim = al > 0.99 ? upTo(S[s + 4]) : -1, a0 = lo[e * 2 + 1], a1 = lo[e * 2 + 3]; if (on ? a0 <= lim && a1 <= lim : a0 > lim && a1 > lim) continue;
      const i = e * 3, dx = S[s + 8], dy = S[s + 9], dz = S[s + 10], ax = lp[i] + dx, ay = lp[i + 1] + dy, az = lp[i + 2] + dz, bx = lp[i + 3] + dx, by = lp[i + 4] + dy, bz = lp[i + 5] + dz, wa = m[3] * ax + m[7] * ay + m[11] * az + m[15], wb = m[3] * bx + m[7] * by + m[11] * bz + m[15]; if (wa < NEAR || wb < NEAR || (CL && (Math.min(ax, bx) < CL[0] || Math.max(ax, bx) > CL[3] || Math.min(ay, by) < CL[1] || Math.max(ay, by) > CL[4] || Math.min(az, bz) < CL[2] || Math.max(az, bz) > CL[5]))) continue;
      let x0 = ((m[0] * ax + m[4] * ay + m[8] * az + m[12]) / wa) * hw + hw, y0 = hh - ((m[1] * ax + m[5] * ay + m[9] * az + m[13]) / wa) * hh, z0 = 1.0012 / wa; const x1 = ((m[0] * bx + m[4] * by + m[8] * bz + m[12]) / wb) * hw + hw, y1 = hh - ((m[1] * bx + m[5] * by + m[9] * bz + m[13]) / wb) * hh;
      if ((x0 < 0 && x1 < 0) || (y0 < 0 && y1 < 0) || (x0 > W && x1 > W) || (y0 > H && y1 > H)) continue;
      const f = E.px / wa / 5, a = (lc[e * 4 + 1] / 255) * (f > 1 ? 1 : f < 0.04 ? 0.04 : f) * (az < 0 ? Math.exp(az * wet) : 1) * sc * (on ? T.lineA * al : 0.62), len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), M = Math.max(1, ceil(len)); if (M > 9000 || a < 0.02) continue;
      const vx = (x1 - x0) / M, vy = (y1 - y0) / M, vz = (1.0012 / wb - z0) / M, half = a0 > lim === a1 > lim ? (a0 > lim === on ? M : 0) : ceil((M * (lim - a0)) / (a1 - a0)), from = a0 > lim === on ? 0 : half, end = a0 > lim === on ? half : M;      // from the pixel where the built part ends
      const u = Math.round(a * Math.min(1, len) * 256), j = 256 - u, rb = Math.imul((Math.round(C[2]) << 16) | Math.round(C[0]), u) + 0x800080, gg = Math.imul(Math.round(C[1]) << 8, u) + 0x8000; x0 += vx * from; y0 += vy * from; z0 += vz * from;
      for (let t = from; t < end; t++, x0 += vx, y0 += vy, z0 += vz) { if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) continue; const q = (y0 | 0) * W + (x0 | 0); if (z0 < zb[q] || (on && z0 < gz[q])) continue; const d = px[q]; px[q] = 0xff000000 | (((Math.imul(d & 0xff00ff, j) + rb) >>> 8) & 0xff00ff) | (((Math.imul(d & 0xff00, j) + gg) >>> 8) & 0xff00); }
    }
  };
  /** outline of the selection, also where something stands in front of it: a yellow band with an ink edge; u = width of a screen pixel in this picture. e = columns beside the strip, so that it continues in the next one */
  const outline = (u) => {
    const e = Math.ceil(2 * u) + 2, w = W + 2 * e, h = H, wp = W, m = J.slice(); for (let i = 0; i < 16; i += 4) m[i] *= W / w; const L = inView(m).filter((k) => S[k.id * 16 + 6] > 0.5); if (!L.length) return;
    if (!mk || mk.length !== w * h) { mk = new F32(w * h); od = new Uint8Array(w * h); } else mk.fill(0); const d = od; let xa = w, ya = h, xb = 0, yb = 0; target(w, h, mk, null); SOL = true;
    for (const k of L) { const s = k.id * 16; put(k, m, S[s + 8], S[s + 9], S[s + 10]); const f = S[s + 11] < 0.02 ? upTo(S[s + 4]) : MANY; fill(k, f, m, S[s + 8], S[s + 9], S[s + 10], 1, f === MANY && shut[k.id]); for (let v = k.v0; v < k.v1; v++) if (Z[v] > 0) { const x = X[v], y = Y[v]; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; } }
    SOL = false; W = wp; xa = Math.max(1, Math.floor(xa) - e); ya = Math.max(1, Math.floor(ya) - e); xb = Math.min(w - 2, ceil(xb) + e); yb = Math.min(h - 2, ceil(yb) + e); if (xa >= xb || ya >= yb) return;
    for (let y = ya - 1; y <= yb + 1; y++) d.fill(255, y * w + xa - 1, y * w + xb + 2);                                                    // distance to the edge in thirds of a pixel
    for (let y = ya; y <= yb; y++) for (let x = xa, q = y * w + xa; x <= xb; x++, q++) { const i = mk[q] > 0; if (i !== mk[q - 1] > 0 || i !== mk[q + 1] > 0 || i !== mk[q - w] > 0 || i !== mk[q + w] > 0) { d[q] = 1; continue; } let t = Math.min(d[q - 1], d[q - w]) + 3; const v = Math.min(d[q - w - 1], d[q - w + 1]) + 4; if (v < t) t = v; if (t < d[q]) d[q] = t; }
    const a1 = 6.6 * u, a2 = 9.6 * u, C = T.acc.map((v) => v * 255), I = T.ink.map((v) => v * 255);
    for (let y = yb; y >= ya; y--) for (let x = xb, q = y * w + xb; x >= xa; x--, q--) {
      let t = Math.min(d[q + 1], d[q + w]) + 3; const v = Math.min(d[q + w + 1], d[q + w - 1]) + 4; if (v < t) t = v; if (t < d[q]) d[q] = t; else t = d[q]; if (t >= a2 || mk[q] > 0 || x < e || x >= e + wp) continue;
      const c = t < a1 ? C : I, a = t < a1 ? 1 : 0.8; const o = y * wp + x - e, k = px[o], r = k & 255, g = (k >> 8) & 255, b = (k >> 16) & 255; px[o] = 0xff000000 | ((b + (c[2] - b) * a) << 16) | ((g + (c[1] - g) * a) << 8) | (r + (c[0] - r) * a);
    }
  };

  /* ---------------- picture ---------------- */
  /** columns x0 to x1 of a picture of w x h; u = picture pixels per screen pixel. no = 0: single picture, 1, 2, …: picture of a series with a shift of a
      part of a pixel each, the result is the average so far, which makes edges smooth */
  let avg = null;
  B.paint = (w, h, x0, x1, u, no) => {
    const t0 = performance.now(), s = x1 - x0, jx = no > 1 ? ((no * 0.7549 + 0.745) % 1) - 0.5 : 0, jy = no > 1 ? ((no * 0.5698 + 0.93) % 1) - 0.5 : 0; T = E.th; [ex, ey, ez] = E.eye; F++; NEAR = E.near || 0.5; CL = E.clip || null; pic = no; acc = T.acc.map((v) => Math.pow(v, 2.2));
    if (s !== w0 || h !== h0) { w0 = s; h0 = h; zb = new F32(s * h); tb = new Int32Array(s * h); img = new ImageData(s, h); px = new Uint32Array(img.data.buffer); gz = new F32(s * h); gt = new Int32Array(s * h); } else { zb.fill(0); tb.fill(0); }
    W = s; H = h; J = E.vp.slice(); for (let i = 0; i < 16; i += 4) { J[i] = (J[i] * w + (w - s - 2 * (x0 - jx)) * J[i + 3]) / s; J[i + 1] += ((2 * jy) / h) * J[i + 3]; }
    target(W, H, zb, tb); const G = rays(); ray = G; foot = 1 / (E.px * u); vis = inView(J, (E.px * u) / (no ? 0.5 : 1)); for (const k of vis) { const s = k.id * 16, f = S[s + 4]; put(k, J, S[s + 8], S[s + 9], S[s + 10]); if (S[s + 5] > 0.99 && f > 0) fill(k, upTo(f), J, S[s + 8], S[s + 9], S[s + 10], 0, f >= 0.9999 && shut[k.id]); }
    const j0 = jy * 1.6, j1 = jx * 1.6, wa = E.sea >= 0.01; surface(G, j0, j1, no > 0); ink(G, false, u); lines(Math.min(1, u), false); s0 = -G[0][2] / ez; sX = -G[1][2] / ez; sY = -G[2][2] / ez; gz.fill(0); gt.fill(0);
    if (rest()) { if (wa) { paper(G, 1); water(G, j0, j1); } paper(G, wa ? 2 : 0); ink(G, true, u); lines(Math.min(1, u), true); } else if (wa) water(G, j0, j1); outline(u);
    if (no) { const d = img.data, n = W * H * 3; if (!avg || avg.length !== n) avg = new Uint16Array(n); else if (no === 1) avg.fill(0); for (let i = 0, s = 0; s < n; i += 4, s += 3) { d[i] = (avg[s] += d[i]) / no; d[i + 1] = (avg[s + 1] += d[i + 1]) / no; d[i + 2] = (avg[s + 2] += d[i + 2]) / no; } }
    B.ms = performance.now() - t0; return img;
  };
  /** fills the target with the numbers of the objects (id + 1) as they are seen through m; low = weakest object that counts */
  const ids = (m, low) => {
    [ex, ey, ez] = E.eye; NEAR = E.near || 0.5; CL = E.clip || null; SOL = true;
    for (const k of inView(m)) { const q = k.id * 16; if (S[q + 5] < low || (S[q + 4] < 0.001 && S[q + 11] < 0.02)) continue; put(k, m, S[q + 8], S[q + 9], S[q + 10]); fill(k, S[q + 11] < 0.02 ? upTo(S[q + 4]) : MANY, m, S[q + 8], S[q + 9], S[q + 10], k.id + 1); } SOL = false;
  };
  /** which object is seen in each cell of a coarse grid over the view, c columns and r rows from the top left corner; 0 = none */
  B.map = (c, r) => { const t = new Int32Array(c * r); target(c, r, new F32(c * r), t); ids(E.vp, 0.5); return t; };
  /** object under a point: small picture of 9 x 9 cells around it, the cell nearest to the point wins; x, y, r and the size of the view in screen pixels */
  const pz = new F32(81), pn = new Int32Array(81);
  B.pick = (x, y, r, w, h) => {
    const s = 2 * r, a = w / s, b = h / s, cx = (x / w) * 2 - 1, cy = 1 - (y / h) * 2, m = mat(new F32([a, 0, 0, 0, 0, b, 0, 0, 0, 0, 1, 0, -cx * a, -cy * b, 0, 1]), E.vp); pz.fill(0); pn.fill(0); target(9, 9, pz, pn); ids(m, 0.06); let best = null, bd = 1e9; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const q = j * 9 + i, d = (i - 4) * (i - 4) + (j - 4) * (j - 4); if (pn[q] && d < bd) { bd = d; best = { id: pn[q] - 1, d: 1 / pz[q] }; } } return best;
  };
  return B;
}
