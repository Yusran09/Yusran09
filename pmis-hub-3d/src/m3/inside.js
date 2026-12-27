/* Inside an area: stand on a deck, look around, walk, take the stairs, go to an item.
   Floor and obstacles come from the drawing itself (walk.js); a small plan shows where you are and which way you look. */
import { S, K, A, $, $$, esc, ic, calm, small, load, slice, info, state, select, flyTo, boxOf, paint } from './page.js';
import { ground } from './walk.js';
import { person, shows, flip, walkTo } from './me.js';
import { clamp, sub, add, mul } from './math.js';

export const floorOf = (F) => F.G || (F.G = ground(F.d, F.d.span, K.D, F.d.hide.concat(K.V.O.filter((o) => o.yd).map((o) => o.i))));          // people and scaffolding of the site are no obstacle
const gear = (F) => F.O.filter((o) => o.k === 'eq' && o.box && o.box[0] < 1e8), EYE = 1.7;
/** deck under a height */
const deckAt = (F, z) => { let i = 0; F.V.decks.forEach((d, j) => { if (z >= d[0] - 0.6) i = j; }); return i; };

/** the deck to start on: the one with the most equipment, large items count more */
const busy = (F) => { const D = F.V.decks, n = D.map(() => 0); if (D.home != null) return D.home; gear(F).forEach((o) => { const b = o.box; n[deckAt(F, b[2] + 0.6)] += Math.sqrt((b[3] - b[0]) * (b[4] - b[1])); }); return n.indexOf(Math.max(...n)); }, low = (d) => d[2] || 0.4;

/** stand on a deck of an area (i = deck, else in front of the chosen item, on the deck that is cut free or on the one with the most equipment); waits for the detailed drawing. to = 1 or -1: next deck in that direction that has room */
export function enter(u, i, to) {
  if (!u) return; const F = K.F; if (!F || F.u !== u) { K.go = { u, f: () => enter(u, i, to) }; load(u); return; }
  if (i == null && !K.in && S.o && S.o.k === 'eq' && F.O.includes(S.o) && tour(S.o)) return;
  const G = floorOf(F), D = F.V.decks, k0 = i == null ? (S.lvl >= 0 ? S.lvl : busy(F)) : i, L = D.map((_, j) => j).filter((j) => !to || (j - k0) * to >= 0).sort((a, b) => Math.abs(a - k0) - Math.abs(b - k0) || b - a), th = gear(F).map((o) => o.box).concat(D.see || []), e = K.in && to ? K.E.at() : null; let s = null;
  for (const j of L) if ((s = G.start(D[j][0], th, e))) break; if (!s) { if (!to) A.toast('There is no deck to stand on in this area', { tone: 'warn' }); return; }
  go(F, s.p, s.yaw, shows() ? 0.13 : 0.06, K.in ? 800 : 1500);
}
/** the eye goes to a place */
function go(F, p, yaw, pitch, ms) {
  const E = K.E, first = !K.in; K.in = { u: F.u, i: deckAt(F, p[2] - EYE) }; if (first && S.site) paint(true); if (S.lvl >= 0 || S.sec || S.free) { S.lvl = -1; S.sec = null; S.free = false; slice(); } E.ground = floorOf(F).step; if (first || !ms || !walkTo(F, p, yaw, pitch)) E.enter(p, yaw, pitch, calm() ? 0 : ms); if (first) person(true);
  if (first) { K.root.setAttribute('data-in', ''); if (small()) K.root.setAttribute('data-panel', 'off'); bar(); if (S.u !== F.u) select(F.u, null, ''); else if (S.u) info(); state(); K.cv.focus({ preventScroll: true }); } plan();
}
/** back outside; quiet = the caller moves the camera */
export function leave(quiet) { const n = K.in; if (!n) return; K.in = null; if (S.site) paint(true); person(false); K.E.leave(); K.E.ground = null; K.root.removeAttribute('data-in'); $('.m3-in', K.root).innerHTML = ''; if (!quiet) flyTo(S.u || n.u); if (S.u) info(); state(); }
/** where one stands in a module, and the way back to that place after pictures were made for a report */
export const spotIn = () => K.in && [K.in.u, K.E.at(), K.E.cam.yaw, K.E.cam.pitch];
export function again(q) { if (!K.F || K.F.u !== q[0]) { K.go = { u: q[0], f: () => again(q) }; load(q[0]); return; } go(K.F, q[1], q[2], q[3], 0); }

