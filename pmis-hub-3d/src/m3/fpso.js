/* The vessel: hull, living quarters, turret and topsides modules. Everything is generated from the project data:
   the list of areas, blocks and tags decides what is built and which object belongs to which record.
   Axes: x forward, y port, z up; z = 0 is the water line. Dimensions in metres. */
import { Mesh } from './geom.js';
import { area } from './area.js';
import { hull } from './hull.js';
import { clamp, rng, sub, cross, norm, step } from './math.js';

export const MT = { hull: 0, boot: 1, anti: 2, deck: 3, steel: 4, grate: 5, ves: 6, mach: 7, gas: 8, liq: 9, wat: 10, tray: 11, white: 12, glass: 13, org: 14, green: 15, yel: 16, red: 17, dark: 18, chain: 19, rope: 20, soil: 21, conc: 22, alu: 23, encl: 24, inner: 25, pack: 26, buoy: 27, sub: 28, land: 29, bore: 30, tank: 31, cut: 32, plank: 33, skin: 34, cover: 35, vest: 36, primer: 37, rubber: 38 };
const KZ = -19, DZ = 13, HB = 31, A0 = -170, A1 = -126, F0 = 100, F1 = 170, TX = 117, ZB = 20;     // ZB: lower module deck
const ML = 29, MW = 22.4, IN = 6.6, L2 = 8, L3 = 15.4;                                              // topsides module: length, width, distance to the centre line, upper decks
export const DIM = { KZ, DZ, HB, A0, F1, TX, ZB };

/* hull form: one outline per level, all levels share the parameter s (nominal x) */
const xa = (z) => (z > -4 ? A0 : A0 + ((-4 - z) / 15) * 34);
const xf = (z) => F1 - 8 * Math.pow(clamp((DZ - z) / 32, 0, 1), 0.7);
const X = (s, z) => (s < A1 ? xa(z) + ((s - A0) / (A1 - A0)) * (A1 - xa(z)) : s > F0 ? F0 + ((s - F0) / (F1 - F0)) * (xf(z) - F0) : s);
const Y = (s, z) => {
  const k = clamp((DZ - z) / 32, 0, 1), r = 3.4, d = Math.min(1, (KZ + r - z) / r); let b = HB;
  if (s > F0) b *= Math.pow(Math.max(0, 1 - Math.pow((s - F0) / (F1 - F0), 2.7 - k)), 0.5 + 0.16 * k);
  else if (s < A1) { const t = (A1 - s) / (A1 - A0); b *= 1 - t * t * (0.1 + 0.42 * k * k); }
  return Math.max(0, d > 0 ? b - r * (1 - Math.sqrt(1 - d * d)) * (b / HB) : b);
};

const HBX = (x, z) => { const s = x > F0 ? F0 + ((x - F0) * (F1 - F0)) / (xf(z) - F0) : x < A1 ? A0 + ((x - xa(z)) * (A1 - A0)) / (A1 - xa(z)) : x; return s > F1 || s < A0 ? 0 : Y(s, z); };

/** kinds of topsides module, recognised by name; rank = order from the turret (process) to the living quarters (safe) */
export const KIND = [
  ['flare', /flare|\bvent\b/i, 0], ['rack', /pipe ?rack/i, 0], ['exp', /export.*comp|sales gas/i, 7], ['comp', /compress/i, 6], ['sep', /separat|inlet|slug/i, 1], ['wat', /produced water|water treat|water inj/i, 2],
  ['cond', /condensate|stabili|crude|oil/i, 3], ['dehy', /dehydrat|teg|glycol dry/i, 4], ['dew', /dew ?point|refriger|chill|expander/i, 5], ['meg', /meg|reclam|glycol|methanol|chemical/i, 8],
  ['ehs', /e-?house|ler|switch|electric|control|instrument/i, 12], ['pwr', /power|generat/i, 11], ['utl', /utilit|heating|cooling|nitrogen|air/i, 10], ['oth', /./, 9]];
export const kindOf = (name) => KIND.find((k) => k[1].test(name || '')) || KIND[KIND.length - 1];

