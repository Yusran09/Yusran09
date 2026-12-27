/* Parts that a design model shows from close by: rolled steel, gratings, handrails, flanged pipework, valves by type, instruments, cable ladders.
   Every part marks its size class (see geom.js), so that a bolt costs nothing when it would be smaller than a pixel. */
import { sub, mul, cross, norm, len } from './math.js';

export function kit(M, m, lo) {
  const G = (r) => { const n = r < 0.05 ? 5 : r < 0.1 ? 7 : r < 0.2 ? 10 : r < 0.45 ? 14 : r < 1 ? 18 : r < 1.8 ? 26 : 34; return lo ? Math.max(5, Math.round(n * 0.65)) : n; };          // sides of a round part
  const at = (p, d, k, u, h, s, w) => [0, 1, 2].map((i) => p[i] + d[i] * k + (u ? u[i] * h : 0) + (s ? s[i] * w : 0)), X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  const keep = (f) => { const a = M.m, b = M.s, c = M.g, k = M.k; f(); M.mat(a, b, c).cls(k); }, bar = (a, b, r, n) => M.cyl(a, b, r, r, n || G(r), 3), run = (a, b, st) => { const n = Math.max(1, Math.round(len(sub(b, a)) / st)); return Array.from({ length: n + 1 }, (_, i) => a.map((v, k) => v + ((b[k] - v) * i) / n)); };

  /* ---------------- steel ---------------- */
  /** floor of a level: plate or grating, with beams below; the fine mesh lets the corner shading show what stands on it */
  const deck = (x0, y0, x1, y1, z, solid, beams = 2.07) => {
    const fine = M.mid ? 2.4 : 1.1, nx = Math.max(1, Math.round((x1 - x0) / fine)), ny = Math.max(1, Math.round((y1 - y0) / fine)); M.mat(solid ? m.deck : m.grate, solid ? 250 : 255, 30).cls(solid ? 0 : 8);
    for (const [zz, n] of [[z, 1], [z - 0.05, -1]]) { const I = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) I.push(M.v([x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, zz], [0, 0, n])); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; M.tri(I[a], I[a + 1], I[a + nx + 2]); M.tri(I[a], I[a + nx + 2], I[a + nx + 1]); } }
    M.note('deck', { a: M.w([x0, y0, z]), b: M.w([x1, y1, z]), s: solid ? 1 : 0 }); M.mat(m.steel, 235, 45).cls(2).block(x0, y0, z - 0.08, x1, y1, z + (solid ? 0.1 : 0.01), 'zZ'); if (!solid) { M.cls(4); for (let x = x0 + 1; x < x1; x += 1) M.block(x - 0.012, y0, z - 0.05, x + 0.012, y1, z + 0.004, 'yYz'); }
    if (beams) { const n = Math.round((x1 - x0) / beams); M.mat(m.steel, 245, 45).cls(1); for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; M.sec([x, y0, z - 0.25], [x, y1, z - 0.25], 0.32, 0.18, 0.016); } }
  };
  /** handrail of tube with knee rail and toe plate; M.mid = drawing of the whole vessel: rails and ladders are lines */
  const hand = (pts, close, h = 1.1) => {
    if (M.Q) M.note('rail', { p: (close ? pts.concat([pts[0]]) : pts).map((p) => M.w(p)) }); if (M.mid) { M.rail(pts, close, h); return; }
    M.mat(m.yel, 235, 70); for (let i = 0; i + 1 < pts.length + (close ? 1 : 0); i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], L = len(sub(b, a)), n = Math.max(1, Math.round(L / 1.7)), d = norm(sub(b, a)); if (L < 0.2) continue; const up = (p, k) => [p[0], p[1], p[2] + k];
      M.cls(3); bar(up(a, h), up(b, h), 0.026, 6); M.cls(4); bar(up(a, h * 0.52), up(b, h * 0.52), 0.02, 5); M.cls(3); for (let k = 0; k <= n; k++) { const p = at(a, d, (L * k) / n); bar(p, up(p, h), 0.024, 5); } if (Math.abs(d[2]) < 0.1) M.cls(3).beam(up(a, 0.07), up(b, 0.07), 0.012, 0.13);
    }
  };
  /** stair along x from z0 to z1 between y and y + 1 */
  const stair = (x, y, z0, z1, l) => {
    M.note('stair', { a: M.w([x, y + 0.475, z0]), b: M.w([x + l, y + 0.475, z1]) }); const n = Math.round((z1 - z0) / 0.21), w = 0.95; M.mat(m.steel, 235, 45).cls(1); for (const o of [0, w]) M.sec([x, y + o, z0 - 0.02], [x + l, y + o, z1 - 0.02], 0.28, 0.09, 0.014); M.mat(m.grate, 255, 30).cls(10); for (let i = 1; i < n; i++) { const c = x + (l * i) / n, z = z0 + ((z1 - z0) * i) / n; M.block(c - 0.14, y + 0.02, z - 0.035, c + 0.14, y + w - 0.02, z); }
    for (const o of [0, w]) hand([[x, y + o, z0 + 0.05], [x + l, y + o, z1 + 0.05]], 0, 1.05);
  };
  /** ladder with safety cage; d = side of the climber */
  const ladder = (x, y, z0, z1, d) => {
    const s = [-d[1], d[0], 0], p = (z, a, b) => [x + s[0] * a + d[0] * b, y + s[1] * a + d[1] * b, z]; M.note('ladder', { a: M.w([x, y, z0]), b: M.w([x, y, z1]) }); if (M.mid) { M.mat(m.yel); for (const o of [-0.23, 0.23]) M.line(p(z0, o, 0), p(z1 + 1.1, o, 0), 150, 6); for (let z = z0 + 0.6; z < z1; z += 0.6) M.line(p(z, -0.23, 0), p(z, 0.23, 0), 150, 4); if (z1 - z0 > 3.4) for (const o of [-0.3, 0, 0.3]) M.line(p(z0 + 2.3, o, 0.66), p(z1 + 1.1, o, 0.66), 150, 4); return; } M.mat(m.yel, 235, 70).cls(3); for (const o of [-0.23, 0.23]) M.beam(p(z0, o, 0), p(z1 + 1.1, o, 0), 0.012, 0.06, 1); M.cls(4); for (let z = z0 + 0.3; z < z1 + 0.05; z += 0.3) bar(p(z, -0.23, 0), p(z, 0.23, 0), 0.013, 5);
    if (z1 - z0 < 3.4) return; const C = [-1, -0.75, -0.4, 0, 0.4, 0.75, 1].map((k) => [0.36 * Math.sin(k * 1.7), 0.08 + 0.62 * Math.cos(k * 1.7)]); M.cls(3); for (let z = z0 + 2.3; z < z1 + 1.1; z += 0.9) for (let i = 0; i + 1 < C.length; i++) M.beam(p(z, ...C[i]), p(z, ...C[i + 1]), 0.05, 0.01); for (const i of [0, 2, 3, 4, 6]) M.beam(p(z0 + 2.3, ...C[i]), p(z1 + 1.1, ...C[i]), 0.035, 0.01);
  };

  /* ---------------- pipework ---------------- */
  /** pair of flanges with stud bolts */
  const flg = (p, d, r, one) => keep(() => {
    M.note('flg', { p: M.w(p), r, one: one ? 1 : 0 });
    const R = r * 1.45 + 0.065, t = 0.035 + r * 0.13, n = r > 0.25 ? 12 : r > 0.1 ? 8 : 4, s = G(R); M.s = 225; M.cls(r > 0.2 ? 1 : r > 0.07 ? 2 : 3); bar(at(p, d, -t), at(p, d, -0.01), R, s); if (!one) bar(at(p, d, 0.01), at(p, d, t), R, s);
    if (r < 0.05) return; M.mat(m.dark, 255, 130).cls(5); for (const [q] of M.ring(p, d, R - 0.03 - r * 0.07, n)) bar(at(q, d, -t * 1.6), at(q, d, one ? 0.02 : t * 1.6), 0.014 + r * 0.032, 4);
  });
  /** line with smooth bends and weld seams; o.ins = insulated: metal jacket with bands */
  const line = (pts, r, mt, o = {}) => {
    if (M.Q) M.note('pipe', { p: pts.filter((p, i) => !i || len(sub(p, pts[i - 1])) > 1e-4).map((p) => M.w(p)), r, ins: o.ins ? 1 : 0 }); const g = o.ins ? r + 0.06 : r, c = g > 0.14 ? 0 : g > 0.06 ? 2 : 4; M.mat(o.ins ? m.alu : mt, 255, o.ins ? 150 : 110).cls(c).pipe(pts, g, G(g), g * 3, g > 0.09 ? 5 : 3); if (g < 0.09) return;
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], L = len(sub(b, a)), d = norm(sub(b, a)), e = Math.min(g * 3, L * 0.45), L0 = i ? e : 0, L1 = L - (i + 2 < pts.length ? e : 0), n = o.ins ? Math.floor((L1 - L0) / 0.9) : 0; const w = (k, l, q) => M.cyl(at(a, d, k - l), at(a, d, k + l), g * q, g * q, G(g), 0); M.mat(o.ins ? m.alu : mt, o.ins ? 205 : 185, 60).cls(5); if (i) w(L0, 0.014, 1.03); if (i + 2 < pts.length) w(L1, 0.014, 1.03); M.cls(4); for (let k = 1; k <= n; k++) w(L0 + ((L1 - L0) * k) / (n + 1), 0.02, 1.02); if (o.band && L > 3) { M.mat(o.band, 255, 60).cls(3); w(L / 2, 0.11, 1.015); } }
  };
  /** support below a horizontal run: shoe on a beam, carried by a post on the floor z0 or hung from above (z0 > pipe) */
  const sup = (p, ax, r, z0) => keep(() => {
    M.note('sup', { p: M.w(p), r }); const c = ax ? X : Y, h = p[2] - r - 0.1, w = r + 0.22, q = [p[0], p[1], h - 0.07]; M.mat(m.steel, 230, 45).cls(3); const l = ax ? [0.02, 0.18] : [0.18, 0.02]; M.block(p[0] - l[0], p[1] - l[1], h, p[0] + l[0], p[1] + l[1], p[2] - r * 0.8); M.cls(2).sec(at(q, c, -w), at(q, c, w), 0.14, 0.14, 0.014);
    if (z0 > p[2]) { M.cls(4); for (const k of [-1, 1]) bar(at(q, c, k * (w - 0.04)), at([q[0], q[1], z0], c, k * (w - 0.04)), 0.014, 5); } else if (h - z0 > 0.3) { M.sec([q[0], q[1], z0], [q[0], q[1], h - 0.14], 0.15, 0.15, 0.015); M.cls(3).cube(q[0], q[1], z0, 0.32, 0.32, 0.025); }
  });
  const wheel = (p, u, R) => { M.mat(m.red, 255, 80).cls(2).torus(p, u, R, 0.012 + R * 0.055, G(R * 2), 5); const s = Math.abs(u[2]) > 0.9 ? X : Z, t = norm(cross(u, s)), q = cross(t, u); M.cls(3); for (const d of [t, q]) bar(at(p, d, -R), at(p, d, R), 0.008 + R * 0.03, 5); bar(at(p, u, -R * 0.12), at(p, u, R * 0.16), R * 0.16, 7); };
  /** body of a valve between two flanges; returns the half length */
  const body = (p, d, r, k, mt) => { const L = r * (k || 2) + 0.08, s = G(r * 1.3); for (const e of [-1, 1]) flg(at(p, d, e * L), d, r); M.mat(mt || m.mach, 215, 100).cls(r > 0.1 ? 1 : 2); M.cyl(at(p, d, -L), at(p, d, -r * 0.75), r * 1.05, r * 1.3, s, 0); M.cyl(at(p, d, -r * 0.75), at(p, d, r * 0.75), r * 1.42, r * 1.42, s, 3); M.cyl(at(p, d, r * 0.75), at(p, d, L), r * 1.3, r * 1.05, s, 0); return L; };
  /** valves: p centre, d along the pipe, u to the operator, r pipe radius */
  const VLV = {
    /** hand valve: bonnet, yoke, rising stem and handwheel */
    hnd(p, d, u, r) { const s = cross(d, u); body(p, d, r); const g = G(r); M.cyl(p, at(p, u, r * 2), r * 1.05, r * 0.85, g, 0); bar(at(p, u, r * 1.9), at(p, u, r * 2.35), r * 1.3, g); M.cls(3); for (const k of [-1, 1]) M.beam(at(p, u, r * 2.3, s, k * r * 0.62), at(p, u, r * 3.7, s, k * r * 0.4), r * 0.24, r * 0.3); bar(at(p, u, r * 3.6), at(p, u, r * 3.95), r * 0.55, 8); M.mat(m.alu, 255, 160); bar(at(p, u, r * 2.3), at(p, u, r * 5.2), r * 0.13 + 0.004, 6); wheel(at(p, u, r * 4.15), u, r * 1.35 + 0.05); },
    /** shutdown valve: ball valve with spring-return actuator, gear case and position switch */
    esd(p, d, u, r) { const s = cross(d, u); body(p, d, r, 1.9); M.cyl(p, at(p, u, r * 2.1), r * 0.7, r * 0.7, G(r), 0); const c = at(p, u, r * 2.9), q = r * 0.95 + 0.04; M.mat(m.red, 245, 80).cls(1); M.beam(at(c, u, -r * 0.8), at(c, u, r * 0.8), r * 1.7, r * 1.7, 1); bar(at(c, s, r * 0.7), at(c, s, r * 4.4 + 0.2), q, G(q)); bar(at(c, s, -r * 0.7), at(c, s, -r * 3 - 0.1), q * 0.72, G(q)); M.mat(m.dark, 255, 90).cls(2); for (const k of [r * 0.75, r * 4.4 + 0.2]) bar(at(c, s, k - 0.02), at(c, s, k + 0.03), q * 1.08, G(q)); M.mat(m.pack, 255, 60).beam(at(c, u, r * 0.8), at(c, u, r * 0.8 + 0.16), 0.2, 0.16, 1); M.mat(m.alu, 255, 120).cls(4); M.pipe([at(c, s, r * 2, u, q), at(c, s, r * 2, u, q + 0.16), at(c, s, 0, u, q + 0.3)], 0.012, 5); },
    /** control valve: globe body, open yoke, diaphragm actuator and positioner */
    ctl(p, d, u, r) { const s = cross(d, u), R = r * 1.5 + 0.1; body(p, d, r, 1.9); M.cyl(p, at(p, u, r * 1.9), r * 0.95, r * 0.7, G(r), 2); M.cls(3); for (const k of [-1, 1]) M.beam(at(p, u, r * 1.8, s, k * r * 0.6), at(p, u, r * 4, s, k * r * 0.6), r * 0.2 + 0.01, r * 0.3 + 0.01); M.mat(m.alu, 255, 160); bar(at(p, u, r * 1.8), at(p, u, r * 4.2), r * 0.12 + 0.005, 6); const c = at(p, u, r * 4.2); M.mat(m.green, 255, 90).cls(1); M.cyl(c, at(c, u, r * 0.7), r * 0.55, R, G(R), 0); M.cyl(at(c, u, r * 0.7), at(c, u, r * 1.4 + 0.04), R, r * 0.55, G(R), 2); M.mat(m.dark, 255, 90).cls(3); bar(at(c, u, r * 0.66), at(c, u, r * 0.76), R * 1.09, G(R)); M.mat(m.white, 255, 60).cls(2); M.beam(at(p, u, r * 2.5, s, r * 0.9 + 0.05), at(p, u, r * 2.5 + 0.2, s, r * 0.9 + 0.05), 0.16, 0.13, 1); M.mat(m.alu, 255, 130).cls(4).pipe([at(p, u, r * 2.5 + 0.18, s, r * 0.9 + 0.05), at(p, u, r * 4.3, s, R * 0.95), at(c, u, r * 1.4 + 0.05)], 0.01, 5); },
    /** check valve: short body with bolted cover */
    chk(p, d, u, r) { body(p, d, r, 1.8, m.dark); M.cyl(p, at(p, u, r * 1.7), r * 1.05, r * 1.05, G(r), 0); bar(at(p, u, r * 1.6), at(p, u, r * 1.95), r * 1.3, G(r)); },
    /** butterfly valve with lever */
    lev(p, d, u, r) { flg(at(p, d, -0.06), d, r); flg(at(p, d, 0.06), d, r); M.mat(m.dark, 255, 90).cls(2); bar(at(p, d, -0.05), at(p, d, 0.05), r * 1.4, G(r)); bar(p, at(p, u, r * 2.6), r * 0.2 + 0.01, 6); M.mat(m.yel, 255, 60).cls(3).beam(at(p, u, r * 2.5), at(p, u, r * 2.5, d, r * 2.2 + 0.18), 0.035, 0.02, 1); },
  };
  for (const y of Object.keys(VLV)) { const f = VLV[y]; VLV[y] = (p, d, u, r) => { M.note('vlv', { y, p: M.w(p), d: M.wn(d), r }); f(p, d, u, r); }; }
  /** relief valve on a riser of radius r: inlet from below at p, bonnet with cap, outlet towards o. Returns the centre of the outlet flange */
  const psv = (p, r, o) => { M.note('vlv', { y: 'psv', p: M.w(p), d: Z, r }); const q = at(p, Z, r * 3), g = G(r); flg(p, Z, r); M.mat(m.mach, 245, 100).cls(1); M.cyl(p, q, r * 1.05, r * 1.5, g, 0); bar(at(q, Z, -r), at(q, Z, r), r * 1.55, g); M.cyl(q, at(q, o, r * 3.2), r * 1.35, r * 1.4, g, 0); M.cyl(at(q, Z, r), at(q, Z, r * 5.5), r * 1.05, r * 0.95, g, 2); M.mat(m.red, 255, 80).cls(2); M.cyl(at(q, Z, r * 5.5), at(q, Z, r * 7), r * 0.7, r * 0.5, g, 2); M.beam(at(q, Z, r * 6.6), at(q, Z, r * 7.4, o, -r * 2.2), 0.03, 0.02, 1); const e = at(q, o, r * 3.2); M.mat(m.mach, 245, 100); flg(e, o, r * 1.3); return e; };

  /* ---------------- instruments and electrical ---------------- */
  /** transmitter on a pipe stand; to = tapping point on the pipe or vessel */
  const tx = (x, y, z, to) => {
    M.mat(m.steel, 235, 60).cls(3); bar([x, y, z], [x, y, z + 1.35], 0.03, 7); M.cube(x, y, z, 0.24, 0.24, 0.015); M.mat(m.white, 255, 90).cls(2); bar([x - 0.13, y, z + 1.5], [x + 0.13, y, z + 1.5], 0.075, 12); bar([x, y, z + 1.3], [x, y, z + 1.5], 0.055, 10); M.mat(m.dark, 255, 120).cls(3); bar([x - 0.145, y, z + 1.5], [x - 0.13, y, z + 1.5], 0.07, 12); bar([x + 0.13, y, z + 1.5], [x + 0.145, y, z + 1.5], 0.07, 12); M.mat(m.alu, 250, 130); M.cube(x, y, z + 1.14, 0.2, 0.09, 0.12); M.cls(4);
    if (to) for (const o of [-0.04, 0.04]) M.pipe([[x + o, y, z + 1.16], [x + o, y, z + 0.8], [x + o, to[1] + (to[1] > y ? -0.25 : 0.25), z + 0.8], [x + o, to[1] + (to[1] > y ? -0.25 : 0.25), to[2]], [to[0] + o, to[1], to[2]]], 0.011, 5, 0.06); M.mat(m.dark, 235, 40).pipe([[x + 0.1, y, z + 1.45], [x + 0.2, y, z + 1.2], [x + 0.2, y, z + 0.05]], 0.013, 5, 0.1);
  };
  /** temperature element in a pipe */
  const tw = (p, u) => { M.mat(m.alu, 250, 130).cls(3); bar(p, at(p, u, 0.18), 0.035, 7); M.cls(4); bar(at(p, u, 0.18), at(p, u, 0.36), 0.018, 6); M.mat(m.white, 255, 90).cls(3); const s = Math.abs(u[2]) > 0.9 ? X : Z; bar(at(p, u, 0.42, s, -0.07), at(p, u, 0.42, s, 0.07), 0.06, 10); };
  /** dial gauge */
  const dial = (p, u, f) => { M.mat(m.alu, 250, 130).cls(4); bar(p, at(p, u, 0.2), 0.012, 5); M.mat(m.dark, 255, 90).cls(3); const c = at(p, u, 0.28); bar(at(c, f, -0.025), at(c, f, 0.02), 0.08, 12); M.mat(m.white, 255, 60); bar(at(c, f, 0.02), at(c, f, 0.026), 0.068, 12); };
  /** level gauge: chamber on two tappings (e = extra length to a round shell), indicator strip */
  const brd = (p, h, d, e0 = 0) => { const q = at(p, d, 0.42), t = at(q, Z, h); M.mat(m.alu, 235, 130).cls(3); bar(q, t, 0.045, 8); for (const e of [at(q, Z, 0.12), at(q, Z, h - 0.12)]) { bar(at(e, d, -0.42 - e0), e, 0.03, 6); flg(at(e, d, -0.16), d, 0.03); } const s = [-d[1], d[0], 0], a = at(q, d, 0.05), n = Math.round(h / 0.16); M.cls(4); for (let i = 1; i < n - 1; i++) { M.mat(i < n * 0.55 ? m.red : m.white, 255, 50); M.beam(at(a, Z, i * 0.16, s, 0.045), at(a, Z, i * 0.16 + 0.15, s, 0.045), 0.05, 0.02); } M.mat(m.white, 255, 90).cls(3); bar(at(t, Z, 0.02, s, -0.09), at(t, Z, 0.02, s, 0.09), 0.065, 10); };
  /** junction box on two legs with glands and cables; f = 1 or -1, side of the door along y */
  const jb = (x, y, z, f, w = 0.55) => {
    M.mat(m.steel, 235, 50).cls(3); for (const o of [-w * 0.36, w * 0.36]) M.beam([x + o, y - f * 0.12, z], [x + o, y - f * 0.12, z + 1.75], 0.05, 0.05); M.mat(m.alu, 235, 70).cls(1).cube(x, y, z + 0.95, w, 0.2, 0.7); M.mat(m.alu, 255, 80).cls(3).cube(x, y + f * 0.105, z + 0.98, w - 0.07, 0.015, 0.64); M.mat(m.dark, 255, 60).cls(4); M.cube(x + w * 0.38, y + f * 0.12, z + 1.24, 0.03, 0.02, 0.12); M.mat(m.yel, 255, 40).cube(x - w * 0.1, y + f * 0.115, z + 1.42, 0.14, 0.01, 0.1);
    M.mat(m.dark, 230, 40); for (let i = 0; i < 5; i++) { const a = x - w * 0.36 + i * w * 0.18; bar([a, y, z + 0.88], [a, y, z + 0.95], 0.022, 5); M.pipe([[a, y, z + 0.9], [a, y, z + 0.4], [x - w * 0.2 + i * 0.03, y - f * 0.12, z + 0.05]], 0.012, 4, 0.15); }
  };
  /** cable ladder from a to b (one direction), w wide, with n cables; d = side of the rungs that carries the cables */
  const tray = (a, b, w, n, u = Z, st) => {
    M.note('tray', { a: M.w(a), b: M.w(b), w, n, u: M.wn(u) });
    const d = norm(sub(b, a)), s = norm(cross(d, u)), L = len(sub(b, a)); M.mat(m.tray, 255, 70).cls(1); for (const k of [-1, 1]) M.beam(at(a, s, (k * w) / 2), at(b, s, (k * w) / 2), 0.02, 0.12, 1); M.cls(4); for (let k = 0.2; k < L; k += st || (lo ? 0.6 : 0.3)) M.beam(at(a, d, k, s, -w / 2, u, -0.03), at(a, d, k, s, w / 2, u, -0.03), 0.035, 0.02);
    for (let i = 0; i < n; i++) { const r = 0.02 + ((i * 7) % 5) * 0.005, o = -w / 2 + 0.06 + (i * (w - 0.12)) / Math.max(1, n - 1); M.mat(i % 7 === 3 ? m.org : i % 5 === 1 ? m.steel : m.dark, 235, 50).cls(4).pipe(run(at(a, s, o, u, r - 0.01), at(b, s, o, u, r - 0.01), 4), r, 5, 0); }
  };
  /** light fitting on a pole */
  const lamp = (x, y, z, h, dy) => { M.mat(m.steel, 235, 60).cls(3); bar([x, y, z], [x, y, z + h], 0.028, 6); M.cls(4); bar([x, y, z + h], [x, y + dy * 0.45, z + h + 0.1], 0.02, 5); M.mat(m.white, 255, 40).cls(2).cube(x, y + dy * 0.5, z + h + 0.06, 0.95, 0.2, 0.11); M.mat(m.yel, 255, 0).cls(3).cube(x, y + dy * 0.5, z + h + 0.045, 0.85, 0.15, 0.02); };
  /** gas or fire detector, loudspeaker */
  const det = (p, d) => { M.mat(m.dark, 255, 60).cls(4); bar(at(p, d, 0), at(p, d, 0.12), 0.02, 5); M.mat(m.yel, 255, 80).cls(3); bar(at(p, d, 0.12), at(p, d, 0.28), 0.06, 9); }, horn = (p, d) => { M.mat(m.pack, 255, 70).cls(3); bar(p, at(p, d, 0.12), 0.07, 9); M.cyl(at(p, d, 0.12), at(p, d, 0.34), 0.05, 0.17, 12, 2); };

  /* ---------------- shells with an inside ---------------- */
  /** pressure shell with two dished ends: outside with weld seams or insulation, wall, inside. Seen hollow at a section */
  const shell = (a, b, r, o = {}) => {
    const d = norm(sub(b, a)), s = G(r), L = len(sub(b, a)), h = o.h || r * 0.5, w = 0.05 + r * 0.02, D = mul(d, -1); M.mat(o.mt || (o.ins ? m.alu : m.ves), 255, o.ins ? 150 : 120).cls(0).pipe(run(a, b, 1.6), r, s, 0); if (o.s0 !== 0) M.dish(a, D, r, h, s, lo ? 3 : 5); if (o.s1 !== 0) M.dish(b, d, r, h, s, lo ? 3 : 5);
    M.mat(m.inner, 255, 30); const I = [a, b].map((p) => M.ring(p, d, r - w, s).map((x) => M.v(x[0], mul(x[1], -1)))); for (let i = 0; i < s; i++) { const j = (i + 1) % s; M.tri(I[0][i], I[1][j], I[1][i]); M.tri(I[0][i], I[0][j], I[1][j]); } if (o.s0 !== 0) M.dish(a, D, r - w, h - w, s, 3, 1); if (o.s1 !== 0) M.dish(b, d, r - w, h - w, s, 3, 1);
    const st = o.ins ? 1 : 2.6, n = Math.max(1, Math.round(L / st)); M.mat(o.mt || (o.ins ? m.alu : m.ves), o.ins ? 215 : 222, 60).cls(o.ins ? 3 : 4); for (let i = 0; i <= n; i++) { const c = at(a, d, (L * i) / n); M.cyl(at(c, d, -0.022), at(c, d, 0.022), r * 1.004 + 0.004, r * 1.004 + 0.004, s, 0); }
  };
  /** nozzle with flange; returns its end */
  const noz = (p, d, l, r) => { const e = at(p, d, l); M.cls(r > 0.12 ? 0 : 2); M.cyl(at(p, d, -0.12), e, r, r, G(r), 0); M.cls(2); M.cyl(p, at(p, d, 0.03), r * 1.5, r * 1.45, G(r), 2); flg(e, d, r); return e; };
  /** manway with blind cover, bolts, davit and handle */
  const man = (p, d, r = 0.32) => { const e = at(p, d, 0.34), u = Math.abs(d[2]) > 0.9 ? X : Z; M.cls(1); M.cyl(at(p, d, -0.1), e, r, r, G(r), 0); flg(e, d, r * 0.95); bar(at(e, d, 0.02), at(e, d, 0.09), r * 1.42, G(r)); keep(() => { M.mat(m.dark, 235, 80).cls(4); M.pipe([at(p, d, 0.22, u, r * 1.6), at(p, d, 0.7, u, r * 2.2), at(p, d, 0.7, u, 0.1)], 0.025, 6, 0.2); M.pipe([at(e, d, 0.1, u, -0.12), at(e, d, 0.2, u, -0.12), at(e, d, 0.2, u, -0.3), at(e, d, 0.1, u, -0.3)], 0.014, 5, 0.04); }); };
  /** flat piece of a circle below a level (weir, baffle, tray); axis x or z; k = height of the cut from -1 to 1 */
  const seg = (c, ax, r, k, t) => { const a0 = Math.acos(-k), n = 14, P = []; for (let i = 0; i <= n; i++) { const a = -a0 + (2 * a0 * i) / n; P.push(ax === 0 ? [c[0], c[1] + r * Math.sin(a), c[2] - r * Math.cos(a)] : [c[0] - r * Math.cos(a), c[1] + r * Math.sin(a), c[2]]); } const d = ax === 0 ? X : Z; for (const s of [0, 1]) { const N = mul(d, s ? 1 : -1), I = P.map((p) => M.v(at(p, d, s * t), N)); for (let i = 1; i < n; i++) M.tri(I[0], I[i], I[i + 1]); } };
  return { G, at, X, Y, Z, keep, bar, run, deck, hand, stair, ladder, flg, line, sup, wheel, VLV, psv, tx, tw, dial, brd, jb, tray, lamp, det, horn, shell, noz, man, seg };
}
