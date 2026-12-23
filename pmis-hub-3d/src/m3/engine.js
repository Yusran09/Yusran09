/* Camera, object states and pointer of the 3D model. render.js draws the picture on the processor (no WebGL).
   While something moves, the picture is as large as the device can draw smoothly; when it stands still it is drawn at full size
   and refined until edges are smooth. Nothing runs when nothing changes.
   Helpers (web workers) draw strips of the picture side by side. They only make it faster: the first pictures, saved and printed
   pictures and all pictures of a browser without helpers are drawn right here. */
import { add, sub, mul, dot, cross, norm, clamp, mix, mix3, mat, persp, ortho, look, inv, project } from './math.js';
import { renderer } from './render.js';

/** code of a helper; it runs in its own thread and sees nothing of this file */
const helper = (make, mat, inv) => {
  const E = {}; let R, S;
  self.onmessage = ({ data: m }) => {
    if (m.mesh) { S = m.S; R = make(E, m.mesh, S, mat, inv); m.dirs.forEach((d) => R.shade(...d)); const sum = R.shadeSum(); self.postMessage({ sum }, [sum.buffer]); return; }
    if (m.ao) { R.ao.set(m.ao); return; }
    Object.assign(E, m.E); if (m.S) S.set(m.S); if (m.sun) R.shadow(...m.sun);
    const b = R.paint(...m.a).data.slice(); self.postMessage({ no: m.no, b, ms: R.ms }, [b.buffer]);
  };
};