/** sp.only = code of one area: only this area is built, in full detail (see area.js). sp.note = its parts are noted down for quantities and the clash test (M.Q) */
export function vessel(sp) {
  const only = sp.only, on = (u) => !only || u === only, q = sp.q == null ? 1 : sp.q, S = (n) => Math.max(6, Math.round(n * (q ? 1 : 0.66)));
  const M = new Mesh(), O = [], m = MT; M.mid = !!sp.mid; if (sp.note) M.Q = []; const rnd = rng(sp.seed || 2026);
  /** new object: unit (area code), kind, name, extra fields */
  const ob = (u, k, n, x) => { M.mute = !on(u); const o = Object.assign({ i: M.mute ? 0 : O.length, u, k, n }, x); if (M.mute) return o; O.push(o); M.obj(o.i); return o; };
  const U = (k, d) => (sp.unit && sp.unit[k]) || d || 'F10';

  /* ---------------- small parts ---------------- */
  const plate = (x0, y0, x1, y1, z, th, g) => {
    const st = g || 5, nx = Math.max(1, Math.round(Math.abs(x1 - x0) / st)), ny = Math.max(1, Math.round(Math.abs(y1 - y0) / st)), e = M.edge;
    for (const [zz, n] of [[z, 1], [z - th, -1]]) {
      const I = [];
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) I.push(M.v([x0 + ((x1 - x0) * i) / nx, y0 + ((y1 - y0) * j) / ny, zz], [0, 0, n]));
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 2, d = a + nx + 1; if (n > 0) { M.tri(I[a], I[b], I[c]); M.tri(I[a], I[c], I[d]); } else { M.tri(I[a], I[c], I[b]); M.tri(I[a], I[d], I[c]); } }
    }
    M.edge = e; M.block(x0, y0, z - th, x1, y1, z, 'zZ');
  };
  const nz = (p, d, l, r) => { const b = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l], f = [p[0] + d[0] * (l - 0.16), p[1] + d[1] * (l - 0.16), p[2] + d[2] * (l - 0.16)]; M.cyl(p, b, r, r, S(8), 0); M.cyl(f, b, r * 1.75, r * 1.75, S(10), 3); return b; };
  const valve = (p, a, r) => {                          // a: 0 along x, 1 along y, 2 along z
    const d = [0, 0, 0], u = [0, 0, 0]; d[a] = 1; u[a === 2 ? 0 : 2] = 1; const at = (k, h) => [p[0] + d[0] * k + u[0] * (h || 0), p[1] + d[1] * k + u[1] * (h || 0), p[2] + d[2] * k + u[2] * (h || 0)];
    const c = [M.m, M.s, M.g]; M.mat(m.dark, 255, 90); M.cyl(at(-r * 2), at(-r * 1.6), r * 1.8, r * 1.8, S(10), 3); M.cyl(at(r * 1.6), at(r * 2), r * 1.8, r * 1.8, S(10), 3); M.cyl(at(-r * 1.6), at(0), r * 1.6, r * 0.7, S(8), 0); M.cyl(at(0), at(r * 1.6), r * 0.7, r * 1.6, S(8), 0);
    M.cyl(at(0), at(0, r * 3), r * 0.35, r * 0.35, 6, 0); M.mat(m.red, 255, 60); M.cyl(at(0, r * 3), at(0, r * 3.3), r * 1.3, r * 1.3, S(10), 3); M.mat(c[0], c[1], c[2]);
  };
  const stair = (x, y, z0, z1, l) => {                  // flight along x, 1.1 m wide
    M.mat(m.steel, 215); const e = M.edge; M.edge = false; for (const o of [0, 1.1]) M.beam([x, y + o, z0], [x + l, y + o, z1], 0.12, 0.34);
    const n = Math.round((z1 - z0) / 0.42); for (let i = 1; i < n; i++) M.quad([x + (l * i) / n - 0.15, y, z0 + ((z1 - z0) * i) / n], [x + (l * i) / n + 0.15, y, z0 + ((z1 - z0) * i) / n], [x + (l * i) / n + 0.15, y + 1.1, z0 + ((z1 - z0) * i) / n], [x + (l * i) / n - 0.15, y + 1.1, z0 + ((z1 - z0) * i) / n], [0, 0, 1]);
    M.edge = e; for (const o of [0, 1.1]) M.line([x, y + o, z0 + 1.1], [x + l, y + o, z1 + 1.1], 130);
  };
  const ladder = (x, y, z0, z1, dx, dy) => { for (const o of [-0.25, 0.25]) M.line([x + dy * o, y + dx * o, z0], [x + dy * o, y + dx * o, z1], 150); for (let z = z0 + 0.4; z < z1; z += 0.6) M.line([x - dy * 0.25, y - dx * 0.25, z], [x + dy * 0.25, y + dx * 0.25, z], 90); };

  /* ---------------- equipment (nozzles are collected in N for the piping) ---------------- */
  let N = []; const C = { ML, MW, IN, L2, L3, ZB, DZ, KZ, HB, TX, A0, A1, F0, F1, hb: HBX, items: (u) => (sp.items ? sp.items(u) : []), decks: [] }, D = only ? area(M, m, !q, ob, C) : null, DH = D ? hull(M, m, !q, ob, C, D) : null;
  const E = D ? D.E : {
    /** horizontal vessel along x */
    vh(x, y, z, L, r, sv) {
      const c = z + r + 1; M.mat(m.steel, 220, 40); for (const k of [-0.3, 0.3]) { M.cube(x + k * L, y, z, 0.7, r * 1.75, c - z - r * 0.62); }
      M.mat(m.ves, 255, 120).vessel([x - L / 2 + r * 0.5, y, c], [x + L / 2 - r * 0.5, y, c], r, S(20));
      M.mat(m.ves, 235, 110); const g = sv || m.liq;
      for (const [k, w] of [[-0.36, 0.34], [-0.05, 0.22], [0.34, 0.3]]) N.push({ p: nz([x + k * L, y, c + r * 0.94], [0, 0, 1], 0.9, w * Math.min(1, r / 1.6)), r: w * Math.min(1, r / 1.6), m: k > 0.2 ? m.gas : g });
      N.push({ p: nz([x + 0.12 * L, y, c - r * 0.94], [0, 0, -1], Math.min(0.8, c - r - z - 0.05), 0.2), r: 0.2, m: g, dn: 1 });
      M.cyl([x + L / 2 - r * 0.2, y, c], [x + L / 2 + r * 0.25, y, c], 0.42, 0.42, S(12), 2, 90);
      if (r > 1.5) { M.mat(m.grate); M.cube(x, y, c + r + 0.35, L * 0.5, 1.3, 0.1); M.rail([[x - L * 0.25, y - 0.65, c + r + 0.45], [x + L * 0.25, y - 0.65, c + r + 0.45], [x + L * 0.25, y + 0.65, c + r + 0.45], [x - L * 0.25, y + 0.65, c + r + 0.45]], 1); }
    },
    /** vertical vessel or column */
    vv(x, y, z, h, r, sv) {
      const b = z + Math.min(1.8, h * 0.18); M.mat(m.steel, 225, 40).cyl([x, y, z], [x, y, b], r * 1.02, r * 1.02, S(18), 0, 70); M.mat(m.ves, 255, 120).vessel([x, y, b], [x, y, z + h - r * 0.5], r, S(20)); M.mat(m.ves, 235, 110);
      N.push({ p: nz([x, y, z + h - 0.05], [0, 0, 1], 0.7, Math.min(0.32, r * 0.3)), r: Math.min(0.32, r * 0.3), m: m.gas });
      const a = [r * 0.95, r * 1.3]; N.push({ p: nz([x, y - a[0], b + (h - 2) * 0.3], [0, -1, 0], 0.6, Math.min(0.3, r * 0.25)), r: Math.min(0.3, r * 0.25), m: sv || m.liq, sd: 1 }); N.push({ p: nz([x, y - a[0], b + (h - 2) * 0.72], [0, -1, 0], 0.6, 0.2), r: 0.2, m: sv || m.gas, sd: 1 });
      if (h > 9) {
        M.mat(m.grate, 235); const w = r + 1.05;
        for (let k = 1; k <= (h > 17 ? 3 : 1); k++) { const zz = z + (h * k) / (h > 17 ? 3.4 : 1.5), P = M.ring([x, y, zz], [0, 0, 1], w, 12).map((v) => v[0]); M.cyl([x, y, zz - 0.12], [x, y, zz], w, w, 12, 3); M.rail(P, 1); }
        ladder(x + r + 0.35, y, z, z + h, 1, 0);
      }
    },
    /** shell and tube exchangers, n on top of each other */
    hx(x, y, z, L, r, n) {
      for (let k = 0; k < (n || 1); k++) {
        const c = z + 0.9 + r + k * (2 * r + 0.55); M.mat(m.steel, 220, 40); for (const o of [-0.26, 0.26]) M.cube(x + o * L, y, k ? c - r - 0.5 : z, 0.5, r * 1.5, k ? 0.6 : c - r * 0.7 - z);
        M.mat(m.ves, 246, 120).cyl([x - L * 0.36, y, c], [x + L * 0.42, y, c], r, r, S(16), 0); M.dish([x + L * 0.42, y, c], [1, 0, 0], r, r * 0.5, S(16)); M.mat(m.mach, 255, 90).cyl([x - L * 0.5, y, c], [x - L * 0.36, y, c], r * 1.02, r * 1.02, S(16), 1);
        M.mat(m.dark, 235, 80); for (const o of [-0.5, -0.36, -0.34]) M.cyl([x + o * L - 0.07, y, c], [x + o * L + 0.07, y, c], r * 1.2, r * 1.2, S(16), 3);
        M.mat(m.ves, 235, 110); if (k === (n || 1) - 1) { N.push({ p: nz([x - L * 0.42, y, c + r * 0.95], [0, 0, 1], 0.5, r * 0.36), r: r * 0.36, m: m.wat }); N.push({ p: nz([x + L * 0.3, y, c + r * 0.95], [0, 0, 1], 0.5, r * 0.36), r: r * 0.36, m: m.gas }); }
      }
    },
    /** plate exchanger */
    px(x, y, z, l) { M.mat(m.dark, 245, 90); for (const o of [0, l]) M.cube(x + o, y, z + 0.3, 0.22, 1.5, 3); M.mat(m.alu, 255, 130).cube(x + l * 0.42, y, z + 0.6, l * 0.72, 1.2, 2.4); M.mat(m.mach).cube(x + l / 2, y, z, l + 0.8, 1.9, 0.3); N.push({ p: [x - 0.1, y + 0.35, z + 2.8], r: 0.2, m: m.wat, sd: 1 }); },
    /** pump with motor along x */
    pm(x, y, z, k) {
      const s = k || 1; M.mat(m.steel, 225).cube(x, y, z, 3.4 * s, 1.4 * s, 0.32); M.mat(m.mach, 255, 120).cyl([x - 1.4 * s, y, z + 1.05 * s], [x + 0.25 * s, y, z + 1.05 * s], 0.52 * s, 0.52 * s, S(14), 3, 60); M.cube(x - 0.5 * s, y, z + 1.5 * s, 0.6 * s, 0.6 * s, 0.4 * s);
      M.mat(m.yel, 235).cyl([x + 0.25 * s, y, z + 1.05 * s], [x + 0.75 * s, y, z + 1.05 * s], 0.24 * s, 0.24 * s, S(8), 0); M.mat(m.pack, 255, 110).cyl([x + 0.75 * s, y, z + 1.05 * s], [x + 1.45 * s, y, z + 1.05 * s], 0.62 * s, 0.62 * s, S(14), 3, 60);
      N.push({ p: nz([x + 1.1 * s, y, z + 1.6 * s], [0, 0, 1], 0.5, 0.17 * s), r: 0.17 * s, m: m.liq });
    },
    /** storage tank */
    tk(x, y, z, h, r) { M.mat(m.tank, 255, 90).cyl([x, y, z], [x, y, z + h], r, r, S(26), 0, 90); M.cyl([x, y, z + h], [x, y, z + h + r * 0.18], r, r * 0.12, S(26), 2); M.rail(M.ring([x, y, z + h], [0, 0, 1], r - 0.1, 14).map((v) => v[0]), 1); ladder(x + r + 0.25, y, z, z + h, 1, 0); M.mat(m.tank, 235); N.push({ p: nz([x, y - r * 0.98, z + 1], [0, -1, 0], 0.5, 0.2), r: 0.2, m: m.liq, sd: 1 }); },
    /** enclosure with louvres and doors */
    bx(x, y, z, l, w, h, c) {
      M.mat(c || m.encl, 255, 60).cube(x, y, z, l, w, h, 'z'); M.mat(m.dark, 190, 40); const e = M.edge; M.edge = false;
      for (const s of [-1, 1]) for (let k = 0; k < Math.floor(l / 2.4); k++) { const a = x - l / 2 + 1.2 + k * 2.4; if (k % 3 === 1) M.cube(a, y + s * (w / 2 + 0.03), z + h * 0.45, 1.5, 0.08, h * 0.36); else if (k % 3 === 0) { M.mat(m.mach, 230).cube(a, y + s * (w / 2 + 0.03), z + 0.15, 0.95, 0.07, Math.min(2.1, h * 0.8)); M.mat(m.dark, 190, 40); } }
      M.edge = e; if (l > 5) { M.mat(m.alu, 235).cube(x + l * 0.22, y, z + h, 1.6, Math.min(1.6, w * 0.6), 0.7); }
    },
    /** gas turbine or motor driven train along x: driver enclosure, gear, casings, intake, exhaust */
    tr(x, y, z, o) {
      const g = o.gen; M.mat(m.steel, 225).cube(x + 8, y, z, 17.5, 3.6, 0.5); E.bx(x + 4.2, y, z + 0.5, 8, 3.7, 3.9); M.mat(m.mach, 240).cube(x + 9.1, y, z + 0.5, 1.4, 2, 2.2);
      if (g) { M.mat(m.pack, 255, 80).cube(x + 13.2, y, z + 0.5, 5.6, 3.2, 3.5); M.mat(m.dark, 200).cube(x + 13.2, y, z + 4, 3.4, 2, 0.8); } else for (const [a, r] of o.lp || [[11.6, 1.25], [15, 1.05]]) {
        const c = z + 2.3; M.mat(m.mach, 255, 130).cyl([x + a - 1.15, y, c], [x + a + 1.15, y, c], r, r, S(20), 3, 90); M.mat(m.dark, 235, 90); for (const e of [-1.2, 1.05]) M.cyl([x + a + e, y, c], [x + a + e + 0.18, y, c], r * 1.12, r * 1.12, S(20), 3); M.cyl([x + a - 2, y, c], [x + a - 1.2, y, c], 0.32, 0.32, S(10), 0);
        M.mat(m.mach, 240); M.cube(x + a, y, z + 0.5, 1.4, r * 1.5, 1); N.push({ p: nz([x + a - 0.55, y, c + r * 0.95], [0, 0, 1], 0.6, 0.36), r: 0.36, m: m.gas }); N.push({ p: nz([x + a + 0.6, y, c + r * 0.95], [0, 0, 1], 0.6, 0.27), r: 0.27, m: m.gas });
      }
      const f = o.up; if (f) {                          // intake filter house and exhaust stack on the upper deck
        M.mat(m.alu, 250, 60).cube(x + 2, y, z + 4.4, 1.7, 1.9, f - 4.4, 'zZ'); M.mat(m.white, 250, 50).cube(x + 2, y, z + f, 4.4, 4.2, 3); M.mat(m.dark, 170); const e = M.edge; M.edge = false; for (let k = 0; k < 4; k++) M.cube(x + 2, y, z + f + 0.45 + k * 0.62, 4.52, 3.7, 0.2); M.edge = e;
        const t = z + f + (o.st || 9); M.mat(m.alu, 235, 110).cyl([x + 6.6, y, z + 4.4], [x + 6.6, y, t - 1.4], 0.95, 0.95, S(16), 0); M.cyl([x + 6.6, y, z + f + 1.4], [x + 6.6, y, z + f + 4.6], 1.45, 1.45, S(18), 3, 80); M.mat(m.dark, 215, 60).cyl([x + 6.6, y, t - 1.4], [x + 6.6, y, t], 1.02, 1.02, S(16), 2, 80);
      }
    },
    /** small skid: frame with drums, a panel and pipework */
    sk(x, y, z, l, w) { M.mat(m.steel, 225).cube(x, y, z, l, w, 0.35); M.mat(m.pack, 255, 80).cube(x - l * 0.3, y, z + 0.35, l * 0.24, w * 0.7, 2); M.mat(m.ves, 250, 110).vessel([x + l * 0.05, y - w * 0.2, z + 0.7], [x + l * 0.05, y - w * 0.2, z + 2.7], 0.5, S(12)); M.vessel([x + l * 0.3, y - w * 0.2, z + 0.7], [x + l * 0.3, y - w * 0.2, z + 2.7], 0.5, S(12)); M.mat(m.mach, 245).cyl([x, y + w * 0.25, z + 0.9], [x + l * 0.4, y + w * 0.25, z + 0.9], 0.36, 0.36, S(10), 3); N.push({ p: [x + l * 0.05, y - w * 0.2, z + 2.9], r: 0.14, m: m.wat }); },
    /** bank of small pressure cylinders (hydrocyclones, filters, nitrogen) */
    bk(x, y, z, n, h, r) { M.mat(m.steel, 225).cube(x, y, z, n * r * 2.6, r * 3.2, 0.35); for (let i = 0; i < n; i++) { const a = x + (i - (n - 1) / 2) * r * 2.6; M.mat(m.ves, 250, 120).vessel([a, y, z + 0.8 + r * 0.4], [a, y, z + h - r * 0.5], r, S(12)); } M.mat(m.liq).cyl([x - n * r * 1.3, y, z + h + 0.35], [x + n * r * 1.3, y, z + h + 0.35], 0.16, 0.16, S(8), 3); N.push({ p: [x + n * r * 1.3, y, z + h + 0.35], r: 0.16, m: m.wat }); },
    /** waste heat recovery unit, heater, transformer, air handling units, electrical building */
    wh(x, y, z) { M.mat(m.alu, 250, 90).cube(x, y, z + 5.4, 7, 6, 6); M.mat(m.steel, 240); for (const a of [-3, 3]) for (const b of [-2.6, 2.6]) M.beam([x + a, y + b, z], [x + a, y + b, z + 5.4], 0.35, 0.35); M.mat(m.dark, 220).cyl([x, y, z + 11.4], [x, y, z + 16], 1.1, 1, S(16), 2, 80); },
    ht(x, y, z) { M.mat(m.alu, 245, 90).cube(x, y, z, 8, 5, 5.4); M.mat(m.dark, 220).cyl([x, y, z + 5.4], [x, y, z + 14], 0.9, 0.8, S(14), 2, 80); },
    tf(x, y) { M.mat(m.pack, 255, 70).cube(x, y, 0, 4, 2.2, 3); M.mat(m.dark, 225); const e = M.edge; M.edge = false; for (let k = -3; k <= 3; k++) M.cube(x + k * 0.5, y + 1.3, 0.5, 0.12, 0.5, 2.2); for (const k of [-1, 0, 1]) M.cyl([x + k, y, 3], [x + k, y, 4], 0.13, 0.13, 8, 2); M.edge = e; },
    ah(x, y, z) { M.mat(m.alu, 250, 80).cube(x, y, z, 5, 4.4, 2.4); M.mat(m.dark, 200).cyl([x, y, z + 2.4], [x, y, z + 2.7], 1.3, 1.3, S(16), 2); },
    eb() { for (let f = 0; f < 3; f++) { E.bx(14.5, 9.4, 0.4 + f * 4.6, 27, 16.6, 4.5, m.white); M.mat(m.hull, 255, 50).cube(14.5, 9.4, 0.4 + f * 4.6 + 4.1, 27.12, 16.72, 0.36, 'zZ'); } M.mat(m.grate, 240); for (const z of [5, 9.6]) { plate(1, 17.7, 28, 19.3, z, 0.15, 7); M.rail([[1, 19.3, z], [28, 19.3, z]], 0); } M.rail([[1, 1.1, 14.2], [28, 1.1, 14.2], [28, 17.7, 14.2], [1, 17.7, 14.2]], 1); },
  };

  /* ---------------- hull ---------------- */
  const P = (s, z, d) => [X(s, z), d * Y(s, z), z];
  const nrm = (s, z, d) => { const e = 0.4, a = sub(P(Math.min(F1 - 0.02, s + e), z, d), P(Math.max(A0, s - e), z, d)), b = sub(P(s, Math.min(DZ, z + e), d), P(s, Math.max(KZ + 0.02, z - e), d)), n = norm(cross(a, b)); return d > 0 ? [-n[0], -n[1], -n[2]] : n; };
  const sta = (a, b, st) => { const f = b > F1 - 0.1, n = f ? 11 : Math.max(1, Math.ceil((b - a) / st)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (f ? 1 - Math.pow(1 - i / n, 1.9) : i / n)); };
  const shell = (s0, s1, zs, d) => {
    const st = sta(s0, s1, s1 > F0 || s0 < A1 ? 3 : 8), n = st.length - 1;
    for (let j = 0; j + 1 < zs.length; j++) {
      const z = (zs[j] + zs[j + 1]) / 2; M.mat(z < -1 ? m.anti : z < 0.5 ? m.boot : m.hull, 255, 70); let a = null;
      for (let i = 0; i <= n; i++) { const s = st[i], c = [M.v(P(s, zs[j], d), nrm(s, zs[j], d)), M.v(P(s, zs[j + 1], d), nrm(s, zs[j + 1], d))]; if (a) { if (d < 0) { M.tri(a[0], c[0], c[1]); M.tri(a[0], c[1], a[1]); } else { M.tri(a[0], c[1], c[0]); M.tri(a[0], a[1], c[1]); } } a = c; }
    }
    for (const s of [s0, s1]) for (let j = 0; j + 1 < zs.length; j++) M.line(P(s, zs[j], d), P(s, zs[j + 1], d), 46);
  };
  const hor = (s0, s1, z, f0, f1, n, hole) => {         // horizontal plate between two half breadths
    const st = sta(s0, s1, 5), nx = st.length - 1, ny = 5, I = [];
    for (let i = 0; i <= nx; i++) { const s = st[i], a = f0(s), b = f1(s); for (let j = 0; j <= ny; j++) I.push(M.v([X(s, z), a + ((b - a) * j) / ny, z], [0, 0, n])); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j; if (hole) { const c = [0, 0]; for (const v of [a, a + 1, a + ny + 1, a + ny + 2]) { c[0] += M.p[I[v] * 3] / 4; c[1] += M.p[I[v] * 3 + 1] / 4; } if (Math.hypot(c[0] - TX, c[1]) < hole) continue; } M.tri(I[a], I[a + ny + 1], I[a + ny + 2]); M.tri(I[a], I[a + ny + 2], I[a + 1]); }
  };
  const ver = (a, b, z0, z1, n) => { const k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)), I = []; for (let i = 0; i <= k; i++) for (const z of [z0, (z0 + z1) / 2, z1]) I.push(M.v([a[0] + ((b[0] - a[0]) * i) / k, a[1] + ((b[1] - a[1]) * i) / k, z], n)); for (let i = 0; i < k; i++) for (const j of [0, 1]) { const p = i * 3 + j; M.tri(I[p], I[p + 3], I[p + 4]); M.tri(I[p], I[p + 4], I[p + 1]); } for (let i = 0; i <= k; i++) { const x = a[0] + ((b[0] - a[0]) * i) / k, y = a[1] + ((b[1] - a[1]) * i) / k; M.line([x, y, z0], [x, y, z1], 40); } };
  const DB = KZ + 2.8, SK = 3.2, inb = (s) => Math.max(0, Math.min(Y(s, 0), Y(s, -12)) - SK), ZS = [KZ + 3.4, -9, -1], ZT = [-1, 0.5, 7, DZ];
  /** the eight kinds of hull block in one ring */
  const CELL = [
    ['Bottom port', (a, b, h) => bot(a, b, 1, h)], ['Bottom starboard', (a, b, h) => bot(a, b, -1, h)],
    ['Transverse bulkhead', (a) => { M.mat(m.inner, 245); const x = X(a, 0) + 0.02, Q = []; for (let i = 0; i <= 5; i++) { const z = DB + ((DZ - 0.05 - DB) * i) / 5, w = Math.max(0, HBX(x, z) - (i ? 0.4 : 1.2)); for (let j = 0; j <= 8; j++) Q.push(M.v([x, w * (j / 4 - 1), z], [1, 0, 0])); } for (let i = 0; i < 5; i++) for (let j = 0; j < 8; j++) { const k = i * 9 + j; if (D && a > A0 + 1 && a < A1 + 5 && i && i < 4 && j && j < 7) continue; M.tri(Q[k], Q[k + 1], Q[k + 10]); M.tri(Q[k], Q[k + 10], Q[k + 9]); } }],
    ['Longitudinal bulkhead', (a, b, h) => { M.mat(m.inner, 235); const p = Math.max(a, -134), q = Math.min(b, 150); if (q - p < 2) return; if (!h) ver([p, 0, 0], [q, 0, 0], DB, DZ - 0.05, [0, 1, 0]); else for (const o of [-1, 1]) ver([p, 14 * o, 0], [q, 14 * o, 0], DB, DZ - 0.05, [0, -o, 0]); }],
    ['Side shell port', (a, b) => side(a, b, 1)], ['Side shell starboard', (a, b) => side(a, b, -1)], ['Main deck port', (a, b, h) => dck(a, b, 1, h)], ['Main deck starboard', (a, b, h) => dck(a, b, -1, h)]];
  const bot = (a, b, d, h) => {
    M.mat(m.anti, 250, 50); hor(a, b, KZ, () => 0, (s) => d * Y(s, KZ), -1, h && 11.5); shell(a, b, [KZ, KZ + 0.35, KZ + 1.1, KZ + 2.1, KZ + 3.4], d); M.mat(m.inner, 238); hor(a, b, DB, () => 0, (s) => d * inb(s), 1, h && 13);
    const n = Math.max(1, Math.round((b - a) / 5)); for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n; if (h && Math.abs(X(s, KZ) - TX) < 12) continue; const w = d * Y(s, KZ), x = X(s, KZ); if (Math.abs(w) > 1) M.quad([x, 0, KZ + 0.05], [x, w, KZ + 0.05], [x, d * inb(s), DB - 0.03], [x, 0, DB - 0.03], [1, 0, 0]); }
  };
  const side = (a, b, d) => {
    shell(a, b, ZS, d); shell(a, b, ZT, d); M.mat(m.inner, 242); const n = Math.max(1, Math.ceil((b - a) / 6));
    for (let i = 0; i < n; i++) { const s = a + ((b - a) * i) / n, t = a + ((b - a) * (i + 1)) / n; if (s > -136 && t < 146) ver([s, d * inb(s), 0], [t, d * inb(t), 0], DB, DZ - 0.05, [0, -d, 0]); }
    for (const z of [-8, 2, 8]) hor(a, b, z, (s) => d * inb(s), (s) => d * (Y(s, z) - 0.05), 1);
  };
  const dck = (a, b, d, h) => { M.mat(m.deck, 255, 40); hor(a, b, DZ, () => 0, (s) => d * Y(s, DZ), 1, h && 12); M.mat(m.inner, 225); hor(a, b, DZ - 0.12, () => 0, (s) => d * (Y(s, DZ) - 0.05), -1, h && 12); M.line([X(a, DZ), 0, DZ + 0.03], [X(a, DZ), d * Y(a, DZ), DZ + 0.03], 40); };
  /** hull zone: blocks in erection order (bottom, bulkheads, sides, deck, each ring half a step behind the previous one) */
  Object.assign(C, { pos: P, nrm, sta, hor, inb });
  const zone = (u, a, b, bl, hole, more) => {
    if (!on(u)) return;
    const n = bl && bl.length, r = Math.max(2, n ? Math.ceil(n / 8) : Math.round((b - a) / 22)), Q = [], mid = (r - 1) / 2;
    for (let i = 0; i < r; i++) for (let k = 0; k < 8; k++) Q.push({ i, k, o: k + Math.abs(i - mid) * 2.2 + i * 0.01 });
    Q.sort((p, w) => p.o - w.o); const own = {};
    Q.forEach((c, j) => {
      const s0 = a + ((b - a) * c.i) / r, s1 = a + ((b - a) * (c.i + 1)) / r, cut = c.k === 5 || c.k === 7;
      if (n) { const w = Math.floor((j * n) / Q.length); if (!own[w]) own[w] = ob(u, 'blk', bl[w].n || CELL[c.k][0], { block: bl[w].id, cell: CELL[c.k][0], sq: w / n }); else M.obj(own[w].i); if (cut) own[w].cut = 1; M.ord((z) => clamp((z[2] - KZ) / 32, 0, 1) * 0.98 + 0.01); }
      else { const w = [0, 0, 1, 1, 2, 3, 4, 5][c.k]; if (!own[w]) own[w] = ob(u, 'blk', ['Bottom', 'Bulkheads', 'Side shell port', 'Side shell starboard', 'Main deck port', 'Main deck starboard'][w], { sq: w / 6, sn: 1 / 6, cut: w === 3 || w === 5 }); else M.obj(own[w].i); M.ord((c.i + 0.5) / r); }
      CELL[c.k][1](s0, s1, hole);
    }); if (D) more(u, a, b);
  };
  const Z = sp.zones || {}, cg = Z.cargo && Z.cargo.length ? Z.cargo : [{ u: 'F10' }];
  zone(U('aft'), A0, A1 + 6, Z.aft, 0, () => DH.engine(U('aft')));
  cg.forEach((c, i) => { const w = (F0 - A1 - 6) / cg.length; zone(c.u, A1 + 6 + i * w, A1 + 6 + (i + 1) * w, c.blocks, 0, (u, a, b) => DH.tank(u, a, b, i + 1)); });
  zone(U('tur'), F0, 134, Z.tur, 1, DH && DH.moon); zone(U('fwd'), 134, F1, Z.fwd, 0, DH && DH.bow);
  // transom
  ob(U('aft'), 'out', 'Transom and offloading station', { d: 'MAR' }); M.ord(0.6); const T = [KZ + 15, -1, 0.5, 5, DZ];
  for (let j = 0; j + 1 < T.length; j++) { M.mat(T[j] < -1 ? m.anti : T[j] < 0.4 ? m.boot : m.hull, 250, 60); M.quad(P(A0, T[j], 1), P(A0, T[j], -1), P(A0, T[j + 1], -1), P(A0, T[j + 1], 1), [-1, 0, 0]); }
  M.mat(m.anti, 245); for (const d of [1, -1]) for (let k = 0; k < 6; k++) { const a = KZ + 0.02 + k * 2.5, b = Math.min(-4, a + 2.5); M.quad([xa(a), 0, a], [xa(a), d * Y(A0, a), a], [xa(b), d * Y(A0, b), b], [xa(b), 0, b], [-0.4, 0, -0.9]); }
  M.mat(m.steel, 240); M.cube(A0 - 1.2, 14, DZ + 0.3, 4.5, 9, 0.4); M.mat(m.org, 250).cyl([A0 - 1, 11, DZ + 2.6], [A0 - 1, 17, DZ + 2.6], 1.5, 1.5, S(18), 3, 80); M.mat(m.dark, 235); for (const y of [10.7, 17.1]) M.cyl([A0 - 1, y, DZ + 2.6], [A0 - 1, y + 0.2, DZ + 2.6], 2.2, 2.2, S(18), 3); M.pipe([[A0 - 2, 14, DZ + 1.4], [A0 - 5, 14, DZ - 2], [A0 - 6, 14, 1.2], [A0 - 16, 13, 0.3], [A0 - 38, 9, 0.35], [A0 - 58, 14, 0.3]], 0.42, S(8), 4);
  // bulwark and foredeck
  ob(D ? '' : U('fwd'), 'out', 'Foredeck and mooring equipment', { d: 'MAR' }); M.ord(0.5);
  for (const d of [1, -1]) { M.mat(m.hull, 250, 60); const st = sta(137, F1, 2); for (let i = 0; i + 1 < st.length; i++) { const a = P(st[i], DZ, d), b = P(st[i + 1], DZ, d), n = nrm(st[i], DZ - 1, d); M.quad([a[0], a[1], DZ], [b[0], b[1], DZ], [b[0], b[1], DZ + 1.7], [a[0], a[1], DZ + 1.7], n); } for (const x of [140, 148, 156]) { M.mat(m.mach, 235); M.cyl([x, d * 11, DZ + 1.1], [x, d * 14, DZ + 1.1], 0.8, 0.8, S(14), 3, 70); M.cube(x, d * 12.5, DZ, 2.6, 4, 0.35); } }
  // main deck: rails, module stools, cargo lines
  ob(U('deck'), 'out', 'Main deck piping and outfitting', { d: 'PIP' }); M.ord((p) => (p[0] + 126) / 226);
  for (const d of [1, -1]) M.rail([[A1 + 6, d * 30.6, DZ], [F0, d * 30.6, DZ]], 0);
  for (const [y, r, c] of [[-1.6, 0.45, m.liq], [0, 0.45, m.liq], [1.6, 0.35, m.liq], [3, 0.25, m.wat], [-3, 0.25, m.wat]]) M.mat(c, 250, 90).pipe([[-118, y, DZ + 1.3], [98, y, DZ + 1.3]], r, S(8));
  M.mat(m.steel, 225); for (let x = -116; x < 98; x += 9) M.cube(x, 0, DZ, 0.5, 7.4, 0.8);
  for (let x = -112; x < 96; x += 18) for (const d of [1, -1]) { M.mat(m.liq, 250, 90).pipe([[x, d * 1.6, DZ + 1.3], [x, d * 1.6, DZ + 2.2], [x, d * 13, DZ + 2.2], [x, d * 13, DZ]], 0.28, S(8)); M.mat(m.dark, 235).cyl([x, d * 13, DZ], [x, d * 13, DZ + 0.8], 1, 1, S(14), 2, 80); valve([x, d * 7, DZ + 2.2], 1, 0.28); }

  /* ---------------- living quarters, helideck, funnel, boats, cranes ---------------- */
  const lq = U('lq'), F = 3.5, LX = [-160, -131];
  if (D && on(lq)) DH.quarters(lq, F);
  ob(D ? '' : lq, 'lq', 'Living quarters', { d: 'STR' }); M.ord((p) => (p[2] - DZ) / 32);
  for (let f = 0; f < 8; f++) {
    const w = f < 2 ? 23 : f < 7 ? 20 : 13, a = LX[0] + (f > 6 ? 6 : 0), b = LX[1], z = DZ + f * F; M.mat(m.white, 255, 50).block(a, -w, z, b, w, z + F, f ? 'z' : '');
    M.mat(m.glass, 255, 200); const e = M.edge; M.edge = false; for (const d of [1, -1]) M.block(a + 1.4, d * w - 0.06, z + 1.3, b - 1.4, d * w + 0.06, z + 2.3, 'zxX'); M.block(b - 0.06, -w + 1.6, z + 1.3, b + 0.06, w - 1.6, z + 2.3, 'zyY'); M.block(a - 0.06, -w + 1.6, z + 1.3, a + 0.06, w - 1.6, z + 2.3, 'zyY');
    M.mat(m.white, 250); for (let x = a + 3.5; x < b - 1.5; x += 3) for (const d of [1, -1]) M.cube(x, d * w, z + 1.2, 0.8, 0.2, 1.2); for (let y = -w + 3.4; y < w - 1; y += 3) { M.cube(b, y, z + 1.2, 0.2, 0.8, 1.2); M.cube(a, y, z + 1.2, 0.2, 0.8, 1.2); } M.edge = e;
    if (f && f < 7) { M.mat(m.grate, 240); for (const d of [1, -1]) { const y = d * (w + 0.9); plate(a, Math.min(y, d * w), b, Math.max(d * (w + 1.5), d * w), z, 0.14, 8); M.rail([[a, d * (w + 1.5), z], [b, d * (w + 1.5), z]], 0); } if (f % 2) stair(b - 8, (f % 4 === 1 ? 1 : -1) * w + (f % 4 === 1 ? 0.2 : -1.3), z, z + F, 6); }
  }
  M.mat(m.alu, 240); for (const [x, y] of [[-140, -9], [-140, 0], [-140, 9]]) M.cube(x, y, DZ + 8 * F, 5, 5, 2); M.mat(m.white, 255).cyl([-134, 10, DZ + 8 * F], [-134, 10, DZ + 8 * F + 1.6], 0.5, 0.5, 8, 0); M.dish([-134, 10, DZ + 8 * F + 1.6], [0, 0, 1], 1.5, 2.2, S(16)); M.mat(m.steel, 240).lattice([-134, -10, DZ + 8 * F], [-134, -10, DZ + 8 * F + 13], 1.6, 0.6, 7, 0.16);
  M.rail([[LX[0] + 6, -13, DZ + 8 * F], [LX[1], -13, DZ + 8 * F], [LX[1], 13, DZ + 8 * F], [LX[0] + 6, 13, DZ + 8 * F]], 1);
  ob(lq, 'lq', 'Helideck', { d: 'STR' }); M.ord((p) => clamp((p[2] - DZ) / 32, 0, 1)); const hx = -167, hz = DZ + 8 * F + 3, oc = M.ring([hx, 0, hz], [0, 0, 1], 14.6, 8).map((v) => v[0]).map((v) => { const c = Math.cos(0.3927), s = Math.sin(0.3927), a = v[0] - hx; return [hx + a * c - v[1] * s, a * s + v[1] * c]; });
  M.mat(m.green, 255, 30).prism(oc, hz - 0.5, hz); M.mat(m.white, 255, 30); const R0 = M.ring([hx, 0, hz + 0.04], [0, 0, 1], 9, 40), R1 = M.ring([hx, 0, hz + 0.04], [0, 0, 1], 8.2, 40); for (let i = 0; i < 40; i++) { const j = (i + 1) % 40; M.quad(R1[i][0], R0[i][0], R0[j][0], R1[j][0], [0, 0, 1]); }
  { const e = M.edge; M.edge = false; for (const y of [-1.7, 1.7]) M.block(hx - 2.6, y - 0.45, hz, hx + 2.6, y + 0.45, hz + 0.05, 'z'); M.block(hx - 0.45, -1.7, hz, hx + 0.45, 1.7, hz + 0.05, 'z'); M.edge = e; }
  M.mat(m.steel, 235); for (const y of [-9, -3, 3, 9]) { M.beam([-160, y, DZ + 6.4 * F], [hx - 9, y, hz - 0.8], 0.35, 0.35); M.beam([-159, y, hz - 0.9], [hx - 11, y, hz - 0.9], 0.3, 0.6); } for (const x of [-177, -170, -163]) M.beam([x, -11, hz - 0.9], [x, 11, hz - 0.9], 0.3, 0.5); for (const y of [-8, 8]) M.beam([-154.5, y, DZ + 7 * F], [-154.5, y, hz - 0.5], 0.4, 0.4);
  { const g = oc.map((v) => [hx + (v[0] - hx) * 1.09, v[1] * 1.09, hz - 0.35]); for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; for (let k = 0; k <= 6; k++) { const t = k / 6, a = [oc[i][0] + (oc[j][0] - oc[i][0]) * t, oc[i][1] + (oc[j][1] - oc[i][1]) * t, hz - 0.1], b = [g[i][0] + (g[j][0] - g[i][0]) * t, g[i][1] + (g[j][1] - g[i][1]) * t, hz - 0.35]; M.line(a, b, 130); } } M.poly(g, 1, 170); }
  ob(lq, 'lq', 'Lifeboats', { d: 'SAF' }); M.ord(0.5); for (const d of [1, -1]) for (const x of [-154, -145, -136]) { const y = d * 26.4, z = DZ + 6.2; M.mat(m.org, 255, 110).vessel([x - 3, y, z], [x + 3, y, z], 1.45, S(14)); M.cube(x + 1.2, y, z + 0.9, 2.2, 1.5, 1.2); M.mat(m.steel, 240); for (const o of [-3, 3]) { M.beam([x + o, d * 23, z - 2.4], [x + o, d * 23.4, z + 3], 0.3, 0.3); M.beam([x + o, d * 23.4, z + 3], [x + o, d * 26.6, z + 3.4], 0.3, 0.3); M.line([x + o * 0.8, y, z + 3.3], [x + o * 0.8, y, z + 1.3], 180); } }
  ob(U('aft'), 'out', 'Engine casing and funnel', { d: 'MEC' }); M.ord((p) => (p[2] - DZ) / 34); M.mat(m.white, 248).block(-128, -9, DZ, -120, 9, DZ + 16, 'z'); M.mat(m.hull, 255, 80).block(-127, -6, DZ + 16, -121, 6, DZ + 29, 'z'); M.mat(m.org, 255, 60).block(-127.1, -6.1, DZ + 23, -120.9, 6.1, DZ + 25.4, 'zZ'); M.mat(m.dark, 235); for (const y of [-3.6, -1.2, 1.2, 3.6]) M.cyl([-124, y, DZ + 29], [-124, y, DZ + 32], 0.75, 0.75, S(12), 2, 80); M.rail([[-128, -9, DZ + 16], [-120, -9, DZ + 16], [-120, 9, DZ + 16], [-128, 9, DZ + 16]], 1);
  const crane = (n, x, y, a, l) => {
    ob(U('crane', U('deck')), 'crn', 'Deck crane ' + n, { d: 'MEC', at: [x, y] }); M.ord((p) => (p[2] - DZ) / 60); const z = DZ + 33, d = [Math.cos(a), Math.sin(a)]; M.mat(m.yel, 255, 80).cyl([x, y, DZ], [x, y, z], 1.7, 1.5, S(18), 0, 60); M.cyl([x, y, z - 0.4], [x, y, z + 0.6], 2.5, 2.5, S(20), 3, 90); M.frame([x, y, z + 0.6], a);
    M.mat(m.white, 255, 60).cube(1.6, -2.4, 0, 2.6, 1.8, 2.6); M.mat(m.glass, 255, 200).cube(2.94, -2.4, 0.9, 0.1, 1.5, 1.3); M.mat(m.yel, 245, 70).cube(-1.4, 0, 0, 5, 3.4, 2.8); M.lattice([-1, 0, 2.8], [-2.4, 0, 9], 2.4, 1, 3, 0.26); M.lattice([1.6, 0, 1.6], [l, 0, l * 0.42], 2, 0.9, Math.round(l / 3.2), 0.24); M.mat(m.dark, 230); M.line([-2.4, 0.4, 9], [l, 0.3, l * 0.42 + 0.5], 220); M.line([-2.4, -0.4, 9], [l, -0.3, l * 0.42 + 0.5], 220); M.line([l, 0, l * 0.42], [l, 0, l * 0.42 - 13], 200); M.mat(m.org, 255).cube(l, 0, l * 0.42 - 14.2, 0.9, 0.7, 1.3); M.frame(null);
  };

  /* ---------------- topsides ---------------- */
  /** steel frame of a module; decks: list of [level, x0, y0, x1, y1] */
  const steel = (mo, dk, top) => {
    const rise = (p) => clamp((p[2] - DZ) / (top + 8.5), 0, 1); ob(mo.u, 'str', 'Structure', { d: 'STR' }); M.ord(step('frame', rise)); const gx = [0.45, ML / 3, (ML * 2) / 3, ML - 0.45], gy = [0.45, MW / 2, MW - 0.45], e = M.edge; M.mat(m.steel, 255, 45); M.edge = false;
    for (const x of gx) for (const y of gy) { M.beam([x, y, -0.6], [x, y, y > MW - 1 || x < 1 || x > ML - 1 ? top : L2], 0.62, 0.62); if (y !== MW / 2) { M.mat(m.steel, 228); M.beam([x, y, DZ - ZB], [x, y, -0.6], 1.25, 1.25); M.mat(m.steel, 255, 45); } }
    const lv = [...new Set(dk.map((d) => d[0]))]; for (const z of lv) { for (const y of gy) M.beam([0, y, z - 0.6], [ML, y, z - 0.6], 0.42, 0.85); for (const x of gx) M.beam([x, 0, z - 0.6], [x, MW, z - 0.6], 0.42, 0.85); }
    M.ord(step('brace', rise)); for (const [a, b] of [[0, 1], [2, 3]]) { const y = MW - 0.45; M.beam([gx[a], y, 0], [gx[b], y, L2 - 1], 0.36, 0.36); if (top >= L3) M.beam([gx[b], y, L2], [gx[a], y, L3 - 1], 0.36, 0.36); }
    for (const x of [gx[0], gx[3]]) { M.beam([x, gy[1], 0], [x, gy[2], L2 - 1], 0.34, 0.34); if (top >= L3) M.beam([x, gy[2], L2], [x, gy[1], L3 - 1], 0.34, 0.34); }
    M.edge = e; for (const d of dk) { M.ord(step('deck', rise)); M.mat(m.grate, 255, 30); plate(d[1], d[2], d[3], d[4], d[0], 0.22, 4.4); M.ord(step('rail', rise)); M.rail([[d[1], d[2], d[0]], [d[3], d[2], d[0]], [d[3], d[4], d[0]], [d[1], d[4], d[0]]], 1); }
    stair(4, MW + 0.15, 0, L2, 10); if (top >= L3) stair(15, MW + 0.15, L2, L3, 9); plate(0, MW, ML, MW + 1.5, 0, 0.2, 7); M.rail([[0, MW + 1.5, 0], [ML, MW + 1.5, 0]], 0);
  };
  const full = (z) => [z, 0, 0, ML, MW];
  /** what stands in each kind of module: decks, then equipment [letter classes, name, build] */
  const SET = {
    sep: { t: L3, k: [full(0), [L2, 0, 0, ML, 11.2], [L2, 17, 11.2, ML, MW], [L3, 0, 9, ML, MW]], e: [['VD', 'Inlet separator A', (x) => E.vh(14.5, 6, 0, 19, 2.25)], ['VD', 'Inlet separator B', () => E.vh(14.5, 15.4, 0, 19, 2.25)], ['VD', 'Test separator', () => E.vh(9, 5.8, L2, 11, 1.35)], ['EH', 'Inlet heater', () => E.hx(21, 4, L2, 10, 0.78, 2)], ['VD', 'Medium pressure separator', () => E.vh(13, 14.5, L3, 14, 1.8)], ['VS', 'Test gas scrubber', () => E.vv(25.5, 14.5, L2, 6.8, 0.95)], ['PG', 'Condensate transfer pump A', () => E.pm(24, 19.6, L2, 0.9)], ['PG', 'Condensate transfer pump B', () => E.pm(20, 19.6, L2, 0.9)], ['FX', 'Desander package', () => E.bk(24, 18, L3, 4, 4.4, 0.55)]] },
    wat: { t: L2, k: [full(0), [L2, 0, 0, ML, 9.5], [L2, 20, 9.5, ML, MW]], e: [['VD', 'Degassing drum', () => E.vh(12, 5.4, 0, 16, 1.9, m.wat)], ['VT', 'Flotation unit A', () => E.vv(5.4, 15.6, 0, 10.6, 2.5, m.wat)], ['VT', 'Flotation unit B', () => E.vv(12.6, 15.6, 0, 10.6, 2.5, m.wat)], ['FX', 'Hydrocyclone package A', () => E.bk(8, 4.6, L2, 6, 4.6, 0.55)], ['FX', 'Hydrocyclone package B', () => E.bk(20, 4.6, L2, 6, 4.6, 0.55)], ['PG', 'Produced water pump A', () => E.pm(20.6, 14, 0, 1.15)], ['PG', 'Produced water pump B', () => E.pm(20.6, 18.6, 0, 1.15)], ['E', 'Water cooler', () => E.px(23.4, 5, 0, 3.6)], ['TV', 'Reject oil drum', () => E.vh(24.5, 16, L2, 6.5, 1.1)]] },
    cond: { t: L3, k: [full(0), [L2, 9.6, 0, ML, MW], [L3, 9.6, 0, ML, 11.2]], e: [['CTV', 'Stabiliser column', () => E.vv(5, 14.5, 0, 31, 1.55)], ['EH', 'Stabiliser reboiler', () => E.vh(14.8, 16, 0, 9.6, 1.5)], ['VD', 'Feed flash drum', () => E.vh(16.5, 5.4, 0, 14, 1.9)], ['E', 'Feed and bottoms exchanger', () => E.hx(18, 15.4, L2, 11, 0.85, 2)], ['E', 'Overhead condenser', () => E.hx(18.6, 5.4, L3, 11, 0.9, 1)], ['VD', 'Reflux drum', () => E.vh(17, 5, L2, 9, 1.25)], ['PG', 'Reflux pump', () => E.pm(24.6, 13.6, 0)], ['PG', 'Condensate export pump A', () => E.pm(24.6, 16.6, 0, 1.1)], ['PG', 'Condensate export pump B', () => E.pm(24.6, 19.8, 0, 1.1)], ['CK', 'Flash gas compressor', () => E.sk(24.6, 18, L2, 6, 4)]] },
    dehy: { t: L3, k: [full(0), [L2, 10.4, 0, ML, MW], [L3, 13, 8, ML, MW]], e: [['CTV', 'Glycol contactor A', () => E.vv(5.4, 6, 0, 28, 1.85)], ['CTV', 'Glycol contactor B', () => E.vv(5.4, 15.8, 0, 28, 1.85)], ['FVS', 'Inlet filter separator A', () => E.vh(18.6, 5, 0, 12, 1.45, m.gas)], ['FVS', 'Inlet filter separator B', () => E.vh(18.6, 10, 0, 12, 1.45, m.gas)], ['EHX', 'Glycol reboiler', () => E.vh(19, 16.5, L2, 10, 1.4)], ['CTV', 'Still column', () => E.vv(26.2, 16.5, L2, 13.5, 0.8)], ['VD', 'Glycol flash drum', () => E.vh(19, 5.2, L2, 8, 1.1)], ['PG', 'Lean glycol pump A', () => E.pm(17, 17, 0)], ['PG', 'Lean glycol pump B', () => E.pm(22, 17, 0)], ['E', 'Lean and rich glycol exchanger', () => E.px(23.5, 11.5, L3, 3.2)], ['F', 'Glycol filters', () => E.bk(18, 13.5, L3, 4, 3.6, 0.5)]] },
    dew: { t: L3, k: [full(0), [L2, 0, 0, 20, MW], [L3, 0, 0, 14, 11.2]], e: [['E', 'Gas and gas exchanger A', () => E.hx(9.5, 4.4, 0, 16, 1.15, 2)], ['E', 'Gas and gas exchanger B', () => E.hx(9.5, 10.2, 0, 16, 1.15, 2)], ['VS', 'Low temperature separator', () => E.vv(24.4, 6.4, 0, 19, 2.1)], ['VS', 'Expander inlet scrubber', () => E.vv(24.4, 15.8, 0, 14, 1.5)], ['KCX', 'Turbo expander A', () => E.sk(5.4, 16.4, L2, 7, 4)], ['KCX', 'Turbo expander B', () => E.sk(14.4, 16.4, L2, 7, 4)], ['E', 'Recompressor cooler', () => E.hx(9, 5, L2, 12, 0.9, 1)], ['VD', 'Condensate drum', () => E.vh(9, 17, 0, 11, 1.4)], ['PG', 'Condensate return pump', () => E.pm(17.4, 17.6, 0)]] },
    comp: { t: L3, k: [full(0), [L2, 0, 0, ML, MW], [L3, 0, 0, 12.6, MW]], e: [['KC', 'Compressor train A', () => E.tr(1.2, 6, 0, { up: L3, st: 11 })], ['KC', 'Compressor train B', () => E.tr(1.2, 16.2, 0, { up: L3, st: 11 })], ['VS', 'Suction scrubber 1', () => E.vv(22.6, 4.4, 0, 7.2, 1.2)], ['VS', 'Suction scrubber 2', () => E.vv(26.4, 4.4, 0, 7.2, 1.1)], ['VS', 'Suction scrubber 3', () => E.vv(22.6, 18, 0, 7.2, 1.2)], ['VS', 'Discharge scrubber', () => E.vv(26.4, 18, 0, 7.2, 1.1)], ['E', 'Interstage cooler A', () => E.hx(20.4, 4.6, L2, 12, 0.95, 2)], ['E', 'Interstage cooler B', () => E.hx(20.4, 10.4, L2, 12, 0.95, 2)], ['E', 'After cooler', () => E.hx(20.4, 16.4, L2, 12, 0.95, 2)], ['XP', 'Lube oil and seal gas skid', () => E.sk(26, 11.2, 0, 4.4, 3.8)]] },
    exp: { t: L3, k: [full(0), [L2, 0, 0, ML, MW], [L3, 0, 0, 12.6, MW]], e: [['KC', 'Export compressor A', () => E.tr(1.2, 5, 0, { up: L3, st: 11, lp: [[11.6, 1.4], [15.3, 1.2]] })], ['KC', 'Export compressor B', () => E.tr(1.2, 11.2, 0, { up: L3, st: 11, lp: [[11.6, 1.4], [15.3, 1.2]] })], ['KC', 'Export compressor C', () => E.tr(1.2, 17.4, 0, { up: L3, st: 11, lp: [[11.6, 1.4], [15.3, 1.2]] })], ['VS', 'Export scrubber A', () => E.vv(23.4, 4.6, 0, 7.2, 1.3)], ['VS', 'Export scrubber B', () => E.vv(23.4, 11.2, 0, 7.2, 1.3)], ['VS', 'Export scrubber C', () => E.vv(23.4, 17.8, 0, 7.2, 1.3)], ['E', 'Export gas cooler A', () => E.hx(20.6, 5, L2, 13, 1.05, 2)], ['E', 'Export gas cooler B', () => E.hx(20.6, 11.2, L2, 13, 1.05, 2)], ['E', 'Export gas cooler C', () => E.hx(20.6, 17.4, L2, 13, 1.05, 1)]] },
    meg: { t: L3, k: [full(0), [L2, 17.4, 0, ML, MW], [L3, 17.4, 9, ML, MW]], e: [['TV', 'Rich MEG tank', () => E.tk(5, 5.4, 0, 11.5, 3.7)], ['TV', 'Lean MEG tank', () => E.tk(13, 5.4, 0, 11.5, 3.7)], ['CTV', 'Regeneration column', () => E.vv(25.6, 5, L2, 19, 1.25)], ['VDX', 'Reclaimer flash separator', () => E.vv(22.6, 16.4, 0, 12.5, 2.2)], ['TV', 'Salt slurry drum', () => E.vh(9, 16.4, 0, 9, 1.5)], ['EH', 'Reclaimer heater', () => E.hx(22.4, 17, L3, 9, 0.85, 2)], ['E', 'Lean and rich MEG exchanger', () => E.px(19, 5, L2, 3.4)], ['XF', 'Centrifuge package', () => E.sk(21, 13, L3, 6, 3.6)], ['PG', 'MEG injection pump A', () => E.pm(16.4, 14.4, 0, 1.1)], ['PG', 'MEG injection pump B', () => E.pm(16.4, 18.6, 0, 1.1)], ['PG', 'Reclaimer circulation pump', () => E.pm(24.6, 5, 0, 1.2)]] },
    pwr: { t: L2, k: [full(0), [L2, 0, 0, 13, MW]], e: [['GTX', 'Turbine generator A', () => E.tr(1.4, 4.4, 0, { gen: 1, up: L2, st: 17 })], ['GTX', 'Turbine generator B', () => E.tr(1.4, 11.2, 0, { gen: 1, up: L2, st: 17 })], ['GTX', 'Turbine generator C', () => E.tr(1.4, 18, 0, { gen: 1, up: L2, st: 17 })], ['HEX', 'Waste heat recovery unit', () => E.wh(19.4, 11.2, 0)], ['FX', 'Fuel gas skid', () => E.sk(24.6, 4.6, 0, 6, 4)], ['VS', 'Fuel gas scrubber', () => E.vv(25.6, 10.6, 0, 7, 0.95)], ['PXG', 'Black start generator', () => E.bx(25, 18, 0, 6, 3.4, 3.2, m.pack)]] },
    utl: { t: L3, k: [full(0), [L2, 0, 0, ML, MW], [L3, 0, 11.2, 15, MW]], e: [['KCX', 'Instrument air package A', () => E.bx(5, 5, 0, 7, 3.6, 3.4, m.pack)], ['KCX', 'Instrument air package B', () => E.bx(14, 5, 0, 7, 3.6, 3.4, m.pack)], ['V', 'Air receiver', () => E.vv(20.6, 5, 0, 7, 1.2, m.wat)], ['XV', 'Nitrogen unit', () => { E.bx(5, 15.4, L2, 5, 4, 5.6, m.white); E.vv(9.6, 15.4, L2, 6.6, 0.8, m.wat); E.vv(11.8, 15.4, L2, 6.6, 0.8, m.wat); }], ['TV', 'Fresh water tank', () => E.tk(25, 16.6, L2, 6.6, 3)], ['E', 'Cooling medium exchanger A', () => E.px(3, 14, 0, 3.8)], ['E', 'Cooling medium exchanger B', () => E.px(9, 14, 0, 3.8)], ['PG', 'Cooling medium pump A', () => E.pm(16, 14, 0, 1.25)], ['PG', 'Cooling medium pump B', () => E.pm(16, 18.6, 0, 1.25)], ['HX', 'Hot oil heater', () => E.ht(18, 5.4, L2)], ['X', 'Water maker', () => E.sk(24.6, 14.6, 0, 6, 4)], ['VD', 'Expansion vessel', () => E.vh(7.4, 16.8, L3, 9, 1.4, m.wat)]] },
    ehs: { t: 0, k: [full(0)], lv: [[1, 'Floor 1', 1.2], [5.5, 'Floor 2'], [10.1, 'Floor 3'], [14.2, 'Roof']], e: [['XEB', 'Electrical and control building', () => E.eb()], ['TXE', 'Main transformer A', () => E.tf(5, 20.2)], ['TXE', 'Main transformer B', () => E.tf(12, 20.2)], ['TXE', 'Main transformer C', () => E.tf(19, 20.2)], ['HXA', 'Air handling units', () => { for (const x of [5, 12, 19]) E.ah(x, 6, 14.2); }], ['X', 'Battery and UPS room', () => E.bx(23, 13.4, 14.2, 7, 6, 3, m.white)]] },
    oth: { t: L2, k: [full(0), [L2, 0, 0, ML, 11.2]], e: [['XVT', 'Process skid 1', () => E.sk(6, 5, 0, 9, 5)], ['XVT', 'Process skid 2', () => E.sk(17, 5, 0, 9, 5)], ['TV', 'Day tank', () => E.tk(24.6, 15.6, 0, 7, 3)], ['VD', 'Buffer drum', () => E.vh(9, 16, 0, 10, 1.5)], ['PG', 'Transfer pump A', () => E.pm(17, 14.4, 0)], ['PG', 'Transfer pump B', () => E.pm(17, 18.4, 0)], ['E', 'Exchanger', () => E.hx(14, 5, L2, 11, 0.85, 1)], ['XF', 'Injection package', () => E.bk(24, 5, L2, 4, 3.6, 0.5)]] },
  };
  /** pipework of a module: every nozzle runs to one of the headers at the rack side, headers tie into the rack */
  const piping = (mo, top) => {
    ob(mo.u, 'pip', 'Piping', { d: 'PIP' }); const lv = [0, L2, L3].filter((z) => z <= top + 0.1), H = {}, W = [[1.1, 0.36, m.gas], [2, 0.27, m.liq], [2.8, 0.22, m.wat]];
    for (const z of lv) { const h = z + (z === L3 ? 4.6 : 6.2); if (!N.some((n) => n.p[2] >= z - 0.1 && n.p[2] < z + 8)) continue; H[z] = h; W.forEach(([y, r, c], i) => { M.mat(c, 255, 100).ord((p) => 0.1 + 0.3 * (p[0] - M.T.o[0]) / ML); const x0 = 0.8 + i * 0.7, x1 = ML - 0.8 - i * 0.9; M.pipe([[x0, -2.6, h], [x0, y, h], [x1, y, h], [x1, -2.6, h - 0.2]], r, S(9)); valve([x0 + 2.4, y, h], 0, r); valve([x1 - 3 - i, y, h], 0, r); M.mat(m.steel, 230); if (!i) for (let x = 3.2; x < ML; x += 5.4) { const e = M.edge; M.edge = false; M.cube(x, 2, h - 0.75, 0.25, 3, 0.25); M.edge = e; } }); }
    N.forEach((n, k) => {
      const z = lv.filter((v) => v <= n.p[2] + 0.4).pop() || 0, h = H[z]; if (h == null || n.p[1] < 2) return; const w = W[n.m === m.gas ? 0 : n.m === m.liq ? 1 : 2], y = w[0], up = Math.max(n.p[2] + 0.5, h + 0.75 + (k % 4) * 0.42), t = 0.4 + (0.6 * k) / N.length; M.mat(n.m, 255, 100).ord(t);
      const [a, b, c] = n.p; if (n.dn) M.pipe([[a, b, c], [a, b, z + 0.45], [a + 0.9, b, z + 0.45], [a + 0.9, y, z + 0.45 + 0.01], [a + 0.9, y, h]], n.r * 0.8, S(8)); else if (n.sd) { M.pipe([[a, b, c], [a, b - 0.8, c], [a, b - 0.8, up], [a, y, up], [a, y, h]], n.r, S(8)); } else M.pipe([[a, b, c], [a, b, up], [a, y, up], [a, y, h]], n.r, S(8));
      if (k % 2 && b - y > 5) valve([a + (n.dn ? 0.9 : 0), y + 2 + (k % 3), n.dn ? z + 0.46 : up], 1, n.r * (n.dn ? 0.8 : 1));
    });
  };
  const elec = (mo, top) => {
    ob(mo.u, 'ei', 'Electrical and instruments', { d: 'ELE' }); const lv = [0, L2, L3].filter((z) => z <= top + 0.1), e = M.edge;
    lv.forEach((z, k) => { const y = MW - 1.6, h = z + (z === L3 ? 3.4 : 6.6); M.edge = false; M.mat(m.tray, 255, 60).ord(0.15 + 0.2 * k); M.block(0.6, y, h, ML - 0.6, y + 0.8, h + 0.14); M.block(ML - 2, 0.5, h, ML - 1.3, y, h + 0.14); M.block(0.8, -2.6, h - 0.35, 1.5, y, h - 0.21); for (let x = 2; x < ML - 1; x += 4.5) { M.mat(m.pack, 250).ord(0.5 + 0.4 * (x / ML)); M.cube(x, MW - 0.9, z + 1.1, 0.7, 0.3, 0.9); M.beam([x, MW - 0.9, z], [x, MW - 0.9, z + 1.1], 0.1, 0.1); } M.mat(m.yel, 255).ord(0.95); for (let x = 1; x < ML; x += 9) { M.line([x, MW - 0.3, z], [x, MW - 0.3, z + 3.4], 170); M.cube(x, MW - 0.5, z + 3.4, 0.5, 0.3, 0.2); } }); M.edge = e;
  };
  /** assign the tags of the data to the equipment of the set; the rest stays available in the list */
  const took = new Set(), take = (mo, L) => { const T = mo.tags || []; for (const l of L) { const t = T.find((t) => !took.has(t) && t.l === l); if (t) { took.add(t); if (!only) t.used = 1; return t; } } return null; };
  const bays = Math.max(5, Math.ceil(sp.modules.filter((x) => x.k !== 'flare' && x.k !== 'rack').length / 2)), RX = [-116, 97], pitch = Math.min(37, (RX[1] - RX[0]) / bays), tops = sp.modules.filter((x) => x.k !== 'flare' && x.k !== 'rack').sort((a, b) => a.r - b.r || (a.u < b.u ? -1 : 1));
  tops.forEach((mo, i) => {
    const b = i >> 1, d = i % 2 ? -1 : 1, x0 = RX[1] - (b + 1) * pitch + (pitch - ML) / 2, K = SET[mo.k] || SET.oth; mo.x = x0 + ML / 2; mo.y = d * (IN + MW / 2); mo.side = d; mo.bay = b; if (!on(mo.u)) return; N = []; M.frame([x0, d * IN, ZB], 0, d); M.mute = false; if (D) { mo.items = sp.items ? sp.items(mo.u) : []; D.module(mo, K, (L) => take(mo, L)); M.frame(null); return; } steel(mo, K.k, K.t);
    K.e.forEach((e, j) => { const t = take(mo, e[0]); ob(mo.u, 'eq', t ? t.n || e[1] : e[1], { d: 'MEC', tag: t && t.id, cl: e[0][0], sq: j / K.e.length, sn: 1 / K.e.length }); M.ord((p) => clamp((p[2] - ZB) / 34, 0, 1) * 0.9 + 0.05); e[2](); });
    piping(mo, K.t); elec(mo, K.t); M.frame(null);
  });
  // laydown areas on free positions
  if (tops.length % 2) { const b = tops.length >> 1, x0 = RX[1] - (b + 1) * pitch + (pitch - ML) / 2; ob(U('deck'), 'out', 'Laydown area', { d: 'STR' }); M.ord(0.5); M.frame([x0, -IN, ZB], 0, -1); M.mat(m.grate, 255); plate(0, 0, ML, MW, 0, 0.3, 4.4); M.rail([[0, 0, 0], [ML, 0, 0], [ML, MW, 0], [0, MW, 0]], 1); M.mat(m.steel, 235); for (const x of [0.8, ML / 2, ML - 0.8]) for (const y of [0.8, MW - 0.8]) M.beam([x, y, DZ - ZB], [x, y, -0.3], 1, 1); for (const [x, y, c] of [[5, 5, m.org], [5, 8.2, m.wat], [13, 5, m.white], [21, 15, m.org], [13, 15, m.pack]]) M.mat(c, 250).cube(x, y, 0, 6, 2.5, 2.6); M.frame(null); }

  /* central pipe rack */
  const rk = sp.modules.find((x) => x.k === 'rack') || { u: U('deck') }, RA = RX[0] - 2, RB = RX[1] + 3, RZ = [ZB, ZB + 6, ZB + 11.5, ZB + 17], bx = (p) => clamp((p[0] - RA) / (RB - RA), 0, 1);
  /** lines of the rack: place, radius and service per level */
  const LN = []; [[[-3.9, 0.5, m.gas], [-2.7, 0.5, m.gas], [-1.5, 0.42, m.gas], [-0.4, 0.36, m.liq], [0.6, 0.36, m.liq], [1.5, 0.3, m.liq], [2.4, 0.24, m.wat]], [[-3.9, 0.42, m.wat], [-2.5, 0.42, m.wat], [-1.72, 0.3, m.liq], [-1, 0.24, m.gas], [-0.2, 0.36, m.gas], [0.9, 0.36, m.gas], [1.9, 0.24, m.wat]], [[-3.8, 0.22, m.wat], [-3.1, 0.22, m.wat], [-2.3, 0.3, m.gas], [-1.4, 0.3, m.gas], [2, 0.36, m.liq], [3, 0.3, m.liq], [3.9, 0.26, m.wat]]].forEach((L, j) => L.forEach(([y, r, c], i) => { const z = RZ[j] + 0.35 + r, a = RA + 1 + (i % 3) * 3, b = RB - 1 - (i % 4) * 4, lp = -20 + i * 1.6; LN.push({ r, c, pts: j === 2 && i < 4 ? [[a, y, z], [lp, y, z], [lp, y, z + 2.2 + i * 0.4], [lp + 10 - i * 2, y, z + 2.2 + i * 0.4], [lp + 10 - i * 2, y, z], [b, y, z]] : [[a, y, z], [b, y, z]] }); }));
  if (D && on(rk.u)) DH.rack(rk.u, { RA, RB, RZ, ord: bx, lines: LN, tops });
  const ru = D ? '' : rk.u; ob(ru, 'str', 'Pipe rack structure', { d: 'STR' }); M.ord(bx); M.mat(m.steel, 255, 45); { const e = M.edge; M.edge = false; for (let x = RA + 1; x <= RB; x += 8.4) { for (const y of [-4.7, 4.7]) M.beam([x, y, DZ], [x, y, RZ[3]], 0.55, 0.55); for (const z of RZ) M.beam([x, -4.7, z], [x, 4.7, z], 0.4, 0.6); } for (const z of RZ) for (const y of [-4.7, 4.7]) M.beam([RA + 1, y, z], [RB - 1, y, z], 0.36, 0.5); for (let x = RA + 1, k = 0; x + 8.4 <= RB; x += 8.4, k++) if (k % 3 === 0) for (const y of [-4.7, 4.7]) for (let j = 0; j < 3; j++) M.beam([x, y, RZ[j]], [x + 8.4, y, RZ[j + 1]], 0.26, 0.26); M.edge = e; }
  M.mat(m.grate, 250); plate(RA + 1, 3.1, RB - 1, 4.5, ZB + 6.4, 0.12, 8); plate(RA + 1, -0.8, RB - 1, 0.8, RZ[3] + 0.5, 0.12, 8); M.rail([[RA + 1, 0.8, RZ[3] + 0.5], [RB - 1, 0.8, RZ[3] + 0.5]], 0); M.rail([[RA + 1, -0.8, RZ[3] + 0.5], [RB - 1, -0.8, RZ[3] + 0.5]], 0);
  ob(ru, 'pip', 'Pipe rack piping', { d: 'PIP' }); M.ord(bx); LN.forEach(({ pts, r, c }) => M.mat(c, 255, 100).pipe(pts, r, S(9)));
  tops.forEach((mo) => { const s = mo.side; for (const [o, z, r, c] of [[-13.7, L2 - 1.8, 0.36, m.gas], [-13, L2 - 1.8, 0.27, m.liq], [13.7, L2 - 2, 0.36, m.gas], [12.8, L2 - 2, 0.27, m.liq]]) { M.mat(c, 255, 100); const x = mo.x + o; M.pipe([[x, s * (IN - 2.4), ZB + z], [x, s * 3.4, ZB + z], [x, s * 3.4, RZ[0] + 1.2], [x, s * 1.4, RZ[0] + 1.2]], r, S(8)); } });
  ob(ru, 'ei', 'Pipe rack cable trays', { d: 'ELE' }); M.ord(bx); { const e = M.edge; M.edge = false; M.mat(m.tray, 255, 60); for (const y of [-4, -3, -2, 2, 3, 4]) M.block(RA + 1, y - 0.4, RZ[3] + 0.5, RB - 1, y + 0.4, RZ[3] + 0.66); M.edge = e; }

  /* flare boom at the bow */
  const fl = sp.modules.find((x) => x.k === 'flare'); if (D) { if (fl && on(fl.u)) DH.flare(fl.u, { fl, RB, RZ, take }); } else { const u = fl ? fl.u : U('fwd'), a = [143, 0, DZ + 1], b = [188, 0, 116]; ob(u, 'str', 'Flare boom', { d: 'STR' }); M.ord((p) => (p[2] - DZ) / 105); M.mat(m.steel, 255, 45).lattice(a, b, 9, 3, 15, 0.62, [0, 1, 0]); M.mat(m.grate, 250); for (const t of [0.34, 0.68, 0.97]) { const c = [a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t], w = 5.4 - 3 * t; plate(c[0] - w, -w, c[0] + w, w, c[2], 0.2, 6); M.rail([[c[0] - w, -w, c[2]], [c[0] + w, -w, c[2]], [c[0] + w, w, c[2]], [c[0] - w, w, c[2]]], 1); }
    ob(u, 'eq', 'Flare tips', { d: 'MEC', cl: 'F', tag: (take(fl || {}, 'FXA') || {}).id }); M.ord(0.9); M.mat(m.dark, 235, 60).cyl([188.4, -1, 116], [190.6, -1, 122], 0.7, 1, S(14), 2, 80); M.cyl([188.4, 1.2, 116], [189.8, 1.2, 120], 0.4, 0.55, S(12), 2, 80);
    ob(u, 'eq', 'High pressure flare drum', { d: 'MEC', cl: 'V', tag: (take(fl || {}, 'VD') || {}).id }); M.ord(0.5); N = []; M.frame([0, 0, DZ]); E.vh(139, 15.5, 0, 11, 1.9, m.gas); ob(u, 'eq', 'Low pressure flare drum', { d: 'MEC', cl: 'V', tag: (take(fl || {}, 'VD') || {}).id }); E.vh(139, -15.5, 0, 9, 1.5, m.gas); M.frame(null);
    ob(u, 'pip', 'Flare headers', { d: 'PIP' }); M.ord((p) => (p[2] - DZ) / 105); for (const [y, r] of [[-1, 0.55], [1.2, 0.36]]) M.mat(m.gas, 255, 100).pipe([[RB - 2, y * 3, RZ[2] + 1], [RB + 2, y * 3 + 9 * Math.sign(y), RZ[2] + 1], [RB + 2, 16.5 * Math.sign(y), RZ[2] + 1], [136, 16.5 * Math.sign(y), RZ[2] + 1], [136, 15.5 * Math.sign(y), DZ + 5], [142, 15.5 * Math.sign(y), DZ + 5], [142, y, DZ + 5], [144.5, y, DZ + 6], [188, y, 115.6]], r, S(9), 1.6); }

  /* turret: moonpool, chain table, manifold decks, swivel stack */
  if (D) { if (on(U('trt'))) DH.turret(U('trt'), { t: sp.turret || {}, RB, RZ }); } else { const u = U('trt'), t = sp.turret || {}; ob(u, 'str', 'Turret structure', { d: 'STR', tag: t.body }); M.ord((p) => clamp((p[2] + 26) / 62, 0, 1)); M.mat(m.steel, 235, 50).cyl([TX, 0, KZ - 1], [TX, 0, DZ + 2.4], 9.6, 9.6, S(40), 0, 60); M.mat(m.anti, 240).cyl([TX, 0, KZ - 5.5], [TX, 0, KZ - 1], 11.6, 11.6, S(40), 3, 100); M.mat(m.steel, 245).cyl([TX, 0, DZ], [TX, 0, DZ + 0.5], 14.6, 14.6, S(44), 2, 90); for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.2832 + 0.13; M.mat(m.chain, 240).cyl([TX + 11 * Math.cos(a), 11 * Math.sin(a), KZ - 6], [TX + 11.4 * Math.cos(a), 11.4 * Math.sin(a), KZ - 3], 0.8, 0.8, 8, 3); }
    const dk = [DZ + 4.5, DZ + 11, DZ + 17.5]; dk.forEach((z, k) => { const w = 12 - k * 1.6, R = M.ring([TX, 0, z], [0, 0, 1], w, 12).map((v) => v[0]); M.mat(m.grate, 250).cyl([TX, 0, z - 0.25], [TX, 0, z], w, w, 12, 3); M.rail(R, 1); M.mat(m.steel, 250); for (let i = 0; i < 6; i++) { const a = i * 1.0472; M.beam([TX + (w - 1) * Math.cos(a), (w - 1) * Math.sin(a), k ? dk[k - 1] : DZ + 0.5], [TX + (w - 1) * Math.cos(a), (w - 1) * Math.sin(a), z - 0.2], 0.55, 0.55); } });
    ob(u, 'pip', 'Turret manifold', { d: 'PIP' }); M.ord((p) => clamp((p[2] - DZ) / 20, 0, 1)); for (let k = 0; k < 8; k++) { const a = k * 0.7854 + 0.3, c = Math.cos(a), s = Math.sin(a), g = k % 3 ? m.gas : m.liq; M.mat(g, 255, 100).pipe([[TX + 7.4 * c, 7.4 * s, DZ + 0.5], [TX + 7.4 * c, 7.4 * s, dk[0] + 2.6], [TX + 4.4 * c, 4.4 * s, dk[0] + 2.6], [TX + 4.4 * c, 4.4 * s, dk[1] + 2.2], [TX + 2 * c, 2 * s, dk[1] + 2.2], [TX + 2 * c, 2 * s, dk[2]]], 0.34, S(8)); valve([TX + 7.4 * c, 7.4 * s, dk[0] + 1.4], 2, 0.34); }
    ob(u, 'eq', 'Swivel stack', { d: 'MEC', cl: 'X', tag: t.swivel }); M.ord((p) => clamp((p[2] - DZ - 17) / 18, 0, 1)); let z = dk[2]; for (const [h, r, c] of [[1.6, 2.7, m.mach], [2.2, 2.3, m.pack], [0.7, 2.8, m.dark], [2.2, 2.1, m.pack], [0.7, 2.6, m.dark], [1.8, 1.8, m.pack], [1.4, 1.5, m.mach], [1.8, 1.1, m.yel], [1.4, 0.8, m.white]]) { M.mat(c, 255, 110).cyl([TX, 0, z], [TX, 0, z + h], r, r, S(24), 3, 110); z += h; }
    ob(u, 'str', 'Swivel access tower', { d: 'STR' }); M.ord((p) => clamp((p[2] - DZ) / 34, 0, 1)); M.mat(m.steel, 255, 45); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) M.beam([TX + a * 13, b * 13, DZ + 0.3], [TX + a * 6.4, b * 6.4, DZ + 34], 0.7, 0.7); for (const f of [0.36, 0.62, 0.99]) { const w = 13 - 6.6 * f, zz = DZ + 34 * f, c = [[TX - w, -w, zz], [TX + w, -w, zz], [TX + w, w, zz], [TX - w, w, zz]]; for (let i = 0; i < 4; i++) M.beam(c[i], c[(i + 1) % 4], 0.45, 0.6); if (f > 0.5) { M.rail(c, 1); } } M.mat(m.grate, 250); plate(RB - 2, -1.4, TX - 8, 1.4, RZ[3] + 0.5, 0.25, 6); M.rail([[RB - 2, 1.4, RZ[3] + 0.5], [TX - 8, 1.4, RZ[3] + 0.5]], 0); M.rail([[RB - 2, -1.4, RZ[3] + 0.5], [TX - 8, -1.4, RZ[3] + 0.5]], 0);
    for (const [y, r, c] of [[-0.9, 0.42, m.gas], [0, 0.42, m.gas], [0.9, 0.34, m.liq]]) M.mat(c, 255, 100).pipe([[TX, y * 1.4, DZ + 25 + y], [TX - 7, y * 1.4, DZ + 25 + y], [TX - 7, y * 1.4, RZ[2] + 1.6], [RB - 4, y * 1.4, RZ[2] + 1.6]], r, S(9)); }
  const gap = (b) => RX[1] - b * pitch; crane(1, RA - 1.2, -26, -2.1, 40); crane(2, gap(Math.max(2, bays >> 1)), 30.2, 2.5, 44); crane(3, gap(1), -30.2, -0.6, 44);
  return { M, O, ob, E, S, U, m, plate, valve, stair, resetN: () => { N = []; }, nozzles: () => N, tops, bays, pitch, RX, sp, decks: C.decks };
}
