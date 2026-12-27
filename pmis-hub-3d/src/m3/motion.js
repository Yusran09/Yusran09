/* What can be played in the scene: the construction sequence, the assembly of one area, the lift-in of a module, a turn around the model.
   Dates, weight and crane come from the project tables. The way of a module from its slot on the quay to its place on board is drawn to scale; its pace is not. */
import { S, K, F, $, esc, ic, pc, dy, code, paint, labels, info, state, clock, play, flyTo, view, legend, calm, select, clear, mark as spot } from './page.js';
import { QUAY, BARGE } from './gear.js';
import { DIM } from './fpso.js';
import { turn } from './site.js';
import { hide } from './expo.js';
import { leave } from './inside.js';
import { rule } from './measure.js';
import { close as shut } from './tools.js';
import { stop as hush } from './say.js';
import { clamp, mix } from './math.js';

const EDGE = 50, SEA = -62, UP = 40, TAU = Math.PI * 2;          // middle of the module at the lifting place, middle of it beside the vessel, travelling height
const ramp = (t, a, b) => { const k = clamp((t - a) / (b - a || 1), 0, 1); return k * k * (3 - 2 * k); };
const nameOf = (u) => (K.B.U[u] || {}).name || (K.mod[u] || {}).name || u, dayOf = (l) => l.act || l.plan || l.bl;
/** the lift of this module can be played: it goes from its slot to a place on one side of the pipe rack */
export const playable = (u) => !!(K.B.lift[u] && dayOf(K.B.lift[u]) && (K.mod[u] || {}).side && S.place === 'vessel');