export function engine(cv, opt) {
  const O = Object.assign({ dpr: 2, px: 1.9e6, smooth: 8, shade: 40, sun: 1536, help: 4 }, opt || {}), g = cv.getContext('2d', { willReadFrequently: true });            // the browser keeps this canvas in main memory, away from the graphics card
  const E = { cv, cb: {}, cam: { t: [0, 0, 10], yaw: -0.7, pitch: 0.45, dist: 520 }, pad: [0, 0, 0, 0], sea: 1, wet: 1, rim: [20, 0, 230, 470], area: [-420, -430, 520, 590, 240], frames: 0, sun: norm([0.42, -0.62, 0.78]) };
  let R = null, N = 0, cur, tgt, raf = 0, last = 0, anim = null, vel = [0, 0], dead = false, hired = false;
  let dirty = true, sunAt = 0, sunNo = 0, live = 0, q = 0.6, step = 0, part = 0, sig = '', ver = 0, P = null;      // dirty: sun shadow is out of date, q: picture size while moving, step: corner shading done, part: pictures averaged so far, P: helpers

  /* ---------------- data ---------------- */
  E.load = (mesh, count) => {
    N = count; cur = new Float32Array(N * 16); tgt = new Float32Array(N * 16); for (let i = 0; i < N; i++) for (const a of [cur, tgt]) { a[i * 16 + 4] = a[i * 16 + 5] = a[i * 16 + 7] = 1; a[i * 16 + 11] = 0.16; }
    E.mesh = mesh; R = renderer(E, mesh, cur, mat, inv); step = part = 0; dirty = true; E.draw();
  };
  /** change the state of one object: tint (linear rgb + strength), fill = built share, alpha, hl = highlight, off = offset, ghost = strength of the part to come */
  E.set = (i, s) => {
    const k = i * 16;
    if (s.tint) { for (let j = 0; j < 4; j++) tgt[k + j] = s.tint[j]; if (cur[k + 3] < 0.01) for (let j = 0; j < 3; j++) cur[k + j] = s.tint[j]; }
    if (s.fill != null) tgt[k + 4] = s.fill;
    if (s.alpha != null) tgt[k + 5] = s.alpha;
    if (s.hl != null && tgt[k + 6] !== s.hl) { tgt[k + 6] = cur[k + 6] = s.hl; ver++; }
    if (s.off) for (let j = 0; j < 3; j++) tgt[k + 8 + j] = s.off[j];
    if (s.ghost != null) tgt[k + 11] = s.ghost;
    if (s.plan != null) tgt[k + 12] = s.plan;
    if (s.fade != null) tgt[k + 13] = s.fade;
  };
  E.get = (i) => tgt.subarray(i * 16, i * 16 + 12);
  E.commit = (now) => { if (now) { cur.set(tgt); ver++; dirty = true; } else E.trans = true; E.draw(); };

  /* ---------------- light ---------------- */
  const LB = [-190, -60, -30, 190, 60, 128];            // box that casts shadows: the vessel
  /** view from the direction of a light; the picture takes the shape of the box */
  const lightM = (d) => {
    const b = LB, c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], v = look(add(c, mul(d, 400)), c, Math.abs(d[2]) > 0.98 ? [0, 1, 0] : [0, 0, 1]); let w = 0, h = 0;
    for (let i = 0; i < 8; i++) { const s = project(v, [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]]); w = Math.max(w, Math.abs(s[0])); h = Math.max(h, Math.abs(s[1])); }
    return { m: mat(ortho(w + 1, h + 1, 100, 720), v), r: (h + 1) / (w + 1) };
  };
  const sunL = lightM(E.sun).m, SUN = [sunL, O.sun, Math.round(O.sun * lightM(E.sun).r)], shadow = () => { if (R.no !== sunNo) { R.shadow(...SUN); R.no = sunNo; } };
  /** directions for the soft shading of the corners: matrix, direction, weight */
  const DIR = Array.from({ length: O.shade }, (_, i) => { const z = 0.06 + 0.94 * Math.sqrt((i + 0.5) / O.shade), a = i * 2.399963, r = Math.sqrt(1 - z * z), up = i % 5 !== 4, d = up ? [r * Math.cos(a), r * Math.sin(a), z] : norm([Math.cos(a), Math.sin(a), -0.45]); return [lightM(d).m, d, up ? 1 : 0.35]; });
  const shaded = () => { step = O.shade; R.shadeEnd(); ver++; };

  /* ---------------- camera ---------------- */
  const basis = (c) => { const cp = Math.cos(c.pitch), f = [Math.cos(c.yaw) * cp, Math.sin(c.yaw) * cp, Math.sin(c.pitch)], r = [-Math.sin(c.yaw), Math.cos(c.yaw), 0]; return { f, r, u: cross(f, r) }; };
  const FOV = 0.4;
  const view = () => {
    const c = E.cam, b = basis(c), e = add(c.t, mul(b.f, c.dist)), W = cv.clientWidth || 1, H = cv.clientHeight || 1, p = persp(FOV, W / H, Math.max(0.4, c.dist * 0.02), c.dist + 3200);
    p[8] = -(E.pad[0] - E.pad[2]) / W; p[9] = -(E.pad[3] - E.pad[1]) / H; return { eye: e, vp: mat(p, look(e, c.t, [0, 0, 1])), px: H / 2 / Math.tan(FOV / 2), dist: c.dist };
  };
  /** camera that shows a box, or a list of boxes as large as their outline allows: direction kept or given; margins of the overlay panels respected */
  E.fitTo = (box, o) => {
    o = o || {}; const many = Array.isArray(box[0]), L = many ? box : [box], c = { t: [0, 1, 2].map((i) => (Math.min(...L.map((b) => b[i])) + Math.max(...L.map((b) => b[i + 3]))) / 2), yaw: o.yaw == null ? E.cam.yaw : o.yaw, pitch: o.pitch == null ? E.cam.pitch : o.pitch, dist: 10 };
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
    if (!ms || E.still) { E.cam = Object.assign({}, c); if (c.pad) E.pad = c.pad.slice(); anim = null; E.draw(); return; }
    anim = { a: Object.assign({}, a, { t: a.t.slice() }), b: Object.assign({}, c, { yaw: a.yaw + dy }), p0: E.pad.slice(), p1: (c.pad || E.pad).slice(), s: performance.now(), ms, hop: clamp(Math.hypot(...sub(c.t, a.t)) / 900, 0, 0.35) };
    E.draw();
  };

  const told = () => { if (E.vp && E.cb.frame && cv.clientWidth) E.cb.frame(E); };       // a new picture is on the screen: the page moves its name tags

  /* ---------------- helpers ---------------- */
  const drop = () => { if (!P) return; clearTimeout(P.tm); P.W.forEach((w) => w.terminate()); URL.revokeObjectURL(P.url); P = null; sig = ''; part = 0; E.draw(); };
  /** no answer for some seconds: go on without helpers. Two steps, because the device may just have been asleep */
  const watch = (ms) => { clearTimeout(P.tm); P.tm = setTimeout(() => { if (P) P.tm = setTimeout(drop, 1500); }, ms); };
  const hire = () => {
    const n = Math.min((navigator.hardwareConcurrency || 2) - 1, O.help); if (n < 2) return;
    try {
      const m = E.mesh, mesh = {}, url = URL.createObjectURL(new Blob(['(' + helper + ')(' + renderer + ',' + mat + ',' + inv + ')'], { type: 'text/javascript' })); ['p', 'n', 'c', 'o', 'ix', 'nv', 'ni', 'lp', 'lc', 'lo', 'nl', 'shut', 'L', 'o0', 'o1'].forEach((k) => { mesh[k] = m[k]; });
      P = { url, W: [], cut: Array.from({ length: n + 1 }, (_, i) => i / n), out: [], ms: [], left: n, on: false, no: 0, ver: -1, sun: -1 }; watch(9000);
      for (let i = 0; i < n; i++) { const w = new Worker(url); P.W.push(w); w.onerror = (e) => { e.preventDefault(); drop(); }; w.onmessage = (e) => { if (P && !dead) answer(i, e.data); }; w.postMessage({ mesh, S: cur, dirs: step ? [] : DIR.filter((_, j) => j % n === i) }); }
    } catch (_) { if (P) drop(); }
  };
  /** the helpers start with the soft shading, one part each; after that they draw */
  const answer = (i, m) => {
    if (m.sum) { if (!step) R.shadeSum(m.sum); if (--P.left) return; clearTimeout(P.tm); if (!step) shaded(); P.W.forEach((w) => w.postMessage({ ao: R.ao })); P.on = true; P.left = 0; E.draw(); return; }
    if (m.no !== P.no) return; P.out[i] = m.b; P.ms[i] = Math.max(0.2, m.ms); if (--P.left) return; clearTimeout(P.tm);
    const j = P.job, c = P.cut, ms = P.rt = performance.now() - j.at; Object.assign(E, j.v); size(j.W, j.H); P.out.forEach((b, k) => g.putImageData(new ImageData(b, j.x[k + 1] - j.x[k]), j.x[k], 0)); part = j.no; E.frames++; if (!j.no) pace(ms, 27);
    const T = P.ms.reduce((a, b) => a + b) / P.ms.length, r = [0]; for (let k = 1, i = 0, a = 0; k < P.ms.length; k++) { while (a + P.ms[i] < T * k) a += P.ms[i++]; r.push((c[k] + c[i] + ((c[i + 1] - c[i]) * (T * k - a)) / P.ms[i]) / 2); } r.push(1); P.next = r;       // next strips: borders where all take equally long
    told(); const n = performance.now(); if (n - last > 14 && !document.hidden) { cancelAnimationFrame(raf); tick(n); } else E.draw();
  };
  const order = (W, H, no, u) => {
    if (no < 2 && P.next) { P.cut = P.next; P.next = null; } const n = P.W.length, x = P.cut.map((v, i) => clamp(Math.round(v * W), i * 8, W - (n - i) * 8)), v = view(), s = { ...v, rim: E.rim, sea: E.sea, wet: E.wet, sun: E.sun, th: E.th };
    P.job = { W, H, x, v, no, at: performance.now() }; P.left = n; P.no++; watch(4000);
    P.W.forEach((w, i) => w.postMessage({ no: P.no, E: s, S: P.ver === ver ? null : cur, sun: P.sun === sunNo ? null : SUN, a: [W, H, x[i], x[i + 1], u, no] })); P.ver = ver; P.sun = sunNo;
  };

  /* ---------------- picture ---------------- */
  const size = (w, h) => { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } };
  /** size of moving pictures: as large as possible within a time, in steps, so that it does not change all the time */
  const pace = (ms, max) => { const s = clamp(q * Math.sqrt(max / ms), 0.4, 2); if (s < q * 0.95 || s > q * 1.12) q = clamp(s, q * 0.75, q * 1.12); };
  /** everything the picture depends on; as long as it is the same, the next picture only refines the last one */
  const key = (w, h) => [w, h, E.cam.t, E.cam.yaw, E.cam.pitch, E.cam.dist, E.pad, E.sea, E.wet, E.rim, ver, sunNo, E.th.id].join();
  /** draw; move = something changes from frame to frame, own = without helpers. Returns true while there is more to draw */
  const frame = (move, own) => {
    const w = cv.clientWidth, h = cv.clientHeight; if (!R || !E.th || !w || !h) return false;
    const go = P && P.on && !own, full = Math.min(window.devicePixelRatio || 1, O.dpr, Math.sqrt((O.px * (go ? 2 : 1)) / (w * h))), s = move ? Math.min(full, Math.max(q, Math.sqrt(1.6e5 / (w * h)))) : full, W = Math.round(w * s), H = Math.round(h * s);
    if (dirty && (!move || performance.now() - sunAt > 150)) { dirty = false; sunNo++; sunAt = performance.now(); }
    if (move) { part = 0; sig = ''; } else { const k = key(W, H); if (k !== sig) { sig = k; part = 0; } if (part >= O.smooth) return false; }
    if (go) { order(W, H, move ? 0 : part + 1, s); return false; }                                                                       // answer() continues
    if (!move && part === 1 && !step && (!P || own)) { const t = performance.now(); let i = R.dirs || 0; while (i < O.shade && performance.now() - t < 24) R.shade(...DIR[i++]); R.dirs = i; if (i >= O.shade) shaded(); return true; }       // the first picture is on screen: now the soft shading
    shadow(); Object.assign(E, view()); const img = R.paint(W, H, 0, W, s, move ? 0 : part + 1); size(W, H); g.putImageData(img, 0, 0); E.frames++; if (move) pace(R.ms, 24); else part++; return move || part < O.smooth;
  };
  const tick = (now) => {
    raf = 0; if (dead || (P && P.on && P.left)) return;                                                      // strips are still in work: answer() continues
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; let more = false;
    if (anim) {
      const k = clamp((now - anim.s) / anim.ms, 0, 1), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2, a = anim.a, b = anim.b;
      E.cam = { t: mix3(a.t, b.t, e), yaw: mix(a.yaw, b.yaw, e), pitch: mix(a.pitch, b.pitch, e), dist: Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e)) * (1 + anim.hop * Math.sin(Math.PI * e)) };
      for (let i = 0; i < 4; i++) E.pad[i] = mix(anim.p0[i], anim.p1[i], e);
      if (k >= 1) anim = null; else more = true;
    } else if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.02) {
      E.cam.yaw += vel[0] * dt; E.cam.pitch = clamp(E.cam.pitch + vel[1] * dt, -0.35, 1.5); const f = Math.exp(-dt * 7); vel[0] *= f; vel[1] *= f; more = true;
    }
    if (E.seaT != null && Math.abs(E.sea - E.seaT) > 0.004) { E.sea = E.still ? E.seaT : E.sea + (E.seaT - E.sea) * (1 - Math.exp(-dt * 7)); E.wet = E.sea; more = true; }
    if (E.rimT) { let d = 0; const k = E.still ? 1 : 1 - Math.exp(-dt * 6); E.rim = E.rim.map((v, i) => { const s = E.rimT[i] - v; d = Math.max(d, Math.abs(s)); return v + s * k; }); if (d < 0.5) { E.rim = E.rimT; E.rimT = null; } else more = true; }
    if (E.trans) {
      const k = E.still ? 1 : 1 - Math.exp(-dt * 7); let d = 0, sh = false;
      for (let i = 0; i < cur.length; i++) { const s = tgt[i] - cur[i]; if (!s) continue; const a = Math.abs(s), c = (i & 15) > 7 && (i & 15) < 11 ? 0.02 : 0.002; if (a < c) cur[i] = tgt[i]; else { cur[i] += s * k; d = 1; } if ((i & 15) > 3 && (i & 15) < 11) sh = true; }
      ver++; if (sh) dirty = true; if (d) more = true; else E.trans = false;
    }
    if (more) live = now + 60; const on = frame(now < live); told(); if (!P && E.frames && !hired) { hired = true; hire(); } if ((more || on) && !(P && P.on && P.left)) E.draw();
  };
  E.draw = () => { if (!raf && !dead) raf = requestAnimationFrame(tick); };
  /** the camera or an object is moving / the picture has its final quality */
  E.busy = () => !!(anim || E.trans || E.rimT || performance.now() < live || (E.seaT != null && Math.abs(E.sea - E.seaT) > 0.004));
  E.done = () => !E.busy() && !!step && part >= O.smooth && !raf && !(P && P.left);
  /** the picture in its final quality, at once and without helpers (saved picture, print) */
  E.now = () => {
    live = 0; if (E.trans) { cur.set(tgt); E.trans = false; ver++; dirty = true; } const w = cv.clientWidth; if (!w || (part >= O.smooth && !dirty && !(P && P.left) && sig === key(cv.width, cv.height))) return;
    if (P && P.on) { P.no++; P.left = 0; clearTimeout(P.tm); } sig = ''; for (let i = 0; i < 400 && frame(false, true); i++); told(); E.draw();
  };
  /** how the pictures are made (for support) */
  E.info = () => ({ helpers: P ? P.W.length : 0, on: !!(P && P.on), strips: P && P.ms.map(Math.round), wait: P && P.rt, size: [cv.width, cv.height], scale: q, pictures: E.frames, averaged: part });
  E.screen = (p) => { const s = project(E.vp, p); return [(s[0] * 0.5 + 0.5) * cv.clientWidth, (0.5 - s[1] * 0.5) * cv.clientHeight, s[3], s[2]]; };
  E.ray = (x, y) => { const i = inv(E.vp), s = project(i, [(x / cv.clientWidth) * 2 - 1, 1 - (y / cv.clientHeight) * 2, 0.5]); return norm(sub(s, E.eye)); };
  /** object under a point (screen pixels); r = radius of the finger */
  E.pick = (x, y, r) => (R && E.vp ? R.pick(x, y, r || 1.5, cv.clientWidth, cv.clientHeight) : null);

  /* ---------------- pointer and keyboard ---------------- */
  const pts = new Map(); let down = null, pinch = null, hov = 0, over = null;
  const xy = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, moved = () => { E.mine = true; live = performance.now() + 160; E.draw(); };                // mine: the user has turned the scene by hand
  const hoverSoon = () => { if (!hov) hov = requestAnimationFrame(() => { hov = 0; if (over && !pts.size && !dead) E.cb.hover(E.pick(over[0], over[1]), over); }); };
  const lim = () => { const c = E.cam, b = E.area; c.dist = clamp(c.dist, 9, 3400); c.pitch = clamp(c.pitch, -0.35, 1.5); c.t = [clamp(c.t[0], b[0], b[2]), clamp(c.t[1], b[1], b[3]), clamp(c.t[2], -b[4], 120)]; };
  const pan = (dx, dy) => { const c = E.cam, b = basis(c), k = (2 * Math.tan(FOV / 2) * c.dist) / (cv.clientHeight || 1); c.t = add(c.t, add(mul(b.r, -dx * k), mul(b.u, dy * k))); lim(); };
  const zoom = (f, x, y) => {
    const c = E.cam, d0 = c.dist; c.dist = clamp(c.dist * f, 9, 3400); const k = c.dist / d0;
    if (x != null && E.vp) { const b = basis(c), h = Math.tan(FOV / 2) * d0 * (1 - k), H = cv.clientHeight, u = ((x - (cv.clientWidth + E.pad[0] - E.pad[2]) / 2) / H) * 2, v = (((H + E.pad[1] - E.pad[3]) / 2 - y) / H) * 2; c.t = add(c.t, add(mul(b.r, u * h), mul(b.u, v * h))); }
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
        if (pinch) { pan(m[0] - pinch.m[0], m[1] - pinch.m[1]); if (d > 8) zoom(pinch.d / d, m[0], m[1]); }
        pinch = { d, m }; moved(); return;
      }
      if (!down) return; down.mv += Math.abs(dx) + Math.abs(dy); if (down.mv < 5) return;
      const n = performance.now(), dt = Math.max(0.008, (n - down.l) / 1000); down.l = n;
      if (down.btn === 2 || down.btn === 1 || down.sh) pan(dx, dy);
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
        if (E.tap && n - E.tap.t < 330 && Math.hypot(E.tap.p[0] - p[0], E.tap.p[1] - p[1]) < 24) { E.tap = null; if (E.cb.dbl) E.cb.dbl(h, p); } else { E.tap = { t: n, p }; if (E.cb.click) E.cb.click(h, p, e); }
      }
      E.draw();
    },
    pointercancel(e) { pts.delete(e.pointerId); pinch = null; down = null; },
    pointerleave() { over = null; if (E.cb.hover) E.cb.hover(null); },
    wheel(e) { e.preventDefault(); const p = xy(e); anim = null; zoom(Math.exp(clamp(e.deltaY * (e.deltaMode ? 18 : 1), -160, 160) * 0.0016), p[0], p[1]); moved(); },
    contextmenu(e) { e.preventDefault(); },
    keydown(e) {
      const c = E.cam, k = e.key; let ok = true;
      if (k === 'ArrowLeft') c.yaw += 0.12; else if (k === 'ArrowRight') c.yaw -= 0.12; else if (k === 'ArrowUp') c.pitch += 0.1; else if (k === 'ArrowDown') c.pitch -= 0.1;
      else if (k === '+' || k === '=') zoom(0.85); else if (k === '-' || k === '_') zoom(1.18); else ok = false;
      if (ok) { e.preventDefault(); anim = null; lim(); moved(); }
    },
    contextrestored() { sig = ''; E.draw(); },
  };
  Object.keys(H).forEach((k) => cv.addEventListener(k, H[k], k === 'wheel' ? { passive: false } : undefined));
  E.end = () => { dead = true; cancelAnimationFrame(raf); Object.keys(H).forEach((k) => cv.removeEventListener(k, H[k])); if (P) { clearTimeout(P.tm); P.W.forEach((w) => w.terminate()); URL.revokeObjectURL(P.url); } P = R = null; };
  return E;
}
