/* The person who walks through the model: 1.78 m with helmet, vest over a coverall, gloves and boots. The figure is built anew for every picture,
   because legs and arms follow the way that was walked. Its own coordinates: x ahead, y to the left, z up from the sole of the lower foot. */
import { Mesh } from './geom.js';
import { add, sub, mul, norm, cross } from './math.js';

const M = new Mesh(), TAU = Math.PI * 2; M.edge = false;
/** a limb or a garment: oval rings [centre, half width, half depth] along a line; w = direction of the width; from, to = part of the ring (0 to 1) */
function hose(L, n, w, from = 0, to = 1) {
  let last = null; const all = to - from > 0.999; L.forEach(([c, a, b], i) => {
    const d = norm(sub(L[Math.min(i + 1, L.length - 1)][0], L[Math.max(i - 1, 0)][0])), u = norm(cross(cross(d, w), d)), v = cross(u, d), p = L[Math.max(i - 1, 0)], q = L[Math.min(i + 1, L.length - 1)], s = (p[1] - q[1]) / (Math.hypot(...sub(q[0], p[0])) || 1), I = [];
    for (let k = 0; k < (all ? n : n + 1); k++) { const t = (from + ((to - from) * k) / n) * TAU, C = Math.cos(t), S = Math.sin(t); I.push(M.v(add(c, add(mul(u, a * C), mul(v, b * S))), norm(add(add(mul(u, C / a), mul(v, S / b)), mul(d, s / Math.max(a, b)))))); }
    if (last) for (let k = 0; k < n; k++) { const j = all ? (k + 1) % n : k + 1; M.tri(last[k], I[j], I[k]); M.tri(last[k], last[j], I[j]); } last = I;
  });
}
const Y = [0, 1, 0], bend = (p, l, a, y) => [p[0] + l * Math.sin(a), p[1] + (y || 0), p[2] - l * Math.cos(a)];
/** p = place of the feet, a = direction of walking, way = number of double steps walked, go = 0 stands … 1 walks … 1.5 runs, m = numbers of the materials */
export function figure(p, a, way, go, m) {
  M.nv = M.ni = M.nl = 0; M.obj(0); M.box[0] = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; M.ord(0).cls(0); const f = way * TAU, legs = [1, -1].map((s) => { const q = f + (s > 0 ? 0 : Math.PI), t = 0.44 * go * Math.sin(q) + 0.05 * go, k = 0.03 + go * (0.12 + 0.82 * Math.pow(Math.max(0, Math.cos(q)), 1.4)); return { s, t, k, w: -0.55 * go * Math.sin(q), d: 0.43 * Math.cos(t) + 0.42 * Math.cos(t - k) }; }), H = 0.095 + Math.max(...legs.map((l) => l.d)), x = (z) => 0.1 * go * (z - H);
  M.frame(p, a); const suit = () => M.mat(m.org, 235, 30), at = (z) => [x(z), 0, z];
  for (const { s, t, k } of legs) {
    const y = s * (0.1 - 0.015 * go), h = [0, y, H], n = bend(h, 0.43, t), e = bend(n, 0.42, t - k), r = (t - k) * 0.55, u = [Math.cos(r), 0, Math.sin(r)], v = [-u[2], 0, u[0]], q = (l, z) => add(e, add(mul(u, l), mul(v, z)));
    suit(); hose([[[h[0], y * 0.9, H + 0.05], 0.09, 0.1], [bend(h, 0.1, t), 0.092, 0.098], [bend(h, 0.3, t), 0.075, 0.08], [n, 0.063, 0.068], [bend(n, 0.12, t - k), 0.066, 0.071], [bend(n, 0.3, t - k), 0.056, 0.06], [bend(n, 0.37, t - k), 0.062, 0.066]], 9, Y);
    M.mat(m.white, 255, 90); hose([[bend(n, 0.2, t - k), 0.068, 0.073], [bend(n, 0.245, t - k), 0.066, 0.071]], 9, Y);
    M.mat(m.dark, 215, 60); hose([[q(-0.005, 0.1), 0.05, 0.055], [q(0, 0.02), 0.05, 0.06], [q(0.005, -0.03), 0.052, 0.068]], 8, Y); hose([[q(-0.082, -0.045), 0.02, 0.02], [q(-0.075, -0.045), 0.045, 0.044], [q(0.03, -0.04), 0.05, 0.052], [q(0.13, -0.055), 0.053, 0.038], [q(0.185, -0.062), 0.04, 0.03], [q(0.2, -0.066), 0.012, 0.012]], 9, Y);
  }
  suit(); const body = [[H - 0.07, 0.13, 0.09], [H - 0.02, 0.165, 0.115], [H + 0.07, 0.17, 0.118], [H + 0.16, 0.156, 0.108], [H + 0.29, 0.176, 0.12], [H + 0.41, 0.196, 0.124], [H + 0.475, 0.186, 0.108], [H + 0.52, 0.13, 0.085], [H + 0.55, 0.07, 0.068]]; hose(body.map(([z, w, d]) => [at(z), w, d]), 14, Y);
  const V = [[H + 0.0, 0.18, 0.13], [H + 0.07, 0.184, 0.132], [H + 0.16, 0.172, 0.123], [H + 0.29, 0.191, 0.135], [H + 0.4, 0.207, 0.138], [H + 0.47, 0.19, 0.12], [H + 0.512, 0.145, 0.1], [H + 0.53, 0.1, 0.085]]; M.mat(m.vest, 255, 40); hose(V.map(([z, w, d]) => [at(z), w, d]), 16, Y);
  const wide = (z) => { let i = 0; while (i < V.length - 2 && V[i + 1][0] < z) i++; const k = Math.min(1, Math.max(0, (z - V[i][0]) / (V[i + 1][0] - V[i][0]))); return [V[i][1] + (V[i + 1][1] - V[i][1]) * k + 0.004, V[i][2] + (V[i + 1][2] - V[i][2]) * k + 0.004]; }, tape = (L, a0, a1, n) => hose(L.map((z) => [at(z), ...wide(z)]), n, Y, a0, a1);
  M.mat(m.white, 255, 110); tape([H + 0.075, H + 0.125], 0, 1, 16); tape([H + 0.215, H + 0.265], 0, 1, 16); for (const c of [0.14, 0.36, 0.64, 0.86]) tape([H + 0.265, H + 0.32, H + 0.4, H + 0.46, H + 0.5], c - 0.021, c + 0.021, 1);
  for (const { s, w } of legs) {
    const b = 0.16 + 0.55 * go + Math.max(0, w) * 0.4, z = H + 0.46, h = [x(z), s * 0.19, z], e = bend(h, 0.29, w, s * 0.05), g = bend(e, 0.2, w + b, -s * 0.015), o = bend(g, 0.09, w + b + 0.1, -s * 0.012);
    suit(); hose([[[h[0], s * 0.13, z + 0.035], 0.05, 0.055], [[h[0], s * 0.19, z + 0.012], 0.062, 0.066], [bend(h, 0.07, w, s * 0.018), 0.058, 0.062], [bend(h, 0.2, w, s * 0.036), 0.05, 0.053], [e, 0.046, 0.05], [bend(e, 0.1, w + b, -s * 0.008), 0.043, 0.046], [g, 0.036, 0.04]], 9, Y);
    M.mat(m.white, 255, 90); hose([[bend(h, 0.16, w, s * 0.03), 0.056, 0.059], [bend(h, 0.2, w, s * 0.036), 0.054, 0.057]], 9, Y); M.mat(m.rubber, 255, 40); hose([[g, 0.034, 0.038], [bend(g, 0.04, w + b, -s * 0.004), 0.033, 0.045], [o, 0.028, 0.045], [bend(o, 0.05, w + b + 0.3), 0.02, 0.032], [bend(o, 0.072, w + b + 0.4), 0.006, 0.01]], 8, Y);
  }
  const N = H + 0.55, c = (dx, dz) => [x(N) + 0.02 + dx, 0, N + dz]; M.mat(m.skin, 255, 30); hose([[c(-0.012, -0.03), 0.054, 0.056], [c(-0.005, 0.04), 0.052, 0.056], [c(0.012, 0.065), 0.056, 0.07], [c(0.01, 0.11), 0.07, 0.09], [c(0.004, 0.16), 0.075, 0.097], [c(0, 0.215), 0.074, 0.094]], 12, Y); M.cube(...c(0.1, 0.105), 0.022, 0.024, 0.04);
  M.mat(m.dark, 180, 30); hose([[c(-0.004, 0.135), 0.077, 0.099], [c(-0.004, 0.16), 0.077, 0.1]], 12, Y); M.mat(m.dark, 120, 120); hose([[c(0.012, 0.168), 0.073, 0.1], [c(0.012, 0.198), 0.073, 0.098]], 6, Y, 0.1, 0.4);
  M.mat(m.white, 255, 120); hose([[c(0.028, 0.196), 0.112, 0.152], [c(0.024, 0.205), 0.115, 0.156], [c(0.008, 0.212), 0.104, 0.128], [c(0, 0.255), 0.1, 0.121], [c(-0.004, 0.292), 0.082, 0.1], [c(-0.006, 0.316), 0.05, 0.062], [c(-0.006, 0.323), 0.006, 0.008]], 16, Y); hose([[c(0.028, 0.196), 0.112, 0.152], [c(0.028, 0.197), 0.02, 0.03]], 16, Y); M.beam(c(-0.09, 0.285), c(0.085, 0.297), 0.022, 0.05);
  M.mat(m.dark, 235, 60); M.cube(x(H + 0.38) + 0.137, 0.1, H + 0.31, 0.034, 0.055, 0.105); M.beam([x(H + 0.42) + 0.14, 0.115, H + 0.41], [x(H + 0.5) + 0.14, 0.115, H + 0.52], 0.01, 0.01); M.frame(null); return M;
}
