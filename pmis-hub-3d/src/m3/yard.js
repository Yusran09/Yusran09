/* The yard beside the vessel. It is drawn only in the model of the site condition: quay, a slot for each module until its lift-in, laydown strips for delivered equipment,
   the flare boom on its supports, and cells for hull blocks that wait for their erection. What stands there on which day is decided by site.js from the project tables.
   Axes as in fpso.js: x forward, y port, z up; z = 0 is the water line. */
import { DIM } from './fpso.js';

/** z = ground. dy = way of a module from its place on board to its slot, by its side (port 1, starboard -1, pipe rack 0), dz = down to the ground.
    lay = laydown strips by the same key (y from, to), f = place for the items of the flare (x from, to, y from, to). boom = foot of the lying boom, cell = grid of the block storage */
export const QUAY = { z: 4.6, x0: -128, x1: 200, y0: 35.5, y1: 157, dy: { 1: 46, 0: 84.7, '-1': 127.5 }, dz: 4.6 - DIM.DZ, lay: { 1: [38.2, 48.6], 0: [79.6, 90], '-1': [126, 137] }, f: [46, 84, 140, 152], boom: [87, 146.4, 111.5], n: 24 };
const CELL = [13, 10.6, 4.4], ROW = [78.6, 64.4, 50.2, 97.4, 111.6, 125.8], cell = (i) => [109 + (i % 4) * 21, ROW[Math.floor(i / 4)]];

/* ground marking: capital letters and figures as strokes on a grid of 3 x 5 points, 0 = lower left, e = upper right */
const INK = { 0: '02ec0', 1: '1d9', 2: 'ce8602', 3: 'ce20 68', 4: 'c68 e2', 5: 'ec6820', 6: 'ec0286', 7: 'ce1', 8: '02ec0 68', 9: '86ce20', A: '0ce2 68', B: '02ec0 68', C: 'ec02', D: '02ec0', E: 'ec02 67', F: 'ec0 67', G: 'ec0287', H: '0c 2e 68', I: '1d', J: 'e203', K: '0c e62', L: 'c02', M: '0c7e2', N: '0c2e', O: '02ec0', P: '0ce86', Q: '02ec0 72', R: '0ce86 72', S: 'ec6820', T: 'ce 1d', U: 'c02e', V: 'c1e', W: 'c072e', X: '0e c2', Y: 'c7e 71', Z: 'ce02', '-': '68' };

