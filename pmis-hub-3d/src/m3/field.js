/* Everything around the vessel: mooring, risers, subsea field, wells, export pipeline, onshore facility and LNG train.
   Depth and distances are compressed so that the whole project fits into one scene. */
import { mix, clamp } from './math.js';
import { DIM } from './fpso.js';

export const BED = -150, SHORE = [-250, 430], BLOCK = [-430, 560, -440, 606];
const { TX, KZ } = DIM, RAD = Math.PI / 180;
const at = (az, r, z) => [TX + r * Math.cos(az * RAD), r * Math.sin(az * RAD), z == null ? BED : z];
/** smooth curve through the points */
const curve = (P, n) => {
  const o = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], d = P[i + 2] || c;
    for (let k = 0; k < n; k++) { const t = k / n, u = t * t, w = u * t; o.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w))); }
  }
  o.push(P[P.length - 1]); return o;
};
const cut = (P, a, b) => P.slice(Math.round(a * (P.length - 1)), Math.round(b * (P.length - 1)) + 1);

export function field(V, f) {
  const { M, ob, E, S, U, m, plate } = V, q = V.sp.q == null ? 1 : V.sp.q, tag = (L, i) => (L && L[i]) || {};

  /* ground: one block cut out of the field, from the seabed up the slope to the coast, and the water above it as thin edges */
  const [x0, x1, y0, y1] = BLOCK, foot = BED - 24, ground = (x, y) => { const c = 392 + 7 * Math.sin(x * 0.017) + 4 * Math.sin(x * 0.041 + 1), t = clamp((y - c + 64) / 64, 0, 1), s = t * t * (3 - 2 * t), b = BED - 2 - 2 * (Math.sin(x * 0.013 + 1) * Math.cos(y * 0.011) + 0.6 * Math.sin(x * 0.031 + y * 0.027)); return b + (1.9 - b) * s; };
  ob('', 'bed', 'Seabed', {}); M.edge = false; {
    const nx = q ? 34 : 20, k = q ? 1 : 0.6, I = [], ys = []; for (const [a, b, n] of [[y0, 322, 24 * k], [322, 404, 14 * k], [404, y1, 4]]) for (let i = 0; i < Math.round(n); i++) ys.push(mix(a, b, i / Math.round(n))); ys.push(y1);
    for (const y of ys) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = ground(x, y), a = ground(x + 3, y) - ground(x - 3, y), b = ground(x, y + 3) - ground(x, y - 3), l = Math.hypot(a, b, 6); M.mat(z > -2 ? m.land : m.soil, 255, 10); I.push(M.v([x, y, z], [-a / l, -b / l, 6 / l])); }
    for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; M.tri(I[a], I[a + 1], I[a + nx + 2]); M.tri(I[a], I[a + nx + 2], I[a + nx + 1]); }
    M.mat(m.cut, 255, 10); const wall = (P) => { for (let i = 0; i + 1 < P.length; i++) { const [a, b] = [P[i], P[i + 1]]; M.quad([a[0], a[1], foot], [b[0], b[1], foot], [b[0], b[1], ground(...b)], [a[0], a[1], ground(...a)]); } }, xs = Array.from({ length: nx + 1 }, (_, i) => mix(x0, x1, i / nx)), back = (L) => L.slice().reverse();
    wall(xs.map((x) => [x, y0])); wall(ys.map((y) => [x1, y])); wall(back(xs).map((x) => [x, y1])); wall(back(ys).map((y) => [x0, y]));
    const sea = (x) => ys.reduce((p, y) => (ground(x, y) < 0 ? y : p), y0) + 4; M.poly([[x0, sea(x0), 0], [x0, y0, 0], [x1, y0, 0], [x1, sea(x1), 0]], 0, 200); for (const x of [x0, x1]) M.line([x, y0, ground(x, y0)], [x, y0, 0], 200);
  }

  /* mooring legs: suction pile, ground chain, polyester, top chain; build order from the pile to the turret */
  const nl = f.legs || 12, cl = nl % 4 === 0 && nl < 12 ? 4 : 3, per = Math.ceil(nl / cl), mu = U('moor', U('trt'));
  for (let i = 0; i < nl; i++) {
    const c = Math.floor(i / per), az = (cl === 3 ? [60, 180, 300] : [45, 135, 225, 315])[c] + ((i % per) - (per - 1) / 2) * 7, t = tag(f.leg, i), L = [];
    for (let k = 0; k <= 26; k++) { const u = k / 26; L.push(at(az, mix(11, 316, u), KZ - 5 - (KZ - 5 - BED - 0.9) * (1 - Math.pow(1 - u, 1.45)))); } L.push(at(az, 350, BED + 0.8), at(az, 384, BED + 0.8));
    ob(mu, 'moor', t.n || 'Mooring leg ' + (i + 1), { d: 'MOR', tag: t.id, leg: i }); const o = (p) => 1 - Math.hypot(p[0] - TX, p[1]) / 392;
    M.ord(o); M.mat(m.chain, 255, 60).pipe(L.slice(0, 5), 0.75, 6, 0); M.mat(m.rope, 255, 30).pipe(L.slice(4, 23), 0.95, 6, 0); M.mat(m.chain, 235, 60).pipe(L.slice(22), 0.8, 6, 0); M.mat(m.dark, 255); for (const k of [4, 22]) M.cube(L[k][0], L[k][1], L[k][2] - 1.2, 3, 3, 2.4);
    const p = at(az, 388); M.mat(m.sub, 255, 80).cyl([p[0], p[1], BED - 14], [p[0], p[1], BED + 4], 3.6, 3.6, S(20), 2, 100); M.mat(m.dark, 235).cube(p[0], p[1], BED + 4, 2, 2, 1.4);
  }

  /* drill centres: manifold, trees, wells */
  const DC = [{ az: 27, r: 262 }, { az: -27, r: 262 }, { az: 240, r: 300 }], nm = f.manifolds || 3, nt = f.trees || 16, two = (k, i) => { const L = U(k, ['F60']); return Array.isArray(L) ? L[Math.min(L.length - 1, i < nt * 0.75 || L.length < 2 ? 0 : L.length - 1)] : L; }, share = nm === 3 ? [0.375, 0.75, 1] : Array.from({ length: nm }, (_, i) => (i + 1) / nm); let tr = 0;
  DC.slice(0, nm).forEach((d, k) => {
    const c = at(d.az, d.r), t = tag(f.man, k); d.c = c; ob(U('man'), 'sps', t.n || 'Manifold ' + (k + 1), { d: 'SUB', tag: t.id }); M.ord((p) => (p[2] - BED + 1) / 14); M.edge = true; M.mat(m.dark, 245).cube(c[0], c[1], BED, 25, 17, 1.6); M.edge = false; M.mat(m.sub, 255, 80);
    for (const x of [-10, 0, 10]) for (const y of [-6.4, 6.4]) M.beam([c[0] + x, c[1] + y, BED + 1.6], [c[0] + x, c[1] + y, BED + 8], 0.9, 0.9); for (const y of [-6.4, 6.4]) M.beam([c[0] - 10, c[1] + y, BED + 8], [c[0] + 10, c[1] + y, BED + 8], 0.9, 0.9); for (const x of [-10, 0, 10]) M.beam([c[0] + x, c[1] - 6.4, BED + 8], [c[0] + x, c[1] + 6.4, BED + 8], 0.9, 0.9);
    M.mat(m.gas, 255, 100); for (const y of [-2.6, 2.6]) M.cyl([c[0] - 12, c[1] + y, BED + 4.4], [c[0] + 12, c[1] + y, BED + 4.4], 1.1, 1.1, S(12), 3); M.mat(m.liq); for (const x of [-7, -2.4, 2.4, 7]) M.cyl([c[0] + x, c[1] - 6, BED + 5], [c[0] + x, c[1] + 6, BED + 5], 0.6, 0.6, S(8), 3); M.mat(m.pack, 255, 80); for (const x of [-7, 7]) M.cube(c[0] + x, c[1], BED + 6, 3, 3, 3);
    const e = Math.round(share[k] * nt), n = e - tr; for (let j = 0; j < n; j++, tr++) {
      const a = (j / n) * 6.2832 + 0.5, x = c[0] + 40 * Math.cos(a), y = c[1] + 34 * Math.sin(a), w = tag(f.tree, tr), z = BED;
      ob(two('trees', tr), 'sps', w.n || 'Subsea tree ' + (tr + 1), { d: 'SUB', tag: w.id }); M.ord((p) => (p[2] - BED) / 10); M.mat(m.dark, 240).cube(x, y, z, 7.4, 7.4, 1); M.mat(m.sub, 255, 80); for (const i of [-2.6, 2.6]) for (const l of [-2.6, 2.6]) M.beam([x + i, y + l, z + 1], [x + i, y + l, z + 7], 0.6, 0.6); for (const i of [-2.6, 2.6]) { M.beam([x + i, y - 2.6, z + 7], [x + i, y + 2.6, z + 7], 0.6, 0.6); M.beam([x - 2.6, y + i, z + 7], [x + 2.6, y + i, z + 7], 0.6, 0.6); } M.mat(m.mach, 255, 120).cube(x, y, z + 1, 2.4, 2.4, 5.4); M.cyl([x, y, z + 6.4], [x, y, z + 9], 0.9, 0.9, S(10), 2);
      M.mat(m.gas, 250, 90).pipe([[x - 1.5 * Math.cos(a), y - 1.5 * Math.sin(a), z + 4], [x - 6 * Math.cos(a), y - 6 * Math.sin(a), z + 4], [x - 6 * Math.cos(a), y - 6 * Math.sin(a), z + 11], [c[0] + 14 * Math.cos(a), c[1] + 9.5 * Math.sin(a), z + 11], [c[0] + 14 * Math.cos(a), c[1] + 9.5 * Math.sin(a), z + 4.4], [c[0] + 9 * Math.cos(a), c[1] + 5 * Math.sin(a), z + 4.4]], 0.6, S(8), 2.4);
      const b = tag(f.well, tr); ob(two('wells', tr), 'well', b.n || 'Well ' + (tr + 1), { d: 'COM', tag: b.id }); M.ord((p) => (BED - p[2]) / 92); const h = 34 + (tr % 3) * 14; M.mat(m.bore, 255, 40).pipe(curve([[x, y, BED - 1], [x, y, BED - 26], [x + 0.3 * h * Math.cos(a), y + 0.3 * h * Math.sin(a), BED - 54], [x + h * Math.cos(a), y + h * Math.sin(a), BED - 88]], 5), 1.1, 6, 0); M.mat(m.dark).cyl([x, y, BED - 4], [x, y, BED + 0.6], 1.8, 1.8, S(10), 0); M.mat(m.sub).cyl([x + h * Math.cos(a), y + h * Math.sin(a), BED - 88], [x + 1.12 * h * Math.cos(a), y + 1.12 * h * Math.sin(a), BED - 91], 1.8, 1.8, 8, 3);
    }
  });

  /* risers (lazy wave), flowlines, umbilicals */
  const nr = f.risers || 8, EX = at(120, 246), dest = Array.from({ length: nr }, (_, i) => (i === nr - 1 ? 3 : [0, 1, 0, 1, 2, 0, 2][i % 7] % Math.max(1, nm))), cnt = {};
  dest.forEach((k, i) => {
    const c = k === 3 ? EX : DC[k].c, j = (cnt[k] = (cnt[k] || 0) + 1) - 1, a0 = Math.atan2(c[1], c[0] - TX), a = a0 / RAD + (k === 3 ? 0 : (j - 1) * 5.5), r = Math.hypot(c[0] - TX, c[1]), t = tag(f.riser, i), z0 = KZ - 5;
    const L = curve([at(a, 6.5, z0), at(a, 17, -66), at(a, 38, -104), at(a, 64, -112), at(a, 92, -96), at(a, 118, -90), at(a, 144, -106), at(a, 170, -138), at(a, 192, BED + 1.2)], 5);
    ob(U('rsr'), 'rsr', t.n || (k === 3 ? 'Gas export riser' : 'Riser ' + (i + 1)), { d: 'SUB', tag: t.id }); M.ord((p) => 1 - Math.hypot(p[0] - TX, p[1]) / 200); M.mat(k === 3 ? m.yel : m.pack, 255, 80).pipe(L, 0.85, 8, 0); M.mat(m.buoy, 255, 60); const B = cut(L, 0.5, 0.78); for (let n = 0; n + 1 < B.length; n++) { const p = B[n], w = B[n + 1]; M.cyl(p, [mix(p[0], w[0], 0.6), mix(p[1], w[1], 0.6), mix(p[2], w[2], 0.6)], 1.9, 1.9, S(10), 3); }
    if (k !== 3) { const g = tag(f.flow, i), e = [c[0] - 12 * Math.cos(a0) - 3 * (j - 1) * Math.sin(a0), c[1] - 12 * Math.sin(a0) + 3 * (j - 1) * Math.cos(a0), BED + 1.2]; ob(U('flow'), 'flow', g.n || 'Flowline ' + (i + 1), { d: 'SUB', tag: g.id }); M.ord((p) => (Math.hypot(p[0] - TX, p[1]) - 190) / 80); M.mat(m.pack, 235, 60).pipe([at(a, 192, BED + 1.2), at(a, r - 40, BED + 1.2), e], 0.85, 8, 8); }
  });
  DC.slice(0, nm).forEach((d, k) => { const a = d.az + (k === 1 ? -15 : 15), t = tag(f.umb, k); ob(U('umb'), 'umb', t.n || 'Umbilical ' + (k + 1), { d: 'SUB', tag: t.id }); M.ord((p) => 1 - Math.hypot(p[0] - TX, p[1]) / 300); M.mat(m.green, 255, 60).pipe(curve([at(a, 6.5, KZ - 5), at(a, 16, -70), at(a, 36, -110), at(a, 62, -116), at(a, 90, -98), at(a, 112, -96), at(a, 138, -120), at(a, 166, BED + 1), at(a, 200, BED + 0.9), at(d.az + (a - d.az) * 0.5, d.r - 26, BED + 0.9), [d.c[0], d.c[1] + (a > d.az ? 8 : -8), BED + 1]], 4), 0.55, 6, 0); });

  /* export pipeline: end termination, route to the coast */
  const pu = U('pipe'), [sx, sy] = SHORE; ob(pu, 'pipe', 'Pipeline end termination', { d: 'SUB' }); M.ord(0.5); M.edge = true; M.mat(m.dark, 245).cube(EX[0], EX[1], BED, 17, 11, 1.4); M.edge = false; M.mat(m.sub, 255, 80); for (const x of [-7, 7]) for (const y of [-4, 4]) M.beam([EX[0] + x, EX[1] + y, BED + 1.4], [EX[0] + x * 0.5, EX[1] + y * 0.5, BED + 7], 0.7, 0.7); M.cyl([EX[0] - 6, EX[1], BED + 3.6], [EX[0] + 6, EX[1], BED + 3.6], 1.2, 1.2, S(12), 3);
  const R = curve([[EX[0] - 6, EX[1] + 1, 0], [-70, 262, 0], [-140, 314, 0], [-172, 340, 0], [-190, 357, 0], [-208, 374, 0], [-228, 392, 0], [-282, 395, 0]], 6).map((p, i) => [p[0], p[1], i ? ground(p[0], p[1]) + 1.5 : BED + 2]), kp = Math.max(1, Math.min(12, f.kp && f.kp.length ? f.kp.length : 4));
  for (let k = 0; k < kp; k++) { const t = tag(f.kp, k); ob(t.u || pu, 'pipe', t.n || 'Pipeline section ' + (k + 1), { d: 'SUB', tag: t.id, kp: k }); const C = cut(R, k / kp, (k + 1) / kp), xa = C[0][0], xb = C[C.length - 1][0]; M.ord((p) => (p[0] - xa) / (xb - xa)); M.mat(k % 2 ? m.yel : m.gas, 255, 80).pipe(C, 1.2, 8, 0); }          // each section is laid from its own start

  /* coast block with the receiving facility and the LNG train */
  M.edge = true;
  const G = (x, y) => [sx + x, sy + 60 + y - 33, 2], pad = (u, x, y, l, w, nme) => { ob(u, 'civ', nme, { d: 'CIV' }); M.ord(0.2); M.mat(m.conc, 255, 20); const p = G(x, y); plate(p[0], p[1], p[0] + l, p[1] + w, 2.5, 0.6, 9); };
  const part = (u, k, nme, d, x, y, fn, cl) => { ob(u, k, nme, { d, cl }); M.ord((p) => (p[2] - 2) / 34); M.frame([sx + x, sy + 27 + y, 2.5]); V.resetN(); fn(); M.frame(null); };
  const orf = U('orf'), lng = U('lng'), pipes = (u, nme, L) => part(u, 'pip', nme, 'PIP', 0, 0, () => { for (const [p, r, c] of L) M.mat(c, 255, 100).pipe(p, r, S(8)); });
  pad(orf, -82, -56, 84, 62, 'Receiving facility foundations');
  part(orf, 'eq', 'Slug catcher', 'MEC', -46, -22, () => { for (let i = 0; i < 9; i++) M.mat(m.ves, 255, 110).cyl([-30, i * 2.6, 1.8], [26, i * 2.6, 2.6], 0.95, 0.95, S(14), 3, 60); M.mat(m.steel, 235); for (const x of [-24, -8, 8, 22]) M.cube(x, 10.4, 0, 0.8, 23, 1.2); M.mat(m.gas, 255, 100).cyl([-31, -1.5, 2], [-31, 22.6, 2], 1.1, 1.1, S(12), 3); }, 'V');
  part(orf, 'eq', 'Pig receiver', 'MEC', -50, -48, () => { M.mat(m.yel, 255, 90).cyl([-9, 0, 2], [4, 0, 2], 0.9, 0.9, S(14), 3, 80); M.cyl([4, 0, 2], [9, 0, 2], 1.4, 1.4, S(14), 3, 80); M.mat(m.steel).cube(-4, 0, 0, 1, 2, 1.2); M.cube(6, 0, 0, 1, 2, 0.8); }, 'V');
  part(orf, 'eq', 'Filter separators', 'MEC', -22, -46, () => { E.vh(0, -4, 0, 12, 1.5, m.gas); E.vh(0, 2.4, 0, 12, 1.5, m.gas); }, 'V'); part(orf, 'eq', 'Fiscal metering skid', 'INS', -8, -20, () => { M.mat(m.steel).cube(0, 0, 0, 13, 9, 0.4); for (const y of [-3, -1, 1, 3]) M.mat(m.gas, 255, 100).cyl([-6, y, 1.8], [6, y, 1.8], 0.42, 0.42, S(10), 3); M.mat(m.pack, 255, 90); for (const y of [-3, -1, 1, 3]) M.cube(0, y, 1.3, 1.6, 0.9, 1.5); }, 'X');
  part(U('orf2'), 'lq', 'Control building', 'CIV', -10, 2 - 6, () => { E.bx(0, 0, 0, 16, 8, 5, m.white); }, 'X'); part(orf, 'eq', 'Vent stack', 'MEC', -76, 4, () => { M.mat(m.steel, 255).lattice([0, 0, 0], [0, 0, 34], 3.4, 1.4, 9, 0.3); M.mat(m.gas, 255, 90).cyl([0, 0, 0], [0, 0, 36], 0.5, 0.5, S(10), 2); }, 'F');
  pipes(orf, 'Receiving facility piping', [[[[-32, -62, ground(sx - 32, sy - 35) - 1], [-32, -48, 2.2], [-58, -48, 4.6], [-78, -48, 4.6], [-78, -23, 4.6], [-77, -10, 4.6]], 0.8, m.gas], [[[-20, -12, 4.4], [-14, -12, 6], [-28, -34, 6], [-28, -40, 6.4]], 0.6, m.gas], [[[-16, -44, 5], [-4, -44, 5], [-4, -30, 5], [-14.4, -20, 4.3]], 0.6, m.gas], [[[-1.5, -20, 4.3], [8, -20, 4.3], [8, 10, 4.3], [34, 10, 7.5]], 0.6, m.gas]]);
  pad(lng, 14, -14, 126, 136, 'LNG train foundations');
  part(lng, 'eq', 'Main cryogenic exchanger', 'MEC', 46, 26, () => { M.mat(m.steel, 245).cube(0, 0, 0, 11, 11, 3); E.vv(0, 0, 2, 44, 3); for (const z of [14, 26, 38]) { M.mat(m.grate).cube(0, 0, z, 9.4, 9.4, 0.2); M.rail([[-4.7, -4.7, z + 0.2], [4.7, -4.7, z + 0.2], [4.7, 4.7, z + 0.2], [-4.7, 4.7, z + 0.2]], 1); } }, 'E');
  part(lng, 'eq', 'Gas treatment columns', 'MEC', 28, 6, () => { E.vv(0, 0, 0, 27, 1.9); E.vv(8, 0, 0, 24, 1.6); E.vv(16, 0, 0, 20, 1.5); }, 'C'); part(U('lngR'), 'eq', 'Refrigerant compressors', 'MEC', 64, 4, () => { E.tr(0, 0, 0, { up: 8, st: 12, lp: [[11.6, 1.7], [15.6, 1.5]] }); E.tr(0, 9, 0, { up: 8, st: 12, lp: [[11.6, 1.7], [15.6, 1.5]] }); }, 'K');
  part(U('lngR'), 'eq', 'Air cooler bank', 'MEC', 88, 34, () => { M.mat(m.steel); for (let x = -20; x <= 20; x += 8) for (const y of [-5, 5]) M.beam([x, y, 0], [x, y, 9], 0.6, 0.6); M.mat(m.alu, 250, 80).cube(0, 0, 9, 42, 11, 1.6); for (let x = -18; x <= 18; x += 6) for (const y of [-2.7, 2.7]) { M.mat(m.pack, 255).cyl([x, y, 10.6], [x, y, 11.6], 2.3, 2.5, S(18), 0, 80); M.mat(m.dark, 215).cyl([x, y, 10.7], [x, y, 10.8], 2.2, 2.2, S(16), 2); } }, 'E');
  for (const [i, x] of [[1, 56], [2, 106]]) part(U('lngS'), 'eq', 'LNG storage tank ' + i, 'CIV', x, 88, () => { M.mat(m.white, 255, 60).cyl([0, 0, 0], [0, 0, 25], 20, 20, S(48), 0, 70); M.dish([0, 0, 25], [0, 0, 1], 20, 7, S(48)); M.mat(m.grate, 245).cyl([0, 0, 24.6], [0, 0, 25], 20.7, 20.7, S(48), 2, 80); M.mat(m.steel).lattice([22.4, 0, 0], [22.4, 0, 30], 3, 3, 8, 0.3); M.mat(m.wat, 255, 90).pipe([[0, -14, 31], [0, -23, 31], [0, -23, 2]], 0.6, S(8)); }, 'T');
  part(lng, 'eq', 'Train C substation', 'ELE', 118, 6, () => E.bx(0, 0, 0, 20, 10, 6, m.white), 'X'); pipes(U('lngT'), 'Train C piping', [[[[34, 10, 7.5], [40, 14, 9], [120, 14, 9]], 0.6, m.gas], [[[24, 15.6, 9], [120, 15.6, 9]], 0.5, m.wat], [[[24, 17, 9], [120, 17, 9]], 0.5, m.liq], [[[46, 22, 30], [56, 22, 30], [56, 40, 9], [56, 64, 9]], 0.7, m.wat], [[[84, 40, 9], [84, 58, 9], [106, 58, 9], [106, 64, 9]], 0.6, m.wat]]);
  part(U('lngT'), 'str', 'Train C pipe rack', 'STR', 0, 0, () => { M.mat(m.steel, 255); for (let x = 22; x <= 122; x += 10) { for (const y of [12, 19]) M.beam([x, y, 0], [x, y, 8.4], 0.5, 0.5); M.beam([x, 12, 8.4], [x, 19, 8.4], 0.4, 0.5); } });
  /* tie-in stations: the areas without another drawing, at the end of the lines that lead to them */
  const tie = (u, x, y, L) => {
    pad(u, x - 11, y - 8, 22, 16, 'Tie-in foundation'); part(u, 'pip', 'Tie-in lines and valves', 'PIP', x, y, () => {
      L.forEach(([c, P], i) => { const v = (i - (L.length - 1) / 2) * 4.4; M.mat(c, 255, 100).pipe(P.concat([[-9, v, 1.9], [13, v, 1.9], [15.5, v, -1.5]]), 0.6, S(10)); M.mat(m.pack, 255, 90); for (const q of [-4, 5]) { M.cube(q, v, 1, 1.9, 1.8, 1.8); M.cyl([q, v, 2.8], [q, v, 4.1], 0.18, 0.18, S(6)); M.cyl([q, v, 4.1], [q, v, 4.4], 1, 1, S(12), 3); } });
      M.mat(m.steel); for (const q of [-8, 1, 9]) M.cube(q, 0, 0, 0.6, L.length * 4.4, 1.3);
    });
  };
  const [dom, ops] = (V.sp.unit || {}).tie || [[], []], near = (i, P) => (i ? [] : P); dom.forEach((u, i) => tie(u, 24, -38 - i * 22, [[m.gas, near(i, [[-16, 18, 4.3], [-16, 0, 4.3], [-12, 0, 1.9]])]]));
  ops.forEach((u, i) => tie(u, 153, 15 + i * 22, [[m.gas, -1], [m.wat, 0.6], [m.liq, 2]].map(([c, y], n) => [c, near(i, [[-33, y, 9], [-16 + n, y, 9], [-16 + n, (n - 1) * 4.4, 9], [-16 + n, (n - 1) * 4.4, 1.9]])])));
  M.edge = true; M.frame(null);
  return V;
}
