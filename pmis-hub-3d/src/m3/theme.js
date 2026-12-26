/* Colours of the scene: the paint schedule of the vessel on a plain drawing sheet, with fixed values for light and dark. */
export const lin = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
export const srgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
//             hull      boot      anti      deck      steel     grate     vessel    machine   gas       liquid    water     tray      white     glass     orange    green     yellow    red       dark      chain     rope      soil      concrete  alu       enclosure inner     package   buoyancy  subsea    land      bore      tank      section
const PAL = ['#2c3235', '#f1f1ec', '#93402e', '#a3a9a5', '#d3d7d3', '#9ca49f', '#eceae2', '#8d9c93', '#dba827', '#8a5a38', '#4f9a74', '#626b69', '#f6f6f2', '#2b3335', '#e4641e', '#2f7f57', '#f2b200', '#c23a28', '#3d4547', '#5b6361', '#cfcab8', '#c6c1b3', '#c9cac4', '#cdd3d0', '#d9ddd9', '#b7b9b2', '#7c9a87', '#eda31e', '#e2b32a', '#b7bdac', '#80593f', '#efeee8', '#989284'];
/** at night the ground is dark, so that the lines of the field stand out on it */
const NIGHT = PAL.slice(); NIGHT[21] = '#5b5f58'; NIGHT[29] = '#566053'; NIGHT[32] = '#3b3e3a';
/** tint that comes out of the light of the scene as the colour of the key: the tone curve of the picture, turned round. In the shade it keeps its hue; without this, amber turns olive and orange turns yellow */
export const tinted = (c, th) => c.map((v) => -Math.log(1 - Math.min(0.94, v)) / (1.28 * th.lit));
export const theme = (dark) => ({
  id: dark ? 1 : 0, lit: dark ? 0.6 : 1,
  pal: new Float32Array([].concat(...(dark ? NIGHT : PAL).concat(Array(40 - PAL.length).fill('#cccccc')).map(lin))),
  sun: dark ? [0.95, 0.93, 0.9] : [1.5, 1.44, 1.32], sky: dark ? [0.4, 0.42, 0.42] : [0.86, 0.88, 0.88], gnd: dark ? [0.14, 0.14, 0.14] : [0.4, 0.4, 0.38],
  bg: srgb(dark ? '#1d2224' : '#e3e7e5'), sea: srgb(dark ? '#30403c' : '#a9bab3'), seaA: dark ? 0.46 : 0.36, grid: srgb(dark ? '#9fb0aa' : '#4f605b'), gridA: dark ? 0.3 : 0.34,
  paper: srgb(dark ? '#9aa5a2' : '#ffffff'), line: srgb(dark ? '#dbe2df' : '#5c6866'), lineA: dark ? 0.4 : 0.6, ink: srgb(dark ? '#0a0d0e' : '#151a1c'), late: srgb(dark ? '#7a140d' : '#8e130c'), late2: srgb(dark ? '#e0402f' : '#d9261a'), acc: srgb('#f5b700'),
});
