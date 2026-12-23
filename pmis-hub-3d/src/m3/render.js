/* Draws the scene on the processor. No graphics card, driver or WebGL is involved, so the model appears in every browser
   and nothing can be lost while it is on screen. One picture:
   1. depth and triangle number of every pixel, 2. colour of the visible surface with the shadow of the sun,
   3. transparent parts, sea, feature lines, outline of the selection.
   The same routines give the sun shadow, the soft shading of corners and the object under the pointer.
   The function uses nothing from outside, because its text also runs in the helpers of engine.js, each drawing a strip of the picture. */
/** mesh.shut[object] = 1: closed part, its far side is never seen. S = state per object (16 numbers, see engine.js). E = camera, light and theme */
export function renderer(E, mesh, S, mat, inv) {
  const F32 = Float32Array, ceil = Math.ceil, MANY = 65535, NEAR = 0.5;
  const upTo = (f) => (f >= 0.9999 ? MANY : f <= 0 ? -1 : MANY * (f + 0.0002));             // build order that is reached at a progress
  /** light curve: linear light -> screen value */
  const TONE = new Uint8Array(16385); for (let i = 0; i < 16385; i++) TONE[i] = Math.pow(1 - Math.exp((-i / 4096) * 1.28), 0.4545) * 255 + 0.5;
  /** waves: slope of the sea surface, one tile of 128 m, one value per metre */
  const WAVE = new Int8Array(32768); for (let q = 0, k = Math.PI / 64; q < 16384; q++) {
    const x = (q & 127) * k, y = (q >> 7) * k; WAVE[q * 2] = 25 * (Math.sin(x * 5 + y * 2) + Math.sin(x * -3 + y * 6 + 1.3) + 0.7 * Math.sin(x * 12 - y * 10) + 0.5 * Math.sin(x * 22 + y * 19));
    WAVE[q * 2 + 1] = 25 * (Math.cos(x * 4 - y * 5) + Math.cos(x * 7 + y * 3 + 2.1) + 0.7 * Math.cos(x * 9 + y * 14) + 0.5 * Math.cos(x * 20 - y * 25));
  }

  /** mesh in chunks of one object: corner range, bounding sphere, triangles sorted by the build order of their first corner (o0; o1 = last corner,
      s = largest difference). All triangles get the same direction, so the front of a triangle can be told from its outline */
  function chunks({ p, n, o, ix, ni }) {
    const L = [], o0 = new Uint16Array(ni / 3), o1 = new Uint16Array(ni / 3);
    for (let a = 0; a < ni;) {
      const id = o[ix[a] * 2], b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], Q = []; let e = a, v0 = 1e9, v1 = 0, s = 0;
      for (; e < ni && e - a < 600 && o[ix[e] * 2] === id; e += 3) {
        const T = [ix[e], ix[e + 1], ix[e + 2]], [i, j, k] = T, I = i * 3, J = j * 3, K = k * 3, q = T.map((v) => o[v * 2 + 1]), u = Math.min(...q), w = Math.max(...q); if (w - u > s) s = w - u;
        const ax = p[J] - p[I], ay = p[J + 1] - p[I + 1], az = p[J + 2] - p[I + 2], bx = p[K] - p[I], by = p[K + 1] - p[I + 1], bz = p[K + 2] - p[I + 2], N = (q) => n[i * 4 + q] + n[j * 4 + q] + n[k * 4 + q];
        Q.push((ay * bz - az * by) * N(0) + (az * bx - ax * bz) * N(1) + (ax * by - ay * bx) * N(2) < 0 ? [i, k, j, u, w] : [i, j, k, u, w]);
        for (const v of T) { if (v < v0) v0 = v; if (v > v1) v1 = v; for (let q = 0; q < 3; q++) { const s = p[v * 3 + q]; if (s < b[q]) b[q] = s; if (s > b[q + 3]) b[q + 3] = s; } }
      }
      Q.sort((u, v) => u[3] - v[3]).forEach((r, i) => { const q = a + i * 3; ix[q] = r[0]; ix[q + 1] = r[1]; ix[q + 2] = r[2]; o0[q / 3] = r[3]; o1[q / 3] = r[4]; });
      L.push({ id, a, e, v0, v1: v1 + 1, s, x: (b[0] + b[3]) / 2, y: (b[1] + b[4]) / 2, z: (b[2] + b[5]) / 2, lo: b[2], hi: b[5], r: Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 }); a = e;
    }
    return { L, o0, o1 };
  }

  const { p, n, c, o, ix, nv, lp, lc, lo, nl, shut } = mesh, { L: ALL, o0, o1 } = mesh.L ? mesh : Object.assign(mesh, chunks(mesh)), X = new F32(nv), Y = new F32(nv), Z = new F32(nv);
  const lit = new F32(nv * 12), seen = new Int32Array(nv * 2), rim = new F32(nv), rimF = new Int32Array(nv), ao = new F32(nv).fill(0.8), B = { ao };
  let F = 0, T, J, ex = 0, ey = 0, ez = 0, acc = [0, 0, 0], vis = [];

  /* ---------------- triangles ---------------- */
  let W = 0, H = 0, D = null, N = null;                     // picture size, depth (larger = nearer), triangle or object number
  const target = (w, h, d, num) => { W = w; H = h; D = d; N = num; };
  /** screen position of the corners of a chunk; depth = 1 / distance for the camera, 1 - depth for the sun */
  const put = (k, m, dx, dy, dz, sun) => {
    const m0 = m[0], m1 = m[1], m3 = m[3], m4 = m[4], m5 = m[5], m7 = m[7], m8 = m[8], m9 = m[9], m11 = m[11], hw = W / 2, hh = H / 2, tx = m0 * dx + m4 * dy + m8 * dz + m[12], ty = m1 * dx + m5 * dy + m9 * dz + m[13], tw = m3 * dx + m7 * dy + m11 * dz + m[15];
    if (sun) { const a = -m[2] / 2, b = -m[6] / 2, d = -m[10] / 2, t = 0.5 - (m[2] * dx + m[6] * dy + m[10] * dz + m[14]) / 2; for (let v = k.v0, i = v * 3; v < k.v1; v++, i += 3) { const x = p[i], y = p[i + 1], z = p[i + 2]; X[v] = (m0 * x + m4 * y + m8 * z + tx) * hw + hw; Y[v] = hh - (m1 * x + m5 * y + m9 * z + ty) * hh; Z[v] = a * x + b * y + d * z + t; } return; }
    for (let v = k.v0, i = v * 3; v < k.v1; v++, i += 3) {
      const x = p[i], y = p[i + 1], z = p[i + 2], w = m3 * x + m7 * y + m11 * z + tw; if (w < NEAR) { Z[v] = -1; continue; }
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
      if (m) { for (; q < f; q++, z += gx) if (z > d[q]) { d[q] = z; m[q] = id; } } else for (; q < f; q++, z += gx) if (z > d[q]) d[q] = z;
    }
  };
  /** triangle that reaches behind the camera: only the part in front */
  const cutTri = (i, j, k, m, dx, dy, dz, id) => {
    const P = [i, j, k].map((v) => { const x = p[v * 3] + dx, y = p[v * 3 + 1] + dy, z = p[v * 3 + 2] + dz; return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[3] * x + m[7] * y + m[11] * z + m[15]]; }), O = [];
    for (let a = 0; a < 3; a++) { const u = P[a], v = P[(a + 1) % 3]; if (u[2] >= NEAR) O.push(u); if (u[2] >= NEAR !== v[2] >= NEAR) { const t = (NEAR - u[2]) / (v[2] - u[2]); O.push([u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, NEAR]); } }
    const R = O.map((q) => [((q[0] / q[2] + 1) * W) / 2, ((1 - q[1] / q[2]) * H) / 2, 1 / q[2]]); for (let a = 1; a + 1 < R.length; a++) tri(...R[0], ...R[a], ...R[a + 1], id);
  };
  /** part of a triangle up to a build order (side 1) or beyond it (-1); corners on the screen: x, y, depth, strength */
  const split = (T, lim, side, sun, A) => {
    const P = T.map((v, i) => { const w = sun ? 1 : 1 / Z[v]; return [X[v] * w, Y[v] * w, sun ? Z[v] : w, A ? A[i] : 0, (o[v * 2 + 1] - lim) * side]; }), R = [];
    for (let a = 0; a < 3; a++) { const u = P[a], v = P[(a + 1) % 3], k = u[4] <= 0; if (k) R.push(u); if (k !== v[4] <= 0) { const t = u[4] / (u[4] - v[4]); R.push(u.map((c, i) => c + (v[i] - c) * t)); } }
    return sun ? R : R.map((c) => [c[0] / c[2], c[1] / c[2], 1 / c[2], c[3]]);
  };
  /** outline touches no pixel centre */
  const tiny = (a, b, c, max) => { const lo = a < b ? (a < c ? a : c) : b < c ? b : c, hi = a > b ? (a > c ? a : c) : b > c ? b : c; return hi < 0.5 || lo > max || ceil(lo - 0.5) === ceil(hi - 0.5); };
  /** the part of a chunk that is built; id = 0: triangle numbers; one = front sides only; no matrix = sun */
  const fill = (k, lim, m, dx, dy, dz, id, one) => {
    const all = lim >= MANY; for (let a = k.a, t = a / 3; a < k.e; a += 3, t++) {
      if (!all && o0[t] > lim) break; const i = ix[a], j = ix[a + 1], l = ix[a + 2], z0 = Z[i], z1 = Z[j], z2 = Z[l];
      if (z0 < 0 || z1 < 0 || z2 < 0) { if (m && (z0 > 0 || z1 > 0 || z2 > 0) && o0[t] + o1[t] <= 2 * lim) cutTri(i, j, l, m, dx, dy, dz, id || t + 1); continue; }
      const x0 = X[i], x1 = X[j], x2 = X[l], y0 = Y[i], y1 = Y[j], y2 = Y[l]; if ((one && (x1 - x0) * (y2 - y0) >= (x2 - x0) * (y1 - y0)) || tiny(y0, y1, y2, H) || tiny(x0, x1, x2, W)) continue;
      if (all || o1[t] <= lim) tri(x0, y0, z0, x1, y1, z1, x2, y2, z2, id || t + 1);
      else { const R = split([i, j, l], lim, 1, !m); for (let q = 1; q + 1 < R.length; q++) { const [A, U, V] = [R[0], R[q], R[q + 1]]; tri(A[0], A[1], A[2], U[0], U[1], U[2], V[0], V[1], V[2], id || t + 1); } }
    }
  };
  /** chunks inside the view of a matrix */
  const inView = (m) => { const Q = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => { const q = [0, 1, 2, 3].map((i) => m[i * 4 + 3] + a * m[i * 4] + b * m[i * 4 + 1]), l = Math.hypot(q[0], q[1], q[2]); return q.map((v) => v / l); }); return ALL.filter((k) => { const s = k.id * 16, x = k.x + S[s + 8], y = k.y + S[s + 9], z = k.z + S[s + 10]; return S[s + 5] >= 0.004 && !Q.some((q) => q[0] * x + q[1] * y + q[2] * z + q[3] < -k.r); }); };

  /* ---------------- light ---------------- */
  /** light of a corner seen from the front (s = 0) or the back (1): part from the sky rgb, part from the sun rgb */
  const light = (v, s) => {
    const q = (v + s * nv) * 6, k = o[v * 2] * 16, m = c[v * 4] * 3, sh = c[v * 4 + 1] / 255, gl = c[v * 4 + 2] / 255, P = T.pal, ts = S[k + 3], hl = S[k + 6], a = ao[v], sk = T.sky, gd = T.gnd, su = T.sun, L = E.sun; seen[v + s * nv] = F;
    let r = P[m] * sh, g = P[m + 1] * sh, b = P[m + 2] * sh; if (ts > 0) { const f = (0.62 + 0.62 * Math.sqrt(0.3 * r + 0.55 * g + 0.15 * b)) * ts, u = 1 - ts; r = r * u + S[k] * f; g = g * u + S[k + 1] * f; b = b * u + S[k + 2] * f; }
    const d = s ? -1 / 127 : 1 / 127, nx = n[v * 4] * d, ny = n[v * 4 + 1] * d, nz = n[v * 4 + 2] * d; let vx = ex - p[v * 3] - S[k + 8], vy = ey - p[v * 3 + 1] - S[k + 9], vz = ez - p[v * 3 + 2] - S[k + 10]; const l = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz); vx *= l; vy *= l; vz *= l;
    const vn = nx * vx + ny * vy + nz * vz, f = 1 - (vn > 0 ? vn : 0), ln = nx * L[0] + ny * L[1] + nz * L[2], h = nz * 0.5 + 0.5, w = 0.16 + 0.84 * a, fr = f * f * f * 0.2 * gl * a, hx = L[0] + vx, hy = L[1] + vy, hz = L[2] + vz, hn = (nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz);
    const sp = hn > 0.75 ? Math.pow(hn, 18 + 52 * gl) * gl * 0.34 : 0, dl = ln > 0 ? ln * (0.6 + 0.4 * a) : 0, mu = hl > 1.5 ? 1.108 : hl > 0.5 ? 1.13 : 1, ad = hl > 1.5 ? 0.144 : 0;
    lit[q] = (r * (gd[0] + (sk[0] - gd[0]) * h) * w + sk[0] * fr) * mu + ad * acc[0]; lit[q + 1] = (g * (gd[1] + (sk[1] - gd[1]) * h) * w + sk[1] * fr) * mu + ad * acc[1]; lit[q + 2] = (b * (gd[2] + (sk[2] - gd[2]) * h) * w + sk[2] * fr) * mu + ad * acc[2];
    lit[q + 3] = su[0] * (r * dl + sp) * mu; lit[q + 4] = su[1] * (g * dl + sp) * mu; lit[q + 5] = su[2] * (b * dl + sp) * mu;
  };
  /** depth picture of the built parts seen from the sun; m = matrix of the sun */
  let sz = null, SW = 0, SH = 0, sm = null;
  B.shadow = (m, w, h) => { if (SW !== w || SH !== h) { SW = w; SH = h; sz = new F32(w * h); } else sz.fill(0); sm = m; target(w, h, sz, null); for (const k of ALL) { const s = k.id * 16, f = S[s + 4]; if (S[s + 5] < 0.99 || f <= 0) continue; put(k, m, S[s + 8], S[s + 9], S[s + 10], 1); fill(k, upTo(f), null, 0, 0, 0, 1, f >= 0.9999 && shut[k.id]); } };
  /** soft shading of corners: how much of the sky a corner sees, measured on the complete model from one direction after the other */
  const near = ALL.filter((k) => Math.abs(k.x) < 200 + k.r && Math.abs(k.y) < 70 + k.r); let bz = null, sum = null;
  B.shade = (m, d, w) => {
    const s = 640; if (!sum) sum = new F32(nv * 2); if (!bz) bz = new F32(s * s);
    bz.fill(0); target(s, s, bz, null); for (const k of near) { put(k, m, 0, 0, 0, 1); fill(k, MANY, null, 0, 0, 0, 1, shut[k.id]); }
    const f = 0.3 / 127, a0 = m[0] * f * s / 2, a4 = m[4] * f * s / 2, a8 = m[8] * f * s / 2, b1 = -m[1] * f * s / 2, b5 = -m[5] * f * s / 2, b9 = -m[9] * f * s / 2, c2 = -m[2] * f / 2, c6 = -m[6] * f / 2, c10 = -m[10] * f / 2, dx = d[0] / 127, dy = d[1] / 127, dz = d[2] / 127;
    for (const k of near) for (let v = k.v0; v < k.v1; v++) {
      const x = n[v * 4], y = n[v * 4 + 1], z = n[v * 4 + 2], g = x * dx + y * dy + z * dz; if (g <= 0) continue; const sx = X[v] + x * a0 + y * a4 + z * a8, sy = Y[v] + x * b1 + y * b5 + z * b9, q = v * 2, i = g * w; sum[q + 1] += i;
      if (!(sx >= 0 && sy >= 0 && sx < s && sy < s) || bz[(sy | 0) * s + (sx | 0)] <= Z[v] + x * c2 + y * c6 + z * c10 + 0.001) sum[q] += i;
    }
  };
  /** sums of the directions done so far; add = sums of a helper */
  B.shadeSum = (add) => { if (!sum) sum = new F32(nv * 2); if (add) for (let i = 0; i < sum.length; i++) sum[i] += add[i]; return sum; };
  B.shadeEnd = () => { ao.fill(1); for (const k of near) for (let v = k.v0; v < k.v1; v++) ao[v] = sum[v * 2 + 1] > 0 ? sum[v * 2] / sum[v * 2 + 1] : 0.8; bz = sum = null; };

  /* ---------------- 1. what is visible, 2. its colour ---------------- */
  let w0 = 0, h0 = 0, zb = null, tb = null, px = null, img = null, bg = null, bgK = '', mk = null, od = null;
  /** direction of the view ray per pixel, for a distance of 1 along the view axis: first pixel, step to the right, step down */
  const rays = () => {
    const I = inv(J), f = (a, b) => { const x = (a / W) * 2 - 1, y = 1 - (b / H) * 2, w = I[3] * x + I[7] * y + I[15], P = [0, 1, 2].map((i) => (I[i] * x + I[i + 4] * y + I[i + 12]) / w), d = J[3] * P[0] + J[7] * P[1] + J[11] * P[2] + J[15]; return [(P[0] - ex) / d, (P[1] - ey) / d, (P[2] - ez) / d]; };
    const O = f(0.5, 0.5), A = f(W - 0.5, 0.5), G = f(0.5, H - 0.5); return [O, A.map((q, i) => (q - O[i]) / (W - 1 || 1)), G.map((q, i) => (q - O[i]) / (H - 1 || 1))];
  };
  const surface = ([O, A, G], j0, j1, fine) => {
    const m = sm, aw = SW / 2, ah = -SH / 2, m0 = m[0] * aw, m4 = m[4] * aw, m8 = m[8] * aw, m1 = m[1] * ah, m5 = m[5] * ah, m9 = m[9] * ah, m2 = -m[2] / 2, m6 = -m[6] / 2, m10 = -m[10] / 2, qx = m0 * ex + m4 * ey + m8 * ez + m[12] * aw + aw + j0, qy = m1 * ex + m5 * ey + m9 * ez + m[13] * ah - ah + j1, qz = m2 * ex + m6 * ey + m10 * ez + 0.5 - m[14] / 2;
    const wet = 0.02 * E.wet, deep = wet > 0.001 ? -2.1 / wet : -1e9, sr = T.sea[0] * 255, sg = T.sea[1] * 255, sb = T.sea[2] * 255, [mx, my, d0, d1] = E.rim, d02 = d0 * d0, ax = A[0], ay = A[1], az = A[2], hx = m0 * ax + m4 * ay + m8 * az, hy = m1 * ax + m5 * ay + m9 * az, hz = m2 * ax + m6 * ay + m10 * az;
    for (let y = 0, q = 0; y < H; y++) {
      const rx = O[0] + G[0] * y, ry = O[1] + G[1] * y, rz = O[2] + G[2] * y, i0 = m0 * rx + m4 * ry + m8 * rz, i1 = m1 * rx + m5 * ry + m9 * rz, i2 = m2 * rx + m6 * ry + m10 * rz, yc = y + 0.5;
      let now = -1, e1 = 0, f1 = 0, e2 = 0, f2 = 0, a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0, c0 = 0, c1 = 0, c2 = 0, u0 = 0, u1 = 0, u2 = 0, v0 = 0, v1 = 0, v2 = 0, n0 = 0, n1 = 0, n2 = 0, sun = false, ox = 0, oy = 0, oz = 0;
      for (let x = 0; x < W; x++, q++) {
        const t = tb[q]; if (!t) { px[q] = bg[q]; continue; }
        if (t !== now) {                                     // next triangle: colours of its corners, blended across it
          now = t; const g = t * 3 - 3, i = ix[g], j = ix[g + 1], k = ix[g + 2], x0 = X[i], y0 = Y[i], x1 = X[j] - x0, y1 = Y[j] - y0, x2 = X[k] - x0, y2 = Y[k] - y0, cut = Z[i] < 0 || Z[j] < 0 || Z[k] < 0, ar = cut ? 0 : x1 * y2 - x2 * y1, bk = ar > 0 ? 1 : 0, bo = bk * nv;
          if (seen[i + bo] !== F) light(i, bk); if (seen[j + bo] !== F) light(j, bk); if (seen[k + bo] !== F) light(k, bk);
          if (!ar) e1 = f1 = e2 = f2 = 0; else { const r = Z[j] / ar, s = Z[k] / ar; f1 = y2 * r; e1 = ((0.5 - x0) * y2 - x2 * (yc - y0)) * r; f2 = -y1 * s; e2 = (x1 * (yc - y0) - (0.5 - x0) * y1) * s; }
          const P = (i + bo) * 6, Q = (j + bo) * 6, R = (k + bo) * 6; a0 = lit[P]; a1 = lit[Q] - a0; a2 = lit[R] - a0; b0 = lit[P + 1]; b1 = lit[Q + 1] - b0; b2 = lit[R + 1] - b0; c0 = lit[P + 2]; c1 = lit[Q + 2] - c0; c2 = lit[R + 2] - c0;
          u0 = lit[P + 3]; u1 = lit[Q + 3] - u0; u2 = lit[R + 3] - u0; v0 = lit[P + 4]; v1 = lit[Q + 4] - v0; v2 = lit[R + 4] - v0; n0 = lit[P + 5]; n1 = lit[Q + 5] - n0; n2 = lit[R + 5] - n0; sun = u0 + lit[Q + 3] + lit[R + 3] > 0;
          const s = (bk ? -0.3 : 0.3) / 127, nx = n[i * 4] * s, ny = n[i * 4 + 1] * s, nz = n[i * 4 + 2] * s; ox = qx + m0 * nx + m4 * ny + m8 * nz; oy = qy + m1 * nx + m5 * ny + m9 * nz; oz = qz + m2 * nx + m6 * ny + m10 * nz + 0.0006;
        }
        const w = 1 / zb[q], l1 = (e1 + x * f1) * w, l2 = (e2 + x * f2) * w, z = ez + (rz + x * az) * w; let r = a0 + l1 * a1 + l2 * a2, g = b0 + l1 * b1 + l2 * b2, b = c0 + l1 * c1 + l2 * c2;
        if (z < deep) { r += u0; g += v0; b += n0; } else if (sun) {
          const sx = ox + (i0 + x * hx) * w, sy = oy + (i1 + x * hy) * w; let s = 1;
          if (sx >= 0.5 && sy >= 0.5 && sx < SW - 0.5 && sy < SH - 0.5) {                                    // share of the shadow: one value of the sun picture, or a smooth mix of four
            const d = oz + (i2 + x * hz) * w; if (!fine) s = sz[(sy | 0) * SW + (sx | 0)] > d ? 0 : 1; else { const u = sx - 0.5, v = sy - 0.5, k = (v | 0) * SW + (u | 0), fx = u - (u | 0), fy = v - (v | 0); s = ((sz[k] > d ? 0 : 1 - fx) + (sz[k + 1] > d ? 0 : fx)) * (1 - fy) + ((sz[k + SW] > d ? 0 : 1 - fx) + (sz[k + SW + 1] > d ? 0 : fx)) * fy; }
            if (z < 0 && s < 1) { const g = z < -76 ? 0.85 : -z / 90; s = g + (1 - g) * s; }                 // light scatters under water
          }
          if (s > 0) { r += (u0 + l1 * u1 + l2 * u2) * s; g += (v0 + l1 * v1 + l2 * v2) * s; b += (n0 + l1 * n1 + l2 * n2) * s; }
        }
        r = TONE[r > 4 ? 16384 : (r * 4096) | 0]; g = TONE[g > 4 ? 16384 : (g * 4096) | 0]; b = TONE[b > 4 ? 16384 : (b * 4096) | 0];
        if (z < 0) {                                         // under water: colour of the sea by depth, fading out at the edge of the scene
          const f = Math.exp(z * wet), X0 = ex + (rx + x * ax) * w - mx, Y0 = ey + (ry + x * ay) * w - my, d = X0 * X0 + Y0 * Y0; r = sr + (r - sr) * f; g = sg + (g - sg) * f; b = sb + (b - sb) * f;
          if (d > d02) { const v = (Math.sqrt(d) - d0) / (d1 - d0), h = v > 1 ? 1 : v * v * (3 - 2 * v), k = bg[q]; r += ((k & 255) - r) * h; g += (((k >> 8) & 255) - g) * h; b += (((k >> 16) & 255) - b) * h; }
        }
        px[q] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
    }
  };

  /* ---------------- 3. transparent parts, sea, lines, outline ---------------- */
  let s0 = 0, sX = 0, sY = 0;                               // depth of the sea surface: s0 + x sX + y sY
  /** one transparent triangle: strength at the corners (0..256), colour rb and g; w = 1 only behind the surface of the sea, 2 only in front of it */
  const pane = (x0, y0, z0, a0, x1, y1, z1, a1, x2, y2, z2, a2, rb, gg, w) => {
    let t; if (y1 < y0) { t = x0; x0 = x1; x1 = t; t = y0; y0 = y1; y1 = t; t = z0; z0 = z1; z1 = t; t = a0; a0 = a1; a1 = t; } if (y2 < y0) { t = x0; x0 = x2; x2 = t; t = y0; y0 = y2; y2 = t; t = z0; z0 = z2; z2 = t; t = a0; a0 = a2; a2 = t; } if (y2 < y1) { t = x1; x1 = x2; x2 = t; t = y1; y1 = y2; y2 = t; t = z1; z1 = z2; z2 = t; t = a1; a1 = a2; a2 = t; }
    let y = ceil(y0 - 0.5), e = ceil(y2 - 0.5); if (y < 0) y = 0; if (e > H) e = H; if (y >= e) return;
    const h = y2 - y0, A = (x1 - x0) * h - (x2 - x0) * (y1 - y0); if (!A) return;
    const gx = ((z1 - z0) * h - (z2 - z0) * (y1 - y0)) / A, gy = ((z2 - z0) * (x1 - x0) - (z1 - z0) * (x2 - x0)) / A, ux = ((a1 - a0) * h - (a2 - a0) * (y1 - y0)) / A, uy = ((a2 - a0) * (x1 - x0) - (a1 - a0) * (x2 - x0)) / A, sl = (x2 - x0) / h, s1 = (x1 - x0) / (y1 - y0), s2 = (x2 - x1) / (y2 - y1);
    for (; y < e; y++) {
      const c = y + 0.5, a = x0 + (c - y0) * sl, b = c < y1 ? x0 + (c - y0) * s1 : x1 + (c - y1) * s2; let l, r; if (A > 0) { l = ceil(a - 0.5); r = ceil(b - 0.5); } else { l = ceil(b - 0.5); r = ceil(a - 0.5); }
      if (l < 0) l = 0; if (r > W) r = W; if (l >= r) continue;
      let z = z0 + (c - y0) * gy + (l + 0.5 - x0) * gx, v = a0 + (c - y0) * uy + (l + 0.5 - x0) * ux, q = y * W + l, k = s0 + sY * y + sX * l; const f = y * W + r;
      for (; q < f; q++, z += gx, v += ux, k += sX) {
        if (z <= zb[q] || (w && (w === 1 ? z >= k : z < k))) continue;
        const i = v | 0, j = 256 - i, d = px[q]; px[q] = 0xff000000 | (((Math.imul(d & 0xff00ff, j) + Math.imul(rb, i) + 0x800080) >>> 8) & 0xff00ff) | (((Math.imul(d & 0xff00, j) + Math.imul(gg, i) + 0x8000) >>> 8) & 0xff00);
      }
    }
  };
  /** strength of a corner: more towards the edges of a body */
  const glow = (v) => { rimF[v] = F; const k = o[v * 2] * 16, x = ex - p[v * 3] - S[k + 8], y = ey - p[v * 3 + 1] - S[k + 9], z = ez - p[v * 3 + 2] - S[k + 10], f = 1 - Math.abs(n[v * 4] * x + n[v * 4 + 1] * y + n[v * 4 + 2] * z) / 127 / Math.sqrt(x * x + y * y + z * z); rim[v] = (0.3 + 1.5 * f * f) * 256; };
  const ghostCol = (s, k, a, b) => { const tw = S[s + 3] * k; return [0, 1, 2].map((i) => { const v = T.ghost[i] + ((tw ? Math.pow(S[s + i], 0.4545) : 0) - T.ghost[i]) * tw; return (v + (T.acc[i] - v) * (S[s + 6] > 1.5 ? a : 0)) * 255; }); };
  const glass = (w) => {
    const wet = 0.011 * E.wet;
    for (const k of vis) {
      const s = k.id * 16, al = S[s + 5], hl = S[s + 6], dx = S[s + 8], dy = S[s + 9], dz = S[s + 10], lim = upTo(S[s + 4]), all = al > 0.99, one = shut[k.id]; if (all && lim === MANY) continue;
      const sea = (ez > 0 ? k.lo + dz >= 0 : k.hi + dz <= 0) ? 0 : w; if (w === 1 && !sea) continue;                                    // completely on the side of the camera: once, after the sea
      const g0 = S[s + 11] * Math.min(1, al * 1.2), C0 = ghostCol(s, 0.85, 0.45), mul = hl > 1.5 ? 1.7 : hl > 0.5 ? 1.5 : 1, ad = hl > 1.5 ? 15 : hl > 0.5 ? 10 : 0; let mt = -1, rb = 0, gg = 0;
      let a = k.a; if (all) { if (g0 * mul < 0.012 && !ad) continue; let n = (k.e - a) / 3; while (n > 0) { const h = n >> 1; if (o0[a / 3 + h] + k.s <= lim) { a += h * 3 + 3; n -= h + 1; } else n = h; } }             // the built part is not transparent: start behind it
      for (let t = a / 3; a < k.e; a += 3, t++) for (let done = !all && o0[t] <= lim ? 1 : 0; done >= (o1[t] > lim ? 0 : 1); done--) {                          // the built part of a triangle, then the rest
        let f = (done ? al : g0) * mul; if (f < 0.012 && !ad) continue;
        const i = ix[a], j = ix[a + 1], l = ix[a + 2], z0 = Z[i], z1 = Z[j], z2 = Z[l]; if (z0 < 0 || z1 < 0 || z2 < 0) continue;
        const x0 = X[i], x1 = X[j], x2 = X[l], y0 = Y[i], y1 = Y[j], y2 = Y[l]; if ((one && (x1 - x0) * (y2 - y0) >= (x2 - x0) * (y1 - y0)) || tiny(y0, y1, y2, H) || tiny(x0, x1, x2, W)) continue;
        const key = done ? c[i * 4] * 256 + c[i * 4 + 1] + 1 : 0; if (key !== mt) {
          mt = key; let C = C0; if (done) { const m = c[i * 4] * 3, h = c[i * 4 + 1] / 255, u = S[s + 3]; C = C0.map((v, q) => v + (TONE[Math.min(16384, (T.pal[m + q] * h * (1 - u) + S[s + q] * u) * T.sky[q] * 3686) | 0] - v) * 0.55); } rb = (Math.round(C[2]) << 16) | Math.round(C[0]); gg = Math.round(C[1]) << 8;
        }
        if (rimF[i] !== F) glow(i); if (rimF[j] !== F) glow(j); if (rimF[l] !== F) glow(l); const z = p[i * 3 + 2] + dz; if (z < 0) f *= Math.exp(z * wet);
        const q = (v) => { let e = rim[v] * f + ad; if (one) e *= 2 - e / 256; return e > 235 ? 235 : e; };                                   // closed part: front only, with the strength of both sides
        if (o0[t] > lim || o1[t] <= lim) pane(x0, y0, z0, q(i), x1, y1, z1, q(j), x2, y2, z2, q(l), rb, gg, sea);
        else { const R = split([i, j, l], lim, done ? 1 : -1, 0, [q(i), q(j), q(l)]); for (let q = 1; q + 1 < R.length; q++) pane(...R[0], ...R[q], ...R[q + 1], rb, gg, sea); }
      }
    }
  };
  const seaPass = ([O, A, G], j0, j1) => {
    const op = E.sea * T.seaA, L = E.sun, L0 = L[0], L1 = L[1], L2 = L[2], m = sm, aw = SW / 2, ah = -SH / 2, up = ez > 0, sr = T.sea[0] * 255, sg = T.sea[1] * 255, sb = T.sea[2] * 255, hr = T.hz[0] * 255 - sr, hg = T.hz[1] * 255 - sg, hb = T.hz[2] * 255 - sb, [mx, my, d0, d1] = E.rim, d02 = d0 * d0, d12 = d1 * d1;
    const m0 = m[0] * aw, m4 = m[4] * aw, mc = m[12] * aw + aw + j0, m1 = m[1] * ah, m5 = m[5] * ah, md = m[13] * ah - ah + j1, m2 = -m[2] / 2, m6 = -m[6] / 2, mz = 0.5006 - m[14] / 2, ax = A[0], ay = A[1], az = A[2];
    for (let y = 0; y < H; y++) {
      let dx = O[0] + G[0] * y, dy = O[1] + G[1] * y, dz = O[2] + G[2] * y, s = s0 + sY * y, q = y * W;
      for (let x = 0; x < W; x++, q++, s += sX, dx += ax, dy += ay, dz += az) {
        if (s <= zb[q] || s < 0.0003) continue;
        const w = 1 / s, X0 = ex + dx * w, Y0 = ey + dy * w, e = (X0 - mx) * (X0 - mx) + (Y0 - my) * (Y0 - my); if (e >= d12) continue; let k = 1; if (e > d02) { const v = (Math.sqrt(e) - d0) / (d1 - d0); k = 1 - v * v * (3 - 2 * v); }
        const d = px[q], D0 = d & 255, D1 = (d >> 8) & 255, D2 = (d >> 16) & 255; let r, g, b, a;
        if (!up) { a = 0.3 * op * k; r = sr; g = sg; b = sb; } else {
          const i = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz), u = 170 * i * s, t = u > 1 ? 0.002 : u < 0.12 ? 0.00024 : u * 0.002, xi = Math.floor(X0), yi = Math.floor(Y0), c0 = ((yi & 127) << 8) | ((xi & 127) << 1); let nx, ny;      // waves get smaller with the distance
          if (u < 0.6) { nx = WAVE[c0] * t; ny = WAVE[c0 + 1] * t; } else { const fx = X0 - xi, fy = Y0 - yi, c1 = ((yi & 127) << 8) | (((xi + 1) & 127) << 1), c2 = (((yi + 1) & 127) << 8) | ((xi & 127) << 1), c3 = (((yi + 1) & 127) << 8) | (((xi + 1) & 127) << 1), w3 = fx * fy, w1 = fx - w3, w2 = fy - w3, w0 = 1 - w1 - w2 - w3; nx = (WAVE[c0] * w0 + WAVE[c1] * w1 + WAVE[c2] * w2 + WAVE[c3] * w3) * t; ny = (WAVE[c0 + 1] * w0 + WAVE[c1 + 1] * w1 + WAVE[c2 + 1] * w2 + WAVE[c3 + 1] * w3) * t; }
          const nz = 1 - 0.5 * (nx * nx + ny * ny), nd = -(nx * dx + ny * dy + nz * dz) * i, h = nd > 0 ? 1 - nd : 1, h2 = h * h, f = 0.03 + 0.97 * h2 * h2 * h, rl = (dx * i + 2 * nd * nx) * L0 + (dy * i + 2 * nd * ny) * L1 + (dz * i + 2 * nd * nz) * L2; let v = 1, gl = 0;
          const sx = m0 * X0 + m4 * Y0 + mc, sy = m1 * X0 + m5 * Y0 + md; if (sx >= 0 && sy >= 0 && sx < SW && sy < SH && sz[(sy | 0) * SW + (sx | 0)] > m2 * X0 + m6 * Y0 + mz) v = 0.76; else if (rl > 0.975) gl = Math.pow(rl, 220) * 127;
          const z = f > 0.76 ? 0.8 : f * 1.05, l = v * (1 - z) + z; r = sr * l + hr * z + gl; g = sg * l + hg * z + gl * 0.93; b = sb * l + hb * z + gl * 0.8; a = op * (1 + (1 - op) * f) * k;
        }
        r = D0 + (r - D0) * a; g = D1 + (g - D1) * a; b = D2 + (b - D2) * a; px[q] = 0xff000000 | ((b > 255 ? 255 : b) << 16) | ((g > 255 ? 255 : g) << 8) | (r > 255 ? 255 : r);
      }
    }
  };
  /** feature lines; thinner with the distance */
  const lines = (sc) => {
    const m = J, wet = 0.02 * E.wet, hw = W / 2, hh = H / 2, vw = new Uint8Array(S.length / 16); for (const k of vis) vw[k.id] = 1;
    for (let e = 0; e < nl; e += 2) {
      const id = lo[e * 2]; if (!vw[id]) continue; const s = id * 16, al = S[s + 5], i = e * 3, dx = S[s + 8], dy = S[s + 9], dz = S[s + 10], ax = lp[i] + dx, ay = lp[i + 1] + dy, az = lp[i + 2] + dz, bx = lp[i + 3] + dx, by = lp[i + 4] + dy, bz = lp[i + 5] + dz, wa = m[3] * ax + m[7] * ay + m[11] * az + m[15], wb = m[3] * bx + m[7] * by + m[11] * bz + m[15]; if (wa < NEAR || wb < NEAR) continue;
      let x0 = ((m[0] * ax + m[4] * ay + m[8] * az + m[12]) / wa) * hw + hw, y0 = hh - ((m[1] * ax + m[5] * ay + m[9] * az + m[13]) / wa) * hh, z0 = 1.0012 / wa; const x1 = ((m[0] * bx + m[4] * by + m[8] * bz + m[12]) / wb) * hw + hw, y1 = hh - ((m[1] * bx + m[5] * by + m[9] * bz + m[13]) / wb) * hh;
      if ((x0 < 0 && x1 < 0) || (y0 < 0 && y1 < 0) || (x0 > W && x1 > W) || (y0 > H && y1 > H)) continue;
      const f = E.px / wa / 5, hl = S[s + 6], k0 = (lc[e * 4 + 1] / 255) * (f > 1 ? 1 : f < 0.04 ? 0.04 : f) * (az < 0 ? Math.exp(az * wet) : 1) * sc, len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), M = Math.max(1, ceil(len)); if (M > 9000) continue;
      const vx = (x1 - x0) / M, vy = (y1 - y0) / M, vz = (1.0012 / wb - z0) / M, lim = al > 0.99 ? upTo(S[s + 4]) : -1, a0 = lo[e * 2 + 1], a1 = lo[e * 2 + 3], half = lim < 0 || a0 > lim === a1 > lim ? M : ceil((M * (lim - a0)) / (a1 - a0));     // pixel where the built part ends
      for (let t = 0, end = half, bl = lim >= 0 && a0 <= lim; ; end = M, bl = !bl) {
        let a = k0 * (bl ? 0.62 : Math.min(1, S[s + 11] * 3.2 + 0.1) * Math.min(1, al * 1.1)); if (hl > 1.5) a = Math.min(1, a * 1.6);
        if (a < 0.02) { x0 += vx * (end - t); y0 += vy * (end - t); z0 += vz * (end - t); t = end; } else {
          const C = bl ? T.line.map((v, q) => (v + (T.acc[q] - v) * (hl > 1.5 ? 0.75 : 0)) * 255) : ghostCol(s, 0.8, 0.75), u = Math.round(a * Math.min(1, len) * 256), j = 256 - u, rb = Math.imul((Math.round(C[2]) << 16) | Math.round(C[0]), u) + 0x800080, gg = Math.imul(Math.round(C[1]) << 8, u) + 0x8000;
          for (; t < end; t++, x0 += vx, y0 += vy, z0 += vz) { if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) continue; const q = (y0 | 0) * W + (x0 | 0); if (z0 < zb[q]) continue; const d = px[q]; px[q] = 0xff000000 | (((Math.imul(d & 0xff00ff, j) + rb) >>> 8) & 0xff00ff) | (((Math.imul(d & 0xff00, j) + gg) >>> 8) & 0xff00); }
        }
        if (end >= M) break;
      }
    }
  };
  /** outline of the selection, also where something stands in front of it; u = width of a screen pixel in this picture. e = columns beside the strip, so that it continues in the next one */
  const outline = (u) => {
    const e = Math.ceil(4 * u) + 2, w = W + 2 * e, h = H, wp = W, m = J.slice(); for (let i = 0; i < 16; i += 4) m[i] *= W / w; const L = inView(m).filter((k) => S[k.id * 16 + 6] > 0.5); if (!L.length) return;
    if (!mk || mk.length !== w * h) { mk = new F32(w * h); od = new Uint8Array(w * h); } else mk.fill(0); const d = od; let xa = w, ya = h, xb = 0, yb = 0; target(w, h, mk, null);
    for (const k of L) { const s = k.id * 16; put(k, m, S[s + 8], S[s + 9], S[s + 10]); fill(k, MANY, m, S[s + 8], S[s + 9], S[s + 10], 1, shut[k.id]); for (let v = k.v0; v < k.v1; v++) if (Z[v] > 0) { const x = X[v], y = Y[v]; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; } }
    W = wp; xa = Math.max(1, Math.floor(xa) - e); ya = Math.max(1, Math.floor(ya) - e); xb = Math.min(w - 2, ceil(xb) + e); yb = Math.min(h - 2, ceil(yb) + e); if (xa >= xb || ya >= yb) return;
    for (let y = ya - 1; y <= yb + 1; y++) d.fill(255, y * w + xa - 1, y * w + xb + 2);                                                    // distance to the edge in thirds of a pixel
    for (let y = ya; y <= yb; y++) for (let x = xa, q = y * w + xa; x <= xb; x++, q++) { const i = mk[q] > 0; if (i !== mk[q - 1] > 0 || i !== mk[q + 1] > 0 || i !== mk[q - w] > 0 || i !== mk[q + w] > 0) { d[q] = 1; continue; } let t = Math.min(d[q - 1], d[q - w]) + 3; const v = Math.min(d[q - w - 1], d[q - w + 1]) + 4; if (v < t) t = v; if (t < d[q]) d[q] = t; }
    const a1 = 3.4 * u, a2 = 5.5 * u, a3 = 12 * u, C = T.acc.map((v) => v * 255);
    for (let y = yb; y >= ya; y--) for (let x = xb, q = y * w + xb; x >= xa; x--, q--) {
      let t = Math.min(d[q + 1], d[q + w]) + 3; const v = Math.min(d[q + w + 1], d[q + w - 1]) + 4; if (v < t) t = v; if (t < d[q]) d[q] = t; else t = d[q]; if (t >= a3 || x < e || x >= e + wp) continue;
      const a = mk[q] > 0 ? (t < a1 ? 0.45 * (1 - t / a1) : 0) : t < a1 ? 1 : t < a2 ? 1 - (0.85 * (t - a1)) / (a2 - a1) : 0.15 * (1 - (t - a2) / (a3 - a2)); if (a <= 0) continue;
      const o = y * wp + x - e, k = px[o], r = k & 255, g = (k >> 8) & 255, b = (k >> 16) & 255; px[o] = 0xff000000 | ((b + (C[2] - b) * a) << 16) | ((g + (C[1] - g) * a) << 8) | (r + (C[0] - r) * a);
    }
  };

  /* ---------------- picture ---------------- */
  const back = (w, x0) => {
    const k = [W, H, w, x0, T.bg0, T.bg1].join(); if (k === bgK) return; bgK = k; bg = new Uint32Array(W * H); const [r0, g0, b0] = T.bg0, [r1, g1, b1] = T.bg1; let r = 1;
    for (let y = 0, q = 0; y < H; y++) { const v = ((H - y - 0.5) / H - 0.58) * 0.9; for (let x = 0; x < W; x++, q++) { const u = (x + x0 + 0.5) / w - 0.5; let t = (Math.sqrt(u * u + v * v) - 0.05) / 0.75; t = t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t); r = (Math.imul(r, 1103515245) + 12345) | 0; const z = (r >>> 16) / 50400 + 0.1; bg[q] = 0xff000000 | (((b0 + (b1 - b0) * t) * 254 + z) << 16) | (((g0 + (g1 - g0) * t) * 254 + z) << 8) | ((r0 + (r1 - r0) * t) * 254 + z); } }
  };
  /** columns x0 to x1 of a picture of w x h; u = picture pixels per screen pixel. no = 0: single picture, 1, 2, …: picture of a series with a shift of a
      part of a pixel each, the result is the average so far, which makes edges smooth */
  let avg = null;
  B.paint = (w, h, x0, x1, u, no) => {
    const t0 = performance.now(), s = x1 - x0, jx = no > 1 ? ((no * 0.7549 + 0.745) % 1) - 0.5 : 0, jy = no > 1 ? ((no * 0.5698 + 0.93) % 1) - 0.5 : 0; T = E.th; [ex, ey, ez] = E.eye; F++; acc = T.acc.map((v) => Math.pow(v, 2.2));
    if (s !== w0 || h !== h0) { w0 = s; h0 = h; zb = new F32(s * h); tb = new Int32Array(s * h); img = new ImageData(s, h); px = new Uint32Array(img.data.buffer); } else { zb.fill(0); tb.fill(0); }
    W = s; H = h; back(w, x0); J = E.vp.slice(); for (let i = 0; i < 16; i += 4) { J[i] = (J[i] * w + (w - s - 2 * (x0 - jx)) * J[i + 3]) / s; J[i + 1] += ((2 * jy) / h) * J[i + 3]; }
    target(W, H, zb, tb); vis = inView(J); for (const k of vis) { const s = k.id * 16, f = S[s + 4]; put(k, J, S[s + 8], S[s + 9], S[s + 10]); if (S[s + 5] > 0.99 && f > 0) fill(k, upTo(f), J, S[s + 8], S[s + 9], S[s + 10], 0, f >= 0.9999 && shut[k.id]); }
    const G = rays(), j0 = jy * 1.6, j1 = jx * 1.6; surface(G, j0, j1, no > 0); s0 = -G[0][2] / ez; sX = -G[1][2] / ez; sY = -G[2][2] / ez;
    glass(1); if (E.sea >= 0.01) seaPass(G, j0, j1); glass(2); lines(Math.min(1, u)); outline(u);
    if (no) { const d = img.data, n = W * H * 3; if (!avg || avg.length !== n) avg = new Uint16Array(n); else if (no === 1) avg.fill(0); for (let i = 0, s = 0; s < n; i += 4, s += 3) { d[i] = (avg[s] += d[i]) / no; d[i + 1] = (avg[s + 1] += d[i + 1]) / no; d[i + 2] = (avg[s + 2] += d[i + 2]) / no; } }
    B.ms = performance.now() - t0; return img;
  };
  /** object under a point: small picture of 9 x 9 cells around it, the cell nearest to the point wins; x, y, r and the size of the view in screen pixels */
  const pz = new F32(81), pn = new Int32Array(81);
  B.pick = (x, y, r, w, h) => {
    const s = 2 * r, a = w / s, b = h / s, cx = (x / w) * 2 - 1, cy = 1 - (y / h) * 2, m = mat(new F32([a, 0, 0, 0, 0, b, 0, 0, 0, 0, 1, 0, -cx * a, -cy * b, 0, 1]), E.vp); pz.fill(0); pn.fill(0); target(9, 9, pz, pn);
    for (const k of inView(m)) { const q = k.id * 16; if (S[q + 5] < 0.06 || (S[q + 4] < 0.001 && S[q + 11] < 0.02)) continue; put(k, m, S[q + 8], S[q + 9], S[q + 10]); fill(k, MANY, m, S[q + 8], S[q + 9], S[q + 10], k.id + 1); }
    let best = null, bd = 1e9; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const q = j * 9 + i, d = (i - 4) * (i - 4) + (j - 4) * (j - 4); if (pn[q] && d < bd) { bd = d; best = { id: pn[q] - 1, d: 1 / pz[q] }; } } return best;
  };
  return B;
}
