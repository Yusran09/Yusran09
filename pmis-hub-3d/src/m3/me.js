/* The person in the model walks the decks and takes the stairs, the camera follows three metres behind.
   The eye of the walk (inside.js) is the eye of the person: with the figure switched off the picture is what that eye sees. */
import { S, K, calm, state } from './page.js';
import { floorOf } from './inside.js';
import { figure } from './person.js';
import { add, sub, mul, cross, clamp } from './math.js';

const EYE = 1.7, TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), ease = (dt, k) => 1 - Math.exp(-dt * k);
const axes = (c) => { const q = Math.cos(c.pitch), f = [Math.cos(c.yaw) * q, Math.sin(c.yaw) * q, Math.sin(c.pitch)], r = [-Math.sin(c.yaw), Math.cos(c.yaw), 0]; return { f, r, u: cross(f, r) }; };
let P = null;          // p = eye, a = direction of the body, n = double steps walked, go = how fast, k = share of the way back to the camera, to = the way that is walked
export const shows = () => S.me !== false;
/** starts or stops following; the engine calls it once for each picture */
export function person(on) { const E = K.E; P = null; E.me = on ? follow : null; E.tail = E.feet = null; E.beside('me', null); if (on) follow(0); }
export function flip() { S.me = !shows(); P = P && Object.assign(P, { id: '' }); K.E.draw(); state(); }

/** how far back the camera can go: thin parts may pass between, walls and equipment not */
function room(G, e, v, L) { let n = 0, bad = 0; for (let s = 0.5; s <= L; s += 0.15) { const q = add(e, mul(v, s / L)); if (G.at(...q)) { if (++bad > 2) break; } else if (![[0.22, 0, 0], [-0.22, 0, 0], [0, 0.22, 0], [0, -0.22, 0], [0, 0, -0.2]].some((d) => G.at(...add(q, d)))) n = s; } return n < 1.15 ? 0 : n / L; }
/** height of the sole: the deck as it is drawn, on stairs the cell of the floor plan */
const sole = (z) => { const D = K.F ? K.F.V.decks : [], d = D.find((q) => Math.abs(q[0] - z) < 0.26); return d ? d[0] + 0.01 : z - 0.06; };

function follow(dt) {
  const E = K.E, F = K.F; if (!K.in || !F) return false; const to = E.goal(), fly = !!to;          // on a flight of the camera the person waits at its end
   if (P && P.to) stride(dt); const c = fly ? to : E.cam, X = axes(c), e = add(c.t, mul(X.f, c.dist)), first = !P, view = c.yaw + Math.PI; if (first) P = { p: e, a: view, n: 0, go: 0, k: 0, id: '' }; const q = P;
  const d = sub(e, q.p), l = Math.hypot(d[0], d[1]), v = dt > 0 && !fly ? l / dt : 0, on = v > 0.12, dir = on ? Math.atan2(d[1], d[0]) : 0, back = on && !q.to && Math.cos(dir - view) < -0.3; q.p = e; if (on) q.turn = false; else if (Math.abs(wrap(view - q.a)) > 0.75) q.turn = true;
  const da = wrap((on ? dir + (back ? Math.PI : 0) : q.turn ? view : q.a) - q.a); q.a += da * ease(dt, on ? 9 : 5); if (Math.abs(da) < 0.03) q.turn = false; q.go += (Math.min(1.5, v / 2.3) - q.go) * ease(dt, 10); if (!on && q.go < 0.015) q.go = 0; q.n += (back ? -l : l) / (1.25 + 0.4 * Math.min(v, 6));
  const wide = K.cv.clientWidth > K.cv.clientHeight, L = wide ? 3.3 : 3.6, B = add(mul(X.f, L), add(mul(X.r, wide ? 0.7 : 0.3), mul(X.u, 0.42))), Lb = Math.hypot(...B), k = shows() ? room(floorOf(F), e, B, Lb) : 0; q.k = first || E.still ? k : q.k + (k - q.k) * ease(dt, k < q.k ? 14 : 3.5); if (Math.abs(k - q.k) < 0.004) q.k = k; E.tail = q.k > 0.01 ? mul(B, q.k) : null;
  const see = q.k * Lb > 1, p = [e[0], e[1], sole(e[2] - EYE)], id = see ? [...p, wrap(q.a), q.n % 1, q.go].map((n) => n.toFixed(3)).join() : ''; if (id !== q.id) { q.id = id; E.feet = see ? p : null; E.beside('me', see ? [[figure(p, q.a, q.n, q.go, K.V.m), {}]] : null, true); }
  return on || q.go > 0 || !!q.to || q.turn || q.k !== k;
}

/* ---------------- the way to a place ---------------- */
/** next piece of the way: eye and view move along, the view turns into the direction of walking. A key, a finger or the mouse of the user ends it */
function stride(dt) {
  const w = P.to, E = K.E, c = E.cam, X = axes(c), e = add(c.t, mul(X.f, c.dist)); if (E.mine) { P.to = null; return; } let left = w.v * Math.min(1, (w.t += dt) * 2.5, 0.25 + w.left / 1.2) * dt, p = e; w.left = Math.max(0, w.left - left);
  while (w.L.length && left > 0) { const d = sub(w.L[0], p), l = Math.hypot(d[0], d[1]) || 1e-6; if (l <= left) { p = w.L.shift(); left -= l; } else { p = add(p, mul(d, left / l)); left = 0; } }
  const n = w.L[Math.min(1, w.L.length - 1)] || w.end, turn = w.L.length ? Math.atan2(n[1] - p[1], n[0] - p[0]) + Math.PI : w.yaw, k = ease(dt, w.L.length ? 2.4 : 5), yaw = c.yaw + wrap(turn - c.yaw) * k, pitch = c.pitch + ((w.L.length ? 0.15 : w.pitch) - c.pitch) * k;
  const y = { yaw, pitch }; E.cam = Object.assign({}, c, y, { t: sub(p, mul(axes(y).f, c.dist)) }); if (!w.L.length && Math.abs(wrap(turn - yaw)) < 0.01 && Math.abs(w.pitch - pitch) < 0.01) { P.to = null; E.mine = true; }
}
/** walks to the eye point p, over the stairs if that is the way; false = there is no way, or nobody to walk it */
export function walkTo(F, p, yaw, pitch) {
  const E = K.E; if (!shows() || calm() || E.still || !P || F.u !== K.in.u) return false; const L = floorOf(F).way(E.at(), p); if (!L) return false; let n = 0, a = E.at(); for (const b of L) { n += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; } if (n > 110) return false;
  E.settle(); P.to = { L, end: p, yaw, pitch, t: 0, left: n, v: clamp(n / 5.5, 2.4, 9) }; E.mine = false; E.draw(); return true;
}
