/* What stands on the site besides the modules: people, scaffolding, the trailers under the module that is lifted next, and the crane barge while a lift is played.
   Each of them follows the project tables (site.js decides), and all are drawn to scale. Nothing else is there: no scenery.
   Keys of the objects (yd): s = scaffolding of module mu, p = people at area mu, t = trailers, w = crane barge, r = its hoist ropes, h = its hook block and slings. */
import { DIM } from './fpso.js';

/** z = ground. dy = way of a module from its place on board to its slot, by its side (port 1, starboard -1, pipe rack 0), dz = down to the ground.
    lay = laydown strips by the same key (y from, to), f = place for the items of the flare (x from, to, y from, to). boom = foot of the lying boom, n = number of cells of the block storage,
    way = middle of the road for heavy transport between the two rows, out = where a module is taken over by the crane barge */
export const QUAY = { z: 4.6, x0: -128, x1: 226, y0: 35.5, y1: 165, dy: { 1: 46, 0: 90.8, '-1': 135.6 }, dz: 4.6 - DIM.DZ, lay: { 1: [38.2, 48.6], '-1': [134.2, 145.2] }, f: [46, 84, 148, 160], boom: [87, 154.4, 111.5], n: 20, way: 90.8, out: 205 };
const { DZ, ZB } = DIM;
/** crane barge as drawn: hook above x = 0, y = 0 with the bow of the barge at y = -bow; top = height of the boom head, len = longest hoist rope */
export const BARGE = { bow: 60, top: 142, len: 138, sling: 26 };
/** places of the figures on a module, measured from its corner (x, y inwards) and its lower deck: ground in front, decks */
const SPOT = [[3, 24.6, 0], [9, 25.4, 0], [14.5, 21, 1], [22, 25, 0], [25.5, 21.4, 2], [6, 21.6, 2], [17, 24.4, 0], [11, 21.2, 3], [27, 24.8, 0], [2.4, 20.6, 1], [19.6, 20.8, 3], [24, 26.4, 0], [12.4, 26.2, 0], [21, 21.6, 1]];
/** places on the deck of the hull, per hull section; and in front of the turret */
const DECK = { 'F10-Z01': [-158, 1], 'F10-Z02': [-118, 1], 'F10-Z03': [-70, 1], 'F10-Z04': [-20, 1], 'F10-Z05': [30, 1], 'F10-Z06': [146, 1], 'F10-Z07': [98, 1], 'F10-Z08': [-140, 1], 'F30-A01': [117, 2] };
/** one figure stands for so many people */
export const CROWD = 50, SEATS = 14;