/** move = the picture has changed: plan and deck name follow. Else: the area around the eye */
export function walked(move) {
  const n = K.in, F = K.F, e = K.E.at(); if (move) { const m = $('.m3-plan .me', K.root); if (m) m.setAttribute('transform', 'translate(' + e[0].toFixed(2) + ' ' + (-e[1]).toFixed(2) + ') rotate(' + ((-(K.E.cam.yaw + Math.PI) * 180) / Math.PI).toFixed(1) + ')'); frame(); const i = F ? deckAt(F, e[2] - EYE) : 0; if (i !== n.i) { n.i = i; plan(); } return ''; }
  const has = (b, m) => b && e[0] > b[0] - m && e[0] < b[3] + m && e[1] > b[1] - m && e[1] < b[4] + m && e[2] > b[2] - 0.5 && e[2] < b[5] + 2.5; if (F && F.u === n.u && has(F.d.span, 0.8)) return n.u;
  const L = K.rooms || (K.rooms = [...K.can].map((u) => ({ u, b: boxOf(u) })).filter((r) => r.b).sort((a, b) => (a.b[3] - a.b[0]) * (a.b[4] - a.b[1]) - (b.b[3] - b.b[0]) * (b.b[4] - b.b[1]))), q = L.find((r) => has(r.b, 0)); return q ? q.u : n.u;
}
/** the drawing of the next area is there: its floors count from now on, the panel follows */
export function arrive(F) { if (!K.in || !F || F.u === K.in.u) return; K.in = { u: F.u, i: deckAt(F, K.E.at()[2] - EYE) }; K.E.ground = floorOf(F).step; plan(); if (S.u !== F.u) select(F.u, null, 'walk'); }

/** go to a drawn object (one), or to the point that was double-clicked (h = hit, p = place on the screen); true = there is a place to stand */
export function tour(one, h, p) {
  const { E, F } = K, G = floorOf(F), e = E.at(); if (!one) {
    const a = h ? E.place(p[0], p[1], h).p : add(E.eye, mul(E.ray(p[0], p[1]), 14)), D = F.V.decks, f = h && G.floor(a[0], a[1], a[2] - 0.5, a[2] + 0.5), v = Math.atan2(e[1] - a[1], e[0] - a[0]); if (f != null && f !== false && G.free(a[0], a[1], f, 0.25) && walkTo(F, [a[0], a[1], f + 0.125 + EYE], v, 0.14)) return; const r = sub(a, e), l = Math.hypot(r[0], r[1]) || 1, L = Math.min(30, l - 1.2); let q = e; for (let s = 0; s < L; s += 0.4) { const n = G.step(q, [q[0] + (r[0] / l) * 0.4, q[1] + (r[1] / l) * 0.4, q[2]]); if (Math.hypot(n[0] - q[0], n[1] - q[1]) < 0.1) break; q = n; }
    go(F, q, E.cam.yaw, clamp(E.cam.pitch, -0.3, 0.3), 700); return;
  }
  const b = one.core || one.box, x = (b[0] + b[3]) / 2, y = (b[1] + b[4]) / 2, z = (b[2] + b[5]) / 2, R = Math.hypot(b[3] - b[0], b[4] - b[1]) / 2, D = F.V.decks, k = deckAt(F, Math.max(b[2], D[0][0])), want = R + clamp((b[5] - b[2]) * 0.9, 1.6, 5); let best = null, top = 1e9;
  for (const j of [k, k - 1]) { if (best || !D[j]) continue; const f0 = D[j][0]; for (let r = Math.max(0.8, R * 0.5 + 0.8); r < R + 9; r += 0.6) for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, f = G.floor(X, Y, f0 - low(D[j]), f0 + 0.6); if (f == null || !G.free(X, Y, f, 0.35)) continue; const v = [X, Y, f + 0.125 + EYE]; let hid = 0; for (let s = 0.4; s < r - R * 0.7; s += 0.25) if (G.at(X - Math.cos(a) * s, Y - Math.sin(a) * s, v[2] + ((z - v[2]) * s) / r)) hid++;
    const q = Math.abs(r - want) + hid * 1.5 + Math.hypot(X - e[0], Y - e[1]) * 0.05; if (q < top) { top = q; best = { v, a, r }; }
  } }
  if (best) go(F, best.v, best.a, clamp(Math.atan2(best.v[2] - z, best.r), -0.9, 0.9), K.in ? 900 : 1500); return !!best;
}

