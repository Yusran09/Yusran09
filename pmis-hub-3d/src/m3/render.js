/* Draws the scene on the processor. No graphics card, driver or WebGL is involved, so the model appears in every browser
   and nothing can be lost while it is on screen. One picture:
   1. depth and triangle number of every pixel, 2. colour of the visible surface: its material, the sun with its shadow, the light of
   the sky as far as the place can see the sky, what it mirrors, 3. transparent parts, thin lines, outline of the selection.
   While something moves, the soft shading of the corners stands in for the light of the sky; when the picture stands still, it is looked up
   in depth pictures from 32 directions, some per pixel and picture, and the average of the pictures is what one sees.
   The function uses nothing from outside, because its text also runs in the helpers of engine.js, each drawing a strip of the picture.
   The whole vessel is always there in light form. The area somebody looks at is drawn in full detail: its parts come as a second set (B.slot)
   that takes the place of the light one, with sharper depth pictures and its own corner shading. A small third set (B.extra) stands in
   the scene without being part of the drawing: the walking person, parts that are marked.
   E.look: 2 = real materials and light, 1 = plain colours with drawn edges, 0 = drawing, white with edges. */
/** chunks = function of split.js. mesh.shut[object] = 1: closed part, its far side is never seen. S = state per object (16 numbers, see engine.js). E = camera, light, section box and theme */
export function renderer(E, mesh, S, mat, inv, chunks) {
  const F32 = Float32Array, ceil = Math.ceil, MANY = 65535, CUT = 32 * 3;             // CUT: material of section faces
  let NEAR = 0.5, CL = null, GR = 0, SOL = false, pic = 0, deep = false;   // nearest distance, section box, way to draw gratings (SOL: closed), number of the picture in its series
  /** closed part: only its front is drawn. Bit 4 of the class marks a sheet inside a closed part */
  const one = (k) => shut[k.id] && !(k.f & 16);
  const upTo = (f) => (f >= 0.9999 ? MANY : f <= 0 ? -1 : MANY * (f + 0.0002));             // build order that is reached at a progress
  /** light curve like film, linear light -> screen value: soft in the bright parts, clear in the shade. Its other direction is in theme.js (tinted) */
  const TONE = new Uint8Array(16385); for (let i = 0; i < 16385; i++) { const x = (i / 4096) * 0.72, v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14); const c = Math.pow(v > 1 ? 1 : v, 0.4545); TONE[i] = (c + (c * c * (3 - 2 * c) - c) * 0.22) * 255 + 0.5; }

  let { p, n, c, o, ix, nv, ni, lp, lc, lo, nl, shut } = mesh, o0 = mesh.o0, o1 = mesh.o1;
  const split = (q) => { if (q.L) return; q.o0 = new Uint16Array(q.ni / 3); q.o1 = new Uint16Array(q.ni / 3); q.L = chunks(q, 0, q.ni); }; split(mesh); o0 = mesh.o0; o1 = mesh.o1;
  /** ob = surface of every triangle number of a picture: its object and the side it faces (six ways), 0 = nothing; cn = its chunk (k.no); seen = picture that showed a chunk last */
  let ob = new Uint16Array(ni / 3 + 1), cn = new Uint16Array(ni / 3 + 1); const seen = new Uint32Array(65536), owner = (L, no) => { for (const k of L) { k.no = no++ & 65535; cn.fill(k.no, k.a / 3 + 1, k.e / 3 + 1); } for (const k of L) for (let a = k.a, t = a / 3 + 1, i = k.id * 8; a < k.e; a += 3, t++) { const v = ix[a] * 4, w = ix[a + 1] * 4, x = n[v] + n[w], y = n[v + 1] + n[w + 1], z = n[v + 2] + n[w + 2], X = x < 0 ? -x : x, Y = y < 0 ? -y : y, Z = z < 0 ? -z : z; ob[t] = i + (X > Y ? (X > Z ? (x < 0 ? 1 : 2) : z < 0 ? 5 : 6) : Y > Z ? (y < 0 ? 3 : 4) : z < 0 ? 5 : 6); } };
  const L0 = mesh.L, nv0 = nv, ni0 = ni, nl0 = nl; let ALL = L0, L1 = [], L2 = [], BASE = L0, V1 = nv, I1 = ni, XQ = null;            // chunks of the vessel, of the area in full detail, of the third set; BASE: the first two; V1, I1: where the third one begins
  let X = new F32(nv), Y = new F32(nv), Z = new F32(nv), ao = new F32(nv).fill(0.8); const B = { ao };
  owner(L0, 0); let F = 0, T, J, ex = 0, ey = 0, ez = 0, acc = [0, 0, 0], vis = [];
  /** put the parts of an area in full detail in the place of its light parts. q = mesh with own object numbers from q.n0 on, q.hide = objects it replaces; no q = back to the light vessel */
  const fit = (a, m) => { if (a.length >= m) return a; const b = new a.constructor(Math.ceil(m * 1.15)); b.set(a); return b; };
  B.slot = (q) => {
    if (!q) { BASE = L0; L1 = []; nl = nl0; V1 = nv0; I1 = ni0; B.extra(XQ); return; }
    const V = nv0 + q.nv, I = ni0 + q.ni, G = nl0 + q.nl;
    p = fit(p, V * 3); n = fit(n, V * 4); c = fit(c, V * 4); o = fit(o, V * 2); ix = fit(ix, I); o0 = fit(o0, I / 3); o1 = fit(o1, I / 3); lp = fit(lp, G * 3); lo = fit(lo, G * 2); lc = fit(lc, G * 4); shut = fit(shut, q.n0 + q.shut.length); ao = B.ao = fit(ao, V);
    if (X.length < V) { const m = Math.ceil(V * 1.15); X = new F32(m); Y = new F32(m); Z = new F32(m); }
    nv = X.length; p.set(q.p, nv0 * 3); n.set(q.n, nv0 * 4); c.set(q.c, nv0 * 4); o.set(q.o, nv0 * 2); shut.set(q.shut, q.n0); ao.fill(0.8, nv0); for (let i = nv0 * 2; i < V * 2; i += 2) o[i] += q.n0; lp.set(q.lp, nl0 * 3); lo.set(q.lo, nl0 * 2); lc.set(q.lc, nl0 * 4); for (let i = nl0 * 2; i < G * 2; i += 2) lo[i] += q.n0; nl = G;
    split(q); for (let i = 0; i < q.ni; i++) ix[ni0 + i] = q.ix[i] + nv0; o0.set(q.o0, ni0 / 3); o1.set(q.o1, ni0 / 3); L1 = q.L.map((k) => ({ ...k, id: k.id + q.n0, a: k.a + ni0, e: k.e + ni0, v0: k.v0 + nv0, v1: k.v1 + nv0 }));
    const off = new Set(q.hide); BASE = L0.filter((k) => !off.has(k.id)).concat(L1); ob = fit(ob, I / 3 + 1); cn = fit(cn, I / 3 + 1); owner(L1, L0.length); V1 = V; I1 = I; B.extra(XQ);
  };
  /** the third set: q = corners, triangles and object numbers as they are in the states; null = nothing. The lights do not see it and it cannot be picked */
  B.extra = (q) => {
    XQ = q || null; L2 = []; if (q) {
      const V = V1 + q.nv, I = I1 + q.ni; p = fit(p, V * 3); n = fit(n, V * 4); c = fit(c, V * 4); o = fit(o, V * 2); ix = fit(ix, I); o0 = fit(o0, I / 3); o1 = fit(o1, I / 3); ao = B.ao = fit(ao, V); if (X.length < V) { const m = Math.ceil(V * 1.15); X = new F32(m); Y = new F32(m); Z = new F32(m); nv = m; }
      p.set(q.p, V1 * 3); n.set(q.n, V1 * 4); c.set(q.c, V1 * 4); o.set(q.o, V1 * 2); ao.fill(0.86, V1, V); for (let i = 0; i < q.ni; i++) ix[I1 + i] = q.ix[i] + V1; L2 = chunks({ p, n, c, o, ix, o0, o1 }, I1, I); for (const k of L2) k.ex = 1; ob = fit(ob, I / 3 + 1); cn = fit(cn, I / 3 + 1); owner(L2, L0.length + L1.length);
    } ALL = L2.length ? BASE.concat(L2) : BASE;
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
  /** what stands behind others is not drawn: tz = farthest place in each tile of 16 x 16 pixels of what is there so far. A chunk whose nearest point lies behind that in all of its tiles cannot be seen */
  let tz = null, tw = 0; const tiles = () => { tw = (W + 15) >> 4; const h = (H + 15) >> 4; if (!tz || tz.length !== tw * h) tz = new F32(tw * h); tz.fill(9); for (let y = 0, q = 0; y < H; y++) { const r = (y >> 4) * tw; for (let x = 0; x < W; q++, x++) { const i = r + (x >> 4); if (D[q] < tz[i]) tz[i] = D[q]; } } };
  const behind = (k, m, dx, dy, dz) => {
    const x = k.x + dx, y = k.y + dy, z = k.z + dz, r = k.r, A = Math.abs, w = m[3] * x + m[7] * y + m[11] * z + m[15], ew = r * (A(m[3]) + A(m[7]) + A(m[11])), w0 = w - ew, w1 = w + ew; if (w0 < NEAR) return false;
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12], hx = r * (A(m[0]) + A(m[4]) + A(m[8])), cy = m[1] * x + m[5] * y + m[9] * z + m[13], hy = r * (A(m[1]) + A(m[5]) + A(m[9])), lo = (v) => v / (v < 0 ? w0 : w1), hi = (v) => v / (v < 0 ? w1 : w0);
    const a = (((lo(cx - hx) + 1) * W) / 2 - 1) >> 4, b = (((hi(cx + hx) + 1) * W) / 2 + 1) >> 4, c = (((1 - hi(cy + hy)) * H) / 2 - 1) >> 4, d = (((1 - lo(cy - hy)) * H) / 2 + 1) >> 4, th = tz.length / tw, i1 = b < tw ? b : tw - 1, j1 = d < th ? d : th - 1, n = 1 / w0; for (let j = c > 0 ? c : 0; j <= j1; j++) for (let i = a > 0 ? a : 0; i <= i1; i++) if (tz[j * tw + i] <= n) return false; return true;
  };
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
    return (flat ? BASE : ALL).filter((k) => {
      const s = k.id * 16, x = k.x + S[s + 8], y = k.y + S[s + 9], z = k.z + S[s + 10], r = k.r; if (S[s + 5] < 0.004 || Q.some((q) => q[0] * x + q[1] * y + q[2] * z + q[3] < -r)) return false;
      if (px && k.d < 9 && k.d * px < (flat ? 1 : Math.max(NEAR, m[3] * x + m[7] * y + m[11] * z + m[15] - r))) return false;
      if (C) { if (x + r < C[0] || x - r > C[3] || y + r < C[1] || y - r > C[4] || z + r < C[2] || z - r > C[5]) return false; k.m = (x - r < C[0] ? 1 : 0) | (y - r < C[1] ? 2 : 0) | (z - r < C[2] ? 4 : 0) | (x + r > C[3] ? 8 : 0) | (y + r > C[4] ? 16 : 0) | (z + r > C[5] ? 32 : 0); }
      return true;
    });
  };

  /* ---------------- light ---------------- */
  /** cloudy noise that repeats after 256 steps (0 to 1), read with a soft mix of four values */
  const TX = new F32(65536);
  {
    let s = 20260; const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff; }, R = Float32Array.from({ length: 65536 }, rnd);
    for (const [c, a] of [[8, 0.36], [16, 0.26], [32, 0.17], [64, 0.12], [128, 0.09]]) { const st = 256 / c; for (let y = 0, i = 0; y < 256; y++) { const v = y / st, b = v | 0, fy = v - b, gy = fy * fy * (3 - 2 * fy), b1 = ((b + 1) % c) * 256 + c, b0 = b * 256 + c; for (let x = 0; x < 256; x++, i++) { const u = x / st, k = u | 0, fx = u - k, gx = fx * fx * (3 - 2 * fx), k1 = (k + 1) % c, p = R[b0 + k], q = R[b0 + k1], r = R[b1 + k], t = R[b1 + k1]; TX[i] += a * (p + (q - p) * gx + (r - p) * gy + (p - q - r + t) * gx * gy); } } }
    let lo = 9, hi = -9; for (let i = 0; i < 65536; i++) { if (TX[i] < lo) lo = TX[i]; if (TX[i] > hi) hi = TX[i]; } for (let i = 0; i < 65536; i++) TX[i] = (TX[i] - lo) / (hi - lo);
  }
  B.grain = TX; const tex = (M, u, v) => { const a = Math.floor(u), b = Math.floor(v), x = u - a, y = v - b, i = a & 255, j = (a + 1) & 255, k = (b & 255) << 8, l = ((b + 1) & 255) << 8, p = M[k | i], q = M[k | j], r = M[l | i]; return p + (q - p) * x + (r - p) * y + (p - q - r + M[l | j]) * x * y; };
  /** share of a pixel of width f that is covered by lines of width b, one every s metres */
  const row = (v, s, b, f) => { if (f > s * 0.7) return b / s; const t = v / s, d = Math.abs(t - Math.round(t)) * s, a = (b + f) / 2 - d; return a <= 0 ? 0 : a >= f ? 1 : (a >= b ? b : a) / f; };

  /** what the lights see: depth pictures of the built parts, of the vessel and, finer, of the area in full detail. suns = the sun from some places of its disc (soft edges of the shadows),
      sky = directions all around: 24 of the sky, 8 of the light that comes back from below. Until the sky is ready, the soft shading of the corners (ao) stands in for it */
  let suns = [], sky = [], tmp = null; const SKN = 32;
  const sunPic = (m, w, h, z) => { target(w, h, z, null); for (const k of inView(m, (w * Math.hypot(m[0], m[4], m[8])) / 2.4, 1)) { const s = k.id * 16, f = S[s + 4]; if (S[s + 5] < 0.99 || f <= 0) continue; put(k, m, S[s + 8], S[s + 9], S[s + 10], 1); fill(k, upTo(f), m, S[s + 8], S[s + 9], S[s + 10], 1, f >= 0.9999 && one(k), 1); } };
  const lamp = (old, m, w, h, m2, w2, h2) => {
    const draw = (m, w, h, z) => { const n = w * h; if (!tmp || tmp.length < n) tmp = new F32(n); else tmp.fill(0, 0, n); sunPic(m, w, h, tmp); if (!z || z.length !== n) z = new Uint16Array(n); for (let i = 0; i < n; i++) z[i] = tmp[i] * 65535; return z; }, at = (m, w, h) => { const a = w / 2, b = -h / 2, q = 65535 / 2; return [m[0] * a, m[4] * a, m[8] * a, m[12] * a + a, m[1] * b, m[5] * b, m[9] * b, m[13] * b - b, -m[2] * q, -m[6] * q, -m[10] * q, (1 - m[14]) * q]; }, l = Math.hypot(m[2], m[6], m[10]);
    const L = { m: at(m, w || 1, h || 1), w, h, z: w ? draw(m, w, h, old && old.z) : null, d: [-m[2] / l, -m[6] / l, -m[10] / l], n: null, z2: null, w2: 0, h2: 0 }; if (m2) { L.n = at(m2, w2, h2); L.w2 = w2; L.h2 = h2; L.z2 = draw(m2, w2, h2, old && old.z2); } return L;
  };
  /** kind 0: the sun, i = place on its disc; kind 1: the sky, i = direction. The first sun makes the others out of date */
  B.light = (kind, i, a) => { CL = E.clip || null; if (kind) sky[i] = lamp(sky[i], ...a); else { if (!i) { suns.length = Math.min(suns.length, 1); sky.ok = false; } suns[i] = lamp(suns[i], ...a); } return kind ? sky[i] : suns[i]; };
  B.give = (kind, i, L) => { if (kind) sky[i] = L; else suns[i] = L; }; B.ready = () => { sky.ok = true; };
  B.shadow = (...a) => { B.light(0, 0, a); };
  /** soft shading of corners: how much of the sky a corner sees, measured on the complete model from one direction after the other. area = 1: only for the parts in full detail, seen from closer */
  let bz = null, sum = null; const last = mesh.n1 == null ? 1e9 : mesh.n1, near = () => L0.filter((k) => k.id < last && Math.abs(k.x) < 200 + k.r && Math.abs(k.y) < 70 + k.r);          // objects from n1 on are the yard: it is not there most of the time
  B.shade = (m, d, w, area) => {
    const s = 640, N = area ? L1 : near(), v0 = area ? nv0 : 0; if (!sum) sum = new F32((area ? X.length - nv0 : nv0) * 2); if (!bz) bz = new F32(s * s); CL = null;
    bz.fill(0); target(s, s, bz, null); for (const k of area ? inView(m, (s * Math.hypot(m[0], m[4], m[8])) / 2, 1) : N) { put(k, m, 0, 0, 0, 1); fill(k, MANY, m, 0, 0, 0, 1, one(k), 1); }
    if (area) for (const k of N) put(k, m, 0, 0, 0, 1);
    const f = (area ? 0.1 : 0.3) / 127, far = area ? 0.0003 : 0.001, a0 = m[0] * f * s / 2, a4 = m[4] * f * s / 2, a8 = m[8] * f * s / 2, b1 = -m[1] * f * s / 2, b5 = -m[5] * f * s / 2, b9 = -m[9] * f * s / 2, c2 = -m[2] * f / 2, c6 = -m[6] * f / 2, c10 = -m[10] * f / 2, dx = d[0] / 127, dy = d[1] / 127, dz = d[2] / 127;
    for (const k of N) for (let v = k.v0; v < k.v1; v++) {
      const x = n[v * 4], y = n[v * 4 + 1], z = n[v * 4 + 2], g = x * dx + y * dy + z * dz; if (g <= 0) continue; const sx = X[v] + x * a0 + y * a4 + z * a8, sy = Y[v] + x * b1 + y * b5 + z * b9, q = (v - v0) * 2, i = g * w; sum[q + 1] += i;
      if (!(sx >= 0 && sy >= 0 && sx < s && sy < s) || bz[(sy | 0) * s + (sx | 0)] <= Z[v] + x * c2 + y * c6 + z * c10 + far) sum[q] += i;
    }
  };
  /** sums of the directions done so far; add = sums of a helper */
  B.shadeSum = (add, area) => { if (!sum) sum = new F32((area ? X.length - nv0 : nv0) * 2); if (add) for (let i = 0; i < add.length; i++) sum[i] += add[i]; return sum; };
  B.shadeEnd = (area) => { const v0 = area ? nv0 : 0; ao.fill(1, v0, area ? ao.length : nv0); for (const k of area ? L1 : near()) for (let v = k.v0; v < k.v1; v++) { const q = (v - v0) * 2; ao[v] = sum[q + 1] > 0 ? sum[q] / sum[q + 1] : 0.8; } bz = sum = null; };
  B.shadeNew = () => { sum = null; };

  /* ---------------- 1. what is visible, 2. its colour ---------------- */
  let w0 = 0, h0 = 0, zb = null, tb = null, px = null, img = null, mk = null, od = null;
  /** direction of the view ray per pixel, for a distance of 1 along the view axis: first pixel, step to the right, step down */
  const rays = () => {
    const I = inv(J), f = (a, b) => { const x = (a / W) * 2 - 1, y = 1 - (b / H) * 2, w = I[3] * x + I[7] * y + I[15], P = [0, 1, 2].map((i) => (I[i] * x + I[i + 4] * y + I[i + 12]) / w), d = J[3] * P[0] + J[7] * P[1] + J[11] * P[2] + J[15]; return [(P[0] - ex) / d, (P[1] - ey) / d, (P[2] - ez) / d]; };
    const O = f(0.5, 0.5), A = f(W - 0.5, 0.5), G = f(0.5, H - 0.5); return [O, A.map((q, i) => (q - O[i]) / (W - 1 || 1)), G.map((q, i) => (q - O[i]) / (H - 1 || 1))];
  };
  /** the sky seen in a direction, as a smooth table by height for reflections: 4 steps of roughness, 256 heights from straight down to straight up */
  let EV = null, evT = null;
  const envs = () => {
    const [zn, hz, lo] = [T.zenith, T.horizon, T.below], N = 256; if (!EV) EV = new F32(4 * N * 3); evT = T;
    const at = (e, i) => { if (e < -0.02) return lo[i] * (0.8 + 0.5 * (1 + e)); if (e < 0.02) { const k = (e + 0.02) / 0.04; return lo[i] * 1.29 * (1 - k) + hz[i] * k; } const k = Math.pow(e, 0.55); return hz[i] + (zn[i] - hz[i]) * k; };
    for (let r = 0; r < 4; r++) { const w = [0.012, 0.09, 0.24, 0.5][r]; for (let j = 0; j < N; j++) for (let i = 0; i < 3; i++) { let s = 0, n = 0; for (let q = -6; q <= 6; q++) { const e = ((j + 0.5) / N) * 2 - 1 + (q / 6) * w * 1.6, g = Math.exp((-q * q) / 9); s += at(e < -1 ? -2 - e : e > 1 ? 2 - e : e, i) * g; n += g; } EV[(r * N + j) * 3 + i] = s / n; } }
  };
  const tone = (r, g, b) => 0xff000000 | (TONE[b > 4 ? 16384 : (b * 4096) | 0] << 16) | (TONE[g > 4 ? 16384 : (g * 4096) | 0] << 8) | TONE[r > 4 ? 16384 : (r * 4096) | 0];
  /** background: from T.bg at the top to T.bg2 at the bottom with a soft light behind the model (T.spot), without steps (4 x 4 pattern between two neighbouring values). wd, xo = width of the whole picture and first column of this strip */
  const MIX = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]; let wd = 1, BG = null, bgk = '';
  const ground = (xo) => {
    const key = [W, H, wd, xo, T.id, T.spot, T.bg, T.bg2].join(); if (key === bgk) return BG; bgk = key; BG = new Uint32Array(W * H); const ex = Float32Array.from({ length: W }, (_, x) => { const q = ((x + xo + 0.5) / wd - 0.5) * 1.05; return Math.exp(-q * q * 5); });
    for (let y = 0, q = 0; y < H; y++) { const f = (y + 0.5) / H, e = (0.54 - f) * 1.25, ey = Math.exp(-e * e * 5) * T.spot * 255, [r, g, b] = [0, 1, 2].map((j) => (T.bg[j] + (T.bg2[j] - T.bg[j]) * f - T.spot * 0.35) * 255); for (let x = 0; x < W; x++, q++) { const s = ex[x] * ey + (MIX[((y & 3) << 2) | ((x + xo) & 3)] + 0.5) / 16, u = r + s, v = g + s, w = b + s; BG[q] = 0xff000000 | ((w > 255 ? 255 : w) << 16) | ((v > 255 ? 255 : v) << 8) | (u > 255 ? 255 : u); } } return BG;
  };
  /** the corners of the picture a little darker (T.vig) */
  let VG = null, vgk = '';
  const corners = (xo) => {
    if (!T.vig || (E.look != null && E.look < 2)) return; const key = [W, H, wd, xo, T.vig].join(); if (key !== vgk) { vgk = key; VG = new Uint16Array(W * H); for (let y = 0, q = 0; y < H; y++) { const b = (y + 0.5) / H - 0.5; for (let x = 0; x < W; x++, q++) { const a = (x + xo + 0.5) / wd - 0.5, t = Math.min(1, Math.max(0, ((a * a + b * b) * 1.15 - 0.1) / 0.5)); VG[q] = 256 - 256 * T.vig * t * t * (3 - 2 * t); } } }
    for (let q = 0, n = W * H; q < n; q++) { const k = VG[q]; if (k > 255) continue; const d = px[q]; px[q] = 0xff000000 | (((Math.imul(d & 0xff00ff, k) >>> 8) & 0xff00ff) | ((Math.imul(d & 0xff00, k) >>> 8) & 0xff00)); }
  };
  /** colour of the visible surfaces, pixel by pixel; in a picture that moves the neighbours on one surface (blocks of E.block pixels) get one colour, so that outlines stay as sharp as in the picture that stands still. real = with the grain of the materials (E.look 2), fine = picture that stands still: light of the sky from the depth pictures */
  const SD = new F32(SKN * 32), JT = new F32(8192);        // per direction of the sky: direction, colour, place in its two pictures; noise per pixel
  const surface = ([O, A, G], xo, fine) => {
    const block = E.block || 2;
    const L = E.sun, lx = L[0], ly = L[1], lz = L[2], su = T.sun, sk = T.sky, gd = T.gnd, fl = T.fill, P0 = T.pal, M0 = T.mat, lk = E.look == null ? 2 : E.look, real = lk > 1, gr = real && fine, lp = E.lamp || 0, maps = deep && sky.ok, LS = suns[deep ? (pic - 1) % suns.length : 0], cf = [0, 1, 2].map((i) => P0[CUT + i] * (sk[i] * 0.75 + su[i] * 0.35));
    const ax = A[0], ay = A[1], az = A[2], BK = ground(xo), film = real, RD = E.rim || [0, 0, 1], rk = film ? T.rimK : 0, RC = T.rim, GC = T.glow, gk = film ? T.glowK : 0, hz = film ? T.haze : 0, h0 = E.dist * 0.9, h1 = 1 / (h0 * 1.3 + 90), HC = [0, 1, 2].map((i) => (T.bg2[i] * 0.6 + T.bg[i] * 0.4) * 255);
    if (evT !== T) envs(); if (maps) for (let i = 0; i < SKN; i++) { const D = sky[i].d, up = i < 24, w = 8 * (up ? 2 / 24 : 2 / 8), g = up ? 0.86 + 0.28 * (D[0] * lx + D[1] * ly) : 1, C = up ? sk : gd; const K = sky[i], e = i * 32; SD.set(D, e); for (let j = 0; j < 3; j++) SD[e + 3 + j] = C[j] * w * g; SD.set(K.m, e + 6); if (K.n) SD.set(K.n, e + 18); }
    if (maps) for (let i = 0, y = 0; y < 64; y++) for (let x = 0; x < 64; x++, i += 2) { JT[i] = ((x * 0.7548777 + y * 0.5698403 + pic * 0.618034) % 1) - 0.5; JT[i + 1] = ((x * 0.5698403 + y * 0.7548777 + pic * 0.381966) % 1) - 0.5; }
    const Z1 = [], Z2 = [], two = maps && !!sky[0].n, WH = new Int32Array(SKN * 4); if (maps) for (let i = 0; i < SKN; i++) { const K = sky[i]; Z1.push(K.z); Z2.push(K.z2); WH[i * 4] = K.w; WH[i * 4 + 1] = K.h; WH[i * 4 + 2] = K.w2; WH[i * 4 + 3] = K.h2; }
    const ft = E.foot || null, s2 = LS.n, sm = LS.m, sz = LS.z, SW = LS.w, SH = LS.h, sz2 = LS.z2, SW2 = LS.w2, SH2 = LS.h2;
    for (let y = 0, q = 0; y < H; y++) {
      const rx = O[0] + G[0] * y, ry = O[1] + G[1] * y, rz = O[2] + G[2] * y, yc = y + 0.5;
      let now = -1, e1 = 0, f1 = 0, e2 = 0, f2 = 0, a0 = 0, a1 = 0, a2 = 0, n0 = 0, n1 = 0, n2 = 0, n3 = 0, n4 = 0, n5 = 0, n6 = 0, n7 = 0, n8 = 0, flat = true, cr = 0, cg = 0, cb = 0, ro = 0, me = 0, pt = 0, dt = 0, mu = 1, ad = 0, ox = 0, oy = 0, oz = 0, face = false, self = false;
      const ye = fine ? 0 : Math.min(H, y - (y % block) + block);
      for (let x = 0; x < W; x++, q++) {
        if (!fine && px[q]) continue; const t = tb[q], dx = rx + x * ax, dy = ry + x * ay, dz = rz + x * az; if (!t) { px[q] = BK[q]; continue; }
        if (t !== now) {                                     // next triangle: its corners and its material
          now = t; seen[cn[t]] = F; const g = t * 3 - 3, i = ix[g], j = ix[g + 1], k = ix[g + 2], x0 = X[i], y0 = Y[i], x1 = X[j] - x0, y1 = Y[j] - y0, x2 = X[k] - x0, y2 = Y[k] - y0, cut = Z[i] < 0 || Z[j] < 0 || Z[k] < 0, ar = cut ? 0 : x1 * y2 - x2 * y1, bk = ar > 0, s = bk ? -1 / 127 : 1 / 127, i4 = i * 4, j4 = j * 4, k4 = k * 4;
          if (!ar) e1 = f1 = e2 = f2 = 0; else { const r = Z[j] / ar, s = Z[k] / ar; f1 = y2 * r; e1 = ((0.5 - x0) * y2 - x2 * (yc - y0)) * r; f2 = -y1 * s; e2 = (x1 * (yc - y0) - (0.5 - x0) * y1) * s; }
          n0 = n[i4] * s; n1 = n[i4 + 1] * s; n2 = n[i4 + 2] * s; n3 = n[j4] * s - n0; n4 = n[j4 + 1] * s - n1; n5 = n[j4 + 2] * s - n2; n6 = n[k4] * s - n0; n7 = n[k4 + 1] * s - n1; n8 = n[k4 + 2] * s - n2; flat = !(n3 || n4 || n5 || n6 || n7 || n8); if (flat) { const l = 1 / Math.sqrt(n0 * n0 + n1 * n1 + n2 * n2); n0 *= l; n1 *= l; n2 *= l; }
          a0 = ao[i]; a1 = ao[j] - a0; a2 = ao[k] - a0; const o1 = o[i * 2] * 16, m = bk && c[i4] < 3 ? 25 : c[i4], sh = c[i4 + 1] / 255, ts = S[o1 + 3], hl = S[o1 + 6]; cr = P0[m * 3] * sh; cg = P0[m * 3 + 1] * sh; cb = P0[m * 3 + 2] * sh; ro = M0[m * 4]; me = M0[m * 4 + 1]; pt = M0[m * 4 + 2]; dt = M0[m * 4 + 3]; if (!lk) { cr = cg = cb = 0.82 * sh; me = 0; ro = 0.8; }
          if (ts > 0) { const f = (0.62 + 0.62 * Math.sqrt(0.3 * cr + 0.55 * cg + 0.15 * cb)) * ts, u = 1 - ts; cr = cr * u + S[o1] * f; cg = cg * u + S[o1 + 1] * f; cb = cb * u + S[o1 + 2] * f; me *= u; if (ts > 0.5) { pt = 0; dt = 0; ro = 0.6; } }
          mu = hl > 2 ? 1 : hl > 1.5 ? 1.108 : hl > 0.5 ? 1.16 : 1; ad = hl === 2 ? 0.144 : 0; ox = S[o1 + 8]; oy = S[o1 + 9]; oz = S[o1 + 10]; face = !!CL && bk && !!shut[o[i * 2]]; self = i >= V1;
        }
        if (face) { px[q] = tone(cf[0], cf[1], cf[2]); continue; }                                              // section face: one flat colour
        const w = 1 / zb[q], l1 = (e1 + x * f1) * w, l2 = (e2 + x * f2) * w, X0 = ex + dx * w, Y0 = ey + dy * w, Z0 = ez + dz * w, iv = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz), vx = -dx * iv, vy = -dy * iv, vz = -dz * iv, fp = w * foot;
        let nx = n0, ny = n1, nz = n2; if (!flat) { nx += l1 * n3 + l2 * n6; ny += l1 * n4 + l2 * n7; nz += l1 * n5 + l2 * n8; const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; }
        const oc = a0 + l1 * a1 + l2 * a2; let r = cr, g = cg, b = cb, rg = ro, F0 = 0.04;

        if (gr) {                                            // grain of the material: seams, wear, dirt, at the place on the object, so that it moves with it
          const u = X0 - ox, v = Y0 - oy, h = Z0 - oz, anx = nx < 0 ? -nx : nx, any = ny < 0 ? -ny : ny, anz = nz < 0 ? -nz : nz, up = anz > anx && anz > any, su = up ? u : anx > any ? v : u, sv = up ? v : h; let k = 1;
          if (dt > 0) { const d1 = tex(TX, su * 0.62, sv * (up ? 0.62 : 0.2)), d2 = tex(TX, su * 5.1 + 31, sv * (up ? 5.1 : 1.3) + 17); k = 1 - dt * (0.3 * d1 * d1 + (fp < 0.35 ? 0.13 * d2 : 0.065)); rg += (d1 - 0.5) * 0.16 * dt; }
          if (pt === 1) {                                    // hull plates: strakes and butts, the plating a little hollow between the frames, traces of water below the deck
            const st = Math.floor(h / 2.9), s = Math.max(row(h, 2.9, 0.05, fp), row(u + (st & 1) * 6.5, 13, 0.05, fp)); k *= 1 - 0.2 * s; if (fp < 0.45) { const c1 = 1 - fp / 0.45; nz += 0.02 * c1 * Math.sin(h * 7.39); nx += 0.016 * c1 * Math.sin(u * 1.2566); }
          } else if (pt === 2) {                             // painted deck: weld seams, worn ways, wet patches
            const s = Math.max(row(u, 6, 0.04, fp), row(v, 3.1, 0.04, fp)), wt = tex(TX, u * 0.31 + 90, v * 0.31 + 12); k *= 1 - 0.13 * s; if (wt > 0.6) { const e = Math.min(1, (wt - 0.6) * 9); k *= 1 - 0.2 * e; rg -= 0.5 * e * dt; }
          } else if (pt === 3) k *= 1 - 0.1 * row(sv, 6, 0.03, fp) * (up ? 0 : 1);
          else if (pt === 4) { if (fp > 0.09) k *= 0.86; }                                                        // grating from far away: darker than a plate
          else if (pt === 5) { k *= 1 - 0.1 * Math.max(row(su, 3, 0.03, fp), up ? row(sv, 3, 0.03, fp) : 0); if (!up) { const w1 = tex(TX, su * 2.7 + 5, h * 0.1); if (w1 > 0.6) k *= 1 - (w1 - 0.6) * 0.5; } }        // panels of a building, rain marks
          else if (pt === 6 && !up) { const p1 = su / 0.28, f = fp / 0.28; if (f < 0.5) { const s = Math.cos(p1 * 6.283185) * 0.42 * (1 - 2 * f); if (anx > any) ny += s; else nx += s; k *= 1 - 0.08 * (1 - 2 * f) * (1 - Math.abs(2 * (p1 - Math.floor(p1)) - 1)); } }      // corrugated sheet
          else if (pt === 7) { const s = up ? Math.max(row(u, 6, 0.03, fp), row(v, 6, 0.03, fp)) : row(su, 6, 0.03, fp); k *= (1 - 0.3 * s) * (0.88 + 0.24 * tex(TX, su * 0.21 + 3, sv * 0.21)); }                // concrete: joints and stains
          else if (pt === 8) { const s = tex(TX, u * 0.17, v * 0.17), s1 = tex(TX, u * 1.7, v * 1.7); k *= 0.72 + 0.34 * s + 0.24 * s1; r *= 1.04; b *= 0.96; }                                                 // ground
          else if (pt === 10) { const w1 = Math.floor(su / 0.23); k *= (1 - 0.45 * row(su, 0.23, 0.012, fp)) * (0.82 + 0.3 * TX[((w1 * 97) & 255) | (((sv / 3.9) | 0) & 255) << 8]); }                          // boards
          if (pt === 1 || pt === 6) { const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= l; ny *= l; nz *= l; } r *= k; g *= k; b *= k;
        }
        let nv = nx * vx + ny * vy + nz * vz; if (nv < 0) nv = 0; if (pt === 9) { const f = Math.floor(X0 / 1.5) * 31 + Math.floor(Y0 / 1.5) * 57 + Math.floor(Z0 / 3.5) * 91, h = TX[(f * 73) & 65535]; r *= 0.5 + h; g *= 0.5 + h; b *= 0.5 + h; }

        /* light of the sky */
        let ir = 0, ig = 0, ib = 0, vs = oc;
        if (maps) {
          const Xa = X0 + nx * 0.07, Ya = Y0 + ny * 0.07, Za = Z0 + nz * 0.07, Xb = X0 + nx * 0.42, Yb = Y0 + ny * 0.42, Zb = Z0 + nz * 0.42, s0 = (((((x + xo) & 1) << 1) | ((y & 1) << 2)) + pic) & 7, jt = (((y & 63) << 6) | (x & 63)) << 1, r1 = JT[jt], r2 = JT[jt + 1]; let hit = 0, all = 0;
          for (let h = s0; h < SKN; h += 8) {
            const e = h * 32, d = nx * SD[e] + ny * SD[e + 1] + nz * SD[e + 2]; if (d <= 0) continue; const wh = h * 4; let on = 1, far = true; all += d;
            if (two) { const a = SD[e + 18] * Xa + SD[e + 19] * Ya + SD[e + 20] * Za + SD[e + 21] + r1 * 1.6, b = SD[e + 22] * Xa + SD[e + 23] * Ya + SD[e + 24] * Za + SD[e + 25] + r2 * 1.6, W2 = WH[wh + 2]; if (a >= 1 && b >= 1 && a < W2 - 1 && b < WH[wh + 3] - 1) { far = false; if (Z2[h][(b | 0) * W2 + (a | 0)] > SD[e + 26] * Xa + SD[e + 27] * Ya + SD[e + 28] * Za + SD[e + 29] + 5) on = 0; } }
            if (far && !Z1[h]) { const v = d * oc, f = (d - v) * (h < 24 ? 0.667 : 2); ir += SD[e + 3] * v + fl[0] * f; ig += SD[e + 4] * v + fl[1] * f; ib += SD[e + 5] * v + fl[2] * f; hit += v; continue; }          // no picture from far away (E.quick): the soft shading of the corners tells how much of the sky is seen
            if (far) { const a = SD[e + 6] * Xb + SD[e + 7] * Yb + SD[e + 8] * Zb + SD[e + 9] + r1 * 1.4, b = SD[e + 10] * Xb + SD[e + 11] * Yb + SD[e + 12] * Zb + SD[e + 13] + r2 * 1.4, W1 = WH[wh]; if (a >= 0 && b >= 0 && a < W1 && b < WH[wh + 1] && Z1[h][(b | 0) * W1 + (a | 0)] > SD[e + 14] * Xb + SD[e + 15] * Yb + SD[e + 16] * Zb + SD[e + 17] + 26) on = 0; }
            if (on) { ir += SD[e + 3] * d; ig += SD[e + 4] * d; ib += SD[e + 5] * d; hit += d; } else { const f = d * (h < 24 ? 0.667 : 2); ir += fl[0] * f; ig += fl[1] * f; ib += fl[2] * f; }
          }
          vs = all > 0 ? hit / all : oc;
        } else { const u = 0.5 + 0.5 * nz, a = oc, o1 = 1 - a, s = u * a, l = (1 - u) * (0.25 + 0.75 * a), f = u * o1 + (1 - u) * o1 * 0.75; ir = sk[0] * s + gd[0] * l + fl[0] * f; ig = sk[1] * s + gd[1] * l + fl[1] * f; ib = sk[2] * s + gd[2] * l + fl[2] * f; }
        if (lp) { const k = lp * (0.32 + 0.5 * nv) * (0.45 + 0.55 * oc); ir += (0.95 - ir * 0.4) * k; ig += (0.93 - ig * 0.4) * k; ib += (0.88 - ib * 0.4) * k; }

        /* light of the sun */
        const ln = nx * lx + ny * ly + nz * lz; let sn = 0;
        if (ln > 0) {
          sn = 1; let near = false;
          if (s2) { const X1 = X0 + nx * 0.06, Y1 = Y0 + ny * 0.06, Z1 = Z0 + nz * 0.06, a = s2[0] * X1 + s2[1] * Y1 + s2[2] * Z1 + s2[3] - 0.5, b = s2[4] * X1 + s2[5] * Y1 + s2[6] * Z1 + s2[7] - 0.5; if (a > 1 && b > 1 && a < SW2 - 2 && b < SH2 - 2) { near = true; const d = s2[8] * X1 + s2[9] * Y1 + s2[10] * Z1 + s2[11] + 5, i = a | 0, j = b | 0, k = j * SW2 + i; if (!fine) sn = sz2[k] > d ? 0 : 1; else { const u = a - i, v = b - j; sn = ((sz2[k] > d ? 0 : 1 - u) + (sz2[k + 1] > d ? 0 : u)) * (1 - v) + ((sz2[k + SW2] > d ? 0 : 1 - u) + (sz2[k + SW2 + 1] > d ? 0 : u)) * v; } } }
          if (!near) { const X1 = X0 + nx * 0.3, Y1 = Y0 + ny * 0.3, Z1 = Z0 + nz * 0.3, a = sm[0] * X1 + sm[1] * Y1 + sm[2] * Z1 + sm[3] - 0.5, b = sm[4] * X1 + sm[5] * Y1 + sm[6] * Z1 + sm[7] - 0.5; if (a >= 0 && b >= 0 && a < SW - 1 && b < SH - 1) { const d = sm[8] * X1 + sm[9] * Y1 + sm[10] * Z1 + sm[11] + 26, i = a | 0, j = b | 0, k = j * SW + i; if (!fine) sn = sz[k] > d ? 0 : 1; else { const u = a - i, v = b - j; sn = ((sz[k] > d ? 0 : 1 - u) + (sz[k + 1] > d ? 0 : u)) * (1 - v) + ((sz[k + SW] > d ? 0 : 1 - u) + (sz[k + SW + 1] > d ? 0 : u)) * v; } } }
          sn *= maps ? 1 : 0.55 + 0.45 * oc;
        }
        if (ft && !self) {                                    // shadow of the person who walks: an upright rod in the sun, and the dark place under the feet
          const fx = X0 - ft[0], fy = Y0 - ft[1], fz = Z0 - ft[2], q2 = fx * fx + fy * fy; if (q2 < 14 && fz > -3 && fz < 2.5) {
            if (q2 < 0.3 && fz < 0.3 && fz > -0.3) { const k = 1 - 0.62 * (1 - q2 / 0.3); ir *= k; ig *= k; ib *= k; } if (sn > 0) { const h = lx * lx + ly * ly, s = h > 1e-6 ? -(fx * lx + fy * ly) / h : -1, a = fx + lx * s, b = fy + ly * s, c = fz + lz * s, w = c < 0.8 ? 0.035 : c < 1.48 ? 0.062 : 0.02; if (s > 0 && c > 0 && c < 1.8) { const d = (a * a + b * b) / w; if (d < 1) sn *= d > 0.45 ? (d - 0.45) / 0.55 : 0; } }
          }
        }

        /* what the surface sends to the eye: its colour, the sky it mirrors, the glint of the sun */
        const f = 1 - nv, f5 = f * f * f * f * f, di = 1 - me, sd = ln * sn, fr = f5 * (1 - rg) * (1 - rg * 0.5), rz1 = 2 * nv * nz - vz, e = ((rg < 0.12 ? 0 : rg < 0.36 ? 1 : rg < 0.62 ? 2 : 3) * 256 + (rz1 < -1 ? 0 : rz1 > 0.999 ? 255 : ((rz1 + 1) * 128) | 0)) * 3, ev = vs * (0.35 + 0.65 * vs) + 0.06; let gl = 0;
        if (sd > 0) { const hx = lx + vx, hy = ly + vy, hz = lz + vz, hn = (nx * hx + ny * hy + nz * hz) / Math.sqrt(hx * hx + hy * hy + hz * hz); if (hn > 0.8) { const al = rg < 0.12 ? 0.12 : rg, ex1 = 2 / (al * al * al * al) - 1.9; gl = Math.pow(hn, ex1) * (ex1 + 8) * 0.04 * sd; if (gl > 14) gl = 14; } }
        let g1 = 0; if (gk) { const d = lx * (2 * nv * nx - vx) + ly * (2 * nv * ny - vy) + lz * rz1; if (d > 0.4) g1 = Math.pow(d, 24 - 21 * (rg < 1 ? rg : 1)) * gk; }
        const k1 = F0 * di + fr, sr = (EV[e] + GC[0] * g1) * ev, sg = (EV[e + 1] + GC[1] * g1) * ev, sb = (EV[e + 2] + GC[2] * g1) * ev; let R = (r * di * (ir + su[0] * sd) + (k1 + r * me) * (sr + su[0] * gl)) * mu, Q = (g * di * (ig + su[1] * sd) + (k1 + g * me) * (sg + su[1] * gl)) * mu, K = (b * di * (ib + su[2] * sd) + (k1 + b * me) * (sb + su[2] * gl)) * mu;
        if (rk) { const d = nx * RD[0] + ny * RD[1] + nz * RD[2]; if (d > 0) { const k = rk * f * f * d * (0.2 + 0.8 * vs); R += RC[0] * k * (0.3 + r); Q += RC[1] * k * (0.3 + g); K += RC[2] * k * (0.3 + b); } }
        if (ad) { R += ad * acc[0]; Q += ad * acc[1]; K += ad * acc[2]; }
        let v0 = TONE[R > 4 ? 16384 : (R * 4096) | 0], v1 = TONE[Q > 4 ? 16384 : (Q * 4096) | 0], v2 = TONE[K > 4 ? 16384 : (K * 4096) | 0]; if (hz && w > h0) { const t = (w - h0) * h1, k = (hz * t) / (1 + t); v0 += (HC[0] - v0) * k; v1 += (HC[1] - v1) * k; v2 += (HC[2] - v2) * k; }
        const v = 0xff000000 | (v2 << 16) | (v1 << 8) | v0; px[q] = v; if (!fine) { const z = zb[q], z0 = z * 0.992, z1 = z * 1.008, i = ob[t], bx = x - (x % block), be = bx + block < W ? bx + block : W; for (let j = y, k = q + 1, e = y * W + be; j < ye; j++, e += W, k = e - be + bx) for (; k < e; k++) { if (px[k]) continue; const u = tb[k]; if (u === t || (ob[u] === i && zb[k] > z0 && zb[k] < z1)) px[k] = v; } }
      }
    }
  };

  /* ---------------- 3. parts to come, ink lines, outline ---------------- */
  let gz = null, gt = null;                                  // depth and triangle of the parts to come
  /** front of everything that is not built yet. Only the nearest surface counts, so parts to come never pile up into a haze */
  const rest = () => {
    target(W, H, gz, gt); let n = 0;
    for (const k of vis) {
      const s = k.id * 16, lim = S[s + 5] > 0.99 ? upTo(S[s + 4]) : -1, sh = one(k); if (lim === MANY || S[s + 5] * S[s + 11] < 0.012) continue; n++; const cm = CL ? k.m : 0, D = [S[s + 8], S[s + 9], S[s + 10]];
      for (let a = k.a, t = a / 3; a < k.e; a += 3, t++) {
        if (o1[t] <= lim) continue; const i = ix[a], j = ix[a + 1], l = ix[a + 2], z0 = Z[i], z1 = Z[j], z2 = Z[l]; if (z0 < 0 || z1 < 0 || z2 < 0) continue;
        const x0 = X[i], x1 = X[j], x2 = X[l], y0 = Y[i], y1 = Y[j], y2 = Y[l]; if ((sh && !cm && (x1 - x0) * (y2 - y0) >= (x2 - x0) * (y1 - y0)) || tiny(y0, y1, y2, H) || tiny(x0, x1, x2, W)) continue; if (cm) { const q = side(i, j, l, cm, D); if (q) { if (q < 2) cutTri(i, j, l, J, 0, ...D, t + 1, MANY, cm); continue; } } tri(x0, y0, z0, x1, y1, z1, x2, y2, z2, t + 1);
      }
    }
    return n;
  };
  const BIAS = 1.0004;                                       // a part to come lies in front of a built one only if it is nearer by this factor
  /** colour of the parts to come: white like paper; hatched where the plan says they should be there */
  const paper = ([O, A, G]) => {
    const L = E.sun, pr = T.paper.map((v) => v * 255), lr = T.late.map((v) => v * 255), lp = T.late2.map((v) => v * 255), per = 1 / Math.pow(2, Math.ceil(Math.log2((6 * E.dist) / E.px)));
    const lum = (v, sg) => { const d = sg / 127, nz = n[v * 4 + 2] * d, l = n[v * 4] * d * L[0] + n[v * 4 + 1] * d * L[1] + nz * L[2]; return (0.8 + 0.1 * nz + 0.1 * l) * (0.8 + 0.2 * ao[v]); };
    for (let y = 0, q = 0; y < H; y++) {
      const yc = y + 0.5, rx = O[0] + G[0] * y, ry = O[1] + G[1] * y, rz = O[2] + G[2] * y; let now = -1, e1 = 0, f1 = 0, e2 = 0, f2 = 0, a0 = 0, a1 = 0, a2 = 0, b0 = 0, b1 = 0, b2 = 0, op = 0, l2 = -1, cr = 0, cg = 0, cb = 0;
      for (let x = 0; x < W; x++, q++) {
        const t = gt[q]; if (!t) continue; const z = gz[q]; if (z <= zb[q] * BIAS) continue;
        if (t !== now) {
          now = t; const g = t * 3 - 3, i = ix[g], j = ix[g + 1], k = ix[g + 2], x0 = X[i], y0 = Y[i], x1 = X[j] - x0, y1 = Y[j] - y0, x2 = X[k] - x0, y2 = Y[k] - y0, ar = x1 * y2 - x2 * y1, sg = ar > 0 ? -1 : 1, s = o[i * 2] * 16;
          if (!ar) e1 = f1 = e2 = f2 = 0; else { const r = Z[j] / ar, s = Z[k] / ar; f1 = y2 * r; e1 = ((0.5 - x0) * y2 - x2 * (yc - y0)) * r; f2 = -y1 * s; e2 = (x1 * (yc - y0) - (0.5 - x0) * y1) * s; }
          a0 = lum(i, sg); a1 = lum(j, sg) - a0; a2 = lum(k, sg) - a0; b0 = o[i * 2 + 1]; b1 = o[j * 2 + 1] - b0; b2 = o[k * 2 + 1] - b0; op = S[s + 11] * Math.min(1, S[s + 5]); l2 = S[s + 5] > 0.99 && S[s + 12] > S[s + 4] ? upTo(S[s + 12]) : -1;
          const u = S[s + 3] * S[s + 7] * 0.5, m = (v, i) => v + ((u ? TONE[Math.min(16384, (S[s + i] * T.lit * 4096) | 0)] : 0) - v) * u; cr = m(pr[0], 0); cg = m(pr[1], 1); cb = m(pr[2], 2);
        }
        const v = 1 / z, m1 = (e1 + x * f1) * v, m2 = (e2 + x * f2) * v, l = a0 + m1 * a1 + m2 * a2, pz = ez + (rz + x * A[2]) * v; let r = cr, g = cg, b = cb, a = op;
        if (l2 >= 0 && b0 + m1 * b1 + m2 * b2 <= l2) { const h = (ex + (rx + x * A[0]) * v + ey + (ry + x * A[1]) * v + pz) * per, c = h - Math.floor(h) < 0.3 ? lr : lp; r = c[0]; g = c[1]; b = c[2]; a = op < 0.5 ? op * 1.7 : 0.88; }
        const d = px[q], D0 = d & 255, D1 = (d >> 8) & 255, D2 = (d >> 16) & 255; px[q] = 0xff000000 | ((D2 + (b * l - D2) * a) << 16) | ((D1 + (g * l - D1) * a) << 8) | (D0 + (r * l - D0) * a);
      }
    }
  };
    /** ink along the edges, as in a drawing: where the depth picture jumps or bends. on = parts to come */
  const ink = ([O, A, G], on, u) => {
    const d = on ? gz : zb, P = E.px * u, C = on ? T.line : T.ink, cr = C[0] * 255, cg = C[1] * 255, cb = C[2] * 255, lr = T.late.map((v) => v * 190);
    for (let y = 1; y < H - 1; y++) for (let x = 1, q = y * W + 1; x < W - 1; x++, q++) {
      const z = d[q]; if (!z || (on && z <= zb[q] * BIAS)) continue; const n = P / z; let a = (2 * z - d[q - 1] - d[q + 1]) * n, b = (2 * z - d[q - W] - d[q + W]) * n; if (a < 0) a = a < -9 ? 0 : -a; if (b < 0) b = b < -9 ? 0 : -b; const e = a + b; if (e < 1 || (!on && z * 0.14 > foot && c[ix[tb[q] * 3 - 3] * 4 + 3] & 8)) continue;
      const f = E.px * z; let k = (f > 20 ? 0.78 : 0.2 + f * 0.029) * (e < 2.6 ? (e - 1) / 1.6 : 1), r = cr, g = cg, b2 = cb;
      if (on) { const s = o[ix[gt[q] * 3 - 3] * 2] * 16; k *= Math.min(1, S[s + 5]) * T.lineA; if (S[s + 12] > S[s + 4] && S[s + 5] > 0.99 && o0[gt[q] - 1] <= upTo(S[s + 12])) { r = lr[0]; g = lr[1]; b2 = lr[2]; } }
      const v = px[q], D0 = v & 255, D1 = (v >> 8) & 255, D2 = (v >> 16) & 255; px[q] = 0xff000000 | ((D2 + (b2 - D2) * k) << 16) | ((D1 + (g - D1) * k) << 8) | (D0 + (r - D0) * k);
    }
  };
  /** lines of the built parts (on = false) or of the parts to come; thinner with the distance. In the real style only ropes, rails and wires, in the colour of their material */
  const lines = (sc, on) => {
    const real = !on && (E.look == null || E.look > 1), WC = real ? Array.from({ length: T.pal.length / 3 }, (_, i) => [0, 1, 2].map((j) => TONE[Math.min(16384, (T.pal[i * 3 + j] * (T.sky[j] * 0.6 + T.sun[j] * 0.45) * 4096) | 0)])) : null, m = J, hw = W / 2, hh = H / 2, vw = new Uint8Array(S.length / 16), C0 = (on ? T.line : T.ink).map((v) => v * 255); let C = C0; for (const k of vis) vw[k.id] = 1;
    for (let e = 0; e < nl; e += 2) {
      const id = lo[e * 2]; if (!vw[id] || (real && !lc[e * 4 + 2])) continue; if (real) C = WC[lc[e * 4]]; const s = id * 16, al = S[s + 5], lim = al > 0.99 ? upTo(S[s + 4]) : -1, a0 = lo[e * 2 + 1], a1 = lo[e * 2 + 3]; if (on ? a0 <= lim && a1 <= lim : a0 > lim && a1 > lim) continue;
      const i = e * 3, dx = S[s + 8], dy = S[s + 9], dz = S[s + 10], ax = lp[i] + dx, ay = lp[i + 1] + dy, az = lp[i + 2] + dz, bx = lp[i + 3] + dx, by = lp[i + 4] + dy, bz = lp[i + 5] + dz, wa = m[3] * ax + m[7] * ay + m[11] * az + m[15], wb = m[3] * bx + m[7] * by + m[11] * bz + m[15]; if (wa < NEAR || wb < NEAR || (CL && (Math.min(ax, bx) < CL[0] || Math.max(ax, bx) > CL[3] || Math.min(ay, by) < CL[1] || Math.max(ay, by) > CL[4] || Math.min(az, bz) < CL[2] || Math.max(az, bz) > CL[5]))) continue;
      let x0 = ((m[0] * ax + m[4] * ay + m[8] * az + m[12]) / wa) * hw + hw, y0 = hh - ((m[1] * ax + m[5] * ay + m[9] * az + m[13]) / wa) * hh, z0 = 1.0012 / wa; const x1 = ((m[0] * bx + m[4] * by + m[8] * bz + m[12]) / wb) * hw + hw, y1 = hh - ((m[1] * bx + m[5] * by + m[9] * bz + m[13]) / wb) * hh;
      if ((x0 < 0 && x1 < 0) || (y0 < 0 && y1 < 0) || (x0 > W && x1 > W) || (y0 > H && y1 > H)) continue;
      const f = real ? (E.px * lc[e * 4 + 2] * 0.01) / wa : E.px / wa / 5, a = real ? (f > 1 ? 1 : f) : (lc[e * 4 + 1] / 255) * (f > 1 ? 1 : f < 0.04 ? 0.04 : f) * sc * (on ? T.lineA * al : 0.62), len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), M = Math.max(1, ceil(len)); if (M > 9000 || a < 0.02) continue;
      const vx = (x1 - x0) / M, vy = (y1 - y0) / M, vz = (1.0012 / wb - z0) / M, half = a0 > lim === a1 > lim ? (a0 > lim === on ? M : 0) : ceil((M * (lim - a0)) / (a1 - a0)), from = a0 > lim === on ? 0 : half, end = a0 > lim === on ? half : M;      // from the pixel where the built part ends
      const u = Math.round(a * Math.min(1, len) * 256), j = 256 - u, rb = Math.imul((Math.round(C[2]) << 16) | Math.round(C[0]), u) + 0x800080, gg = Math.imul(Math.round(C[1]) << 8, u) + 0x8000; x0 += vx * from; y0 += vy * from; z0 += vz * from;
      for (let t = from; t < end; t++, x0 += vx, y0 += vy, z0 += vz) { if (x0 < 0 || y0 < 0 || x0 >= W || y0 >= H) continue; const q = (y0 | 0) * W + (x0 | 0); if (z0 < zb[q] || (on && z0 < gz[q])) continue; const d = px[q]; px[q] = 0xff000000 | (((Math.imul(d & 0xff00ff, j) + rb) >>> 8) & 0xff00ff) | (((Math.imul(d & 0xff00, j) + gg) >>> 8) & 0xff00); }
    }
  };
  /** outline of the selection, also where something stands in front of it: a yellow band with an ink edge; u = width of a screen pixel in this picture. e = columns beside the strip, so that it continues in the next one */
  const outline = (u) => {
    const e = Math.ceil(2 * u) + 2, w = W + 2 * e, h = H, wp = W, m = J.slice(); for (let i = 0; i < 16; i += 4) m[i] *= W / w; const L = inView(m).filter((k) => S[k.id * 16 + 6] > 0.5); if (!L.length) return;
    if (!mk || mk.length !== w * h) { mk = new F32(w * h); od = new Uint8Array(w * h); } else mk.fill(0); const d = od; let xa = w, ya = h, xb = 0, yb = 0; target(w, h, mk, null); SOL = true;
    for (const k of L) { const s = k.id * 16; put(k, m, S[s + 8], S[s + 9], S[s + 10]); const f = S[s + 11] < 0.02 ? upTo(S[s + 4]) : MANY; fill(k, f, m, S[s + 8], S[s + 9], S[s + 10], 1, f === MANY && one(k)); for (let v = k.v0; v < k.v1; v++) if (Z[v] > 0) { const x = X[v], y = Y[v]; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y; } }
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
    const t0 = performance.now(), s = x1 - x0; deep = no > 100; no %= 100; const jx = no > 1 ? ((no * 0.7549 + 0.745) % 1) - 0.5 : 0, jy = no > 1 ? ((no * 0.5698 + 0.93) % 1) - 0.5 : 0; T = E.th; [ex, ey, ez] = E.eye; F++; NEAR = E.near || 0.5; CL = E.clip || null; pic = no; acc = T.acc.map((v) => Math.pow(v, 2.2));
    if (s !== w0 || h !== h0) { w0 = s; h0 = h; zb = new F32(s * h); tb = new Int32Array(s * h); img = new ImageData(s, h); px = new Uint32Array(img.data.buffer); gz = new F32(s * h); gt = new Int32Array(s * h); } else { zb.fill(0); tb.fill(0); }
    W = s; H = h; wd = w; J = E.vp.slice(); for (let i = 0; i < 16; i += 4) { J[i] = (J[i] * w + (w - s - 2 * (x0 - jx)) * J[i + 3]) / s; J[i + 1] += ((2 * jy) / h) * J[i + 3]; }
    target(W, H, zb, tb); const G = rays(); ray = G; foot = 1 / (E.px * u); vis = inView(J, (E.px * u) / (no ? 0.5 : 1.5)); const late = [], draw = (k, s) => { const f = S[s + 4]; put(k, J, S[s + 8], S[s + 9], S[s + 10]); if (S[s + 5] > 0.99 && f > 0) fill(k, upTo(f), J, S[s + 8], S[s + 9], S[s + 10], 0, f >= 0.9999 && one(k)); };
    for (const k of vis) { const s = k.id * 16; if (seen[k.no] !== F - 1 && S[s + 5] > 0.99 && S[s + 4] >= 0.9999) late.push(k); else draw(k, s); } if (late.length) { tiles(); for (const k of late) { const s = k.id * 16; if (!behind(k, J, S[s + 8], S[s + 9], S[s + 10])) draw(k, s); } }          // first what the last picture showed, then what is not hidden by it
    const lk = E.look == null ? 2 : E.look; if (!no) px.fill(0); surface(G, x0, no > 0); if (lk < 2) ink(G, false, u); lines(Math.min(1, u), false); gz.fill(0); gt.fill(0);
    if (rest()) { paper(G); ink(G, true, u); lines(Math.min(1, u), true); } corners(x0); outline(u);
    if (no) { const d = img.data, n = W * H * 3; if (!avg || avg.length !== n) avg = new Uint16Array(n); else if (no === 1) avg.fill(0); for (let i = 0, s = 0; s < n; i += 4, s += 3) { d[i] = (avg[s] += d[i]) / no; d[i + 1] = (avg[s + 1] += d[i + 1]) / no; d[i + 2] = (avg[s + 2] += d[i + 2]) / no; } }
    B.ms = performance.now() - t0; return img;
  };
  /** fills the target with the numbers of the objects (id + 1) as they are seen through m; low = weakest object that counts */
  const ids = (m, low) => {
    [ex, ey, ez] = E.eye; NEAR = E.near || 0.5; CL = E.clip || null; SOL = true;
    for (const k of inView(m)) { const q = k.id * 16; if (k.ex || S[q + 5] < low || (S[q + 4] < 0.001 && S[q + 11] < 0.02)) continue; put(k, m, S[q + 8], S[q + 9], S[q + 10]); fill(k, S[q + 11] < 0.02 ? upTo(S[q + 4]) : MANY, m, S[q + 8], S[q + 9], S[q + 10], k.id + 1); } SOL = false;
  };
  /** which object is seen in each cell of a coarse grid over the view, c columns and r rows from the top left corner; 0 = none */
  B.map = (c, r) => { const t = new Int32Array(c * r); target(c, r, new F32(c * r), t); ids(E.vp, 0.5); return t; };
  /** object under a point: small picture of 9 x 9 cells around it, the cell nearest to the point wins; x, y, r and the size of the view in screen pixels */
  const pz = new F32(81), pn = new Int32Array(81);
  B.pick = (x, y, r, w, h) => {
    const s = 2 * r, a = w / s, b = h / s, cx = (x / w) * 2 - 1, cy = 1 - (y / h) * 2, m = mat(new F32([a, 0, 0, 0, 0, b, 0, 0, 0, 0, 1, 0, -cx * a, -cy * b, 0, 1]), E.vp); pz.fill(0); pn.fill(0); target(9, 9, pz, pn); ids(m, 0.06); let best = null, bd = 1e9; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) { const q = j * 9 + i, d = (i - 4) * (i - 4) + (j - 4) * (j - 4); if (pn[q] && d < bd) { bd = d; best = { id: pn[q] - 1, d: 1 / pz[q] }; } } return best;
  };
  /** corner of an object close to a point of the screen, not further away than d, within r pixels: [x, y, z] or null */
  B.corner = (id, x, y, r, w, h, d) => {
    const m = E.vp, s = id * 16, dx = S[s + 8], dy = S[s + 9], dz = S[s + 10]; let b = r * r, best = null;
    for (const k of ALL) if (k.id === id && !k.ex) for (let v = k.v0, i = v * 3; v < k.v1; v++, i += 3) { const a = p[i] + dx, e = p[i + 1] + dy, f = p[i + 2] + dz, q = m[3] * a + m[7] * e + m[11] * f + m[15]; if (q < 0.1 || q > d) continue; const u = ((m[0] * a + m[4] * e + m[8] * f + m[12]) / q * 0.5 + 0.5) * w - x, t = (0.5 - (m[1] * a + m[5] * e + m[9] * f + m[13]) / q * 0.5) * h - y, l = u * u + t * t; if (l < b) { b = l; best = [a, e, f]; } } return best;
  };
  /** triangles of an object as they stand in the scene, 9 numbers each */
  B.shape = (id) => { const s = id * 16, D = [S[s + 8], S[s + 9], S[s + 10]], L = []; for (const k of ALL) if (k.id === id && !k.ex) for (let e = k.a; e < k.e; e++) { const v = ix[e] * 3; L.push(p[v] + D[0], p[v + 1] + D[1], p[v + 2] + D[2]); } return L; };
  return B;
}
