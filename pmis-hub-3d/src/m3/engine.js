/* Camera, object states and pointer of the 3D model. The first picture comes from the processor (render.js) and is there at once. Behind it the graphics
   card (gpu.js) gets ready; when its picture is right and fast, it takes over and draws at full size also while something moves. A device without a usable
   card, or one that fails later, goes on with the processor: there the picture is as large as the device can draw smoothly while something moves, and
   it is refined when it stands still. Nothing runs when nothing changes.
   Helpers (web workers) draw strips of the picture of the processor side by side. They only make it faster.
   Two ways to look: from outside (the camera turns around a point) and from inside (the eye stands on a deck, E.enter). */
import { add, sub, mul, dot, cross, norm, clamp, mix, mix3, mat, persp, ortho, look, inv, project } from './math.js';
import { renderer } from './render.js';
import { chunks, split } from './split.js';
import { gpu } from './gpu.js';

/** code of a helper; it runs in its own thread and sees nothing of this file */
const helper = (make, mat, inv, chunks) => {
  const E = {}; let R, S;
  self.onmessage = ({ data: m }) => {
    if (m.mesh) { S = m.S; R = make(E, m.mesh, S, mat, inv, chunks); m.dirs.forEach((d) => R.shade(...d)); const sum = R.shadeSum(); self.postMessage({ sum }, [sum.buffer]); R.shadeNew(); return; }
    if (m.ao) { R.ao.set(m.ao); return; }
    if (m.ray) { const [no, k, i, a] = m.ray, L = R.light(k, i, a), z = L.z && L.z.slice(), z2 = L.z2 && L.z2.slice(); self.postMessage({ ray: no, k, i, L: { ...L, z, z2 } }, [z, z2].filter(Boolean).map((q) => q.buffer)); return; }
    if (m.now) { Object.assign(E, m.E); S.set(m.now); if (m.sun) R.shadow(...m.sun); return; }
    if (m.give) { R.give(...m.give); return; } if (m.ready) { R.ready(); return; }
    if (m.slot !== undefined) { R.slot(m.slot || undefined); R.shadeNew(); return; } if (m.extra !== undefined) { R.extra(m.extra); return; }
    if (m.near) { if (m.dir) { R.shade(...m.dir, 1); self.postMessage({ near: m.near }); return; } const sum = R.shadeSum(null, 1); self.postMessage({ near: m.near, sum }, [sum.buffer]); R.shadeNew(); return; }
    Object.assign(E, m.E); if (m.S) S.set(m.S); if (m.sun) R.shadow(...m.sun);
    const b = R.paint(...m.a).data.slice(); self.postMessage({ no: m.no, b, ms: R.ms }, [b.buffer]);
  };
};

/** the sun, low and from abeam, so that shadows are long and every shape has a bright and a dark side. s = side: -1 starboard, 1 port */
const sunOn = (s) => norm([-0.3, 0.78 * s, 0.56]);