/* ---------------- lift-in ---------------- */
/** the way of the module and of the hook over time. Every line of steps: [begin, sentence, camera: yaw, pitch, distance, height above the module] */
function track(u) {
  const mo = K.mod[u], l = K.B.lift[u], X = QUAY.out - mo.x, dy = QUAY.dy[mo.side], road = QUAY.way - mo.y, edge = EDGE - mo.y, sea = SEA - mo.y, dz = QUAY.dz, top = Math.min(DIM.ZB + 17.4, Math.max(...K.V.O.filter((o) => o.u === u && o.k === 'str' && !o.yd).map((o) => o.box[5]))) + BARGE.sling;
  const a = 0.8, b = a + 2.6, c = b - 0.4 + Math.max(3, Math.abs(X) / 46), d = c + 2, e = d + 2.4, f = e + 3.4, g = f + 2.4, h = g - 0.8 + Math.max(3, Math.abs(X) / 46), i = h + 2.6, j = i + 3.6, k = j + 3.2;
  const t0 = l.w ? F.num(l.w, 0) + ' t' : 'the module', at = (t) => {
    const x = X * (ramp(t, b - 0.4, c) - ramp(t, g - 0.8, h)), y = mix(mix(mix(mix(dy, road, ramp(t, a, b)), edge, ramp(t, c - 0.4, d)), sea, ramp(t, f - 0.5, g)), 0, ramp(t, h - 0.6, i)), z = mix(mix(dz + 0.45 * ramp(t, 0.2, a), UP, ramp(t, e, f)), 0, ramp(t, i, j)), on = t >= e;
    const free = t < e ? mix(Math.min(124, top + dz + 50), top + dz, ramp(t, d - 0.6, e)) : top + z + 24 * ramp(t, j + 0.5, k), hx = on ? mo.x + x : QUAY.out, hy = on ? mo.y + y - 34 * ramp(t, j + 1, k) : EDGE; return { off: [x, y, z], hook: [hx, hy, free], trail: on ? [QUAY.out, EDGE, QUAY.z] : [mo.x + x, mo.y + y, QUAY.z] };
  };
  return { at, end: k + 0.6, steps: [[0, 'On the quay, trailers under the module', 0.72, 0.4, 150, 0], [a, 'Load-out to the lifting place', 0.86, 0.5, 200, 0], [d - 0.6, 'The crane barge hooks on', 0.6, 0.2, 400, 42], [e, 'Lift-off, ' + t0 + ' on the hook', 0.6, 0.22, 420, 30], [f - 0.5, 'Travel to its place on board', 0.86, 0.44, 440, 14], [i - 0.4, 'Set-down on the module supports', 0.96, 0.58, 250, 4], [j + 0.3, 'Slings off, the module is on board', 0.96, 0.5, 260, 6]] };
}
const mark = () => [S.site, S.u, S.T, S.plan, S.place, S.w, S.x, K.in, S.mode].join();
/** plays the lift-in of a module on the day of its date */
export function lift(u) {
  if (!playable(u)) return; halt(); const B = K.B, E = K.E, l = B.lift[u], D = B.N(dayOf(l)); hush(); rule(false); if (S.x) hide({}); if (S.w) shut(); if (K.in) leave(true); S.iso = false; S.cut = false; S.sec = null; S.lvl = -1;
  if (S.u !== u || S.o || S.tag) select(u, null, 'play'); if (S.mode !== 'model') { S.mode = 'model'; S.pick = ''; } if (!S.site) turn(true, true); clock(D - 1, false);
  const Q = track(u), a = (K.act = Object.assign({ u, D, Q, t: 0, stop: false, n: -1 }, Q.at(0))); a.L = K.V.O.concat(K.F && K.F.u === u ? K.F.O : []).filter((o) => (o.u === u && o.yd !== 'b' && !(o.k === 'eq' && !o.gone && Math.abs(K.E.get(o.id)[9] - a.off[1]) > 0.1)) || /^[twrh]$/.test(o.yd || '')); a.S = K.V.O.filter((o) => o.mu === u);
  spot(); paint(0, a.S); paint(0, a.L); E.commit(true); E.mine = false; strip(); labels(); info(); state(); a.key = mark(); if (calm()) { a.t = Q.end; return done(); } E.run = step; E.draw();
}
function step(dt) {
  const a = K.act, E = K.E; if (!a) return false; if (mark() !== a.key) { halt(); return false; } if (a.stop) return false; a.t += dt; Object.assign(a, a.Q.at(a.t)); paint(0, a.L); E.commit(true); const St = a.Q.steps; let n = 0; while (n + 1 < St.length && a.t >= St[n + 1][0]) n++;
  if (!E.mine) { const mo = K.mod[a.u], [, , yaw, pitch, dist, up] = St[n], c = E.cam, k = 1 - Math.exp(-dt * (n ? 1.5 : 2.6)), w = K.cv.clientWidth / Math.max(1, K.cv.clientHeight), T = [mo.x + a.off[0], mo.y + a.off[1], DIM.ZB + 8 + a.off[2] + up], q = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)); E.cam = { t: c.t.map((v, i) => v + (T[i] - v) * k), yaw: c.yaw + q * k, pitch: c.pitch + (pitch - c.pitch) * k, dist: c.dist + (dist * Math.max(1, 1.2 / w) - c.dist) * k }; }
  if (n !== a.n) { a.n = n; $('.m3-act__s', K.root).textContent = St[n][1]; } $('.m3-act', K.root).style.setProperty('--w', Math.min(1, a.t / a.Q.end).toFixed(3)); if (a.t >= a.Q.end) { done(); return false; } return true;
}
/** the module is on board: the scene stays on the day of the lift */
function done() { const a = K.act; away(); clock(a.D, false); labels(); info(); state(); }
function away() { K.act = null; spot(); K.E.run = null; const s = $('.m3-act', K.root); if (s) s.remove(); K.root.removeAttribute('data-act'); }
/** ends what is played; the scene stays as it is */
export function halt() { const a = K && K.act, r = K && K.E.run; if (a) { away(); paint(1); labels(); info(); state(); } else if (r) { K.E.run = null; state(); } }
/** strip at the lower edge: what is lifted, what happens now, figures of the lift */
function strip() {
  const a = K.act, l = K.B.lift[a.u], e = document.createElement('div'), late = l.slip; e.className = 'm3-act'; e.setAttribute('role', 'group'); e.setAttribute('aria-label', 'Lift-in of ' + a.u);
  e.innerHTML = '<div><b>' + esc(a.u + ' ' + nameOf(a.u)) + '</b><span class="m3-act__s" role="status"></span><small>' + [(l.act ? 'Lifted ' : 'Lift-in ') + F.date(dayOf(l)) + (late ? ' (' + dy(late) + ')' : ''), l.w && F.num(l.w, 0) + ' t', l.util && pc(l.util) + ' of the crane capacity'].filter(Boolean).join(', ') + '</small></div><button type="button" class="ui-iconbtn" data-ap aria-label="Pause">' + ic('m3-pause') + '</button><button type="button" class="ui-iconbtn" data-ax aria-label="Stop">' + ic('x') + '</button>';
  e.onclick = (v) => { const b = v.target.closest('button'), q = K.act; if (!b || !q) return; if ('ax' in b.dataset) return halt(); q.stop = !q.stop; b.innerHTML = ic(q.stop ? 'm3-play' : 'm3-pause'); b.setAttribute('aria-label', q.stop ? 'Continue' : 'Pause'); if (!q.stop) K.E.mine = false; K.E.draw(); }; $('.m3-scene', K.root).appendChild(e); K.root.setAttribute('data-act', '');
}

