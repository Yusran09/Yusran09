/* Walking through an area in full detail: which places are floor, which are taken, and where somebody can stand to look around.
   The answers come from the triangles that are drawn, in cells of 25 cm. */
const CS = 0.25, EYE = 1.7;

/** d = detailed mesh (v0 = number of its first corner), b = its box, base = drawing of the whole vessel, of which the objects d.hide are replaced by d. 1 = something stands in this cell, 2 = something to stand on */
export function ground(d, b, base) {
  const x0 = b[0] - 1, y0 = b[1] - 1, z0 = b[2] - 1, nx = Math.ceil((b[3] + 1 - x0) / CS), ny = Math.ceil((b[4] + 1 - y0) / CS), nz = Math.ceil((b[5] + 3 - z0) / CS), G = new Uint8Array(nx * ny * nz), X = [0, 0, 0], Y = [0, 0, 0], Z = [0, 0, 0], out = (V, n) => (V[0] < 0 && V[1] < 0 && V[2] < 0) || (V[0] >= n && V[1] >= n && V[2] >= n);
  const put = ({ p, c, o, ix, ni }, v0, no) => { for (let t = 0; t < ni; t += 3) {
    const k = c[(ix[t] - v0) * 4 + 3], g = k & 8; if ((k & 7) > 3 || (no && no.has(o[ix[t] * 2]))) continue; for (let i = 0; i < 3; i++) { const v = (ix[t + i] - v0) * 3; X[i] = (p[v] - x0) / CS; Y[i] = (p[v + 1] - y0) / CS; Z[i] = (p[v + 2] - z0) / CS; } if (out(X, nx) || out(Y, ny) || out(Z, nz)) continue;
    const ax = X[1] - X[0], ay = Y[1] - Y[0], az = Z[1] - Z[0], bx = X[2] - X[0], by = Y[2] - Y[0], bz = Z[2] - Z[0], cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx, A = Math.hypot(cx, cy, cz) || 1, f = g || Math.abs(cz) / A > 0.85 ? 2 : 1;
    const e = [Math.hypot(ax, ay, az), Math.hypot(X[2] - X[1], Y[2] - Y[1], Z[2] - Z[1]), Math.hypot(bx, by, bz)], s = e[0] >= e[1] && e[0] >= e[2] ? 0 : e[1] >= e[2] ? 1 : 2, q = (s + 1) % 3, r = (s + 2) % 3, L = e[s], nh = Math.ceil(A / (L || 1) / 0.9), nl = Math.ceil(L / 0.9);
    for (let j = 0; j <= nh; j++) { const v = nh ? j / nh : 0, m = Math.ceil(nl * (1 - v)); for (let i = 0; i <= m; i++) { const u = m ? (i / m) * (1 - v) : 0, gx = (X[s] + (X[q] - X[s]) * u + (X[r] - X[s]) * v) | 0, gy = (Y[s] + (Y[q] - Y[s]) * u + (Y[r] - Y[s]) * v) | 0, gz = (Z[s] + (Z[q] - Z[s]) * u + (Z[r] - Z[s]) * v) | 0; if (gx >= 0 && gy >= 0 && gz >= 0 && gx < nx && gy < ny && gz < nz) G[(gz * ny + gy) * nx + gx] |= f; } }
  } }; put(d, d.v0 || 0); if (base) put(base, 0, new Set(d.hide));
  const at = (x, y, z) => { const i = Math.floor((x - x0) / CS), j = Math.floor((y - y0) / CS), k = Math.floor((z - z0) / CS); return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : G[(k * ny + j) * nx + i]; };
  /** height of the floor under a point: the highest one between two heights (middle of its cell), null = none */
  const floor = (x, y, lo, hi) => { for (let z = hi; z >= lo; z -= CS) if (at(x, y, z) & 2) return z0 + (Math.floor((z - z0) / CS) + 0.5) * CS; return null; };
  /** room for a person at this place; f = height of the floor */
  const free = (x, y, f, r) => { for (let z = f + 0.7; z < f + 1.75; z += CS) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(x + a * r, y + b * r, z) || at(x + a * r * 0.5, y + b * r * 0.5, z)) return false; return true; };
  /** a step from eye e to eye p: past obstacles, up and down stairs; returns the place and the height the eye should have there */
  const step = (e, p) => {
    const f = e[2] - EYE - CS / 2, on = (x, y) => floor(x, y, f - 1, f + 0.78) ?? f, ok = (x, y) => { const g = on(x, y); return free(x, y, g, 0.2) ? [x, y, g + CS / 2 + EYE] : null; };
    if (!free(e[0], e[1], f, 0.2)) return [p[0], p[1], on(p[0], p[1]) + CS / 2 + EYE];          // already inside something: just walk on
    return ok(p[0], p[1]) || ok(p[0], e[1]) || ok(e[0], p[1]) || e;
  };
  /** the best place to stand on a deck: free around, equipment in view, a long way to look. things = boxes of the equipment. Returns eye and direction (yaw as the camera uses it: from the target to the eye) */
  const start = (z, things, near) => {
    const cx = (b[0] + b[3]) / 2, cy = (b[1] + b[4]) / 2, st = Math.max(0.75, Math.sqrt(((b[3] - b[0]) * (b[4] - b[1])) / 900)), T = (things || []).filter((q) => q[5] > z + 0.4 && q[2] < z + 6).map((q) => [(q[0] + q[3]) / 2, (q[1] + q[4]) / 2, Math.hypot(q[3] - q[0], q[4] - q[1]) / 2]), N = 24, far = new Float32Array(N); let best = null, top = -1e9;
    /** what a finer look finds in the way: a column in the middle with a free view on both sides of it, or something low right in front (a tag board) */
    const veil = (x, y, f, a) => {
      const dir = (k) => [Math.cos(a + k * 0.07), Math.sin(a + k * 0.07)], hit = (k, e) => { const [c, s] = dir(k); let l = 0.5; while (l < e && !at(x + c * l, y + s * l, f + 1.6) && !at(x + c * l, y + s * l, f + 1.1)) l += CS; return l; }, side = (s) => Math.max(hit(2 * s, 12), hit(3 * s, 12), hit(4 * s, 12)); let low = 0;
      for (let k = -9; k <= 9 && !low; k++) { const l = hit(k, 2.4), [c, s] = dir(k); if (l < 2.4 && !at(x + c * l, y + s * l, f + 2.1)) low = 2; }
      return Math.max(0, Math.min(side(-1), side(1)) - Math.min(hit(-1, 12), hit(0, 12), hit(1, 12))) * 0.4 + low;
    };
    const rim = (i, s) => (T.length > 1 ? Math.max(...T.map((q) => s * q[i] + q[2])) + 5 : 1e9), x1 = Math.min(b[3], rim(0, 1)), y1 = Math.min(b[4], rim(1, 1));          // stay near the equipment of this deck
    for (let x = Math.max(b[0], -rim(0, -1)) + 0.6; x < x1; x += st) for (let y = Math.max(b[1], -rim(1, -1)) + 0.6; y < y1; y += st) {
      const f = floor(x, y, z - 0.35, z + 0.35); if (f == null || !free(x, y, f, 0.4) || [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]].some(([i, j]) => floor(x + i, y + j, z - 0.35, z + 0.35) == null)) continue;
      for (let i = 0; i < N; i++) { const c = Math.cos((i * 6.2832) / N), s = Math.sin((i * 6.2832) / N); let l = 0.5; while (l < 24 && !at(x + c * l, y + s * l, f + 1.6) && !at(x + c * l, y + s * l, f + 1)) l += 0.4; far[i] = l; }
      const v = Math.hypot(cx - x, cy - y) || 1, see = T.map(([a, c, r]) => { const d = Math.hypot(a - x, c - y), w = Math.atan2(c - y, a - x), i = Math.round((w * N) / 6.2832 + N) % N; return d > r + 1.5 && d < 26 && far[i] > d - r - 1.2 ? [w, 1.6 * Math.min(1, r / 2) * (d < 15 ? 1 : 0.6) + 2 * Math.max(0, 1 - d / 18)] : null; }).filter(Boolean);
      for (let i = 0; i < N; i++) {
        const a = (i * 6.2832) / N, w = (k) => far[(i + k + N) % N], l = Math.min(w(0), w(1) + 2, w(-1) + 2), o = (w(-2) + w(-1) + w(0) + w(1) + w(2)) / 5; let q = 0; for (const [w, k] of see) { let d = Math.abs(w - a) % 6.2832; if (d > 3.1416) d = 6.2832 - d; if (d < 0.75) q += k * (1 - d); }
        q = Math.min(q, 9) + Math.min(l, 12) * 0.35 + Math.min(o, 14) * 0.55 - (Math.min(w(1), w(-1), w(2), w(-2)) < 2.2 ? 3 : 0) + 2.5 * (((cx - x) * Math.cos(a) + (cy - y) * Math.sin(a)) / v) * Math.min(1, v / 5) - (l < 3.5 ? 4 : 0) - (near ? 0.6 * Math.hypot(near[0] - x, near[1] - y) : 0); if (q > top) q -= veil(x, y, f, a); if (q > top) { top = q; best = { p: [x, y, f + CS / 2 + EYE], yaw: a + Math.PI, far: l }; }
      }
    }
    return best;
  };
  /** plan of a deck as two paths, floor and what stands on it at the height of a person (y points down like on the screen); lo = how far the floor may be below the level */
  const map = (z, lo) => {
    const P = ['', ''], r = (v) => +v.toFixed(2); let open = {};
    for (let j = 0; j <= ny; j++) {
      const now = {}, y = y0 + (j + 0.5) * CS; let a = 0, k = 0; for (let i = 0; j < ny && i <= nx; i++) { const x = x0 + (i + 0.5) * CS; let v = 0; if (i < nx) { for (let h = z + 0.9; h < z + 1.75 && !v; h += CS) if (at(x, y, h)) v = 2; if (!v && floor(x, y, z - lo, z + 0.6) != null) v = 1; } if (v !== k) { if (k) { const id = a + '_' + i + '_' + k; now[id] = open[id] ?? j; } a = i; k = v; } }
      for (const id in open) if (!(id in now)) { const [a, i, k] = id.split('_'), w = r((i - a) * CS); P[k - 1] += 'M' + r(x0 + a * CS) + ' ' + r(-(y0 + j * CS)) + 'h' + w + 'v' + r((j - open[id]) * CS) + 'h-' + w + 'z'; } open = now;
    }
    return P;
  };
  return { step, start, floor, free, at, map };
}