export function engine(cv, opt) {
  const SPARE = 3200, FOV = 0.4, WIDE = 1.08, O = Object.assign({ dpr: 2, px: 1.9e6, smooth: 8, fine: 16, shade: 40, near: 26, sun: 1536, sky: 1024, help: 4, card: true, gpx: 4.2e6, gsun: 2048, gsky: 640 }, opt || {}), g = cv.getContext('2d', { willReadFrequently: true });            // the browser keeps this canvas in main memory, away from the graphics card
  const E = { cv, cb: {}, cam: { t: [0, 0, 10], yaw: -0.7, pitch: 0.45, dist: 520 }, pad: [0, 0, 0, 0], area: [-420, -430, 520, 590, 240], frames: 0, look: 2, sun: sunOn(-1) };
  const pts = new Map(); let R = null, N = 0, cur, tgt, X = null, want = null, xno = 0, sec = null, raf = 0, last = 0, anim = null, vel = [0, 0], dead = false, hired = false;
  let crew = null;                                                     // helpers that prepare a richer mesh
  let dirty = true, rested = true, sunT = 0, sunNo = 0, live = 0, q = 0.8, step = 0, part = 0, sig = '', ver = 0, P = null;      // dirty: sun shadow is out of date, q: picture size while moving, step: corner shading done, part: pictures averaged so far, P: helpers, X: area in full detail

  /* ---------------- data ---------------- */
  /** something in the scene has changed its place or size: the depth pictures of all lights are out of date. When only the sun moves, those of the sky stay */
  const stale = () => { dirty = true; rays.keep = false; };
  const fresh = (i0, i1) => { for (let i = i0; i < i1; i++) for (const a of [cur, tgt]) { a.fill(0, i * 16, i * 16 + 16); a[i * 16 + 4] = a[i * 16 + 5] = a[i * 16 + 7] = 1; a[i * 16 + 11] = 0.16; } };
  E.load = (mesh, count) => {
    N = Math.ceil((count + SPARE) / 256) * 256; cur = new Float32Array(N * 16); tgt = new Float32Array(N * 16); fresh(0, N); E.mesh = mesh; R = renderer(E, mesh, cur, mat, inv, chunks); step = part = 0; stale(); E.draw();
  };
  /** show an area in full detail: d = mesh with n0 (number of its first object), hide (light objects it replaces), shut and span (its box); set(d) gives the new objects their state. null = light model only.
      It waits until the soft shading of the vessel is done */
  E.detail = (d, set) => { want = { d, set }; E.draw(); };
  const swap = () => {
    const { d, set, keep } = want; want = null; box++; if (!d && !X) return; if (d && !keep) fresh(d.n0, Math.min(N, d.n0 + d.shut.length)); R.slot(d || undefined); R.shadeNew(); xno++; X = null; SUN = sunArgs(d && (d.at || d.span)); stale(); ver++; if (!d && set) set(null);
    if (P) P.W.forEach((w) => w.postMessage({ slot: d ? Object.fromEntries(MESH.concat('n0', 'hide').map((k) => [k, d[k]])) : null }));
    if (d) { const b = d.span.map((v, i) => v + (i < 3 ? -3 : 3)); X = { d, no: xno, D: dirs(O.near, b), i: 0, left: 0 }; if (set) set(d); if (!keep) cur.set(tgt.subarray(d.n0 * 16, (d.n0 + d.shut.length) * 16), d.n0 * 16); if (P && P.on && !brief()) share(); }
  };
  /** pictures for paper, one scene after the other (E.quick): each is made in real light at once, without the pictures that a person sees in the meantime, and with half of the series. What is left out is made up for when the page is shown again */
  let paper = false; const brief = () => paper && E.look > 1 && !!O.fine, share = () => { X.left = P.W.length; P.W.forEach((_, i) => feed(i)); };
  E.quick = (on) => { paper = on; if (!on && X && !X.done && !X.left && P && P.on) share(); E.draw(); };
  /** the helpers share the soft shading of the area, one direction at a time, so that pictures can be drawn in between */
  const feed = (i) => P.W[i].postMessage({ near: X.no, dir: X.D[X.i++] });                          // no direction left: the helper sends its sum
  const nearDone = () => { R.shadeEnd(1); X.done = true; ver++; };
  /** the same scene with more in it (dense.js): a mesh with the same object numbers. New helpers make the soft shading of its corners while the old ones go on drawing, then it takes the place of the first one. E.more: the page waits for such a mesh */
  E.more = false;
  E.upgrade = (mesh) => {
    if (dead) return; if (gp) { later = mesh; return; } const r = renderer(E, mesh, cur, mat, inv, chunks); if (G) { ripen(mesh, r); return; } if (P && P.on) { crew = hire(mesh, r); if (crew) return; }
    E.mesh = mesh; R = r; step = 0; E.more = false; anew();
  };
  const anew = () => { part = ser = 0; sig = ''; rays.no = -1; rays.ok = false; stale(); ver++; if (X) { const w = want; want = { d: X.d, keep: 1 }; swap(); want = w; } if (beside) placed(); E.draw(); };
  const exchange = () => { const C = crew, old = P; crew = null; E.mesh = C.mesh; R = C.R; P = C; if (old) fire(old); E.more = false; anew(); };
  /** small parts beside the drawing: the walking person, parts that are marked. k = who puts them there, L = [[mesh, state]], each mesh with one object; null = away, quiet = a picture follows anyway. They have the last object numbers */
  const XT = 48, BESIDE = new Map(); let beside = null;
  E.beside = (k, L, quiet) => { if (!L && !BESIDE.has(k)) return; if (L) BESIDE.set(k, L); else BESIDE.delete(k); placed(); if (!quiet) E.draw(); };
  const placed = () => {
    const Q = [].concat(...BESIDE.values()).filter(([m]) => m.ni).slice(0, XT), V = Q.reduce((s, [m]) => s + m.nv, 0), I = Q.reduce((s, [m]) => s + m.ni, 0); beside = null; if (V) { const b = beside = { p: new Float32Array(V * 3), n: new Int8Array(V * 4), c: new Uint8Array(V * 4), o: new Uint16Array(V * 2), ix: new Uint32Array(I), nv: V, ni: I }; let v = 0, i = 0; Q.forEach(([m, s], j) => { const id = N - XT + j; fresh(id, id + 1); E.set(id, s || {}); cur.set(tgt.subarray(id * 16, id * 16 + 16), id * 16); b.p.set(m.p.subarray(0, m.nv * 3), v * 3); b.n.set(m.n.subarray(0, m.nv * 4), v * 4); b.c.set(m.c.subarray(0, m.nv * 4), v * 4); for (let e = 0; e < m.nv; e++) b.o[(v + e) * 2] = id; for (let e = 0; e < m.ni; e++) b.ix[i + e] = m.ix[e] + v; v += m.nv; i += m.ni; }); }
    R.extra(beside); if (G) G.beside(beside); if (P) P.W.forEach((w) => w.postMessage({ extra: beside })); ver++;
  };
  /** change the state of one object: tint (linear rgb + strength), fill = built share, alpha, hl = highlight, off = offset, ghost = strength of the part to come, pale = 1 when that part takes a little of the tint, 0 when it stays white */
  E.set = (i, s) => {
    const k = i * 16;
    if (s.tint) { for (let j = 0; j < 4; j++) tgt[k + j] = s.tint[j]; if (cur[k + 3] < 0.01) for (let j = 0; j < 3; j++) cur[k + j] = s.tint[j]; }
    if (s.fill != null) tgt[k + 4] = s.fill;
    if (s.alpha != null) tgt[k + 5] = s.alpha;
    if (s.hl != null && tgt[k + 6] !== s.hl) { tgt[k + 6] = cur[k + 6] = s.hl; ver++; }
    if (s.off) for (let j = 0; j < 3; j++) { tgt[k + 8 + j] = s.off[j]; if (cur[k + 5] < 0.01) cur[k + 8 + j] = s.off[j]; }          // what was not there appears in its place
    if (s.ghost != null) tgt[k + 11] = s.ghost;
    if (s.pale != null) tgt[k + 7] = cur[k + 7] = s.pale;
    if (s.plan != null) tgt[k + 12] = s.plan;
    if (s.fade != null) tgt[k + 13] = s.fade;
  };
  E.get = (i) => tgt.subarray(i * 16, i * 16 + 12);
  E.commit = (now) => { if (now) { cur.set(tgt); ver++; stale(); } else E.trans = true; E.draw(); };

  /* ---------------- light ---------------- */
  const LB = [-190, -60, -30, 190, 60, 128]; let BIG = null;            // box that casts shadows: the vessel; BIG: the vessel with the yard beside it
  /** view from the direction of a light onto a box (the vessel, or the area in full detail); depths are the same for every box, so the pictures can be compared */
  const lightM = (d, b, m) => {
    const c = [0, 1, 2].map((i) => (LB[i] + LB[i + 3]) / 2), v = look(add(c, mul(d, 400)), c, Math.abs(d[2]) > 0.98 ? [0, 1, 0] : [0, 0, 1]); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; b = b || LB; m = m || 1;
    for (let i = 0; i < 8; i++) { const s = project(v, [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]); x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]); }
    const w = (x1 - x0) / 2 + m, h = (y1 - y0) / 2 + m, o = ortho(w, h, 100, 720); o[12] = -(x0 + x1) / 2 / w; o[13] = -(y0 + y1) / 2 / h; return { m: mat(o, v), r: h / w };
  };
  /** sun: one picture of the vessel, one more of the area in full detail */
  const sunArgs = (b) => { const L = lightM(E.sun, BIG), a = [L.m, O.sun, Math.round(O.sun * L.r)]; if (b) { const Q = lightM(E.sun, b, 0.5), s = Math.round(O.sun * 0.95); a.push(Q.m, s, Math.round(s * Math.min(1.6, Q.r))); } return a; };
  let SUN = sunArgs(); const shadow = () => { if (R.no !== sunNo) { R.shadow(...SUN); R.no = sunNo; } };
  /** the scene has another extent (b, null = the vessel), or the area in full detail stands in another place (its box d.at) */
  E.light = (b) => { BIG = b; box++; SUN = sunArgs(X && (X.d.at || X.d.span)); stale(); E.draw(); };
  /** the other depth pictures that a picture in real light needs: the sun from three more places of its disc, the sky from 24 directions, the light that comes back from below from 8.
      They are made when the scene stands still, one after the other or shared by the helpers, and hold until something in the scene changes */
  /** a place on the disc of the sun */
  const onDisc = (w, r) => { const s = E.sun, a = norm(cross(s, [0, 0, 1])), b = cross(s, a); return norm(add(s, add(mul(a, Math.cos(w) * r), mul(b, Math.sin(w) * r)))); };
  /** the sun stands on the side from which the model is looked at, so that what is seen is in the light. It changes over when the camera, or the end of its move, is clearly on the other side; the graphics card shows it gliding; the processor waits until the picture stands still (hold) and lets the new light melt into it */
  let side = -1, glide = -1, melt = false;
  const follow = (ds, hold) => {
    const y = Math.sin((anim ? anim.b : E.cam).yaw); if (!E.inside && y * side < -0.2) side = -side; if (glide === side || (hold && !G)) return false; const k = G && !E.still && !paper ? 1 - Math.exp(-ds * 5) : 1; glide += (side - glide) * k; if (Math.abs(side - glide) < 0.004) glide = side; E.sun = sunOn(glide);
    if (G) return glide !== side; for (let i = 0; i < 3; i++) RAYS[i][2] = onDisc((i + 1) * 2.0944, 0.013); SUN = sunArgs(X && (X.d.at || X.d.span)); dirty = melt = true; return false;
  };
  const RAYS = (() => {
    const L = []; for (let i = 1; i < 4; i++) L.push([0, i, onDisc(i * 2.0944, 0.013)]);
    for (let i = 0; i < 32; i++) { const g = i >> 3, k = i & 7, z = g < 3 ? (g + 0.12 + 0.76 * ((k * 0.618034 + 0.31) % 1)) / 3 : -(0.08 + 0.84 * ((k * 0.618034 + 0.2) % 1)), w = k * 0.785398 + g * 0.2618, r = Math.sqrt(1 - z * z); L.push([1, i, [r * Math.cos(w), r * Math.sin(w), z]]); } return L;
  })(), rays = { no: -1, i: 0, n: 0, left: 0, ok: false, keep: false };
  const rayArgs = ([k, , d]) => { const s = k ? O.sky : O.sun, L = lightM(d, BIG), b = X && (X.d.at || X.d.span), a = k && b && brief() ? [L.m, 0, 0] : [L.m, s, Math.max(64, Math.round(s * Math.min(1.1, L.r)))]; if (b) { const Q = lightM(d, b, 0.5), t = Math.round(k ? s * 0.62 : s * 0.8); a.push(Q.m, t, Math.round(t * clamp(Q.r, 0.4, 1.7))); } return a; };
  /** directions for the soft shading of the corners: matrix, direction, weight */
  const dirs = (n, b) => Array.from({ length: n }, (_, i) => { const z = 0.06 + 0.94 * Math.sqrt((i + 0.5) / n), a = i * 2.399963, r = Math.sqrt(1 - z * z), up = i % 5 !== 4, d = up ? [r * Math.cos(a), r * Math.sin(a), z] : norm([Math.cos(a), Math.sin(a), -0.45]); return [lightM(d, b).m, d, up ? 1 : 0.35]; });
  const DIR = dirs(O.shade);
  const shaded = () => { step = O.shade; R.shadeEnd(); ver++; };

  /* ---------------- camera ---------------- */
  const basis = (c) => { const cp = Math.cos(c.pitch), f = [Math.cos(c.yaw) * cp, Math.sin(c.yaw) * cp, Math.sin(c.pitch)], r = [-Math.sin(c.yaw), Math.cos(c.yaw), 0]; return { f, r, u: cross(f, r) }; };
  const fov = () => E.cam.fov || FOV;
  const view = () => {
    const c = E.cam, b = basis(c), W = cv.clientWidth || 1, H = cv.clientHeight || 1, a = fov(), wide = clamp((a - FOV) / (WIDE - FOV), 0, 1), zn = wide > 0.3 ? 0.12 : Math.max(0.4, c.dist * 0.02), zf = c.dist + 3200, p = persp(a, W / H, zn, zf); let e = add(c.t, mul(b.f, c.dist)); if (E.tail && wide) e = add(e, mul(E.tail, wide));          // tail: the camera stands behind the person who walks (me.js)
    p[8] = -(E.pad[0] - E.pad[2]) / W; p[9] = -(E.pad[3] - E.pad[1]) / H; const rs = dot(b.r, E.sun) > 0 ? -0.45 : 0.45, rim = norm([b.r[0] * rs - Math.cos(c.yaw) * 0.62, b.r[1] * rs - Math.sin(c.yaw) * 0.62, 0.6]); return { eye: e, rim, vp: mat(p, look(e, sub(e, b.f), [0, 0, 1])), foot: E.feet || null, zn, zf, px: H / 2 / Math.tan(a / 2), dist: Math.max(c.dist, 12 * wide), near: wide > 0.3 ? 0.12 : 0.5, lamp: Math.max(wide * 1.3, X ? clamp((150 - c.dist) / 220, 0, 0.32) : 0), clip: sec };
  };
  /** camera that shows a box, or a list of boxes as large as their outline allows: direction kept or given; margins of the overlay panels respected */
  E.fitTo = (box, o) => {
    o = o || {}; const many = Array.isArray(box[0]), L = many ? box : [box], c = { t: [0, 1, 2].map((i) => (Math.min(...L.map((b) => b[i])) + Math.max(...L.map((b) => b[i + 3]))) / 2), yaw: o.yaw == null ? E.cam.yaw : o.yaw, pitch: o.pitch == null ? E.cam.pitch : o.pitch, dist: 10, fov: FOV };
    const b = basis(c), W = cv.clientWidth || 1, H = cv.clientHeight || 1, m = o.margin || 1.12, ty = Math.tan(FOV / 2) * clamp((H - E.pad[1] - E.pad[3]) / H, 0.2, 1) / m, tx = Math.tan(FOV / 2) * (W / H) * clamp((W - E.pad[0] - E.pad[2]) / W, 0.2, 1) / m;
    const Q = []; for (const q of L) for (let i = 0; i < 8; i++) { const p = sub([q[i & 1 ? 3 : 0], q[i & 2 ? 4 : 1], q[i & 4 ? 5 : 2]], c.t); Q.push([dot(p, b.r), dot(p, b.u), dot(p, b.f)]); }
    for (let n = many ? 5 : 1; n; n--) {
      c.dist = 10; for (const p of Q) c.dist = Math.max(c.dist, Math.abs(p[0]) / tx + p[2], Math.abs(p[1]) / ty + p[2]); if (n === 1) break;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of Q) { const w = c.dist - p[2], x = p[0] / w, y = p[1] / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      const sx = ((x0 + x1) / 2) * c.dist, sy = ((y0 + y1) / 2) * c.dist; c.t = add(c.t, add(mul(b.r, sx), mul(b.u, sy))); for (const p of Q) { p[0] -= sx; p[1] -= sy; }                 // same free space on both sides
    }
    if (o.min) c.dist = Math.max(c.dist, o.min);
    return c;
  };
  /** time for a move of the camera: a short one is quick, a long one does not take much longer */
  E.span = (c) => { const a = E.cam; return clamp(360 + 150 * (Math.hypot(...sub(c.t, a.t)) / Math.min(a.dist, c.dist) + Math.abs(Math.log(c.dist / a.dist)) + Math.abs(Math.sin((c.yaw - a.yaw) / 2)) * 2), 400, 780); };
  /** the camera moves to c in ms milliseconds, quick at the start and soft at the end; 0 = it is there at once */
  E.go = (c, ms) => {
    const a = E.cam; let dy = (c.yaw - a.yaw) % 6.283185; if (dy > Math.PI) dy -= 6.283185; if (dy < -Math.PI) dy += 6.283185;
    vel = [0, 0];
    if (!ms || E.still) { E.cam = Object.assign({}, c); if (c.pad) E.pad = c.pad.slice(); anim = null; rested = false; E.draw(); return; }
    anim = { a: Object.assign({}, a, { t: a.t.slice(), fov: fov() }), b: Object.assign({}, c, { yaw: a.yaw + dy }), p0: E.pad.slice(), p1: (c.pad || E.pad).slice(), s: performance.now(), ms, hop: clamp(Math.hypot(...sub(c.t, a.t)) / 900, 0, 0.35) };
    E.draw();
  };
  /* inside: the eye stands at a point and looks along yaw and pitch (direction from the target to the eye, as above); the target is one metre ahead */
  const stand = (p, yaw, pitch) => { const c = { t: [0, 0, 0], yaw, pitch, dist: 1, fov: WIDE }; c.t = sub(p, basis(c).f); return c; }, held = new Set(); let speed = [0, 0, 0], lift = null;                             // lift: height the eye is moving to (stairs)
  E.enter = (p, yaw, pitch, ms) => { E.inside = true; held.clear(); speed = [0, 0, 0]; lift = null; E.go(stand(p, yaw, pitch), ms); };
  E.settle = () => { held.clear(); speed = [0, 0, 0]; lift = null; };          // the keys let go at once
  E.leave = () => { E.inside = false; held.clear(); E.push = null; lift = null; E.me = null; };
  E.goal = () => (anim ? anim.b : null);          // where a camera move ends
  E.at = () => add(E.cam.t, mul(basis(E.cam).f, E.cam.dist));
  const turnHead = (a, b) => { const c = E.cam, e = E.at(); Object.assign(c, stand(e, c.yaw + a, clamp(c.pitch + b, -1.35, 1.35))); };
  /** step in metres: ahead, to the right, up. E.ground (see walk.js) keeps the eye above the floor and out of the equipment */
  const stepBy = (f, s, u) => { const c = E.cam, y = c.yaw, e = E.at(), b = E.room || [-200, -45, -28, 200, 45, 125]; let p = [clamp(e[0] - Math.cos(y) * f - Math.sin(y) * s, b[0], b[3]), clamp(e[1] - Math.sin(y) * f + Math.cos(y) * s, b[1], b[4]), clamp(e[2] + u, b[2], b[5])]; if (E.ground && !u) { p = E.ground(e, p); lift = p[2]; p = [p[0], p[1], e[2]]; } else lift = null; c.t = add(c.t, sub(p, e)); };
  const KEY = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyD: [1, 1], KeyA: [1, -1], ArrowRight: [2, -1], ArrowLeft: [2, 1] };
  /** walking while a key or a button of the page (E.push) is held; true = still moving */
  const walk = (dt) => {
    const v = (E.push || [0, 0, 0]).slice(); held.forEach((k) => { const q = KEY[k]; if (q) v[q[0]] += q[1]; }); const fast = held.has('ShiftLeft') || held.has('ShiftRight') ? 2.6 : 1, k = 1 - Math.exp(-dt * 9), T = [clamp(v[0], -1, 1) * 3.4 * fast, clamp(v[1], -1, 1) * 2.8 * fast, clamp(v[2], -1, 1) * 1.5];
    speed = speed.map((s, i) => { const n = s + (T[i] - s) * k; return Math.abs(n) < 0.02 && !T[i] ? 0 : n; }); let on = false; if (speed[0] || speed[1]) stepBy(speed[0] * dt, speed[1] * dt, 0); if (speed[2]) turnHead(speed[2] * dt, 0);
    if (lift != null) { const z = E.at()[2], d = lift - z; if (Math.abs(d) < 0.01) { E.cam.t = add(E.cam.t, [0, 0, d]); lift = null; } else { E.cam.t = add(E.cam.t, [0, 0, d * (1 - Math.exp(-dt * 11))]); on = true; } } if (!on && !speed.some(Boolean)) return false; E.mine = true; return true;
  };

  const told = () => { if (E.vp && E.cb.frame && cv.clientWidth) E.cb.frame(E); };       // a new picture is on the screen: the page moves its name tags

  /* ---------------- helpers ---------------- */
  const MESH = ['p', 'n', 'c', 'o', 'ix', 'nv', 'ni', 'lp', 'lc', 'lo', 'nl', 'shut', 'L', 'o0', 'o1', 'n1'];
  const fire = (C) => { clearTimeout(C.tm); C.W.forEach((w) => w.terminate()); URL.revokeObjectURL(C.url); };
  const drop = (C = P) => { if (!C) return; fire(C); if (C === crew) { crew = null; E.more = false; } if (C !== P) return; P = null; sig = ''; part = 0; if (!rays.ok) { rays.no = -1; rays.keep = false; } if (X && !X.done) { X.i = 0; X.own = false; R.shadeNew(); } E.draw(); };
  /** no answer for some seconds: go on without helpers. Two steps, because the device may just have been asleep */
  const watch = (ms, C = P) => { clearTimeout(C.tm); C.tm = setTimeout(() => { if (C === P || C === crew) C.tm = setTimeout(drop, 1500, C); }, ms); };
  /** helpers for a mesh; r = its renderer, when it is not the one that is shown */
  const hire = (m, r) => {
    const n = Math.min((navigator.hardwareConcurrency || 2) - 1, O.help); if (n < 2) return null; let C = null;
    try {
      const mesh = Object.fromEntries(MESH.map((k) => [k, m[k]])), url = URL.createObjectURL(new Blob(['(' + helper + ')(' + renderer + ',' + mat + ',' + inv + ',' + chunks + ')'], { type: 'text/javascript' }));
      C = { url, mesh: m, R: r, W: [], cut: Array.from({ length: n + 1 }, (_, i) => i / n), out: [], ms: [], left: n, on: false, no: 0, ver: -1, sun: -1, free: new Set() }; if (r) crew = C; else P = C; watch(r ? 40000 : 9000, C);
      for (let i = 0; i < n; i++) { const w = new Worker(url); C.W.push(w); w.onerror = (e) => { e.preventDefault(); drop(C); }; w.onmessage = (e) => { if (dead) return; if (C === P) answer(i, e.data); else if (C === crew && e.data.sum) shade2(C, e.data.sum); }; const give = () => w.postMessage({ mesh, S: cur, dirs: step && !r ? [] : DIR.filter((_, j) => j % n === i) }); if (r) setTimeout(() => { if (C === crew) give(); }, 50 * i); else give(); }          // the copies for the helpers take a while
      return C;
    } catch (_) { if (C) drop(C); return null; }
  };
  /** soft shading of a mesh that is not shown yet */
  const shade2 = (C, sum) => { C.R.shadeSum(sum); if (--C.left) return; clearTimeout(C.tm); C.R.shadeEnd(); C.W.forEach((w, i) => { w.postMessage({ ao: C.R.ao }); C.free.add(i); }); C.on = C.ripe = true; E.draw(); };
  /** the helpers start with the soft shading, one part each; after that they draw */
  const answer = (i, m) => {
    if (m.near) { if (!X || X.no !== m.near || X.done) return; if (!m.sum) { feed(i); return; } R.shadeSum(m.sum, 1); if (--X.left) return; nearDone(); P.W.forEach((w) => w.postMessage({ ao: R.ao })); E.draw(); return; }
    if (m.sum) { if (!step) R.shadeSum(m.sum); if (--P.left) return; clearTimeout(P.tm); if (!step) shaded(); P.W.forEach((w) => w.postMessage({ ao: R.ao })); P.on = true; P.left = 0; P.W.forEach((_, i) => P.free.add(i)); rays.no = -1; rays.ok = rays.keep = false; E.draw(); return; }
    if (m.ray !== undefined) { P.free.add(i); if (m.ray === rays.no && !rays.ok) { R.give(m.k, m.i, m.L); P.W.forEach((w, j) => { if (j !== i) w.postMessage({ give: [m.k, m.i, m.L] }); }); if (!--rays.left) { rays.ok = rays.keep = true; R.ready(); P.W.forEach((w) => w.postMessage({ ready: 1 })); } } E.draw(); return; }
    if (m.no !== P.no) return; P.out[i] = m.b; P.ms[i] = Math.max(0.2, m.ms); if (--P.left) return; clearTimeout(P.tm);
    const j = P.job, c = P.cut, ms = P.rt = performance.now() - j.at; Object.assign(E, j.v); come(j.no, j.W, j.H, (g) => P.out.forEach((b, k) => { const [l, r] = wide(j, k), x = j.x[k]; g.putImageData(new ImageData(b, r - l), l, 0, x - l, 0, j.x[k + 1] - x, j.H); })); part = j.no % 100; ser = j.no > 99 ? 1 : 0; E.frames++; if (!j.no) pace(ms, 31);
    const T = P.ms.reduce((a, b) => a + b) / P.ms.length, r = [0]; for (let k = 1, i = 0, a = 0; k < P.ms.length; k++) { while (a + P.ms[i] < T * k) a += P.ms[i++]; r.push((c[k] + c[i] + ((c[i + 1] - c[i]) * (T * k - a)) / P.ms[i]) / 2); } r.push(1); P.next = r;       // next strips: borders where all take equally long
    told(); const n = performance.now(); if (n - last > 14 && !document.hidden) { cancelAnimationFrame(raf); tick(n); } else E.draw();
  };
  /** a strip is drawn a little wider than it is shown: lines need their neighbours on both sides of the border */
  const wide = (j, k) => [Math.max(0, j.x[k] - 4), Math.min(j.W, j.x[k + 1] + 4)];
  const order = (W, H, no, u) => {
    if (no < 2 && P.next) { P.cut = P.next; P.next = null; } const n = P.W.length, x = P.cut.map((v, i) => clamp(Math.round(v * W), i * 8, W - (n - i) * 8)), v = view(), s = { ...v, sun: E.sun, th: E.th, look: E.look };
    P.job = { W, H, x, v, no, at: performance.now() }; P.left = n; P.no++; watch(4000);
    P.W.forEach((w, i) => w.postMessage({ no: P.no, E: s, S: P.ver === ver ? null : cur, sun: P.sun === sunNo ? null : SUN, a: [W, H, ...wide(P.job, i), u, no] })); P.ver = ver; P.sun = sunNo;
  };

  /* ---------------- graphics card ---------------- */
  /** gp = a card that is getting ready, G = the one that draws. TIER: size of the picture, samples per pixel, directions of the sky per place */
  let G = null, gp = null, later = null, asked = false, box = 0, gv = -1, tier = 2, fly = 0, slow = 0, up = null; const TIER = [[0.7, 1, 8], [0.85, 2, 8], [1, 4, 16], [1, 4, 32]];
  const lamp = (d) => { const b = X && (X.d.at || X.d.span); return { d, m: lightM(d, BIG).m, m2: b ? lightM(d, b, 0.5).m : null }; };
  const sunAt = (i) => lamp(i ? onDisc(i * 2.4, 0.014 * Math.sqrt(i / 16)) : E.sun), skyAt = (i) => lamp(RAYS[3 + i][2]);
  /** times in milliseconds that a card has to keep. all: until it has taken over, one: its first pictures, tier: one picture for each quality, step: above it the quality goes down while something moves, stop: too slow even then. series: pictures that are averaged when the scene stands still */
  E.limit = { all: 15000, one: 700, tier: [160, 70, 34, 9], step: 42, stop: 170, series: 16 };
  /** remembers on this device that its card failed, or that it is being tried: a page that ends in the middle of it does not try again */
  const note = (v) => { if (O.mem) O.mem(v); };
  /** the card fails or is not good enough: the processor goes on at once, with a quick picture before the other one disappears */
  const lose = (C, why) => {
    if (dead || (C !== G && C !== gp)) return; const was = C === G; if (was) { G = null; up = null; } else gp = null; E.card = why; note(why); sig = ''; part = ser = 0; stale(); rays.no = -1; if (!P) hired = false; if (was) { glide = 0; follow(9); } rested = false; live = performance.now() + 60; if (was) frame(true); if (E.cb.card) E.cb.card(false);
    C.end(); if (later) { const m = later; later = null; E.upgrade(m); } E.draw();
  };
  const shutOf = (m) => (id) => m.shut[id], areaMesh = (d) => { split(d); const L = d.L.map((k) => ({ ...k, id: k.id + d.n0 })); return G.mesh(d, L, (id) => d.shut[id - d.n0], d.n0); };
  /** first steps, each in a turn of its own, so that the page stays alive: programs, mesh, light, a few pictures nobody sees, comparison */
  const court = () => {
    asked = true; if (!O.card || E.card) return; const was = O.mem && O.mem(); if (was) { E.card = was; return; } const C = gpu(R.grain, { any: O.any }); if (!C) { E.card = 'none'; return; } gp = C; note('try'); C.fail = (why) => lose(C, why); const t0 = performance.now(), M = { mesh: E.mesh }; let at = 0;
    const go = () => {
      if (dead || gp !== C) return; const old = performance.now() - t0; if (old > E.limit.all) { lose(C, 'late'); return; } let nap = 4;
      if (at === 0) { const m = C.made(); if (m < 0) { lose(C, C.why ? 'program' : 'lost'); return; } if (m) at = 1; else nap = 16; }
      else if (at === 1) { C.lights(O.gsun, O.gsky); C.A = C.mesh(M.mesh, M.mesh.L, shutOf(M.mesh), 0); at = 2; }
      else if (at === 2) { if (C.send(5)) at = 3; }
      else if (at === 3) { if (E.busy() || !part) nap = 40; else { G = C; if (X) C.X = areaMesh(X.d); G = null; C.send(1e4); C.scene(C.A, C.X, X && X.d.hide); C.beside(beside); C.states(cur); at = 4; } }
      else if (at === 4) {                                 // the lights a few at a time, so that no single order keeps the card busy for long
        if (E.busy()) { at = 3; go(); return; } at = 5; const n = [0]; const one = () => { const q = shot(C, 1, 6), full = C.draw(E, { ...q, keep: false }); C.clock((ms) => { if (gp !== C) return; n.push(ms); if (ms > E.limit.one) { lose(C, 'slow'); return; } if (full && n.length < 12) one(); else trial(n); }); }; one(); return;
      } else return; setTimeout(go, nap);
    };
    const trial = () => {
      if (E.busy()) { at = 3; go(); return; } C.states(cur); C.draw(E, { ...shot(C, 1, 0), keep: false }); C.clock((ms) => {
        if (gp !== C) return; if (E.busy()) { at = 3; go(); return; } if (C.error()) { lose(C, 'error'); return; } const [d, v] = C.again() ? alike(C.cv, cv) : [99, 0]; E.trial = [Math.round(ms), Math.round(d), Math.round(v)]; if (d > 36 || v < 4) { lose(C, 'wrong'); return; } tier = 3; while (tier >= 0 && ms > E.limit.tier[tier]) tier--; if (tier < 0) { tier = 0; lose(C, 'slow'); return; }
        if (P) { fire(P); P = null; } if (crew) { fire(crew); crew = null; } hired = true; gp = null; G = C; gv = -1; sig = ''; fly = slow = 0; C.cv.className = 'm3-gl'; C.cv.setAttribute('aria-hidden', 'true'); cv.after(C.cv); E.card = 'on'; if (E.cb.card) E.cb.card(true); if (later) { const m = later; later = null; E.upgrade(m); } E.draw(); setTimeout(() => { if (G === C) note(''); }, 6000);
      });
    };
    setTimeout(go, 0);
  };
  const calmOut = () => { if (gp || G) note(''); }; addEventListener('pagehide', calmOut);
  /** the user chooses: with the graphics card (it is tried again) or without it */
  E.useCard = (on) => { if (on) { note(''); E.card = ''; asked = false; E.draw(); } else { note('off'); if (G || gp) lose(G || gp, 'off'); E.card = 'off'; } };
  /** mean difference of two pictures and how much there is to see in the first one, both from 0 to 255 */
  const alike = (a, b) => { const [p, q] = [a, b].map((c) => { const k = document.createElement('canvas'); k.width = 64; k.height = 36; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0, 64, 36); return g.getImageData(0, 0, 64, 36).data; }); let d = 0, s = 0, s2 = 0; for (let i = 0; i < p.length; i++) { if ((i & 3) === 3) continue; d += Math.abs(p[i] - q[i]); s += p[i]; s2 += p[i] * p[i]; } const n = p.length * 0.75; return [d / n, Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2))]; };
  /** what the card is told about the next picture */
  const shot = (C, k, turn) => { Object.assign(E, view()); const w = cv.clientWidth || 1, h = cv.clientHeight || 1, t = TIER[paper ? 3 : tier], s = Math.min(E.dpr || window.devicePixelRatio || 1, O.dpr, Math.sqrt(O.gpx / (w * h))) * (paper ? 1 : t[0]); return { W: Math.max(1, Math.round(w * s)), H: Math.max(1, Math.round(h * s)), u: s, smp: t[1], n: t[2], box, sunAt, skyAt, turn, series: E.limit.series, zn: E.zn, zf: E.zf }; };
  /** draws with the card; move = something changes from picture to picture. True while there is more to refine */
  const paint = (move, all) => {
    if (!R || !E.th || !cv.clientWidth || !cv.clientHeight) return false; if (G.lost) { lose(G, 'lost'); return true; } if (up && G.send(4)) up.f(); if (dirty) { dirty = false; sunNo++; G.stir(); } if (gv !== ver) { gv = ver; G.states(cur); }
    const q = shot(G, 1, all ? 32 : move ? 5 : 8), k = key(q.W, q.H); if (k !== sig) { sig = k; G.n = 0; } if (!move && G.n && G.full()) return !!up; if (fly > 1 && !all) return true;          // the card still works on the last two pictures
    const more = G.draw(E, { ...q, keep: !move }); E.frames++; part = G.n; if (!all) { fly++; const C = G; C.clock((ms) => { if (C !== G) return; fly--; slow += (ms - slow) * 0.2; if (slow > E.limit.step && !paper) { if (tier) { tier--; slow = 12; sig = ''; } else if (slow > E.limit.stop) { lose(G, 'slow'); return; } } if (G && fly === 1) E.draw(); }); } return more || !!up;
  };
  /** another mesh for the card: it is sent piece by piece while the old one is shown, then f() exchanges them */
  const ripen = (mesh, r) => { const A = G.mesh(mesh, mesh.L, shutOf(mesh), 0); up = { f: () => { up = null; const o = G.A; G.A = A; E.mesh = mesh; R = r; step = 0; E.more = false; if (X) R.slot(X.d); if (beside) R.extra(beside); G.scene(A, G.X, X && X.d.hide); G.free(o); ver++; E.draw(); } }; E.draw(); };
  const swapG = () => {
    const w = want, { d } = w; if (d && !d.keep && !w.X) { w.X = areaMesh(d); const f = up && up.f; up = { f: () => { up = null; if (f) f(); w.sent = true; E.draw(); } }; E.draw(); return; } if (d && !w.sent) return; const o = G.X; G.X = w.X || null; swap(); G.scene(G.A, G.X, X && X.d.hide); G.free(o);
  };

  /* ---------------- picture ---------------- */
  const size = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  /** size of moving pictures: as large as possible within a time, in steps, so that it does not change all the time */
  const pace = (ms, max) => { const s = clamp(q * Math.sqrt(max / ms), 0.4, 2); if (s < q * 0.95 || s > q * 1.12) q = clamp(s, q * 0.75, q * 1.12); };
  /** everything the picture depends on; as long as it is the same, the next picture only refines the last one */
  const key = (w, h) => [w, h, E.cam.t, E.cam.yaw, E.cam.pitch, E.cam.dist, fov(), E.tail, sec, E.pad, ver, sunNo, glide, E.th.id, E.look].join();
  /** pictures of a still scene are averaged in a series: first with the soft shading of the corners (numbers 1, 2, …), then, as soon as the depth pictures of all lights are there, in real light (101, 102, …) */
  let ser = 0;
  /** a picture comes onto the canvas, put(ctx) writes it. Those in real light, and the first one after the sun has changed sides, melt into what is there, so that nothing jumps while the scene stands still */
  const soft = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const come = (no, w, h, put) => {
    const a = no > 100 ? 0.12 + (no - 100) * 0.12 : no === 1 && melt ? 0.4 : 1; if (no === 1) melt = false; if (a >= 1 || cv.width !== w || cv.height !== h) { size(w, h); put(g); return; }
    const s = soft.canvas; if (s.width !== w || s.height !== h) { s.width = w; s.height = h; } put(soft); g.globalAlpha = a; g.drawImage(s, 0, 0); g.globalAlpha = 1;
  };
  /** number of the next picture, 0 = the lights are still to be made, -1 = finished */
  const next = () => {
    if (E.look < 2 || !O.fine) return part < O.smooth ? part + 1 : -1; if (ser) return part < (paper ? O.fine >> 1 : O.fine) ? 101 + part : -1; if (paper) return rays.ok && rays.no === sunNo ? 101 : 0;
    if (part === 1 && !P && (!step || (X && !X.done))) return 2;          // without helpers the corner shading is made here, before the second picture
    return part ? (rays.ok && rays.no === sunNo ? 101 : part < 4 ? part + 1 : 0) : 1;
  };
  /** depth pictures of the lights: one for each helper that is free, or as many as fit into a moment. True = go on here */
  const cast = (own) => {
    if (rays.no !== sunNo) { rays.no = sunNo; rays.i = 0; rays.left = rays.n = rays.keep ? 3 : RAYS.length; rays.ok = false; }
    if (P && P.on && !own) { if (paper && (P.ver !== ver || P.sun !== sunNo)) { const e = { ...view(), sun: E.sun, th: E.th, look: E.look }; P.W.forEach((w) => w.postMessage({ now: cur, E: e, sun: P.sun === sunNo ? null : SUN })); P.ver = ver; P.sun = sunNo; }          // the lights are made before the first picture: the helpers get the scene now
      for (const i of [...P.free]) { if (rays.i >= rays.n) break; const r = RAYS[rays.i++]; P.free.delete(i); P.W[i].postMessage({ ray: [rays.no, r[0], r[1], rayArgs(r)] }); } return false; }
    if (own && P && P.on) { rays.no = sunNo + 0.5; rays.i = 0; rays.n = RAYS.length; } const t = performance.now(); E.clip = sec; while (rays.i < rays.n && (own || performance.now() - t < 24)) { const r = RAYS[rays.i++]; R.light(r[0], r[1], rayArgs(r)); }
    if (rays.i >= rays.n) { rays.ok = rays.keep = true; R.ready(); if (own && P && P.on) { rays.no = sunNo; rays.mine = true; } } return true;
  };
  /** draw; move = something changes from frame to frame, own = without helpers. Returns true while there is more to draw */
  const frame = (move, own) => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!R || !E.th || !w || !h) return false;
    const go = P && P.on && !own, full = Math.min(E.dpr || window.devicePixelRatio || 1, O.dpr, Math.sqrt((O.px * (go ? 2 : 1)) / (w * h))), s = move ? Math.min(full, Math.max(q, Math.sqrt(1.6e5 / (w * h)))) : full, W = Math.round(w * s), H = Math.round(h * s);
    if (dirty && (!move || performance.now() - sunT > (X ? 600 : 150))) { dirty = false; sunNo++; sunT = performance.now(); }
    if (move) { part = ser = 0; sig = ''; } else { const k = key(W, H); if (k !== sig) { sig = k; part = ser = 0; } } if (go && rays.mine) { rays.mine = rays.keep = false; rays.no = -1; } const no = move ? 0 : next(); if (no < 0) return false; if (!move && !no) return cast(own);
    if (go) { order(W, H, no, s); return false; }                                                                       // answer() continues
    if (no === 2 && !step && (!P || own)) { const t = performance.now(); let i = R.dirs || 0; while (i < O.shade && performance.now() - t < 24) R.shade(...DIR[i++]); R.dirs = i; if (i >= O.shade) shaded(); return true; }       // the first picture is on screen: now the soft shading
    if (no === 2 && X && !X.done && (!P || own)) {
      if (own && P && !X.own) { X.own = true; X.i = 0; X.no = ++xno; R.shadeNew(); } const t = performance.now(); while (X.i < X.D.length && performance.now() - t < 24) R.shade(...X.D[X.i++], 1); if (X.i >= X.D.length) { nearDone(); if (P) P.W.forEach((w) => { w.postMessage({ ao: R.ao }); }); } return true;
    }
    Object.assign(E, view()); shadow(); const img = R.paint(W, H, 0, W, s, no); come(no, W, H, (g) => g.putImageData(img, 0, 0)); E.frames++; if (move) { pace(R.ms, 24); return true; } part = no % 100; ser = no > 99 ? 1 : 0; return next() >= 0;
  };
  const tick = (now) => {
    raf = 0; if (dead || (!G && P && P.on && P.left)) return;                                                      // strips are still in work: answer() continues
    const gone = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.05, gone), ds = rested ? dt : gone; last = now;          // ds: a change takes the same time on a slow device, in fewer pictures
    let more = false; if (crew && crew.ripe && step) exchange(); if (want && G) swapG(); else if (want && step && (!P || P.on) && !anim && (now >= live || paper)) swap();          // the processor needs a moment for it: when the camera has arrived
    if (anim) {
      const k = clamp((now - anim.s) / anim.ms, 0, 1), e = 1 - Math.pow(1 - Math.pow(k, 1.35), 3.2), a = anim.a, b = anim.b;
      E.cam = { t: mix3(a.t, b.t, e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) * (1 + anim.hop * Math.sin(Math.PI * e)), fov: mix(a.fov, b.fov || FOV, e) };
      for (let i = 0; i < 4; i++) E.pad[i] = mix(anim.p0[i], anim.p1[i], e);
      if (k >= 1) { anim = null; rested = false; } else more = true;
    } else if (E.inside) { for (let r = gone; r > 0.001; r -= 0.05) if (walk(Math.min(r, 0.05))) more = true; } else if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.02) {
      E.cam.yaw += vel[0] * dt; E.cam.pitch = clamp(E.cam.pitch + vel[1] * dt, -0.35, 1.5); const f = Math.exp(-dt * 7); vel[0] *= f; vel[1] *= f; more = true;
    }
    if (E.run && !anim && E.run(gone)) more = true;          // what the page plays: a lift, a turn around the model
    if (E.me && E.inside && E.me(gone)) more = true;          // the person of the walk
    if (follow(ds, more || now < live || !part)) more = true;
    if (E.clipT !== undefined) {                                    // the section glides to its new place
      const o = E.area3 || LB, B = E.clipT || [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4], A = sec || [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4], k = E.still ? 1 : 1 - Math.exp(-ds * 15); let d = 0;
      sec = B.map((v, i) => { const e = o[i] + (i < 3 ? -2 : 2), p = Math.abs(v) > 9e3 ? e : v, q = Math.abs(A[i]) > 9e3 ? e : A[i], n = q + (p - q) * k; d = Math.max(d, Math.abs(p - n)); return Math.abs(v) > 9e3 && Math.abs(p - n) < 0.05 ? v : n; });
      if (d < 0.05) { sec = E.clipT; E.clipT = undefined; stale(); } else more = true;
    }
    if (E.trans) {
      const k = E.still ? 1 : 1 - Math.exp(-ds * 13), k2 = E.still ? 1 : 1 - Math.exp(-ds * 7.5); let d = 0, sh = false;
      for (let i = 0; i < cur.length; i++) {
        const j = i & 15, way = j > 7 && j < 11, h = j === 10 ? Math.hypot(tgt[i - 2] - cur[i - 2], tgt[i - 1] - cur[i - 1]) : 0, g = tgt[i] + (h > 0.05 ? Math.min(45, h * 0.7) : 0), s = g - cur[i]; if (!s) continue;          // something that changes its place is lifted over what stands between
        if (Math.abs(s) < (way ? 0.02 : 0.002)) cur[i] = g; else { cur[i] += s * (way ? k2 : k); d = 1; } if (j > 3 && j < 11) sh = true;
      }
      ver++; if (sh) stale(); if (d) more = true; else E.trans = false;
    }
    if (more) live = now + 60; if (now < live) rested = false; else if (!rested && !pts.size) { rested = true; if (E.cb.rest) E.cb.rest(); }
    const on = G ? paint(now < live) : frame(now < live); told(); if (E.frames && !asked) court(); if (!P && !G && !gp && E.frames && !hired) { hired = true; hire(E.mesh); } if ((more || on || !rested) && !(P && P.on && P.left)) E.draw();
  };
  E.draw = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  /** the camera or an object is moving / the picture has its final quality */
  E.busy = () => !!(anim || want || E.trans || E.clipT !== undefined || speed.some(Boolean) || lift != null || !rested || performance.now() < live);
  E.done = () => G ? !E.busy() && !E.more && !up && !raf && G.n > 0 && G.full() && sig === key(G.cv.width, G.cv.height) : !E.busy() && !E.more && (!!step || brief()) && (!X || !!X.done || brief()) && next() < 0 && !raf && !(P && P.left);
  /** the picture in its final quality, at once and without helpers (saved picture, print) */
  E.now = () => {
    live = 0; follow(9); if (E.trans) { cur.set(tgt); E.trans = false; ver++; stale(); } if (E.clipT !== undefined) { sec = E.clipT; E.clipT = undefined; stale(); } const w = cv.clientWidth; if (!w) return; if (G) { sig = ''; for (let i = 0; i < 60 && paint(false, true); i++); if (G) { told(); E.draw(); return; } } if ((next() < 0 && !dirty && !(P && P.left) && sig === key(cv.width, cv.height))) return;
    if (P && P.on) { P.no++; P.left = 0; clearTimeout(P.tm); } sig = ''; for (let i = 0; i < 400 && frame(false, true); i++); told(); E.draw();
  };
  /** how the pictures are made (for support) */
  E.info = () => ({ card: G ? G.name : E.card || (gp ? 'starts' : ''), trial: E.trial, tier: G ? tier : null, ms: Math.round(slow), calls: G ? G.draws : 0, triangles: G ? G.triangles : 0, helpers: P ? P.W.length : 0, on: !!(P && P.on), strips: P && P.ms.map(Math.round), wait: P && P.rt, size: G ? [G.cv.width, G.cv.height] : [cv.width, cv.height], scale: q, pictures: E.frames, averaged: part, detail: X ? (X.done || G ? 'shaded' : 'raw') : '' });
  /** the canvas with the last picture, to be copied at once; the element that shows it */
  E.sheet = () => (G && G.again() ? G.cv : cv); E.face = () => (G ? G.cv : cv);
  E.screen = (p) => { const s = project(E.vp, p); return [(s[0] * 0.5 + 0.5) * cv.clientWidth, (0.5 - s[1] * 0.5) * cv.clientHeight, s[3], s[2]]; };
  E.ray = (x, y) => { const i = inv(E.vp), s = project(i, [(x / cv.clientWidth) * 2 - 1, 1 - (y / cv.clientHeight) * 2, 0.5]); return norm(sub(s, E.eye)); };
  /** object under a point (screen pixels); r = radius of the finger */
  E.pick = (x, y, r) => (R && E.vp ? R.pick(x, y, r || 1.5, cv.clientWidth, cv.clientHeight) : null);
  /** the place that is seen at a point of the screen, h = what pick gave there. snap = pixels within which a corner of the same object is taken; the third value says so */
  E.place = (x, y, h, snap) => { const r = E.ray(x, y), p = add(E.eye, mul(r, h.d / E.screen(add(E.eye, r))[2])), c = snap && R.corner(h.id, x, y, snap, cv.clientWidth, cv.clientHeight, h.d + 0.25 + h.d * 0.02); return { p: c || p, corner: !!c, id: h.id }; };
  E.shape = (id) => R.shape(id);
  /** objects seen in a coarse grid over the view: c columns, r rows, id + 1 in each cell */
  E.map = (c, r) => (R && E.vp ? R.map(c, r) : null);

  /* ---------------- pointer and keyboard ---------------- */
  let down = null, pinch = null, hov = 0, over = null;
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, moved = () => { E.mine = true; rested = false; live = performance.now() + 90; E.draw(); };                // mine: the user has turned the scene by hand
  let again = 0;          // while the scene moves nothing is named under the pointer; it is asked again until the scene stands still
  const hoverSoon = () => { if (!hov) hov = requestAnimationFrame(() => { hov = 0; if (!over || pts.size || dead) return; const b = E.busy(); E.cb.hover(b ? null : E.pick(over[0], over[1]), over); clearTimeout(again); if (b) again = setTimeout(hoverSoon, 100); }); };
  const lim = () => { const c = E.cam, b = E.area; c.dist = clamp(c.dist, 6, 3400); c.pitch = clamp(c.pitch, -0.35, 1.5); c.t = [clamp(c.t[0], b[0], b[2]), clamp(c.t[1], b[1], b[3]), clamp(c.t[2], -b[4], 120)]; };
  const pan = (dx, dy) => { const c = E.cam, b = basis(c), k = (2 * Math.tan(fov() / 2) * c.dist) / (cv.clientHeight || 1); c.t = add(c.t, add(mul(b.r, -dx * k), mul(b.u, dy * k))); lim(); };
  const zoom = (f, x, y) => {
    if (E.inside) { stepBy(-Math.log(f) * 9, 0, 0); return; } const c = E.cam, d0 = c.dist; c.dist = clamp(c.dist * f, 6, 3400); const k = c.dist / d0;
    if (x != null && E.vp) { const b = basis(c), h = Math.tan(fov() / 2) * d0 * (1 - k), H = cv.clientHeight, u = ((x - (cv.clientWidth + E.pad[0] - E.pad[2]) / 2) / H) * 2, v = (((H + E.pad[1] - E.pad[3]) / 2 - y) / H) * 2; c.t = add(c.t, add(mul(b.r, u * h), mul(b.u, v * h))); }
    lim();
  };
  const H = {
    pointerdown(e) {
      if (e.button === 1) e.preventDefault();
      const p = xy(e); pts.set(e.pointerId, p); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
      anim = null; vel = [0, 0];
      if (pts.size === 1) down = { p, t: performance.now(), mv: 0, btn: e.button, type: e.pointerType, sh: e.shiftKey, l: performance.now() }; else { down = null; pinch = null; }
      if (E.cb.down) E.cb.down();
    },
    pointermove(e) {
      const p = xy(e), s = pts.get(e.pointerId);
      if (!s) { if (e.pointerType === 'mouse' && E.cb.hover) { over = p; hoverSoon(); } return; }
      const dx = p[0] - s[0], dy = p[1] - s[1]; pts.set(e.pointerId, p);
      if (pts.size === 2) {
        const a = [...pts.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), m = [(a[0][0] + a[1][0]) / 2, (a[0][1] + a[1][1]) / 2];
        if (pinch) { if (!E.inside) pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); if (d > 8) zoom(pinch.d / d, m[0], m[1]); }
        pinch = { d, m }; moved(); return;
      }
      if (!down) return; down.mv += Math.abs(dx) + Math.abs(dy); if (down.mv < 5) return;
      const n = performance.now(), dt = Math.max(0.008, (n - down.l) / 1000); down.l = n;
      if (E.inside) { const k = fov() / (cv.clientHeight || 1); if (down.btn === 2 || down.btn === 1) stepBy(0, -dx * 0.02, dy * 0.02); else turnHead(dx * k, -dy * k); }
      else if (down.btn === 2 || down.btn === 1 || down.sh) pan(dx, dy);
      else { const k = 0.0052; E.cam.yaw -= dx * k; E.cam.pitch = clamp(E.cam.pitch + dy * k, -0.35, 1.5); vel = [clamp((-dx * k) / dt, -5, 5), clamp((dy * k) / dt, -4, 4)]; }
      moved();
    },
    pointerup(e) {
      const p = pts.get(e.pointerId); pts.delete(e.pointerId); pinch = null; const d = down;
      if (!pts.size) down = null;
      if (!d) return;
      const n = performance.now(); if (n - d.l > 60 || E.still) vel = [0, 0];
      if (d.mv < (d.type === 'touch' ? 12 : 5) && n - d.t < 600 && d.btn === 0 && p) {
        const h = E.pick(p[0], p[1], d.type === 'touch' ? 11 : 2); vel = [0, 0];
        const when = e.timeStamp || n;          // when the finger or button came up, not when a busy page got to it
        if (E.tap && when - E.tap.t < 330 && Math.hypot(E.tap.p[0] - p[0], E.tap.p[1] - p[1]) < 24) { E.tap = null; if (E.cb.dbl) E.cb.dbl(h, p); } else { E.tap = { t: when, p }; if (E.cb.click) E.cb.click(h, p, e); }
      }
      E.draw();
    },
    pointercancel(e) { pts.delete(e.pointerId); pinch = null; down = null; },
    pointerleave() { over = null; if (E.cb.hover) E.cb.hover(null); },
    wheel(e) { e.preventDefault(); const p = xy(e); anim = null; zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * 0.0016), p[0], p[1]); moved(); },
    contextmenu(e) { e.preventDefault(); },
    keydown(e) {
      const c = E.cam, k = e.key; let ok = true; if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (E.inside) { if (KEY[e.code] || /^Shift/.test(e.code)) { held.add(e.code); if (KEY[e.code]) e.preventDefault(); anim = null; E.draw(); } else if (E.cb.key) E.cb.key(e); return; }
      if (k === 'ArrowLeft') c.yaw += 0.12; else if (k === 'ArrowRight') c.yaw -= 0.12; else if (k === 'ArrowUp') c.pitch += 0.1; else if (k === 'ArrowDown') c.pitch -= 0.1;
      else if (k === '+' || k === '=') zoom(0.85); else if (k === '-' || k === '_') zoom(1.18); else ok = false;
      if (ok) { e.preventDefault(); anim = null; lim(); moved(); }
    },
    keyup(e) { held.delete(e.code); },
    blur() { held.clear(); },
    contextrestored() { sig = ''; E.draw(); },
  };
  Object.keys(H).forEach((k) => cv.addEventListener(k, H[k], k === 'wheel' ? { passive: false } : undefined));
  E.end = () => { dead = true; cancelAnimationFrame(raf); Object.keys(H).forEach((k) => cv.removeEventListener(k, H[k])); for (const C of [P, crew]) if (C) fire(C); for (const C of [G, gp]) if (C) C.end(); removeEventListener('pagehide', calmOut); if (gp) note(''); G = gp = P = crew = R = null; };
  return E;
}
