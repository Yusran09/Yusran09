/* Colours, materials and light of the scene, with fixed values for light and dark. */
export const lin = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
export const srgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
/* material: colour, roughness, metal, grain (see surface in render.js: 1 hull plates, 2 painted deck, 3 steel, 4 grating, 5 panels of a building, 6 corrugated sheet, 7 concrete, 8 ground, 9 glass, 10 boards), wear: the plant is new, so only a little */
const MAT = [
  ['#2b3336', 0.42, 0, 1, 0.7], ['#e9e8e1', 0.45, 0, 1, 0.6], ['#8a3a2a', 0.62, 0, 1, 0.8], ['#7d8a84', 0.72, 0, 2, 0.8],          // 0 hull, 1 boot top, 2 antifouling, 3 deck
  ['#c9cdc6', 0.46, 0, 3, 0.45], ['#8f9793', 0.52, 0.45, 4, 0.4], ['#dedbd0', 0.36, 0, 0, 0.35], ['#7f9087', 0.42, 0, 0, 0.4],         // 4 structural steel, 5 grating, 6 vessel, 7 machine
  ['#d9a01e', 0.34, 0, 0, 0.3], ['#87512f', 0.34, 0, 0, 0.3], ['#3f8f69', 0.34, 0, 0, 0.3], ['#9aa29f', 0.42, 0.7, 0, 0.3],            // 8 gas, 9 liquid, 10 water, 11 cable tray
  ['#ecebe5', 0.5, 0, 5, 0.5], ['#1d2628', 0.06, 0, 9, 0], ['#dd5a1b', 0.42, 0, 0, 0.35], ['#2d7551', 0.6, 0, 2, 0.4],                 // 12 white, 13 glass, 14 orange, 15 green
  ['#eaa800', 0.4, 0, 0, 0.35], ['#b93524', 0.36, 0, 0, 0.3], ['#363d3f', 0.5, 0, 0, 0.4], ['#5b6361', 0.55, 0.5, 0, 0.6],             // 16 yellow, 17 red, 18 dark, 19 chain
  ['#c2bca8', 0.85, 0, 0, 0.3], ['#b2b1aa', 0.95, 0, 8, 0.5], ['#b4b3ab', 0.9, 0, 7, 1], ['#c3c8c6', 0.4, 0.3, 0, 0.3],               // 20 rope, 21 soil, 22 concrete, 23 aluminium
  ['#cfd3cd', 0.5, 0, 6, 0.4], ['#aeb0a8', 0.6, 0, 3, 0.6], ['#6f8d7b', 0.42, 0, 0, 0.35], ['#e69a1b', 0.5, 0, 0, 0.3],                 // 24 enclosure, 25 inner paint, 26 package, 27 buoyancy
  ['#dcab2a', 0.5, 0, 0, 0.3], ['#b9b8b1', 0.95, 0, 8, 0.5], ['#7a553c', 0.9, 0, 0, 0.5], ['#e4e2d9', 0.42, 0, 0, 0.45],                  // 28 subsea, 29 land, 30 bore, 31 tank
  ['#a3a29c', 0.9, 0, 0, 0], ['#b0925f', 0.85, 0, 10, 0.6], ['#a87a58', 0.7, 0, 0, 0], ['#39474d', 0.85, 0, 0, 0.3],                       // 32 section face, 33 boards, 34 skin, 35 coverall
  ['#c9d41e', 0.6, 0, 0, 0], ['#6d574c', 0.7, 0, 0, 0.5], ['#1e2223', 0.8, 0, 0, 0.4],                                                     // 36 high-visibility vest, 37 primer, 38 rubber
];
/** at night the ground is dark, so that the lines of the field stand out on it */
const NIGHT = { 21: '#565a59', 29: '#5b5f5e', 32: '#3b3e3d' }, N = 48;
/** film curve of render.js turned round: screen value -> linear light */
const CURVE = Array.from({ length: 1024 }, (_, i) => { const x = (i / 256) * 0.72, v = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), c = Math.pow(v > 1 ? 1 : v, 1 / 2.2); return Math.pow(c + (c * c * (3 - 2 * c) - c) * 0.22, 2.2); });
const back = (v) => { let a = 0, b = 1023; while (b - a > 1) { const m = (a + b) >> 1; if (CURVE[m] < v) a = m; else b = m; } return (a + (v - CURVE[a]) / (CURVE[b] - CURVE[a] || 1)) / 256; };
/** tint that comes out of the light of the scene as the colour of the key. In the shade it keeps its hue; without this, amber turns olive and orange turns yellow */
export const tinted = (c, th) => c.map((v) => back(Math.min(0.94, v)) / (1.15 * th.lit));
export const theme = (dark) => {
  const L = Array.from({ length: N }, (_, i) => MAT[i] || ['#cccccc', 0.5, 0, 0, 0.2]);
  return {
    id: dark ? 1 : 0, lit: dark ? 0.6 : 1,
    pal: new Float32Array([].concat(...L.map((m, i) => lin((dark && NIGHT[i]) || m[0])))), mat: new Float32Array([].concat(...L.map((m) => [m[1], m[2], m[3], m[4] * 0.5]))),
    sun: dark ? [1.02, 0.9, 0.72] : [2.3, 1.95, 1.48], sky: dark ? [0.24, 0.265, 0.28] : [0.5, 0.56, 0.6], gnd: dark ? [0.1, 0.095, 0.088] : [0.27, 0.255, 0.23], fill: dark ? [0.05, 0.05, 0.05] : [0.115, 0.112, 0.104],
    zenith: dark ? [0.05, 0.052, 0.053] : [0.46, 0.48, 0.49], horizon: dark ? [0.1, 0.103, 0.104] : [0.84, 0.84, 0.82], below: dark ? [0.05, 0.05, 0.05] : [0.27, 0.27, 0.26],          // what smooth surfaces mirror
    bg: srgb(dark ? '#171b1c' : '#aeb5b3'), bg2: srgb(dark ? '#343b3c' : '#eceeec'),                                                                                            // background: top, bottom
    paper: srgb(dark ? '#9aa5a2' : '#ffffff'), line: srgb(dark ? '#dbe2df' : '#5c6866'), lineA: dark ? 0.4 : 0.6, ink: srgb(dark ? '#0a0d0e' : '#151a1c'), late: srgb(dark ? '#7a140d' : '#8e130c'), late2: srgb(dark ? '#e0402f' : '#d9261a'), acc: srgb('#f5b700'),
    haze: dark ? 0.3 : 0.2, spot: dark ? 0.05 : 0.06, rim: dark ? [0.75, 0.74, 0.7] : [1, 0.97, 0.9], rimK: 0.6, glow: dark ? [0.4, 0.35, 0.27] : [1, 0.9, 0.74], glowK: 0.55, vig: dark ? 0.24 : 0.15,          // a little of a film set: far things lose contrast, soft light behind the model, thin light along edges from behind, bright place of the sky around the sun, darker corners
  };
};