/* ---------------- bar, pad and plan ---------------- */
function bar() {
  const r = $('.m3-in', K.root), touch = matchMedia('(hover:none)').matches, b = (w, i, t) => '<button type="button" class="ui-iconbtn" data-w="' + w + '" aria-label="' + t + '">' + ic(i) + '</button>';
  r.innerHTML = '<div class="m3-in__b">' + b(-1, 'chevron-down', 'One deck down') + '<b role="status"></b>' + b(1, 'chevron-up', 'One deck up') + '<span>' + (touch ? 'Drag to look around' : 'W A S D to walk, drag to look, double-click to go there') + '</span><button type="button" class="ui-btn ui-btn--sm" data-me aria-pressed="' + shows() + '">' + ic('m3-walk', 'sm') + 'Person</button><button type="button" class="ui-btn ui-btn--sm" data-w="0">Leave</button></div><svg class="m3-plan" role="img" aria-label="Plan of this deck"></svg>' + (touch ? '<div class="m3-pad" aria-hidden="true"><i></i></div>' : '');
  $$('[data-w]', r).forEach((e) => { e.onclick = () => { const w = +e.dataset.w; if (!w) leave(); else if (K.F && K.F.u === K.in.u) enter(K.in.u, K.in.i + w, w); }; }); $('.m3-plan', r).onclick = spot; const me = $('[data-me]', r); me.onclick = () => { flip(); me.setAttribute('aria-pressed', shows()); };
  const p = $('.m3-pad', r); if (!p) return; const i = p.firstChild, mv = (e) => { const q = p.getBoundingClientRect(), R = q.width / 2, x = (e.clientX - q.left - R) / R, y = (e.clientY - q.top - R) / R, l = Math.max(1, Math.hypot(x, y)); K.E.push = [-y / l, x / l, 0]; i.style.transform = 'translate(' + (x / l) * 26 + 'px,' + (y / l) * 26 + 'px)'; K.E.draw(); }, up = () => { K.E.push = null; i.style.transform = ''; };
  p.onpointerdown = (e) => { p.setPointerCapture(e.pointerId); mv(e); }; p.onpointermove = (e) => { if (p.hasPointerCapture(e.pointerId)) mv(e); }; p.onpointerup = p.onpointercancel = up;
}
/** floor plan of the deck, taken from the drawing: walls and what stands there, the chosen item, your place */
export function plan() {
  const F = K.F, n = K.in, s = $('.m3-plan', K.root); if (!s || !F) return; const D = F.V.decks, d = D[n.i], z = d[0], z1 = (D[n.i + 1] || [z + 7])[0], M = F.maps || (F.maps = {}), P = M[n.i] || (M[n.i] = floorOf(F).map(z, low(d))), L = gear(F).filter((o) => o.box[2] < z1 - 0.8 && o.box[5] > z + 0.5);
  const b = F.d.span, h = b[4] - b[1] + 2, w = Math.min(b[3] - b[0] + 2, h * 2.2), k = Math.min(Math.min(212, K.cv.clientWidth * 0.36) / w, Math.min(230, K.cv.clientHeight * 0.42) / h); n.w = [w, h]; s.style.width = w * k + 'px'; s.style.height = h * k + 'px';
  s.innerHTML = '<path class="fl" d="' + P[0] + '"/><path class="so" d="' + P[1] + '"/>' + L.map((o) => { const q = o.box; return '<rect x="' + q[0].toFixed(1) + '" y="' + (-q[4]).toFixed(1) + '" width="' + (q[3] - q[0]).toFixed(1) + '" height="' + (q[4] - q[1]).toFixed(1) + '"' + (o === S.o ? ' class="on"' : '') + '><title>' + esc(o.tag || o.n) + '</title></rect>'; }).join('') + '<g class="me" style="--s:' + (Math.max(w, h * 1.4) / 30).toFixed(2) + '"><path d="M0 0L6-3.4A7 7 0 0 1 6 3.4Z"/><circle r="1.1"/></g>';
  $('.m3-in b', K.root).textContent = d[1]; walked(true);
}
/** the part of the plan that is shown: all of it, or a window around you in a long area */
function frame() { const s = $('.m3-plan', K.root), n = K.in, F = K.F; if (!s || !n.w || !F) return; const b = F.d.span, [w, h] = n.w, x = clamp(K.E.at()[0] - w / 2, b[0] - 1, Math.max(b[0] - 1, b[3] + 1 - w)); s.setAttribute('viewBox', [x, -b[4] - 1, w, h].map((v) => v.toFixed(1)).join(' ')); }
/** a click on the plan: stand at the free place next to it */
function spot(e) {
  const s = e.currentTarget, m = s.getScreenCTM(); if (!m || !K.F) return; const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()), G = floorOf(K.F), D = K.F.V.decks[K.in.i], z = D[0];
  for (let r = 0; r < 7; r += 0.5) for (let i = 0; i < (r ? 16 : 1); i++) { const x = q.x + Math.cos((i * Math.PI) / 8) * r, y = -q.y + Math.sin((i * Math.PI) / 8) * r, f = G.floor(x, y, z - low(D), z + 0.6); if (f != null && G.free(x, y, f, 0.35)) { go(K.F, [x, y, f + 0.125 + EYE], K.E.cam.yaw, clamp(K.E.cam.pitch, -0.3, 0.3), 700); return; } }
}
