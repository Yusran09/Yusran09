/* Cuts a mesh into chunks, so that the renderers can leave out what is not seen or too small. It uses nothing from outside, because its text also runs in the
   helpers of engine.js. dense.js does it in its thread: a million triangles take a while. */
/** size of the details per class (4th colour byte, bits 0-2) in metres: 1e9, 0.5, 0.2, 0.09, 0.04, 0.015; too small on the screen = not drawn. Bit 3: grating, bit 4: sheet */
/** triangles ia to ib of a mesh in chunks of one object and one class: corner range, bounding sphere, triangles sorted by build order (o0 = lowest corner,
    o1 = highest). All triangles get the same direction, so the front of a triangle can be told from its outline */
export function chunks({ p, n, c, o, ix, o0, o1 }, ia, ib) {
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
    L.push({ id, a, e, v0, v1: v1 + 1, f, d: [1e9, 0.5, 0.2, 0.09, 0.04, 0.015][f & 7], g: f & 8, m: 0, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 }); a = e;
  }
  return L;
}
/** the whole mesh, once: q.L = chunks, q.o0 and q.o1 = build order of each triangle */
export const split = (q) => { if (!q.L) { q.o0 = new Uint16Array(q.ni / 3); q.o1 = new Uint16Array(q.ni / 3); q.L = chunks(q, 0, q.ni); } return q; };