export function yard(V) {
  const { M, ob, S, m, plate, sp } = V, { z, x0, x1, y0, y1 } = QUAY, E = M.edge, on = z + 0.07;
  const strip = (a, b, t) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [((b[0] - a[0]) / l) * t, ((b[1] - a[1]) / l) * t], n = [-u[1], u[0]]; M.quad([a[0] - u[0] - n[0], a[1] - u[1] - n[1], on], [b[0] + u[0] - n[0], b[1] + u[1] - n[1], on], [b[0] + u[0] + n[0], b[1] + u[1] + n[1], on], [a[0] - u[0] + n[0], a[1] - u[1] + n[1], on]); };
  const frame = (a, b, c, d) => { const P = [[a, b], [c, b], [c, d], [a, d]]; P.forEach((p, i) => strip(p, P[(i + 1) % 4], 0.16)); };
  const word = (s, x, y, h) => { const w = h * 0.5, g = h * 0.26, L = [...String(s).toUpperCase()].filter((c) => INK[c]); let X = x - (L.length * (w + g) - g) / 2; for (const c of L) { for (const p of INK[c].split(' ')) { const P = [...p].map((q) => { const i = parseInt(q, 16); return [X + ((i % 3) / 2) * w, y + (Math.floor(i / 3) / 4 - 0.5) * h]; }); for (let i = 0; i + 1 < P.length; i++) strip(P[i], P[i + 1], h * 0.05); } X += w + g; } };
  M.cls(0); M.ord(0);

  /* quay: deck, wall with fenders towards the vessel, bollards */
  ob('', 'yd', 'Quay', { yd: 'q' }); M.edge = true; M.mat(m.conc, 255, 10); plate(x0, y0, x1, y1, z, 1.2, 11); M.mat(m.conc, 200, 8).block(x0 + 0.7, y0 + 0.7, -15, x1 - 0.7, y1 - 0.7, z - 1.2, 'zZ');
  for (let x = x0 + 8; x < x1; x += 12) M.line([x, y0 + 0.7, -15], [x, y0 + 0.7, z - 1.2], 90); for (let y = y0 + 10; y < y1; y += 12) for (const x of [x0 + 0.7, x1 - 0.7]) M.line([x, y, -15], [x, y, z - 1.2], 90);
  M.edge = false; for (let x = x0 + 14; x < x1; x += 20) { M.mat(m.dark, 235, 30).cyl([x, y0 - 2, -2.4], [x, y0 - 2, 3.6], 1.9, 1.9, S(14), 3); M.mat(m.yel, 255, 40).cyl([x + 10, y0 + 1.4, z], [x + 10, y0 + 1.4, z + 0.9], 0.42, 0.62, S(10), 2); }

  /* ground: road, laydown strips, joints of the paving */
  ob('', 'yd', 'Yard road', { yd: 'q' }); M.mat(m.conc, 196, 6); const flat = (a, b, c, d) => { for (let i = 0; i < 12; i++) { const u = a + ((c - a) * i) / 12, w = a + ((c - a) * (i + 1)) / 12; M.quad([u, b, z + 0.04], [w, b, z + 0.04], [w, d, z + 0.04], [u, d, z + 0.04]); } }; flat(x0 + 3, 91.2, x1 - 3, 96);
  ob('', 'yd', 'Laydown area', { yd: 'q' }); M.mat(m.soil, 255, 5); for (const k of ['1', '-1']) flat(-114, QUAY.lay[k][0] - 0.6, 95, QUAY.lay[k][1] + 0.4); flat(QUAY.f[0] - 1, QUAY.f[2] - 0.6, QUAY.f[1], QUAY.f[3] + 0.4); for (let x = x0 + 24; x < x1; x += 24) M.line([x, y0 + 3, z + 0.03], [x, y1 - 2, z + 0.03], 40);

  /* one slot per module: it stays empty once the module is on board */
  ob('', 'yd', 'Module slots', { yd: 'q' }); M.mat(m.yel, 235, 20);
  for (const o of sp.modules) if (o.k === 'rack') { frame(-117.6, 79.8, 99.6, 89.6); word(o.u.slice(4), -9, 84.7, 5); } else if (o.k !== 'flare' && o.side) { const y = o.side > 0 ? [49.4, 77] : [96.6, 124]; frame(o.x - 15.6, y[0], o.x + 15.6, y[1]); word(o.u.slice(4), o.x, (y[0] + y[1]) / 2, 8); }
  for (let i = 0; i < QUAY.n; i++) { const [x, y] = cell(i); frame(x - 0.8, y - 0.8, x + CELL[0] + 0.8, y + CELL[1] + 0.8); }

  /* the flare boom, lying */
  const fl = sp.modules.find((x) => x.k === 'flare'); if (fl) {
    const [bx, by, L] = QUAY.boom; ob(fl.u, 'str', 'Flare boom', { d: 'STR', yd: 'b' }); M.ord((p) => (p[0] - bx + 2) / (L + 4)); M.mat(m.steel, 255, 45).lattice([bx, by, z + 5.7], [bx + L, by, z + 2.7], 9, 3, 15, 0.62, [0, 0, 1]);
    M.mat(m.conc, 235, 10); for (const t of [0.04, 0.34, 0.66, 0.96]) M.cube(bx + L * t, by, z, 2, 11 - 6 * t, 1.2);
  }

  /* cells of the block storage: which block stands in them is written in when the tables are there */
  const [a, b, h] = CELL; for (let i = 0; i < QUAY.n; i++) {
    const [x, y] = cell(i); ob('', 'str', 'Hull block', { yd: 'c', no: i, d: 'HUL' }); M.ord((p) => (p[2] - z) / (h + 0.6)); M.edge = true; M.mat(m.pack, 235, 30); const g = z + 0.6;
    M.block(x, y, g, x + a, y + b, g + 0.3); for (const u of [y, y + b - 0.25]) M.block(x, u, g + 0.3, x + a, u + 0.25, g + h); M.edge = false; for (let k = 0; k < 5; k++) { const u = x + 0.1 + (k * (a - 0.5)) / 4; M.block(u, y + 0.25, g + 0.3, u + 0.3, y + 0.9, g + h); M.block(u, y + b - 0.9, g + 0.3, u + 0.3, y + b - 0.25, g + h); M.block(u, y + 0.25, g + h - 0.7, u + 0.3, y + b - 0.25, g + h); }
    M.edge = true; M.block(x, y, g + h, x + a, y + b, g + h + 0.25); M.edge = false; M.mat(m.conc, 230, 8); for (const u of [x + 1.4, x + a - 2.4]) for (const w of [y + 0.8, y + b - 1.8]) M.block(u, w, z, u + 1, w + 1, g);
  }
  M.edge = E; M.ord(0); return V;
}