/* ---------------- sequence, assembly, turn ---------------- */
/** first and last day of the work on site in an area */
export function spanOf(u, plan = S.plan) { const U = K.B.U[u]; if (!U || !U.c) return null; let a = 1e9, z = 0; for (const L of U.c) for (const c of L) { const s = plan ? c.s0 : c.as || c.es || c.s0, f = plan ? c.f0 : c.af || c.ef || c.f0; if (s) a = Math.min(a, s); if (f) z = Math.max(z, f); } return z > a ? [a, z] : null; }
const real = () => { S.mode = 'model'; S.pick = ''; S.real = true; legend(); };
function sequence() { halt(); hush(); if (K.in) leave(true); if (S.w) shut(); if (S.x) hide({}); if (S.u) select(''); S.iso = false; if (!S.site) real(); view('iso'); play(true, { span: K.B.span, step: 7 }); }
function assembly(u) {
  const q = spanOf(u), iso = S.iso; if (!q) return; halt(); hush(); if (K.in) leave(true); if (S.w) shut(); if (S.x) hide({}); if (S.site) turn(false, true); if (S.u !== u || S.o) select(u, null, 'play'); S.iso = true; real(); flyTo(u);
  play(true, { span: [q[0] - 7, q[1] + 1], step: Math.max(1, Math.ceil((q[1] - q[0]) / 130)), end: () => { S.iso = iso; paint(); state(); } });
}
function around() {
  halt(); play(false); const E = K.E; if (K.in) leave(true); let left = TAU; E.mine = false; if (calm()) return; E.run = (dt) => { if (E.mine || !K.root.isConnected) { E.run = null; state(); return false; } const d = Math.min(left, (dt * TAU) / 26); left -= d; E.cam = Object.assign({}, E.cam, { yaw: E.cam.yaw + d }); if (left > 0) return true; E.run = null; state(); return false; }; E.draw(); state();
}

/* ---------------- the small window ---------------- */
export function menu(p) {
  const B = K.B, u = S.u && B.unit(S.u) ? S.u : '', q = u.length > 3 && spanOf(u), d = (n) => F.date(B.iso(n)), L = Object.keys(B.lift).filter(playable).sort((a, b) => (dayOf(B.lift[a]) < dayOf(B.lift[b]) ? -1 : 1)), open = L.filter((k) => !B.lift[k].act), past = L.filter((k) => B.lift[k].act), on = K.act || K.pl || K.E.run;
  const b = (k, v, t, s, r) => '<button type="button" class="m3-an" data-an="' + k + '"' + (v ? ' data-v="' + esc(v) + '"' : '') + '><b>' + esc(t) + '</b>' + (r ? '<span>' + esc(r) + '</span>' : '') + '<small>' + esc(s) + '</small></button>', row = (k) => { const l = B.lift[k]; return b('lift', k, k.slice(4) + ' ' + nameOf(k), [l.w && F.num(l.w, 0) + ' t', l.util && pc(l.util) + ' of the crane'].filter(Boolean).join(', '), F.date(dayOf(l))); };
  p.innerHTML = (on ? b('stop', '', 'Stop', 'End what is played now') : '') + b('seq', '', 'Construction sequence', d(B.span[0]) + ' to ' + d(B.span[1]) + (S.plan ? ', baseline' : ', forecast')) + (q ? b('asm', u, 'Assembly of ' + code(u), d(q[0]) + ' to ' + d(q[1]) + ', this area alone') : '') + b('turn', '', u ? 'Turn around this area' : 'Turn around the model', 'One full turn') + (open.length ? '<p class="m3-pop__t">Lift-in, next modules</p>' + open.map(row).join('') : '') + (past.length ? '<p class="m3-pop__t">Lifted</p>' + past.map(row).join('') : '');
}
/** a button with data-an anywhere on the page */
export function run(d) { if (K.pop.anim) K.pop.anim.close(); K.root.removeAttribute('data-kit'); if (d.an !== 'stop') clear(); if (d.an === 'stop') { play(false); halt(); } else if (d.an === 'seq') sequence(); else if (d.an === 'asm') assembly(d.v); else if (d.an === 'turn') around(); else if (d.an === 'lift') lift(d.v); return true; }
