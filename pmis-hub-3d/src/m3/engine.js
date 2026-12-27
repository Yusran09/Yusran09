/* Camera, object states and pointer of the 3D model. render.js draws the picture on the processor (no WebGL).
   While something moves, the picture is as large as the device can draw smoothly; when it stands still it is drawn at full size
   and refined until edges are smooth. Nothing runs when nothing changes.
   Helpers (web workers) draw strips of the picture side by side. They only make it faster: the first pictures, saved and printed
   pictures and all pictures of a browser without helpers are drawn right here.
   Two ways to look: from outside (the camera turns around a point) and from inside (the eye stands on a deck, E.enter). */
import { add, sub, mul, dot, cross, norm, clamp, mix, mix3, mat, persp, ortho, look, inv, project } from './math.js';
import { renderer } from './render.js';

/** code of a helper; it runs in its own thread and sees nothing of this file */
const helper = (make, mat, inv) => {
  const E = {}; let R, S;
  self.onmessage = ({ data: m }) => {
    if (m.mesh) { S = m.S; R = make(E, m.mesh, S, mat, inv); m.dirs.forEach((d) => R.shade(...d)); const sum = R.shadeSum(); self.postMessage({ sum }, [sum.buffer]); R.shadeNew(); return; }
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

export function engine(cv, opt) {
  const SPARE = 3200, FOV = 0.4, WIDE = 1.08, O = Object.assign({ dpr: 2, px: 1.9e6, smooth: 8, fine: 16, shade: 40, near: 26, sun: 1536, sky: 1024, help: 4 }, opt || {}), g = cv.getContext('2d', { willReadFrequently: true });            // the browser keeps this canvas in main memory, away from the graphics card
  const E = { cv, cb: {}, cam: { t: [0, 0, 10], yaw: -0.7, pitch: 0.45, dist: 520 }, pad: [0, 0, 0, 0], area: [-420, -430, 520, 590, 240], frames: 0, look: 2, sun: norm([0.42, -0.62, 0.78]) };
  const pts = new Map(); let R = null, N = 0, cur, tgt, X = null, want = null, xno = 0, sec = null, raf = 0, last = 0, anim = null, vel = [0, 0], dead = false, hired = false;
  let crew = null;                                                     // helpers that prepare a richer mesh
  let dirty = true, rested = true, sunAt = 0, sunNo = 0, live = 0, q = 0.6, step = 0, part = 0, sig = '', ver = 0, P = null;      // dirty: sun shadow is out of date, q: picture size while moving, step: corner shading done, part: pictures averaged so far, P: helpers, X: area in full detail

  /* ---------------- data ---------------- */
  const fresh = (i0, i1) => { for (let i = i0; i < i1; i++) for (const a of [cur, tgt]) { a.fill(0, i * 16, i * 16 + 16); a[i * 16 + 4] = a[i * 16 + 5] = a[i * 16 + 7] = 1; a[i * 16 + 11] = 0.16; } };
  E.load = (mesh, count) => {
    N = count + SPARE; cur = new Float32Array(N * 16); tgt = new Float32Array(N * 16); fresh(0, N); E.mesh = mesh; R = renderer(E, mesh, cur, mat, inv); step = part = 0; dirty = true; E.draw();
  };
  /** show an area in full detail: d = mesh with n0 (number of its first object), hide (light objects it replaces), shut and span (its box); set(d) gives the new objects their state. null = light model only.
      It waits until the soft shading of the vessel is done */
  E.detail = (d, set) => { want = { d, set }; E.draw(); };
  const swap = () => {
    const { d, set, keep } = want; want = null; if (!d && !X) return; if (d && !keep) fresh(d.n0, Math.min(N, d.n0 + d.shut.length)); R.slot(d || undefined); R.shadeNew(); xno++; X = null; SUN = sunArgs(d && (d.at || d.span)); dirty = true; ver++; if (!d && set) set(null);
    if (P) P.W.forEach((w) => w.postMessage({ slot: d ? Object.fromEntries(MESH.concat('n0', 'hide', 'v0', 'i0').map((k) => [k, d[k]])) : null }));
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
    if (dead) return; const r = renderer(E, mesh, cur, mat, inv); if (P && P.on) { crew = hire(mesh, r); if (crew) return; }
    E.mesh = mesh; R = r; step = 0; E.more = false; anew();
  };
  const anew = () => { part = ser = 0; sig = ''; rays.no = -1; rays.ok = false; dirty = true; ver++; if (X) { const w = want; want = { d: X.d, keep: 1 }; swap(); want = w; } if (beside) placed(); E.draw(); };
  const exchange = () => { const C = crew, old = P; crew = null; E.mesh = C.mesh; R = C.R; P = C; if (old) fire(old); E.more = false; anew(); };
  /** small parts beside the drawing: the walking person, parts that are marked. k = who puts them there, L = [[mesh, state]], each mesh with one object; null = away, quiet = a picture follows anyway. They have the last object numbers */
  const XT = 48, BESIDE = new Map(); let beside = null;
  E.beside = (k, L, quiet) => { if (!L && !BESIDE.has(k)) return; if (L) BESIDE.set(k, L); else BESIDE.delete(k); placed(); if (!quiet) E.draw(); };
  const placed = () => {
    const Q = [].concat(...BESIDE.values()).filter(([m]) => m.ni).slice(0, XT), V = Q.reduce((s, [m]) => s + m.nv, 0), I = Q.reduce((s, [m]) => s + m.ni, 0); beside = null; if (V) { const b = beside = { p: new Float32Array(V * 3), n: new Int8Array(V * 4), c: new Uint8Array(V * 4), o: new Uint16Array(V * 2), ix: new Uint32Array(I), nv: V, ni: I }; let v = 0, i = 0; Q.forEach(([m, s], j) => { const id = N - XT + j; fresh(id, id + 1); E.set(id, s || {}); cur.set(tgt.subarray(id * 16, id * 16 + 16), id * 16); b.p.set(m.p.subarray(0, m.nv * 3), v * 3); b.n.set(m.n.subarray(0, m.nv * 4), v * 4); b.c.set(m.c.subarray(0, m.nv * 4), v * 4); for (let e = 0; e < m.nv; e++) b.o[(v + e) * 2] = id; for (let e = 0; e < m.ni; e++) b.ix[i + e] = m.ix[e] + v; v += m.nv; i += m.ni; }); }
    R.extra(beside); if (P) P.W.forEach((w) => w.postMessage({ extra: beside })); ver++;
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
  E.commit = (now) => { if (now) { cur.set(tgt); ver++; dirty = true; } else E.trans = true; E.draw(); };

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
  E.light = (b) => { BIG = b; SUN = sunArgs(X && (X.d.at || X.d.span)); dirty = true; E.draw(); };
  /** the other depth pictures that a picture in real light needs: the sun from three more places of its disc, the sky from 24 directions, the light that comes back from below from 8.
      They are made when the scene stands still, one after the other or shared by the helpers, and hold until something in the scene changes */
  const RAYS = (() => {
    const s = E.sun, a = norm(cross(s, [0, 0, 1])), b = cross(s, a), L = []; for (let i = 1; i < 4; i++) { const w = i * 2.0944; L.push([0, i, norm(add(s, add(mul(a, Math.cos(w) * 0.013), mul(b, Math.sin(w) * 0.013))))]); }
    for (let i = 0; i < 32; i++) { const g = i >> 3, k = i & 7, z = g < 3 ? (g + 0.12 + 0.76 * ((k * 0.618034 + 0.31) % 1)) / 3 : -(0.08 + 0.84 * ((k * 0.618034 + 0.2) % 1)), w = k * 0.785398 + g * 0.2618, r = Math.sqrt(1 - z * z); L.push([1, i, [r * Math.cos(w), r * Math.sin(w), z]]); } return L;
  })(), rays = { no: -1, i: 0, left: 0, ok: false };
  const rayArgs = ([k, , d]) => { const s = k ? O.sky : O.sun, L = lightM(d, BIG), b = X && (X.d.at || X.d.span), a = k && b && brief() ? [L.m, 0, 0] : [L.m, s, Math.max(64, Math.round(s * Math.min(1.1, L.r)))]; if (b) { const Q = lightM(d, b, 0.5), t = Math.round(k ? s * 0.62 : s * 0.8); a.push(Q.m, t, Math.round(t * clamp(Q.r, 0.4, 1.7))); } return a; };
  /** directions for the soft shading of the corners: matrix, direction, weight */
  const dirs = (n, b) => Array.from({ length: n }, (_, i) => { const z = 0.06 + 0.94 * Math.sqrt((i + 0.5) / n), a = i * 2.399963, r = Math.sqrt(1 - z * z), up = i % 5 !== 4, d = up ? [r * Math.cos(a), r * Math.sin(a), z] : norm([Math.cos(a), Math.sin(a), -0.45]); return [lightM(d, b).m, d, up ? 1 : 0.35]; });
  const DIR = dirs(O.shade);
  const shaded = () => { step = O.shade; R.shadeEnd(); ver++; };

  /* ---------------- camera ---------------- */
  const basis = (c) => { const cp = Math.cos(c.pitch), f = [Math.cos(c.yaw) * cp, Math.sin(c.yaw) * cp, Math.sin(c.pitch)], r = [-Math.sin(c.yaw), Math.cos(c.yaw), 0]; return { f, r, u: cross(f, r) }; };
  const fov = () => E.cam.fov || FOV;
  const view = () => {
    const c = E.cam, b = basis(c), W = cv.clientWidth || 1, H = cv.clientHeight || 1, a = fov(), wide = clamp((a - FOV) / (WIDE - FOV), 0, 1), p = persp(a, W / H, Math.max(0.4, c.dist * 0.02), c.dist + 3200); let e = add(c.t, mul(b.f, c.dist)); if (E.tail && wide) e = add(e, mul(E.tail, wide));          // tail: the camera stands behind the person who walks (me.js)
    p[8] = -(E.pad[0] - E.pad[2]) / W; p[9] = -(E.pad[3] - E.pad[1]) / H; return { eye: e, vp: mat(p, look(e, sub(e, b.f), [0, 0, 1])), foot: E.feet || null, px: H / 2 / Math.tan(a / 2), dist: Math.max(c.dist, 12 * wide), near: wide > 0.3 ? 0.12 : 0.5, lamp: Math.max(wide * 1.3, X ? clamp((150 - c.dist) / 220, 0, 0.32) : 0), clip: sec };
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
  const drop = (C = P) => { if (!C) return; fire(C); if (C === crew) { crew = null; E.more = false; } if (C !== P) return; P = null; sig = ''; part = 0; if (!rays.ok) rays.no = -1; if (X && !X.done) { X.i = 0; X.own = false; R.shadeNew(); } E.draw(); };
  /** no answer for some seconds: go on without helpers. Two steps, because the device may just have been asleep */
  const watch = (ms, C = P) => { clearTimeout(C.tm); C.tm = setTimeout(() => { if (C === P || C === crew) C.tm = setTimeout(drop, 1500, C); }, ms); };
  /** helpers for a mesh; r = its renderer, when it is not the one that is shown */
  const hire = (m, r) => {
    const n = Math.min((navigator.hardwareConcurrency || 2) - 1, O.help); if (n < 2) return null; let C = null;
    try {
      const mesh = Object.fromEntries(MESH.map((k) => [k, m[k]])), url = URL.createObjectURL(new Blob(['(' + helper + ')(' + renderer + ',' + mat + ',' + inv + ')'], { type: 'text/javascript' }));
      C = { url, mesh: m, R: r, W: [], cut: Array.from({ length: n + 1 }, (_, i) => i / n), out: [], ms: [], left: n, on: false, no: 0, ver: -1, sun: -1, free: new Set() }; if (r) crew = C; else P = C; watch(r ? 40000 : 9000, C);
      for (let i = 0; i < n; i++) { const w = new Worker(url); C.W.push(w); w.onerror = (e) => { e.preventDefault(); drop(C); }; w.onmessage = (e) => { if (dead) return; if (C === P) answer(i, e.data); else if (C === crew && e.data.sum) shade2(C, e.data.sum); }; w.postMessage({ mesh, S: cur, dirs: step && !r ? [] : DIR.filter((_, j) => j % n === i) }); }
      return C;
    } catch (_) { if (C) drop(C); return null; }
  };
  /** soft shading of a mesh that is not shown yet */
  const shade2 = (C, sum) => { C.R.shadeSum(sum); if (--C.left) return; clearTimeout(C.tm); C.R.shadeEnd(); C.W.forEach((w, i) => { w.postMessage({ ao: C.R.ao }); C.free.add(i); }); C.on = C.ripe = true; E.draw(); };
  /** the helpers start with the soft shading, one part each; after that they draw */
  const answer = (i, m) => {
    if (m.near) { if (!X || X.no !== m.near || X.done) return; if (!m.sum) { feed(i); return; } R.shadeSum(m.sum, 1); if (--X.left) return; nearDone(); P.W.forEach((w) => w.postMessage({ ao: R.ao })); E.draw(); return; }
    if (m.sum) { if (!step) R.shadeSum(m.sum); if (--P.left) return; clearTimeout(P.tm); if (!step) shaded(); P.W.forEach((w) => w.postMessage({ ao: R.ao })); P.on = true; P.left = 0; P.W.forEach((_, i) => P.free.add(i)); E.draw(); return; }
    if (m.ray !== undefined) { P.free.add(i); if (m.ray === rays.no && !rays.ok) { R.give(m.k, m.i, m.L); P.W.forEach((w, j) => { if (j !== i) w.postMessage({ give: [m.k, m.i, m.L] }); }); if (!--rays.left) { rays.ok = true; R.ready(); P.W.forEach((w) => w.postMessage({ ready: 1 })); } } E.draw(); return; }
    if (m.no !== P.no) return; P.out[i] = m.b; P.ms[i] = Math.max(0.2, m.ms); if (--P.left) return; clearTimeout(P.tm);
    const j = P.job, c = P.cut, ms = P.rt = performance.now() - j.at; Object.assign(E, j.v); if (!hide(j.no)) size(j.W, j.H); P.out.forEach((b, k) => { if (hide(j.no)) return; const [l, r] = wide(j, k), x = j.x[k]; g.putImageData(new ImageData(b, r - l), l, 0, x - l, 0, j.x[k + 1] - x, j.H); }); part = j.no % 100; ser = j.no > 99 ? 1 : 0; E.frames++; if (!j.no) pace(ms, 27);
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

  /* ---------------- picture ---------------- */
  const size = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  /** size of moving pictures: as large as possible within a time, in steps, so that it does not change all the time */
  const pace = (ms, max) => { const s = clamp(q * Math.sqrt(max / ms), 0.4, 2); if (s < q * 0.95 || s > q * 1.12) q = clamp(s, q * 0.75, q * 1.12); };
  /** everything the picture depends on; as long as it is the same, the next picture only refines the last one */
  const key = (w, h) => [w, h, E.cam.t, E.cam.yaw, E.cam.pitch, E.cam.dist, fov(), E.tail, sec, E.pad, ver, sunNo, E.th.id, E.look].join();
  /** pictures of a still scene are averaged in a series: first with the soft shading of the corners (numbers 1, 2, …), then, as soon as the depth pictures of all lights are there, in real light (101, 102, …) */
  let ser = 0; const hide = (no) => no > 100 && no < 104;          // the second series is shown when it is smooth enough to follow the first one
  /** number of the next picture, 0 = the lights are still to be made, -1 = finished */
  const next = () => {
    if (E.look < 2 || !O.fine) return part < O.smooth ? part + 1 : -1; if (ser) return part < (paper ? O.fine >> 1 : O.fine) ? 101 + part : -1; if (paper) return rays.ok && rays.no === sunNo ? 101 : 0;
    if (part === 1 && !P && (!step || (X && !X.done))) return 2;          // without helpers the corner shading is made here, before the second picture
    return part ? (rays.ok && rays.no === sunNo ? 101 : part < 4 ? part + 1 : 0) : 1;
  };
  /** depth pictures of the lights: one for each helper that is free, or as many as fit into a moment. True = go on here */
  const cast = (own) => {
    if (rays.no !== sunNo) { rays.no = sunNo; rays.i = 0; rays.left = RAYS.length; rays.ok = false; }
    if (P && P.on && !own) { if (paper && (P.ver !== ver || P.sun !== sunNo)) { const e = { ...view(), sun: E.sun, th: E.th, look: E.look }; P.W.forEach((w) => w.postMessage({ now: cur, E: e, sun: P.sun === sunNo ? null : SUN })); P.ver = ver; P.sun = sunNo; }          // the lights are made before the first picture: the helpers get the scene now
      for (const i of [...P.free]) { if (rays.i >= RAYS.length) break; const r = RAYS[rays.i++]; P.free.delete(i); P.W[i].postMessage({ ray: [rays.no, r[0], r[1], rayArgs(r)] }); } return false; }
    if (own && P && P.on) { rays.no = sunNo + 0.5; rays.i = 0; } const t = performance.now(); E.clip = sec; while (rays.i < RAYS.length && (own || performance.now() - t < 24)) { const r = RAYS[rays.i++]; R.light(r[0], r[1], rayArgs(r)); }
    if (rays.i >= RAYS.length) { rays.ok = true; R.ready(); if (own && P && P.on) { rays.no = sunNo; rays.mine = true; } } return true;
  };
  /** draw; move = something changes from frame to frame, own = without helpers. Returns true while there is more to draw */
  const frame = (move, own) => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!R || !E.th || !w || !h) return false;
    const go = P && P.on && !own, full = Math.min(E.dpr || window.devicePixelRatio || 1, O.dpr, Math.sqrt((O.px * (go ? 2 : 1)) / (w * h))), s = move ? Math.min(full, Math.max(q, Math.sqrt(1.6e5 / (w * h)))) : full, W = Math.round(w * s), H = Math.round(h * s);
    if (dirty && (!move || performance.now() - sunAt > (X ? 600 : 150))) { dirty = false; sunNo++; sunAt = performance.now(); }
    if (move) { part = ser = 0; sig = ''; } else { const k = key(W, H); if (k !== sig) { sig = k; part = ser = 0; } } if (go && rays.mine) { rays.mine = false; rays.no = -1; } const no = move ? 0 : next(); if (no < 0) return false; if (!move && !no) return cast(own);
    if (go) { order(W, H, no, s); return false; }                                                                       // answer() continues
    if (no === 2 && !step && (!P || own)) { const t = performance.now(); let i = R.dirs || 0; while (i < O.shade && performance.now() - t < 24) R.shade(...DIR[i++]); R.dirs = i; if (i >= O.shade) shaded(); return true; }       // the first picture is on screen: now the soft shading
    if (no === 2 && X && !X.done && (!P || own)) {
      if (own && P && !X.own) { X.own = true; X.i = 0; X.no = ++xno; R.shadeNew(); } const t = performance.now(); while (X.i < X.D.length && performance.now() - t < 24) R.shade(...X.D[X.i++], 1); if (X.i >= X.D.length) { nearDone(); if (P) P.W.forEach((w) => { w.postMessage({ ao: R.ao }); }); } return true;
    }
    Object.assign(E, view()); shadow(); const img = R.paint(W, H, 0, W, s, no); if (!hide(no)) { size(W, H); g.putImageData(img, 0, 0); } E.frames++; if (move) { pace(R.ms, 24); return true; } part = no % 100; ser = no > 99 ? 1 : 0; return next() >= 0;
  };
  const tick = (now) => {
    raf = 0; if (dead || (P && P.on && P.left)) return;                                                      // strips are still in work: answer() continues
    const gone = Math.min(0.25, (now - last) / 1000 || 0.016), dt = Math.min(0.05, gone), ds = rested ? dt : gone; last = now;          // ds: a change takes the same time on a slow device, in fewer pictures
    let more = false; if (crew && crew.ripe && step) exchange(); if (want && step && (!P || P.on)) swap();
    if (anim) {
      const k = clamp((now - anim.s) / anim.ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, a = anim.a, b = anim.b;
      E.cam = { t: mix3(a.t, b.t, e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) * (1 + anim.hop * Math.sin(Math.PI * e)), fov: mix(a.fov, b.fov || FOV, e) };
      for (let i = 0; i < 4; i++) E.pad[i] = mix(anim.p0[i], anim.p1[i], e);
      if (k >= 1) { anim = null; rested = false; } else more = true;
    } else if (E.inside) { for (let r = gone; r > 0.001; r -= 0.05) if (walk(Math.min(r, 0.05))) more = true; } else if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.02) {
      E.cam.yaw += vel[0] * dt; E.cam.pitch = clamp(E.cam.pitch + vel[1] * dt, -0.35, 1.5); const f = Math.exp(-dt * 7); vel[0] *= f; vel[1] *= f; more = true;
    }
    if (E.run && !anim && E.run(gone)) more = true;          // what the page plays: a lift, a turn around the model
    if (E.me && E.inside && E.me(gone)) more = true;          // the person of the walk
    if (E.clipT !== undefined) {                                    // the section glides to its new place
      const o = E.area3 || LB, B = E.clipT || [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4], A = sec || [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4], k = E.still ? 1 : 1 - Math.exp(-ds * 10); let d = 0;
      sec = B.map((v, i) => { const e = o[i] + (i < 3 ? -2 : 2), p = Math.abs(v) > 9e3 ? e : v, q = Math.abs(A[i]) > 9e3 ? e : A[i], n = q + (p - q) * k; d = Math.max(d, Math.abs(p - n)); return Math.abs(v) > 9e3 && Math.abs(p - n) < 0.05 ? v : n; });
      if (d < 0.05) { sec = E.clipT; E.clipT = undefined; dirty = true; } else more = true;
    }
    if (E.trans) {
      const k = E.still ? 1 : 1 - Math.exp(-ds * 7), k2 = E.still ? 1 : 1 - Math.exp(-ds * 4); let d = 0, sh = false;
      for (let i = 0; i < cur.length; i++) {
        const j = i & 15, way = j > 7 && j < 11, h = j === 10 ? Math.hypot(tgt[i - 2] - cur[i - 2], tgt[i - 1] - cur[i - 1]) : 0, g = tgt[i] + (h > 0.05 ? Math.min(45, h * 0.7) : 0), s = g - cur[i]; if (!s) continue;          // something that changes its place is lifted over what stands between
        if (Math.abs(s) < (way ? 0.02 : 0.002)) cur[i] = g; else { cur[i] += s * (way ? k2 : k); d = 1; } if (j > 3 && j < 11) sh = true;
      }
      ver++; if (sh) dirty = true; if (d) more = true; else E.trans = false;
    }
    if (more) live = now + 60; if (now < live) rested = false; else if (!rested && !pts.size) { rested = true; if (E.cb.rest) E.cb.rest(); }
    const on = frame(now < live); told(); if (!P && E.frames && !hired) { hired = true; hire(E.mesh); } if ((more || on || !rested) && !(P && P.on && P.left)) E.draw();
  };
  E.draw = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  /** the camera or an object is moving / the picture has its final quality */
  E.busy = () => !!(anim || want || E.trans || E.clipT !== undefined || speed.some(Boolean) || lift != null || !rested || performance.now() < live);
  E.done = () => !E.busy() && !E.more && (!!step || brief()) && (!X || !!X.done || brief()) && next() < 0 && !raf && !(P && P.left);
  /** the picture in its final quality, at once and without helpers (saved picture, print) */
  E.now = () => {
    live = 0; if (E.trans) { cur.set(tgt); E.trans = false; ver++; dirty = true; } if (E.clipT !== undefined) { sec = E.clipT; E.clipT = undefined; dirty = true; } const w = cv.clientWidth; if (!w || (next() < 0 && !dirty && !(P && P.left) && sig === key(cv.width, cv.height))) return;
    if (P && P.on) { P.no++; P.left = 0; clearTimeout(P.tm); } sig = ''; for (let i = 0; i < 400 && frame(false, true); i++); told(); E.draw();
  };
  /** how the pictures are made (for support) */
  E.info = () => ({ helpers: P ? P.W.length : 0, on: !!(P && P.on), strips: P && P.ms.map(Math.round), wait: P && P.rt, size: [cv.width, cv.height], scale: q, pictures: E.frames, averaged: part, detail: X ? (X.done ? 'shaded' : 'raw') : '' });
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
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, moved = () => { E.mine = true; live = performance.now() + 160; E.draw(); };                // mine: the user has turned the scene by hand
  const hoverSoon = () => { if (!hov) hov = requestAnimationFrame(() => { hov = 0; if (over && !pts.size && !dead) E.cb.hover(E.pick(over[0], over[1]), over); }); };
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
  E.end = () => { dead = true; cancelAnimationFrame(raf); Object.keys(H).forEach((k) => cv.removeEventListener(k, H[k])); for (const C of [P, crew]) if (C) fire(C); P = crew = R = null; };
  return E;
}