export function gear(V) {
  const { M, ob, S, m, sp } = V, E = M.edge, P2 = Math.PI * 2; M.edge = false; M.cls(0); M.ord(0);
  const at = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], tube = (a, b, r, n) => M.cyl(a, b, r, r, n || S(10), 0), turned = (x, y, z, w, f) => { M.frame([x, y, z], w); f(); M.frame(null); };

  /* ---------------- people ---------------- */
  /** one person, 1.76 m tall: boots, coverall, vest, helmet; pose 0 stands, 1 walks, 2 points or works with the arms raised */
  const person = (x, y, z, w, pose, suit, hat) => turned(x, y, z, w, () => {
    const s = pose === 1 ? 0.2 : 0.03, a = pose === 1 ? 0.24 : 0.04; M.mat(m.dark, 255, 20).cls(3); for (const k of [-1, 1]) M.block(-0.1 + k * s, k * 0.1 - 0.05, 0, 0.17 + k * s, k * 0.1 + 0.05, 0.1);
    M.mat(suit, 235, 20).cls(2); for (const k of [-1, 1]) M.beam([k * s, k * 0.1, 0.08], [0, k * 0.09, 0.86], 0.15, 0.16); M.cyl([0, 0, 0.82], [0, 0, 1.12], 0.17, 0.19, 8, 0); M.cyl([0, 0, 1.12], [0, 0, 1.42], 0.19, 0.21, 8, 0); M.cyl([0, 0, 1.42], [0, 0, 1.5], 0.21, 0.09, 8, 2);
    for (const k of [-1, 1]) { const h = pose === 2 && k > 0 ? [0.42, k * 0.24, 1.55] : pose === 2 ? [0.36, k * 0.2, 1.1] : [-k * a + 0.04, k * 0.29, 0.84], e = [(h[0] + 0) / 2 - (pose === 2 ? 0 : 0.05), k * 0.28, pose === 2 && k > 0 ? 1.32 : 1.14]; M.beam([0, k * 0.23, 1.44], e, 0.1, 0.11); M.beam(e, h, 0.09, 0.09); M.mat(m.skin, 255, 20).cube(h[0], h[1], h[2] - 0.06, 0.09, 0.09, 0.1); M.mat(suit, 235, 20); }
    M.mat(m.vest, 255, 30).cls(3); M.cyl([0, 0, 1.0], [0, 0, 1.4], 0.205, 0.225, 8, 0); M.mat(m.white, 255, 60); for (const h of [1.08, 1.24]) M.cyl([0, 0, h], [0, 0, h + 0.05], 0.224, 0.228, 8, 0);
    M.mat(m.skin, 255, 20).cls(2); M.cyl([0.01, 0, 1.48], [0.02, 0, 1.68], 0.075, 0.095, 8, 0); M.mat(hat, 255, 80); M.dish([0.01, 0, 1.66], [0, 0, 1], 0.135, 0.125, 8, 2); M.cls(3).cyl([0.03, 0, 1.65], [0.03, 0, 1.665], 0.165, 0.165, 8, 3);
  });
  const HAT = [m.white, m.yel, m.white, m.red, m.yel, m.white], SUIT = [m.org, m.cover, m.org, m.cover, m.cover]; let np = 0;
  const crowd = (L, mu) => { ob('', 'yd', 'People at work', { yd: 'p', mu, no: L.length }); L.forEach((p, i) => { M.ord((i + 0.5) / L.length); np++; person(p[0], p[1], p[2], p[3] == null ? (np * 2.4) % P2 : p[3], np % 5 === 0 ? 1 : np % 3 === 0 ? 2 : 0, SUIT[np % 5], HAT[(np * 7) % 6]); }); M.ord(0); };
  for (const o of sp.modules) { if (o.k === 'flare') continue; const rack = o.k === 'rack', x0 = rack ? -60 : o.x - 14.5, s = o.side || 1, y = (v) => (rack ? 12.6 - v * 0.3 : s * (6.6 + v)); crowd(SPOT.map(([a, b, l]) => { const h = l === 0 ? DZ + 0.02 : ZB + (rack ? 0 : [0, 0, 8, 15.4][l]) + 0.02; return rack ? [x0 + a * 3, y(b), DZ + 0.02] : [x0 + a, y(b), o.tall === 0 && l > 1 ? ZB + 0.02 : h]; }), o.u); }
  for (const [u, [x, r]] of Object.entries(DECK)) crowd(Array.from({ length: 14 }, (_, i) => [x + ((i * 5.3) % 17) - 8, (i & 1 ? 1 : -1) * (r > 1 ? 21 + (i % 4) * 1.6 : 26.4 + (i % 3) * 1.1) * (u === 'F10-Z06' ? 0.5 : u === 'F10-Z01' ? 0.9 : 1), DZ + 0.12]), u);

  /* ---------------- scaffolding: tubes and boards on the long sides and one end of a module in its slot; it grows with the module ---------------- */
  for (const o of sp.modules) {
    if (o.k === 'flare' || o.k === 'rack' || !o.side) continue; const s = o.side, x0 = o.x - 14.5, x1 = o.x + 14.5, yi = s * 6.6, yo = s * 29, H = ZB + 17.4; ob('', 'yd', 'Scaffolding', { yd: 's', mu: o.u });
    const wall = (a, b, n) => {                              // a to b along the module, n = direction away from it
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], k = Math.round(L / 2.42), q = (i, w, z) => [a[0] + (d[0] * L * i) / k + n[0] * w, a[1] + (d[1] * L * i) / k + n[1] * w, z];
      M.ord((p) => (p[2] - DZ) / (H - DZ + 0.5)); M.mat(m.alu, 150, 80); for (let i = 0; i <= k; i++) for (const w of [0.5, 1.55]) M.line(q(i, w, DZ), q(i, w, H), 150, 5); for (let z = DZ + 2.05; z < H; z += 2.05) { for (const w of [0.5, 1.55]) { M.line(q(0, w, z), q(k, w, z), 150, 5); } M.line(q(0, 1.55, z + 1.05), q(k, 1.55, z + 1.05), 140, 4); M.line(q(0, 1.55, z + 0.55), q(k, 1.55, z + 0.55), 140, 4); }
      for (let i = 0, j = 0; i + 3 <= k; i += 3) for (let z = DZ; z + 6.15 < H; z += 6.15, j++) M.line(q(j & 1 ? i : i + 3, 1.57, z), q(j & 1 ? i + 3 : i, 1.57, z + 6.15), 140, 5);
      for (let z = DZ + 2.1, j = 0; z < H; z += 2.05, j++) { M.mat(m.plank, 225 + (j % 3) * 14, 20).cls(1); const A = q(0, 0.55, z), B = q(k, 0.55, z), C = q(k, 1.5, z), D = q(0, 1.5, z); M.quad(A, B, C, D, [0, 0, 1]); M.quad(at(A, [0, 0, -1], 0.05), at(D, [0, 0, -1], 0.05), at(C, [0, 0, -1], 0.05), at(B, [0, 0, -1], 0.05), [0, 0, -1]); M.quad(q(0, 1.52, z), q(k, 1.52, z), q(k, 1.52, z + 0.16), q(0, 1.52, z + 0.16)); M.quad(q(0, 1.5, z + 0.16), q(k, 1.5, z + 0.16), q(k, 1.5, z), q(0, 1.5, z)); }
    };
    wall([x0, yo], [x1, yo], [0, s]); wall([x0, yi], [x1, yi], [0, -s]); wall([x1 + 0.3, yi], [x1 + 0.3, yo], [1, 0]); M.ord(0); M.cls(0);
  }

  /* ---------------- trailers under the module that is lifted next: axle lines, wheels, carrier beams ---------------- */
  ob('', 'yd', 'Module trailers', { yd: 't' }); for (const y of [-7.2, -2.6, 2.6, 7.2]) { M.mat(m.yel, 235, 40).cls(0).block(-12, y - 1.22, 0.78, 12, y + 1.22, 1.22); M.cls(1); for (let x = -11.2; x < 11.5; x += 1.4) for (const w of [-0.86, 0.86]) { M.mat(m.rubber, 255, 20).cyl([x, y + w - 0.3, 0.41], [x, y + w + 0.3, 0.41], 0.41, 0.41, S(10), 3); M.mat(m.yel, 215, 40).cube(x, y + w, 0.4, 0.24, 0.12, 0.5); } M.mat(m.dark, 255, 40).cls(0).cube(-13, y, 0.7, 1.7, 2.2, 1.1); } M.mat(m.steel, 220, 40).cls(0); for (const x of [-9, 0, 9]) M.cube(x, 0, 1.22, 0.9, 18.6, 1);

  /* ---------------- crane barge: pontoon with its bow towards the vessel, two boom legs that meet at the head, back stay, winches, deck house ---------------- */
  const { bow, top, len, sling } = BARGE, y1 = -bow, y0 = y1 - 112, D0 = 4.2; ob('', 'yd', 'Crane barge', { yd: 'w' });
  M.mat(m.hull, 255, 40).block(-24, y0, 0.4, 24, y1, D0); M.mat(m.anti, 255, 30).block(-24, y0, -4.6, 24, y1, 0.4, 'Z'); M.mat(m.deck, 255, 20); M.quad([-23.8, y0 + 0.2, D0 + 0.02], [23.8, y0 + 0.2, D0 + 0.02], [23.8, y1 - 0.2, D0 + 0.02], [-23.8, y1 - 0.2, D0 + 0.02], [0, 0, 1]); M.rail([[-23.6, y1 - 6, D0], [-23.6, y0 + 0.4, D0], [23.6, y0 + 0.4, D0], [23.6, y1 - 6, D0]], 0);
  const F = [0, 1].map((i) => [(i ? 1 : -1) * 17, y1 - 5, D0 + 3]), HD = [0, 1].map((i) => [(i ? 1 : -1) * 6.4, 2.4, top]), up = [0, 0, 1]; for (const i of [0, 1]) { M.mat(m.org, 245, 50).lattice(F[i], HD[i], 5.4, 3.4, 26, 0.72, up); M.mat(m.org, 230, 50).block(F[i][0] - 3.4, F[i][1] - 3.4, D0, F[i][0] + 3.4, F[i][1] + 3.4, D0 + 3); } M.mat(m.org, 250, 50); for (const t of [0.24, 0.5, 0.74]) { const p = [0, 1].map((i) => [0, 1, 2].map((j) => F[i][j] + (HD[i][j] - F[i][j]) * t)); M.lattice(p[0], p[1], 3, 3, 6, 0.4, up); } M.block(-9.4, 0.4, top - 1.6, 9.4, 4.2, top + 2.2);
  const B = [0, 1].map((i) => [(i ? 1 : -1) * 15, y1 - 62, D0 + 46]); for (const i of [0, 1]) { M.mat(m.org, 240, 50).lattice([B[i][0], y1 - 40, D0], B[i], 3.6, 2.4, 12, 0.5, up); M.beam([B[i][0], y0 + 10, D0], B[i], 1.1, 1.1); M.mat(m.dark); for (const k of [-0.6, 0, 0.6]) M.line([B[i][0] + k, B[i][1], B[i][2]], [HD[i][0] + k, HD[i][1], HD[i][2]], 170, 14); } M.mat(m.org, 240, 50).beam(B[0], B[1], 1.6, 1.6);
  M.mat(m.pack, 240, 30); for (const x of [-15, -5, 5, 15]) { M.block(x - 3, y1 - 34, D0, x + 3, y1 - 26, D0 + 3.4); M.mat(m.dark, 235, 40).cyl([x - 2.4, y1 - 22, D0 + 1.7], [x + 2.4, y1 - 22, D0 + 1.7], 1.5, 1.5, S(16), 3); M.mat(m.pack, 240, 30); }
  M.mat(m.white, 250, 40).block(-20, y0 + 6, D0, 20, y0 + 26, D0 + 9); M.block(-16, y0 + 9, D0 + 9, 16, y0 + 24, D0 + 15); M.block(-9, y0 + 16, D0 + 15, 9, y0 + 25, D0 + 18.4); M.mat(m.glass, 255, 160); for (const [x0, x1, y, z] of [[-18, 18, y0 + 26.05, D0 + 1.4], [-18, 18, y0 + 26.05, D0 + 4.4], [-18, 18, y0 + 26.05, D0 + 7], [-14, 14, y0 + 24.05, D0 + 10.4], [-14, 14, y0 + 24.05, D0 + 13]]) for (let x = x0; x < x1; x += 3) M.quad([x + 1.8, y, z], [x + 0.6, y, z], [x + 0.6, y, z + 1.1], [x + 1.8, y, z + 1.1], [0, 1, 0]); for (const s of [-1, 1]) { for (const [d, y2, y3, z] of [[20.05, 7.4, 24.6, 1.4], [20.05, 7.4, 24.6, 4.4], [20.05, 7.4, 24.6, 7], [16.05, 10.4, 22.6, 10.4], [16.05, 10.4, 22.6, 13]]) for (let y = y2; y < y3; y += 3) { const a = [s * d, y0 + y, D0 + z], b = [s * d, y0 + y + 1.2, D0 + z], c = [s * d, y0 + y + 1.2, D0 + z + 1.1], e = [s * d, y0 + y, D0 + z + 1.1]; if (s > 0) M.quad(a, b, c, e); else M.quad(b, a, e, c); } } for (const [x0, x1, y, z] of [[-18, 18, y0 + 5.95, D0 + 1.4], [-18, 18, y0 + 5.95, D0 + 4.4], [-18, 18, y0 + 5.95, D0 + 7], [-14, 14, y0 + 8.95, D0 + 10.4], [-14, 14, y0 + 8.95, D0 + 13]]) for (let x = x0; x < x1; x += 3) M.quad([x + 0.6, y, z], [x + 1.8, y, z], [x + 1.8, y, z + 1.1], [x + 0.6, y, z + 1.1], [0, -1, 0]); M.quad([8.6, y0 + 25.05, D0 + 16.4], [-8.6, y0 + 25.05, D0 + 16.4], [-8.6, y0 + 25.05, D0 + 17.9], [8.6, y0 + 25.05, D0 + 17.9], [0, 1, 0]);
  M.mat(m.green, 240, 30).cyl([0, y0 + 2, D0 + 17], [0, y0 + 2, D0 + 17.5], 11, 11, 16, 3); M.mat(m.steel, 220, 40); for (const x of [-7, 7]) M.beam([x, y0 + 8, D0 + 9], [x, y0 + 2, D0 + 17], 0.5, 0.5); { const z = D0 + 0.2, y = y1 - 0.4; M.mat(m.rubber, 255, 20); for (let x = -20; x <= 20; x += 8) M.cyl([x, y + 1, z - 3], [x, y + 1, z], 1, 1, S(10), 3); }
  ob('', 'yd', 'Hoist ropes', { yd: 'r' }); M.ord((p) => (top - p[2]) / len); M.mat(m.dark); for (const x of [-6, -2, 2, 6]) for (const k of [-0.8, -0.27, 0.27, 0.8]) { let a = top; for (let z = top - 6; z >= top - len; z -= 6) { M.line([x + k, 2.2 + (k > 0 ? 0.3 : -0.3), a], [x + k, 2.2 + (k > 0 ? 0.3 : -0.3), z], 170, 9); a = z; } } M.ord(0);
  ob('', 'yd', 'Hook block and slings', { yd: 'h' }); for (const x of [-6, -2, 2, 6]) { M.mat(m.yel, 250, 50).block(x - 1.3, 1.2, 0, x + 1.3, 3.2, 3.4); M.mat(m.dark, 250, 50).cyl([x - 0.5, 2.2, -1], [x + 0.5, 2.2, -1], 0.9, 0.9, S(12), 3); } M.mat(m.yel, 245, 50).block(-12.6, 1.2, -4.4, 12.6, 3.2, -2.6); M.mat(m.dark); for (const x of [-1, 1]) for (const y of [-1, 1]) M.line([x * 12, 2.2, -4.4], [x * 14, 2.2 * 0 + y * 10.8, -sling], 170, 16); for (const x of [-1, 1]) for (const k of [-6, 6]) M.line([k, 2.2, -1], [x * 12, 2.2, -2.8], 170, 12);
  M.edge = E; M.ord(0); M.cls(0); return V;
}
