/* Colours of the scene. Tokens of the kit give the surroundings; the materials have their own fixed values for light and dark. */
export const lin = (h) => { const n = parseInt(h.slice(1), 16), f = (v) => Math.pow(v / 255, 2.2); return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };
export const srgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
//             hull      boot      anti      deck      steel     grate     vessel    machine   gas       liquid    water     tray      white     glass     orange    green     yellow    red       dark      chain     rope      soil      concrete  alu       enclosure inner     package   buoyancy  subsea    land      bore      tank
const PAL = ['#1f5367', '#e9e4d8', '#9a4630', '#8f9c98', '#d9d4c8', '#a9aca4', '#e6dfd0', '#7f98a3', '#d5a84c', '#8b6b4a', '#3f8b96', '#5b6b72', '#f4f1e9', '#24424f', '#d9702e', '#3f8f63', '#e3b23f', '#c2432f', '#3a4a52', '#59646a', '#cfc8b4', '#c9b48d', '#c4c1b8', '#c3cbcd', '#cfd6d3', '#b9b29f', '#5f9aa8', '#e2a13a', '#d8b64a', '#a9b48a', '#8c5a3c', '#e9e5da'];
export const theme = (dark) => ({
  id: dark ? 1 : 0,
  pal: new Float32Array([].concat(...PAL.concat(Array(40 - PAL.length).fill('#cccccc')).map(lin))),
  sun: dark ? [0.92, 0.9, 1.0] : [1.5, 1.38, 1.18], sky: dark ? [0.36, 0.46, 0.56] : [0.72, 0.82, 0.92], gnd: dark ? [0.12, 0.13, 0.14] : [0.36, 0.33, 0.29],
  bg0: srgb(dark ? '#1b3340' : '#fbfaf7'), bg1: srgb(dark ? '#0b161d' : '#dfe4e2'), sea: srgb(dark ? '#173e4d' : '#74aab4'), deep: srgb(dark ? '#0a1c25' : '#2f6f80'), hz: srgb(dark ? '#35596a' : '#eaf1f0'), seaA: dark ? 0.62 : 0.5,
  ghost: srgb(dark ? '#8fb4c4' : '#4d7482'), line: srgb(dark ? '#04090c' : '#22363f'), acc: srgb(dark ? '#f08b4b' : '#d9682a'),
});
